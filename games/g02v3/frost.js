// Real-time physical simulation for a supercooled winter morning home window:
// - 384x268 cellular glass surface field (R: frost crystal thickness, G: dew mist,
//   B: anisotropic crystal facet angle, A: liquid water / droplet heightfield)
// - Anisotropic dendritic frost fern growth (curved baroque plumes + symmetric side fronds)
// - Real surface-tension water droplets with volume-conserving merging & gravity sliding
// - Warm-fingertip frost melting into glistening liquid meltwater droplets.

(function () {
  'use strict';

  const GRID_W = 384;
  const GRID_H = 268;
  const CELLS = GRID_W * GRID_H;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function hash2(ix, iy) {
    let n = (ix * 374761393 + iy * 668265263) ^ 0x5bf03635;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // Smooth organic curl field representing microscopic glass surface currents
  // (gives window frost its signature sweeping baroque fern curvature!)
  function glassCurl(x, y, seedOffset) {
    const nx = x * 0.022 + seedOffset;
    const ny = y * 0.022 + seedOffset * 0.7;
    return (
      Math.sin(nx * 1.3 + Math.cos(ny * 1.1) * 1.4) * 0.55 +
      Math.cos(ny * 1.7 - Math.sin(nx * 0.9) * 1.3) * 0.45
    );
  }

  class WindowFrostSim {
    constructor() {
      this.W = GRID_W;
      this.H = GRID_H;

      // Float working buffers for smooth crystal growth & wetting
      this.frost = new Float32Array(CELLS);
      this.mist = new Float32Array(CELLS);
      this.angle = new Float32Array(CELLS);
      this.wet = new Float32Array(CELLS);       // persistent wet tracks
      this.dropHeight = new Float32Array(CELLS); // instantaneous spherical-cap droplets

      // Packed RGBA8 texture uploaded to WebGL2 every frame
      this.rgba = new Uint8Array(CELLS * 4);

      this.tips = [];
      this.droplets = [];
      this.userSeeds = []; // exact coordinates touched by the player before flash-freeze!
      this.seedOffset = Math.random() * 50;

      this.freezeWaveActive = false;
      this.freezeWaveElapsed = 0;
      this.frostCoverage = 0; // fraction 0..1 of glass covered in frost crystals
      this.coverageCheckTimer = 0;
      this.perimeterSeedTimer = 0;
      this.waveReseedTimer = 0;
      this.dirty = true;

      this.initSurface();
    }

    initSurface() {
      this.frost.fill(0);
      this.angle.fill(0);
      this.wet.fill(0);
      this.dropHeight.fill(0);
      this.tips.length = 0;
      this.droplets.length = 0;
      this.userSeeds.length = 0;

      // Natural winter morning condensation mist: slightly thicker near cold outer frame,
      // softly transparent in the middle so the sunlit winter garden is clearly visible!
      for (let y = 0; y < GRID_H; y++) {
        const ny = (y / GRID_H) * 2 - 1;
        for (let x = 0; x < GRID_W; x++) {
          const nx = (x / GRID_W) * 2 - 1;
          const edgeDist = Math.max(Math.abs(nx), Math.abs(ny));
          const patch = (
            Math.sin(x * 0.045 + 0.5) * Math.cos(y * 0.052 - 0.3) * 0.5 +
            Math.sin(x * 0.11 - y * 0.09) * 0.25 + 0.5
          );
          const baseMist = 0.24 + Math.pow(edgeDist, 2.2) * 0.44 + patch * 0.12;
          this.mist[y * GRID_W + x] = clamp(baseMist, 0.18, 0.82);
        }
      }

      // Populate ~72 realistic clinging morning dew / rain droplets on the cold glass!
      for (let i = 0; i < 72; i++) {
        const x = 18 + Math.random() * (GRID_W - 36);
        const y = 16 + Math.random() * (GRID_H - 32);
        const isLarge = i < 16;
        const r = isLarge ? (4.4 + Math.random() * 2.4) : (2.1 + Math.random() * 2.2);
        this.droplets.push({
          x, y,
          vx: 0,
          vy: isLarge && Math.random() < 0.35 ? 10 + Math.random() * 16 : 0,
          r,
          meanderPhase: Math.random() * Math.PI * 2,
          frozen: false,
        });
      }

      this.dirty = true;
    }

    // Stamp a smooth ridge of frost crystal into the cellular field
    depositFrost(cx, cy, radius, strength, angRad) {
      const x0 = Math.max(1, Math.floor(cx - radius - 1));
      const x1 = Math.min(GRID_W - 2, Math.ceil(cx + radius + 1));
      const y0 = Math.max(1, Math.floor(cy - radius - 1));
      const y1 = Math.min(GRID_H - 2, Math.ceil(cy + radius + 1));
      const r2 = radius * radius;
      const normAng = (((angRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);

      for (let y = y0; y <= y1; y++) {
        const dy = y - cy;
        const row = y * GRID_W;
        for (let x = x0; x <= x1; x++) {
          const dx = x - cx;
          const d2 = dx * dx + dy * dy;
          if (d2 >= r2) continue;
          const w = 1 - Math.sqrt(d2) / radius;
          const idx = row + x;
          const prev = this.frost[idx];
          const add = strength * w * (0.75 + 0.25 * hash2(x, y));
          const next = Math.min(1.0, prev + add);
          if (next > prev) {
            this.frost[idx] = next;
            // Preserve anisotropic orientation of the primary crystal ridge
            if (prev < 0.45) {
              this.angle[idx] = normAng;
            }
            // Crystallizing consumes surrounding liquid condensation mist!
            this.mist[idx] = Math.max(0, this.mist[idx] - add * 0.55);
          }
        }
      }
    }

    // Spawn a 6-fold / feathery dendritic ice crystal rosette at (gx, gy)
    spawnCrystalRosette(gx, gy, scale = 1.0, isWave = false, arms = 6) {
      const baseRot = Math.random() * Math.PI * 2;
      for (let i = 0; i < arms; i++) {
        if (this.tips.length > 1800) break;
        const a = baseRot + (i / arms) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
        this.tips.push({
          x: gx,
          y: gy,
          angle: a,
          gen: 0,
          speed: (isWave ? (34 + Math.random() * 20) : (26 + Math.random() * 14)) * (0.85 + scale * 0.2),
          life: 0,
          maxLife: isWave ? (3.2 + Math.random() * 2.2) : (0.72 + Math.random() * 0.45) * scale,
          width: (isWave ? 2.3 : 2.0) * (0.9 + Math.random() * 0.25),
          branchAccum: 0,
          branchStep: isWave ? (3.8 + Math.random() * 2.0) : (4.2 + Math.random() * 2.0),
          curlSign: Math.random() < 0.5 ? 1 : -1,
          isWave,
        });
      }
    }

    // Spawn natural slow-creeping frost ferns inward from the freezing outer window gasket!
    spawnEdgeFern(isWave = false) {
      const side = Math.floor(Math.random() * 4);
      let gx, gy, dir;
      if (side === 0) { // top edge
        gx = 10 + Math.random() * (GRID_W - 20); gy = 3; dir = Math.PI * 0.5;
      } else if (side === 1) { // bottom edge
        gx = 10 + Math.random() * (GRID_W - 20); gy = GRID_H - 4; dir = -Math.PI * 0.5;
      } else if (side === 2) { // left edge
        gx = 3; gy = 10 + Math.random() * (GRID_H - 20); dir = 0;
      } else { // right edge
        gx = GRID_W - 4; gy = 10 + Math.random() * (GRID_H - 20); dir = Math.PI;
      }
      // Bias slightly toward the 4 coldest window corners before the wave!
      if (!isWave && Math.random() < 0.72) {
        const corner = Math.floor(Math.random() * 4);
        gx = (corner % 2 === 0) ? (4 + Math.random() * 38) : (GRID_W - 4 - Math.random() * 38);
        gy = (corner < 2) ? (4 + Math.random() * 32) : (GRID_H - 4 - Math.random() * 32);
        dir = Math.atan2(GRID_H * 0.5 - gy, GRID_W * 0.5 - gx);
      }
      for (let k = -1; k <= 1; k++) {
        if (this.tips.length > 1800) break;
        this.tips.push({
          x: gx,
          y: gy,
          angle: dir + k * 0.52 + (Math.random() - 0.5) * 0.22,
          gen: 0,
          speed: isWave ? (38 + Math.random() * 22) : (22 + Math.random() * 14),
          life: 0,
          maxLife: isWave ? (3.4 + Math.random() * 2.2) : (0.75 + Math.random() * 0.55),
          width: isWave ? 2.4 : 2.1,
          branchAccum: 0,
          branchStep: isWave ? 3.5 : 4.2,
          curlSign: Math.random() < 0.5 ? 1 : -1,
          isWave,
        });
      }
    }

    // THE ONE BIG CHANGE: Launch the full-window supercooled flash-crystallization wave!
    triggerFlashFreeze() {
      if (this.freezeWaveActive) return;
      this.freezeWaveActive = true;
      this.freezeWaveElapsed = 0;

      // Erupt directly from every crystal nucleus the child planted on the glass!
      const seeds = this.userSeeds.slice(-14);
      for (const s of seeds) {
        this.spawnCrystalRosette(s.x, s.y, 1.35, true, 6);
      }

      // And simultaneously surge inward from all 4 cold corners & window sash perimeter!
      const corners = [
        [6, 6], [GRID_W - 7, 6], [6, GRID_H - 7], [GRID_W - 7, GRID_H - 7],
        [GRID_W * 0.5, 5], [GRID_W * 0.5, GRID_H - 6], [5, GRID_H * 0.5], [GRID_W - 6, GRID_H * 0.5],
      ];
      for (const [cx, cy] of corners) {
        this.spawnCrystalRosette(cx, cy, 1.3, true, 5);
      }
      for (let i = 0; i < 10; i++) {
        this.spawnEdgeFern(true);
      }
    }

    // Before flash-freeze: Tap plants a sparkling frost nucleus + ripples nearby droplets
    tapGlassBeforeFreeze(u, v, audio) {
      const gx = clamp(u * GRID_W, 6, GRID_W - 7);
      const gy = clamp(v * GRID_H, 6, GRID_H - 7);

      this.userSeeds.push({ x: gx, y: gy });
      if (this.userSeeds.length > 24) this.userSeeds.shift();

      // Sprout a delicate crystalline frost star right where the child tapped!
      this.spawnCrystalRosette(gx, gy, 0.92, false, 6);

      // Also nudge nearby liquid droplets so they wobble or start sliding!
      for (let i = 0; i < this.droplets.length; i++) {
        const d = this.droplets[i];
        if (d.frozen) continue;
        const dx = d.x - gx;
        const dy = d.y - gy;
        const dist = Math.hypot(dx, dy);
        if (dist < 28) {
          const w = 1 - dist / 28;
          d.vx += (dx / (dist || 1)) * 22 * w;
          d.vy += Math.max(8, (dy / (dist || 1)) * 22 * w + 14 * w);
        }
      }

      if (audio) audio.playCrystalSparkle(0.75);
      this.dirty = true;
    }

    // Before flash-freeze: Dragging wipes mist clear, pushes & merges rolling droplets, and leaves tiny frost sparks
    wipeBeforeFreeze(u, v, du, dv, audio) {
      const gx = clamp(u * GRID_W, 4, GRID_W - 5);
      const gy = clamp(v * GRID_H, 4, GRID_H - 5);
      const rad = 14;
      const x0 = Math.max(0, Math.floor(gx - rad));
      const x1 = Math.min(GRID_W - 1, Math.ceil(gx + rad));
      const y0 = Math.max(0, Math.floor(gy - rad));
      const y1 = Math.min(GRID_H - 1, Math.ceil(gy + rad));

      for (let y = y0; y <= y1; y++) {
        const dy = y - gy;
        const row = y * GRID_W;
        for (let x = x0; x <= x1; x++) {
          const dx = x - gx;
          const d = Math.hypot(dx, dy);
          if (d >= rad) continue;
          const w = 1 - d / rad;
          const idx = row + x;
          // Wipe condensation mist away cleanly -> reveals crisp sunny winter scenery!
          this.mist[idx] = Math.max(0.02, this.mist[idx] - w * 0.55);
          // Slight glistening wet streak where wiped
          this.wet[idx] = Math.min(0.45, this.wet[idx] + w * 0.14);
        }
      }

      // Push & merge water droplets along finger path!
      const fvx = du * GRID_W * 16;
      const fvy = dv * GRID_H * 16;
      let pushedDrop = false;
      for (let i = 0; i < this.droplets.length; i++) {
        const d = this.droplets[i];
        if (d.frozen) continue;
        const dist = Math.hypot(d.x - gx, d.y - gy);
        if (dist < rad + d.r + 4) {
          const w = 1 - dist / (rad + d.r + 4);
          d.vx = clamp(d.vx + fvx * 0.25 * w, -95, 95);
          d.vy = clamp(d.vy + fvy * 0.25 * w + 12 * w, -75, 110);
          pushedDrop = true;
        }
      }

      // Occasionally bead up a fresh rolling droplet from swept condensation!
      if (this.droplets.length < 110 && Math.random() < 0.16) {
        this.droplets.push({
          x: gx + (Math.random() - 0.5) * 14,
          y: gy + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 12,
          vy: 14 + Math.random() * 18,
          r: 3.4 + Math.random() * 2.2,
          meanderPhase: Math.random() * Math.PI * 2,
          frozen: false,
        });
      }

      // Record occasional nucleation spot along swipe so big freeze blooms right along her wiped paths too!
      if (Math.random() < 0.08) {
        this.userSeeds.push({ x: gx, y: gy });
        if (this.userSeeds.length > 24) this.userSeeds.shift();
        this.spawnCrystalRosette(gx, gy, 0.55, false, 4);
        if (audio) audio.playCrystalSparkle(0.45);
      } else if (pushedDrop && audio && Math.random() < 0.22) {
        audio.playDroplet(1.1);
      }

      this.dirty = true;
    }

    // AFTER flash-freeze: Warm fingertip melts crisp glowing clear trails through the thick sparkling frost!
    meltWarmFinger(u, v, isTap, audio) {
      const gx = clamp(u * GRID_W, 4, GRID_W - 5);
      const gy = clamp(v * GRID_H, 4, GRID_H - 5);
      const rad = isTap ? 21 : 18;
      const x0 = Math.max(0, Math.floor(gx - rad - 3));
      const x1 = Math.min(GRID_W - 1, Math.ceil(gx + rad + 3));
      const y0 = Math.max(0, Math.floor(gy - rad - 3));
      const y1 = Math.min(GRID_H - 1, Math.ceil(gy + rad + 3));

      let meltedSum = 0;
      for (let y = y0; y <= y1; y++) {
        const dy = y - gy;
        const row = y * GRID_W;
        for (let x = x0; x <= x1; x++) {
          const dx = x - gx;
          // Subtle organic crystalline edge modulation so thawed outline looks like real melting frost!
          const jitter = (hash2(x >> 1, y >> 1) - 0.5) * 4.5;
          const d = Math.hypot(dx, dy) + jitter;
          if (d >= rad) continue;
          const w = clamp(1 - d / rad, 0, 1);
          const idx = row + x;
          const prev = this.frost[idx];
          if (prev > 0.01) {
            const cut = w * (isTap ? 0.95 : 0.72);
            const next = Math.max(0, prev - cut);
            meltedSum += prev - next;
            this.frost[idx] = next;
            this.mist[idx] = Math.max(0, this.mist[idx] - w * 0.5);
            // Freshly melted ice becomes sparkling liquid water on the glass!
            this.wet[idx] = Math.min(0.85, this.wet[idx] + (prev - next) * 0.9);
          }
        }
      }

      // Thaw any frozen droplets under the warm fingertip & spawn fresh trickling meltwater droplets!
      for (let i = 0; i < this.droplets.length; i++) {
        const d = this.droplets[i];
        if (Math.hypot(d.x - gx, d.y - gy) < rad + 4) {
          d.frozen = false;
          d.vy = Math.max(d.vy, 16);
        }
      }

      if (meltedSum > 12 && this.droplets.length < 130 && Math.random() < (isTap ? 0.85 : 0.34)) {
        this.droplets.push({
          x: gx + (Math.random() - 0.5) * rad * 0.75,
          y: gy + rad * 0.38,
          vx: (Math.random() - 0.5) * 8,
          vy: 18 + Math.random() * 24,
          r: 3.8 + Math.random() * 2.6,
          meanderPhase: Math.random() * Math.PI * 2,
          frozen: false,
        });
        if (audio) audio.playDroplet(0.95 + Math.random() * 0.25);
      }

      this.dirty = true;
      return meltedSum;
    }

    update(dt, audio) {
      // 1. Slow natural cold-corner frost anticipation creeping inward before the flash-freeze
      if (!this.freezeWaveActive) {
        this.perimeterSeedTimer += dt;
        if (this.perimeterSeedTimer >= 2.6) {
          this.perimeterSeedTimer = 0;
          this.spawnEdgeFern(false);
        }
      } else {
        this.freezeWaveElapsed += dt;

        // During the first ~6.5s of the flash-crystallization wave, keep reseeding any unfrozen patches
        // so feathery interlocking frost colonies gracefully blanket the ENTIRE windowpane!
        if (this.freezeWaveElapsed < 6.8 && this.frostCoverage < 0.94) {
          this.waveReseedTimer += dt;
          if (this.waveReseedTimer >= 0.24) {
            this.waveReseedTimer = 0;
            // Find up to 4 unfrozen spots adjacent to existing frost (or anywhere still clear)
            let spawned = 0;
            for (let attempt = 0; attempt < 28 && spawned < 4; attempt++) {
              const rx = 8 + Math.floor(Math.random() * (GRID_W - 16));
              const ry = 8 + Math.floor(Math.random() * (GRID_H - 16));
              if (this.frost[ry * GRID_W + rx] < 0.22) {
                // Prefer spots near an existing crystal edge for true contiguous propagation!
                const nearFrozen =
                  this.frost[ry * GRID_W + Math.max(0, rx - 14)] > 0.35 ||
                  this.frost[ry * GRID_W + Math.min(GRID_W - 1, rx + 14)] > 0.35 ||
                  this.frost[Math.max(0, ry - 14) * GRID_W + rx] > 0.35 ||
                  this.frost[Math.min(GRID_H - 1, ry + 14) * GRID_W + rx] > 0.35;
                if (nearFrozen || this.freezeWaveElapsed > 3.2) {
                  this.spawnCrystalRosette(rx, ry, 1.05, true, 6);
                  spawned++;
                }
              }
            }
          }
        }
      }

      // 2. Step all active dendritic crystal growth tips!
      let activeWaveTips = 0;
      for (let i = this.tips.length - 1; i >= 0; i--) {
        const t = this.tips[i];
        t.life += dt;
        if (t.life >= t.maxLife) {
          this.tips.splice(i, 1);
          continue;
        }
        if (t.isWave) activeWaveTips++;

        // Organic sweeping fern curvature from glass surface curl field
        const curlVal = glassCurl(t.x, t.y, this.seedOffset);
        const turnRate = (t.gen === 0 ? 0.65 : t.gen === 1 ? 0.45 : 0.25) * curlVal;
        t.angle += turnRate * dt;

        const stepDist = t.speed * dt;
        const subSteps = Math.max(1, Math.ceil(stepDist / 1.4));
        const ds = stepDist / subSteps;
        let stopped = false;

        for (let s = 0; s < subSteps; s++) {
          t.x += Math.cos(t.angle) * ds;
          t.y += Math.sin(t.angle) * ds;
          t.branchAccum += ds;

          if (t.x < 1 || t.x >= GRID_W - 2 || t.y < 1 || t.y >= GRID_H - 2) {
            stopped = true;
            break;
          }

          // Check steric collision slightly ahead so distinct crystal colonies interlock cleanly!
          const lookX = clamp(Math.round(t.x + Math.cos(t.angle) * 2.2), 0, GRID_W - 1);
          const lookY = clamp(Math.round(t.y + Math.sin(t.angle) * 2.2), 0, GRID_H - 1);
          const aheadFrost = this.frost[lookY * GRID_W + lookX];
          if (t.life > 0.08 && aheadFrost > (t.isWave ? 0.86 : 0.72)) {
            // Deposit a crisp meeting junction then stop
            this.depositFrost(t.x, t.y, t.width * 0.9, 0.55, t.angle);
            stopped = true;
            break;
          }

          const lifeFrac = t.life / t.maxLife;
          const w = Math.max(1.15, t.width * (1 - lifeFrac * 0.48));
          const strength = t.gen === 0 ? 0.78 : t.gen === 1 ? 0.62 : 0.48;
          this.depositFrost(t.x, t.y, w, strength, t.angle);

          // Fork symmetric feathery side-fronds along primary & secondary spines!
          if (t.gen < 2 && t.branchAccum >= t.branchStep && this.tips.length < 1850) {
            t.branchAccum = 0;
            const branchAngle = (t.gen === 0 ? 0.88 : 1.02) + (Math.random() - 0.5) * 0.14; // ~50-58 deg!
            const remFrac = 1 - lifeFrac;
            for (const side of [-1, 1]) {
              if (t.gen === 1 && Math.random() < 0.35) continue;
              this.tips.push({
                x: t.x,
                y: t.y,
                angle: t.angle + side * branchAngle,
                gen: t.gen + 1,
                speed: t.speed * (t.gen === 0 ? 0.72 : 0.62),
                life: 0,
                maxLife: Math.max(0.18, t.maxLife * remFrac * (t.gen === 0 ? 0.52 : 0.38)),
                width: Math.max(1.25, t.width * 0.72),
                branchAccum: 0,
                branchStep: t.branchStep * 0.88,
                curlSign: side,
                isWave: t.isWave,
              });
            }
          }
        }

        if (stopped) {
          this.tips.splice(i, 1);
        }
      }

      // During active flash-crystallization wave, gently fill delicate crystalline frost-lace
      // beside frozen dendrites while keeping feathery fern spines crisp and legible!
      if (this.freezeWaveActive && this.freezeWaveElapsed < 7.5 && activeWaveTips > 0 && this.frostCoverage < 0.88) {
        for (let y = 1; y < GRID_H - 1; y++) {
          const row = y * GRID_W;
          for (let x = 1; x < GRID_W - 1; x++) {
            const idx = row + x;
            const f = this.frost[idx];
            if (f > 0.08 && f < 0.88) {
              this.frost[idx] = Math.min(0.88, f + dt * 0.14);
            } else if (f <= 0.08) {
              const nb = Math.max(
                this.frost[idx - 1],
                this.frost[idx + 1],
                this.frost[idx - GRID_W],
                this.frost[idx + GRID_W]
              );
              if (nb > 0.58 && hash2(x, y) < 0.62) {
                this.frost[idx] = Math.min(0.62, f + nb * dt * 0.48);
                this.angle[idx] = this.angle[idx - 1] || this.angle[idx - GRID_W];
                this.mist[idx] = Math.max(0, this.mist[idx] - dt * 0.3);
              }
            }
          }
        }
      }

      // Acoustic crystalline crackle shimmer during flash-freeze wave!
      if (audio) {
        const waveIntensity = clamp(activeWaveTips / 260, 0, 1);
        audio.setFreezeWaveLevel(waveIntensity);
        if (waveIntensity > 0.06 && Math.random() < dt * (6 + waveIntensity * 22)) {
          audio.playCrystalSparkle(0.4 + waveIntensity * 0.6);
        }
      }

      // 3. Update real surface-tension water droplets on the glass!
      for (let i = 0; i < CELLS; i++) {
        this.wet[i] *= Math.pow(0.84, dt); // wet tracks dry/flatten gently
        this.dropHeight[i] = 0;
      }

      for (let i = this.droplets.length - 1; i >= 0; i--) {
        const d = this.droplets[i];
        const cx = clamp(Math.round(d.x), 0, GRID_W - 1);
        const cy = clamp(Math.round(d.y), 0, GRID_H - 1);
        const localFrost = this.frost[cy * GRID_W + cx];

        // If frost wave engulfs a resting droplet, freeze it gently in place!
        if (!d.frozen && localFrost > 0.55 && Math.abs(d.vy) < 12) {
          d.frozen = true;
          d.vx = 0;
          d.vy = 0;
        }

        if (!d.frozen) {
          // Static capillary friction: small droplets cling; heavy droplets slide downward!
          const heavy = d.r >= 4.4;
          if (heavy) {
            d.meanderPhase += dt * (4 + d.vy * 0.05);
            const grav = (d.r - 3.8) * 28;
            d.vy = clamp(d.vy + grav * dt, -60, 95);
            d.vx += Math.sin(d.meanderPhase) * 14 * dt;
            d.vx *= Math.pow(0.18, dt);
          } else {
            d.vx *= Math.pow(0.06, dt);
            d.vy *= Math.pow(0.06, dt);
          }

          d.x += d.vx * dt;
          d.y += d.vy * dt;

          // Sliding droplets leave a smooth circular crystal-clear wiped wake in the condensation mist!
          if (Math.hypot(d.vx, d.vy) > 8) {
            const wr = Math.max(2.0, d.r * 0.85);
            const wx0 = Math.max(0, Math.floor(d.x - wr));
            const wx1 = Math.min(GRID_W - 1, Math.ceil(d.x + wr));
            const wy0 = Math.max(0, Math.floor(d.y - wr));
            const wy1 = Math.min(GRID_H - 1, Math.ceil(d.y + wr));
            for (let wy = wy0; wy <= wy1; wy++) {
              const dy = wy - d.y;
              for (let wx = wx0; wx <= wx1; wx++) {
                const dist = Math.hypot(wx - d.x, dy);
                if (dist >= wr) continue;
                const w = 1 - dist / wr;
                const idx = wy * GRID_W + wx;
                this.mist[idx] = Math.max(0.01, this.mist[idx] - w * 0.36);
              }
            }
          }

          // Remove droplets that roll off the bottom window sill (recycle small dew drops gently before freeze)
          if (d.y > GRID_H + 8 || d.x < -8 || d.x > GRID_W + 8) {
            this.droplets.splice(i, 1);
            continue;
          }
        }
      }

      // Volume-conserving droplet merging (when a sliding or pushed drop touches another!)
      for (let i = 0; i < this.droplets.length; i++) {
        const a = this.droplets[i];
        if (!a || a.frozen) continue;
        for (let j = i + 1; j < this.droplets.length; j++) {
          const b = this.droplets[j];
          if (!b || b.frozen) continue;
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < (a.r + b.r) * 0.72) {
            // Merge b into a conserving spherical-cap volume: r_new = cbrt(r1^3 + r2^3)
            const volA = a.r * a.r * a.r;
            const volB = b.r * b.r * b.r;
            const newR = Math.min(9.2, Math.cbrt(volA + volB));
            const wA = volA / (volA + volB);
            a.x = a.x * wA + b.x * (1 - wA);
            a.y = a.y * wA + b.y * (1 - wA);
            a.vx = a.vx * wA + b.vx * (1 - wA);
            a.vy = Math.max(a.vy, b.vy) + 6;
            a.r = newR;
            this.droplets.splice(j, 1);
            j--;
            if (audio && newR > 4.6) audio.playDroplet(1.3 - newR * 0.05);
          }
        }
      }

      // Rasterize smooth spherical-cap droplet height profiles into dropHeight for crisp WebGL2 refraction!
      for (let i = 0; i < this.droplets.length; i++) {
        const d = this.droplets[i];
        const rx = d.r;
        const ry = d.r * (1 + clamp(d.vy / 120, 0, 0.35)); // gravity stretches sliding droplets into teardrops!
        const x0 = Math.max(0, Math.floor(d.x - rx - 1));
        const x1 = Math.min(GRID_W - 1, Math.ceil(d.x + rx + 1));
        const y0 = Math.max(0, Math.floor(d.y - ry - 1));
        const y1 = Math.min(GRID_H - 1, Math.ceil(d.y + ry + 1));
        for (let y = y0; y <= y1; y++) {
          const ny = (y - d.y) / ry;
          const ny2 = ny * ny;
          if (ny2 >= 1) continue;
          const row = y * GRID_W;
          for (let x = x0; x <= x1; x++) {
            const nx = (x - d.x) / rx;
            const r2 = nx * nx + ny2;
            if (r2 >= 1) continue;
            // Smooth hemisphere height cap (real surface-tension profile!)
            const h = Math.sqrt(1 - r2) * (d.frozen ? 0.55 : 1.0);
            const idx = row + x;
            if (h > this.dropHeight[idx]) this.dropHeight[idx] = h;
          }
        }
      }

      // 4. Periodically measure frost coverage fraction (for crisp state verification)
      this.coverageCheckTimer += dt;
      if (this.coverageCheckTimer >= 0.2) {
        this.coverageCheckTimer = 0;
        let frozenCells = 0;
        for (let i = 0; i < CELLS; i += 4) {
          if (this.frost[i] > 0.28) frozenCells++;
        }
        this.frostCoverage = frozenCells / (CELLS / 4);
      }

      // 5. Pack RGBA8 texture buffer for WebGL2 GPU upload
      const out = this.rgba;
      for (let i = 0; i < CELLS; i++) {
        const o = i << 2;
        out[o] = Math.min(255, (this.frost[i] * 255) | 0);
        out[o + 1] = Math.min(255, (this.mist[i] * 255) | 0);
        out[o + 2] = Math.min(255, (this.angle[i] * 255) | 0);
        out[o + 3] = Math.min(255, (this.dropHeight[i] * 255) | 0);
      }
      this.dirty = true;
    }
  }

  window.WindowFrostSim = WindowFrostSim;
})();
