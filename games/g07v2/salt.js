(function () {
  'use strict';

  class SaltSimulation {
    constructor(maxCount = 34000, initialCount = 28000) {
      this.maxCount = maxCount;
      this.count = initialCount;
      this.initialCount = initialCount;

      // Normalized lid coordinates in [-1, 1] (unit circle = innerR of tin lid)
      this.px = new Float32Array(maxCount);
      this.py = new Float32Array(maxCount);
      this.vx = new Float32Array(maxCount);
      this.vy = new Float32Array(maxCount);
      this.sparkle = new Float32Array(maxCount);
      this.coarse = new Uint8Array(maxCount);

      // Offscreen pixel buffer for crisp 3D micro-shaded salt crystals
      this.bufSize = 520;
      this.canvas = document.createElement('canvas');
      this.canvas.width = this.bufSize;
      this.canvas.height = this.bufSize;
      this.ctx = this.canvas.getContext('2d');
      this.imgData = this.ctx.createImageData(this.bufSize, this.bufSize);
      this.u32 = new Uint32Array(this.imgData.data.buffer);
      this.density = new Uint8Array(this.bufSize * this.bufSize);
      this.hopGlow = new Uint8Array(this.bufSize * this.bufSize);

      // Detect little-endian ABGR packing once
      const testBuf = new ArrayBuffer(4);
      new Uint32Array(testBuf)[0] = 0x0a0b0c0d;
      this.littleEndian = new Uint8Array(testBuf)[0] === 0x0d;

      // Short boost timer for explosive pattern assembly on resonance lock & mode changes
      this.burstBoost = 0;

      // Reusable sample struct (zero GC allocations per frame)
      this._sample = { amp: 0, gx: 0, gy: 0 };

      this.reset();
    }

    _packRGBA(r, g, b, a) {
      if (this.littleEndian) {
        return ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
      }
      return ((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255);
    }

    reset() {
      this.count = this.initialCount;
      this.burstBoost = 0;
      for (let i = 0; i < this.count; i++) {
        // Natural even snowy dusting of kitchen salt across the entire dark tin lid
        const a = Math.random() * Math.PI * 2;
        const r = Math.pow(Math.random(), 0.52) * 0.945;
        this.px[i] = Math.cos(a) * r;
        this.py[i] = Math.sin(a) * r;
        this.vx[i] = 0;
        this.vy[i] = 0;
        this.sparkle[i] = Math.random() * Math.PI * 2;
        this.coarse[i] = Math.random() < 0.28 ? 1 : 0;
      }
    }

    // Sprinkle fresh sparkling salt from the glass salt shaker!
    sprinkleFromShaker(amount = 650) {
      for (let k = 0; k < amount; k++) {
        const idx = this.count < this.maxCount
          ? this.count++
          : Math.floor(Math.random() * this.maxCount);
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * 0.72;
        // Slightly biased toward top-left where the shaker tilts in
        this.px[idx] = -0.18 + Math.cos(a) * r;
        this.py[idx] = -0.14 + Math.sin(a) * r;
        const d = Math.hypot(this.px[idx], this.py[idx]);
        if (d > 0.93) {
          this.px[idx] *= 0.93 / d;
          this.py[idx] *= 0.93 / d;
        }
        this.vx[idx] = (Math.random() - 0.3) * 0.45;
        this.vy[idx] = (Math.random() - 0.3) * 0.45;
        this.sparkle[idx] = Math.random() * Math.PI * 2;
        this.coarse[idx] = Math.random() < 0.35 ? 1 : 0;
      }
    }

    // Finger drag physically plows smooth continuous dark tracks & raised salt ridges!
    plowFinger(nx, ny, dnx, dny, radius = 0.095) {
      const rSq = radius * radius;
      const moveLen = Math.hypot(dnx, dny);
      const dirX = moveLen > 0.0001 ? dnx / moveLen : 0;
      const dirY = moveLen > 0.0001 ? dny / moveLen : 0;
      const n = this.count;

      for (let i = 0; i < n; i++) {
        const dx = this.px[i] - nx;
        const dy = this.py[i] - ny;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rSq) continue;

        const d = Math.sqrt(d2) || 0.0001;
        const t = 1 - d / radius;
        const smooth = t * t * (3 - 2 * t);
        // Push grains gently sideways out of the fingertip furrow onto raised crystalline banks
        const pushOut = smooth * (0.028 + Math.min(0.032, moveLen * 0.35));
        this.px[i] += (dx / d) * pushOut + dirX * smooth * moveLen * 0.22;
        this.py[i] += (dy / d) * pushOut + dirY * smooth * moveLen * 0.22;
        this.vx[i] += (dx / d) * smooth * 0.32 + dnx * 2.4 * smooth;
        this.vy[i] += (dy / d) * smooth * 0.32 + dny * 2.4 * smooth;
      }
    }

    // Tap shockwave kicks nearby salt crystals into sparkling micro-hops
    impulseTap(nx, ny, strength = 1.0, radius = 0.42) {
      const rSq = radius * radius;
      const n = this.count;
      for (let i = 0; i < n; i++) {
        const dx = this.px[i] - nx;
        const dy = this.py[i] - ny;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rSq) continue;
        const d = Math.sqrt(d2) || 0.0001;
        const falloff = (1 - d / radius) * strength;
        const jx = (Math.random() - 0.5) * 0.45;
        const jy = (Math.random() - 0.5) * 0.45;
        this.vx[i] += ((dx / d) * 0.35 + jx) * falloff;
        this.vy[i] += ((dy / d) * 0.35 + jy) * falloff;
      }
    }

    // Dramatic acoustic burst when Resonance Lock fires or when switching to a new Chladni flower!
    triggerResonanceJump(strength = 1.0) {
      this.burstBoost = Math.max(this.burstBoost, 1.35 * strength);
      const n = this.count;
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.12 + Math.random() * 0.34) * strength;
        this.vx[i] += Math.cos(ang) * spd;
        this.vy[i] += Math.sin(ang) * spd;
      }
    }

    // Measure what fraction of salt sits cleanly on the Chladni nodal lines (amp < 0.14)
    getOrderScore(chladni) {
      let onNodes = 0;
      const step = 12;
      let sampled = 0;
      const s = this._sample;
      for (let i = 0; i < this.count; i += step) {
        chladni.sample(this.px[i], this.py[i], s);
        if (s.amp < 0.16) onNodes++;
        sampled++;
      }
      return sampled > 0 ? onNodes / sampled : 0;
    }

    update(dt, time, chladni, resonanceAmp, preQuiver) {
      if (this.burstBoost > 0) {
        this.burstBoost = Math.max(0, this.burstBoost - dt * 1.15);
      }

      const n = this.count;
      const px = this.px;
      const py = this.py;
      const vx = this.vx;
      const vy = this.vy;

      const s = this._sample;
      const maxR = 0.962;
      const maxRSq = maxR * maxR;

      // Strong metal surface friction keeps quiet salt rock-solid; resonant vibration frees grains on antinodes!
      const baseDamp = Math.exp(-9.5 * dt);
      const resDamp = Math.exp(-5.4 * dt);

      const isResonant = resonanceAmp > 0.01;
      const boostFactor = 1.0 + this.burstBoost * 1.5;

      // Pre-resonance anticipation micro-quiver right before locking
      const quiverMag = !isResonant && preQuiver > 0.01 ? preQuiver * 0.14 : 0;

      for (let i = 0; i < n; i++) {
        let x = px[i];
        let y = py[i];
        let u = vx[i];
        let v = vy[i];

        if (isResonant) {
          chladni.sample(x, y, s);
          const a = s.amp * resonanceAmp;

          // Real granular angle-of-repose width: grains settle naturally into a lush 6-9px wide nodal band
          // (amp <= 0.10) instead of collapsing into a 1-pixel mathematical line!
          if (a > 0.105) {
            // 1. Acoustic downhill drift away from vibrating antinodes toward quiet nodal valleys
            const gradDrive = (0.44 + a * 1.05) * resonanceAmp * boostFactor;
            u += s.gx * gradDrive * dt;
            v += s.gy * gradDrive * dt;

            // 2. Authentic vertical-plate bounce jitter proportional to local vibration amplitude
            const jitter = a * a * 2.2 * boostFactor;
            u += (Math.random() - 0.5) * jitter * dt * 14;
            v += (Math.random() - 0.5) * jitter * dt * 14;

            u *= resDamp;
            v *= resDamp;
          } else {
            // Inside the quiet nodal valley: gentle micro-settle keeps thick powdery ridges natural
            if (a > 0.065) {
              u += s.gx * 0.16 * resonanceAmp * dt;
              v += s.gy * 0.16 * resonanceAmp * dt;
            }
            u *= baseDamp * 0.65;
            v *= baseDamp * 0.65;
          }
        } else {
          if (quiverMag > 0 && Math.random() < 0.18) {
            u += (Math.random() - 0.5) * quiverMag;
            v += (Math.random() - 0.5) * quiverMag;
          }
          u *= baseDamp;
          v *= baseDamp;
        }

        // Clamp max speed so grains never tunnel outside the circular rim
        const spdSq = u * u + v * v;
        if (spdSq > 2.25) {
          const inv = 1.5 / Math.sqrt(spdSq);
          u *= inv;
          v *= inv;
        }

        x += u * dt;
        y += v * dt;

        // Soft circular cookie-tin rim boundary bounce
        const rSq = x * x + y * y;
        if (rSq > maxRSq) {
          const r = Math.sqrt(rSq);
          const nx = x / r;
          const ny = y / r;
          x = nx * (maxR - 0.004 * Math.random());
          y = ny * (maxR - 0.004 * Math.random());
          const dot = u * nx + v * ny;
          if (dot > 0) {
            u -= 1.45 * dot * nx;
            v -= 1.45 * dot * ny;
          }
        }

        px[i] = x;
        py[i] = y;
        vx[i] = u;
        vy[i] = v;
      }
    }

    // Render all 24,000 salt crystals with 3D directional sunlit relief, micro-shadows & sparkles!
    draw(ctx, lid, time) {
      const S = this.bufSize;
      const half = S * 0.5;
      const scale = half * 0.99;
      const density = this.density;
      const hopGlow = this.hopGlow;
      const u32 = this.u32;

      density.fill(0);
      hopGlow.fill(0);
      u32.fill(0);

      const n = this.count;
      const px = this.px;
      const py = this.py;
      const vx = this.vx;
      const vy = this.vy;
      const coarse = this.coarse;
      const sparkle = this.sparkle;

      // 1. Accumulate salt crystal heights onto the 520x520 lid grid with natural angle-of-repose spillover
      for (let i = 0; i < n; i++) {
        let ix = (half + px[i] * scale) | 0;
        let iy = (half + py[i] * scale) | 0;
        if (ix <= 2 || ix >= S - 3 || iy <= 2 || iy >= S - 3) continue;

        let idx = iy * S + ix;
        // Real granular pile-up: if this pixel already has a thick heap of salt, spill 1-2px onto the ridge shoulder!
        if (density[idx] > 14) {
          const ox = ((i * 7) % 5) - 2;
          const oy = ((i * 13) % 5) - 2;
          ix += ox;
          iy += oy;
          idx = iy * S + ix;
        }
        const add = coarse[i] ? 3 : 2;
        const cur = density[idx] + add;
        density[idx] = cur > 255 ? 255 : cur;

        if (coarse[i]) {
          const dR = density[idx + 1] + 1;
          density[idx + 1] = dR > 255 ? 255 : dR;
          const dD = density[idx + S] + 1;
          density[idx + S] = dD > 255 ? 255 : dD;
        }

        // Sparkling crystal glint when grains hop/move in sunlight!
        const moving = Math.abs(vx[i]) + Math.abs(vy[i]) > 0.085;
        if (moving || ((i + ((time * 9) | 0)) & 63) === 0) {
          if (Math.sin(sparkle[i] + time * 14) > 0.78) {
            hopGlow[idx] = 1;
          }
        }
      }

      // 2. 3D directional sunlight shading (light coming from upper-left window!)
      const shadowCol = this._packRGBA(8, 10, 16, 128);
      for (let y = 1; y < S - 1; y++) {
        const row = y * S;
        for (let x = 1; x < S - 1; x++) {
          const idx = row + x;
          const d = density[idx];
          if (d === 0) continue;

          // Directional sunlight slope from upper-left (-1,-1) to lower-right (+1,+1)
          const dUL = density[idx - S - 1];
          const dDR = density[idx + S + 1];
          const slope = d - dUL;

          // Cast tiny crisp shadow onto dark metal at bottom-right rim of salt heaps
          if (dDR === 0 && d >= 2) {
            u32[idx + S + 1] = shadowCol;
          }

          // Height-based opacity & brightness: piled Chladni nodal ridges glow dense gleaming white!
          const pile = d > 14 ? 14 : d;
          let alpha = 158 + pile * 7;
          if (alpha > 255) alpha = 255;

          // Warm sunlit crest vs soft cool-shaded side of salt mound
          let lum = 228 + Math.min(27, pile * 2.2) + Math.max(-24, Math.min(20, slope * 5));
          if (hopGlow[idx]) {
            lum = 255;
            alpha = 255;
          }
          if (lum > 255) lum = 255;
          if (lum < 185) lum = 185;

          const r = lum;
          const g = Math.min(255, (lum * 0.992) | 0);
          const b = Math.min(255, (lum * 0.968) | 0); // subtle warm morning sunlight tint
          u32[idx] = this._packRGBA(r, g, b, alpha);
        }
      }

      this.ctx.putImageData(this.imgData, 0, 0);

      // Composite the crisp circular salt layer directly onto the dark tin lid
      const r = lid.innerR;
      ctx.save();
      ctx.beginPath();
      ctx.arc(lid.cx, lid.cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(this.canvas, lid.cx - r, lid.cy - r, r * 2, r * 2);
      ctx.restore();
    }
  }

  window.G07V2Salt = SaltSimulation;
})();
