// Real-time bathroom water physics: 2D fluid currents, surface ripples,
// steeping tea infusion plumes, underwater caustics, air bubbles, splash droplets, and steam.

(function () {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  class WaterSystem {
    constructor() {
      this.nx = 24;
      this.ny = 12;
      const n = this.nx * this.ny;
      this.vx = new Float32Array(n);
      this.vy = new Float32Array(n);
      this.tmpVx = new Float32Array(n);
      this.tmpVy = new Float32Array(n);

      this.ripples = [];
      this.plumes = [];
      this.bubbles = [];
      this.steam = [];
      this.droplets = [];
      this.splashes = [];
      this.soapBubbles = [];

      this.steepColor = 0; // 0 = clear cool aqua, 1 = luminous golden jasmine tea
      this.targetSteep = 0;
      this.warmth = 0;
      this.time = 0;

      this.causticCanvas = document.createElement('canvas');
      this.causticCanvas.width = 256;
      this.causticCanvas.height = 128;
      this.causticCtx = this.causticCanvas.getContext('2d');
      this.lastCausticDraw = -1;
    }

    initSteam(layout) {
      this.steam.length = 0;
      for (let i = 0; i < 16; i++) {
        this.steam.push({
          x: lerp(layout.tubLeft + 40, layout.tubRight - 40, Math.random()),
          y: lerp(layout.waterTop - 60, layout.waterBottom - 30, Math.random()),
          vx: (Math.random() - 0.5) * 8,
          vy: -12 - Math.random() * 14,
          r: 36 + Math.random() * 54,
          alpha: Math.random() * 0.6,
          phase: Math.random() * Math.PI * 2,
          life: Math.random(),
        });
      }
    }

    worldToGrid(x, y, layout) {
      const u = (x - layout.tubLeft) / Math.max(1, layout.tubRight - layout.tubLeft);
      const v = (y - layout.waterTop) / Math.max(1, layout.waterBottom - layout.waterTop);
      return { u, v };
    }

    addImpulse(x, y, fx, fy, radiusPx, layout) {
      const tubW = layout.tubRight - layout.tubLeft;
      const tubH = layout.waterBottom - layout.waterTop;
      const rx = radiusPx / tubW;
      const ry = radiusPx / tubH;
      const { u, v } = this.worldToGrid(x, y, layout);

      const minIx = Math.max(0, Math.floor((u - rx) * this.nx));
      const maxIx = Math.min(this.nx - 1, Math.ceil((u + rx) * this.nx));
      const minIy = Math.max(0, Math.floor((v - ry) * this.ny));
      const maxIy = Math.min(this.ny - 1, Math.ceil((v + ry) * this.ny));

      for (let iy = minIy; iy <= maxIy; iy++) {
        const cv = (iy + 0.5) / this.ny;
        for (let ix = minIx; ix <= maxIx; ix++) {
          const cu = (ix + 0.5) / this.nx;
          const dx = (cu - u) / Math.max(0.001, rx);
          const dy = (cv - v) / Math.max(0.001, ry);
          const d2 = dx * dx + dy * dy;
          if (d2 < 1) {
            const w = (1 - d2) * (1 - d2);
            const idx = iy * this.nx + ix;
            this.vx[idx] = clamp(this.vx[idx] + fx * w, -420, 420);
            this.vy[idx] = clamp(this.vy[idx] + fy * w, -420, 420);
          }
        }
      }
    }

    addRadialImpulse(x, y, strength, radiusPx, layout) {
      const tubW = layout.tubRight - layout.tubLeft;
      const tubH = layout.waterBottom - layout.waterTop;
      const rx = radiusPx / tubW;
      const ry = radiusPx / tubH;
      const { u, v } = this.worldToGrid(x, y, layout);

      const minIx = Math.max(0, Math.floor((u - rx) * this.nx));
      const maxIx = Math.min(this.nx - 1, Math.ceil((u + rx) * this.nx));
      const minIy = Math.max(0, Math.floor((v - ry) * this.ny));
      const maxIy = Math.min(this.ny - 1, Math.ceil((v + ry) * this.ny));

      for (let iy = minIy; iy <= maxIy; iy++) {
        const cv = (iy + 0.5) / this.ny;
        for (let ix = minIx; ix <= maxIx; ix++) {
          const cu = (ix + 0.5) / this.nx;
          const dxPx = (cu - u) * tubW;
          const dyPx = (cv - v) * tubH;
          const dist = Math.hypot(dxPx, dyPx);
          if (dist > 2 && dist < radiusPx) {
            const w = (1 - dist / radiusPx);
            const idx = iy * this.nx + ix;
            this.vx[idx] = clamp(this.vx[idx] + (dxPx / dist) * strength * w, -380, 380);
            this.vy[idx] = clamp(this.vy[idx] + (dyPx / dist) * strength * w, -380, 380);
          }
        }
      }
    }

    sampleVelocity(x, y, layout) {
      const { u, v } = this.worldToGrid(x, y, layout);
      const gx = clamp(u * this.nx - 0.5, 0, this.nx - 1.001);
      const gy = clamp(v * this.ny - 0.5, 0, this.ny - 1.001);
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const fx = gx - ix;
      const fy = gy - iy;

      const i00 = iy * this.nx + ix;
      const i10 = i00 + 1;
      const i01 = i00 + this.nx;
      const i11 = i01 + 1;

      const vx = lerp(lerp(this.vx[i00], this.vx[i10], fx), lerp(this.vx[i01], this.vx[i11], fx), fy);
      const vy = lerp(lerp(this.vy[i00], this.vy[i10], fx), lerp(this.vy[i01], this.vy[i11], fx), fy);
      return { vx, vy };
    }

    addRipple(x, y, maxR = 85, strength = 1, colorTint = null) {
      if (this.ripples.length > 64) this.ripples.shift();
      this.ripples.push({
        x,
        y,
        r: 4,
        maxR,
        speed: 48 + maxR * 0.55,
        alpha: 0.55 * strength,
        lineWidth: 1.6 + strength * 1.2,
        tint: colorTint,
      });
    }

    addPlume(x, y, radius = 26, intensity = 0.22) {
      if (this.plumes.length > 85) this.plumes.shift();
      this.plumes.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 12,
        vy: (Math.random() - 0.5) * 8,
        r: radius * (0.75 + Math.random() * 0.5),
        maxR: radius * (2.6 + Math.random() * 1.4),
        alpha: intensity,
        age: 0,
        maxAge: 5.5 + Math.random() * 3.5,
      });
    }

    addBubble(x, y, r = null) {
      if (this.bubbles.length > 140) this.bubbles.shift();
      const rad = r || (1.8 + Math.random() * 3.8);
      this.bubbles.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 16,
        vy: -22 - Math.random() * 34,
        r: rad,
        wobblePhase: Math.random() * Math.PI * 2,
        age: 0,
        maxAge: 0.9 + Math.random() * 1.35,
      });
    }

    addSplashCrown(x, y, intensity = 1) {
      const count = Math.round(3 + intensity * 4);
      for (let i = 0; i < count; i++) {
        if (this.splashes.length > 90) this.splashes.shift();
        const angle = -Math.PI * (0.18 + Math.random() * 0.64);
        const speed = (65 + Math.random() * 115) * (0.65 + intensity * 0.45);
        this.splashes.push({
          x: x + (Math.random() - 0.5) * 10,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 1.8 + Math.random() * 2.4,
          age: 0,
          maxAge: 0.35 + Math.random() * 0.28,
        });
      }
    }

    addFallingDroplet(x, y, vx, vy, targetY, radius = 2.6, source = 'shower') {
      if (this.droplets.length > 180) this.droplets.shift();
      this.droplets.push({
        x, y, vx, vy, targetY, r: radius, source,
        age: 0,
      });
    }

    addSoapBubble(x, y) {
      if (this.soapBubbles.length > 18) this.soapBubbles.shift();
      this.soapBubbles.push({
        x: x + (Math.random() - 0.5) * 16,
        y,
        vx: (Math.random() - 0.5) * 26,
        vy: -24 - Math.random() * 26,
        r: 7 + Math.random() * 11,
        phase: Math.random() * Math.PI * 2,
        age: 0,
        maxAge: 3.4 + Math.random() * 2.2,
      });
    }

    update(dt, layout, onDropletHit) {
      this.time += dt;
      this.steepColor += (this.targetSteep - this.steepColor) * Math.min(1, dt * 1.15);

      // Diffuse & damp 2D fluid velocity grid
      const nx = this.nx;
      const ny = this.ny;
      const damp = Math.pow(0.28, dt);
      const diff = Math.min(0.22, dt * 3.0);

      for (let iy = 0; iy < ny; iy++) {
        for (let ix = 0; ix < nx; ix++) {
          const i = iy * nx + ix;
          let sumX = this.vx[i];
          let sumY = this.vy[i];
          let cnt = 1;
          if (ix > 0) { sumX += this.vx[i - 1] * diff; sumY += this.vy[i - 1] * diff; cnt += diff; }
          if (ix < nx - 1) { sumX += this.vx[i + 1] * diff; sumY += this.vy[i + 1] * diff; cnt += diff; }
          if (iy > 0) { sumX += this.vx[i - nx] * diff; sumY += this.vy[i - nx] * diff; cnt += diff; }
          if (iy < ny - 1) { sumX += this.vx[i + nx] * diff; sumY += this.vy[i + nx] * diff; cnt += diff; }
          this.tmpVx[i] = (sumX / cnt) * damp;
          this.tmpVy[i] = (sumY / cnt) * damp;
        }
      }
      const swapX = this.vx; this.vx = this.tmpVx; this.tmpVx = swapX;
      const swapY = this.vy; this.vy = this.tmpVy; this.tmpVy = swapY;

      // Ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.r += r.speed * dt;
        const t = r.r / r.maxR;
        if (t >= 1) {
          this.ripples.splice(i, 1);
        }
      }

      // Steeping tea plumes
      for (let i = this.plumes.length - 1; i >= 0; i--) {
        const p = this.plumes[i];
        p.age += dt;
        if (p.age >= p.maxAge) {
          this.plumes.splice(i, 1);
          continue;
        }
        const vel = this.sampleVelocity(p.x, p.y, layout);
        p.vx = lerp(p.vx, vel.vx * 0.45, Math.min(1, dt * 3));
        p.vy = lerp(p.vy, vel.vy * 0.45, Math.min(1, dt * 3));
        p.x = clamp(p.x + p.vx * dt, layout.tubLeft + 18, layout.tubRight - 18);
        p.y = clamp(p.y + p.vy * dt, layout.waterTop + 14, layout.waterBottom - 14);
        p.r = lerp(p.r, p.maxR, dt * 0.45);
      }

      // Underwater bubbles
      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        b.age += dt;
        b.wobblePhase += dt * 7.5;
        b.x += (b.vx + Math.sin(b.wobblePhase) * 14) * dt;
        b.y += b.vy * dt;
        b.vx *= Math.pow(0.2, dt);
        if (b.age >= b.maxAge || b.y < layout.waterTop + 4) {
          if (Math.random() < 0.35 && b.y >= layout.waterTop) {
            this.addRipple(b.x, b.y, 18 + b.r * 3, 0.32);
          }
          this.bubbles.splice(i, 1);
        }
      }

      // Falling water droplets (showerhead / bucket)
      const gravity = 820;
      for (let i = this.droplets.length - 1; i >= 0; i--) {
        const d = this.droplets[i];
        d.age += dt;
        d.vy += gravity * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y >= d.targetY) {
          const hitX = clamp(d.x, layout.tubLeft + 16, layout.tubRight - 16);
          const hitY = clamp(d.targetY, layout.waterTop + 12, layout.waterBottom - 12);
          if (Math.random() < 0.48) {
            this.addRipple(hitX, hitY, d.source === 'bucket' ? 68 : 40, d.source === 'bucket' ? 0.72 : 0.42);
          }
          if (Math.random() < 0.35) {
            this.addSplashCrown(hitX, hitY, d.source === 'bucket' ? 0.75 : 0.38);
          }
          this.addRadialImpulse(hitX, hitY, d.source === 'bucket' ? 75 : 32, 60, layout);
          if (onDropletHit) onDropletHit(hitX, hitY, d.source);
          this.droplets.splice(i, 1);
        }
      }

      // Splash droplets
      for (let i = this.splashes.length - 1; i >= 0; i--) {
        const s = this.splashes[i];
        s.age += dt;
        s.vy += 580 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.age >= s.maxAge) {
          this.splashes.splice(i, 1);
        }
      }

      // Delicate soap bubbles from soap bar
      for (let i = this.soapBubbles.length - 1; i >= 0; i--) {
        const sb = this.soapBubbles[i];
        sb.age += dt;
        sb.phase += dt * 2.8;
        sb.x += (sb.vx + Math.sin(sb.phase) * 18) * dt;
        sb.y += sb.vy * dt;
        sb.vx *= Math.pow(0.5, dt);
        if (sb.age >= sb.maxAge || sb.y < -30) {
          this.soapBubbles.splice(i, 1);
        }
      }

      // Rising warm steam wisps
      const steamSpeedBoost = 1 + this.warmth * 0.55;
      for (let i = 0; i < this.steam.length; i++) {
        const st = this.steam[i];
        st.phase += dt * 0.65;
        st.x += (st.vx + Math.sin(st.phase) * 11) * dt;
        st.y += st.vy * steamSpeedBoost * dt;
        st.life += dt * 0.14;
        if (st.life >= 1 || st.y < layout.wallBottom - 160) {
          st.x = lerp(layout.tubLeft + 50, layout.tubRight - 50, Math.random());
          st.y = lerp(layout.waterTop + 8, layout.waterTop + 140, Math.random());
          st.r = 38 + Math.random() * 58;
          st.life = 0;
        }
      }
    }

    updateCausticTexture() {
      // Throttled smooth caustic pattern (~24fps is silky smooth for underwater light webs)
      if (this.time - this.lastCausticDraw < 0.042) return;
      this.lastCausticDraw = this.time;

      const ctx = this.causticCtx;
      const w = this.causticCanvas.width;
      const h = this.causticCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const t = this.time * 0.9;
      const s = this.steepColor;
      const r = Math.round(lerp(235, 255, s));
      const g = Math.round(lerp(252, 232, s));
      const b = Math.round(lerp(255, 165, s));

      ctx.strokeStyle = `rgba(${r},${g},${b},0.22)`;
      ctx.lineWidth = 2.2;

      for (let band = 0; band < 7; band++) {
        ctx.beginPath();
        const baseY = (band + 0.5) * (h / 7);
        for (let x = 0; x <= w; x += 8) {
          const nx = x / w;
          const wave =
            Math.sin(nx * 14 + t * 1.3 + band * 1.1) * 7 +
            Math.cos(nx * 23 - t * 0.9 + band * 2.3) * 4.5 +
            Math.sin(nx * 8 + t * 0.7 - band) * 5;
          const y = baseY + wave;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Soft sunlit shimmer patches
      for (let i = 0; i < 12; i++) {
        const cx = ((i * 53 + Math.sin(t * 0.6 + i) * 24) % w + w) % w;
        const cy = ((i * 29 + Math.cos(t * 0.75 + i * 1.7) * 16) % h + h) % h;
        const rad = 14 + Math.sin(t * 1.2 + i * 2) * 5;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        grad.addColorStop(0, `rgba(${r},${g},${b},0.22)`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawBathtubWaterBase(ctx, layout) {
      const { tubLeft, tubRight, waterTop, waterBottom } = layout;
      const w = tubRight - tubLeft;
      const h = waterBottom - waterTop;
      const s = this.steepColor;

      // Water base gradient: shifts organically from crystal-clear cool pale aqua to glowing golden-honey jasmine tea
      const topR = Math.round(lerp(186, 232, s));
      const topG = Math.round(lerp(225, 198, s));
      const topB = Math.round(lerp(232, 114, s));

      const midR = Math.round(lerp(154, 212, s));
      const midG = Math.round(lerp(207, 165, s));
      const midB = Math.round(lerp(220, 74, s));

      const botR = Math.round(lerp(128, 178, s));
      const botG = Math.round(lerp(188, 128, s));
      const botB = Math.round(lerp(205, 50, s));

      const waterGrad = ctx.createLinearGradient(0, waterTop, 0, waterBottom);
      waterGrad.addColorStop(0, `rgb(${topR},${topG},${topB})`);
      waterGrad.addColorStop(0.55, `rgb(${midR},${midG},${midB})`);
      waterGrad.addColorStop(1, `rgb(${botR},${botG},${botB})`);

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(tubLeft, waterTop, w, h + 18, [18, 18, 8, 8]);
      ctx.clip();

      ctx.fillStyle = waterGrad;
      ctx.fillRect(tubLeft, waterTop, w, h + 18);

      // Subtle inner bathtub porcelain wall shading along left, right, and back under the water
      const sideShadowL = ctx.createLinearGradient(tubLeft, 0, tubLeft + w * 0.12, 0);
      sideShadowL.addColorStop(0, 'rgba(255, 252, 245, 0.32)');
      sideShadowL.addColorStop(0.35, 'rgba(60, 88, 96, 0.14)');
      sideShadowL.addColorStop(1, 'rgba(60, 88, 96, 0)');
      ctx.fillStyle = sideShadowL;
      ctx.fillRect(tubLeft, waterTop, w * 0.14, h);

      const sideShadowR = ctx.createLinearGradient(tubRight, 0, tubRight - w * 0.12, 0);
      sideShadowR.addColorStop(0, 'rgba(255, 252, 245, 0.25)');
      sideShadowR.addColorStop(0.35, 'rgba(60, 88, 96, 0.16)');
      sideShadowR.addColorStop(1, 'rgba(60, 88, 96, 0)');
      ctx.fillStyle = sideShadowR;
      ctx.fillRect(tubRight - w * 0.14, waterTop, w * 0.14, h);

      const backShadow = ctx.createLinearGradient(0, waterTop, 0, waterTop + h * 0.16);
      backShadow.addColorStop(0, 'rgba(42, 66, 74, 0.24)');
      backShadow.addColorStop(1, 'rgba(42, 66, 74, 0)');
      ctx.fillStyle = backShadow;
      ctx.fillRect(tubLeft, waterTop, w, h * 0.16);

      // Soft warm daylight reflection patch from the upper-left bathroom window
      const sunGrad = ctx.createRadialGradient(
        tubLeft + w * 0.26, waterTop + h * 0.28, 10,
        tubLeft + w * 0.30, waterTop + h * 0.36, w * 0.45
      );
      sunGrad.addColorStop(0, `rgba(255, 252, 236, ${lerp(0.28, 0.34, s)})`);
      sunGrad.addColorStop(0.55, `rgba(255, 246, 214, ${lerp(0.11, 0.15, s)})`);
      sunGrad.addColorStop(1, 'rgba(255, 246, 214, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(tubLeft, waterTop, w, h);

      // Animated sunlit underwater caustics
      this.updateCausticTexture();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.72;
      ctx.drawImage(this.causticCanvas, tubLeft, waterTop, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      // Steeping amber tea infusion plumes swirling gently in the water
      for (let i = 0; i < this.plumes.length; i++) {
        const p = this.plumes[i];
        const lifeT = p.age / p.maxAge;
        const fade = Math.sin(lifeT * Math.PI);
        const a = p.alpha * fade;
        if (a <= 0.005) continue;
        const g = ctx.createRadialGradient(p.x, p.y, p.r * 0.1, p.x, p.y, p.r);
        g.addColorStop(0, `rgba(196, 134, 34, ${a})`);
        g.addColorStop(0.55, `rgba(218, 162, 54, ${a * 0.55})`);
        g.addColorStop(1, 'rgba(218, 162, 54, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r, p.r * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle glossy meniscus line along back edge of water
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = tubLeft + 10; x <= tubRight - 10; x += 18) {
        const y = waterTop + 2 + Math.sin(x * 0.025 + this.time * 2.1) * 1.4;
        if (x === tubLeft + 10) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.restore();
    }

    drawWaterSurfaceOverlays(ctx, layout) {
      const { tubLeft, tubRight, waterTop, waterBottom } = layout;
      const w = tubRight - tubLeft;
      const h = waterBottom - waterTop;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(tubLeft, waterTop, w, h + 12, [18, 18, 8, 8]);
      ctx.clip();

      // Surface ripples (3D perspective ellipses)
      for (let i = 0; i < this.ripples.length; i++) {
        const r = this.ripples[i];
        const t = r.r / r.maxR;
        const fade = (1 - t) * (1 - t);
        const a = r.alpha * fade;
        if (a <= 0.01) continue;

        const rx = r.r;
        const ry = r.r * 0.46;

        // Subtle shadow trough just inside the bright crest
        ctx.strokeStyle = `rgba(38, 68, 78, ${a * 0.25})`;
        ctx.lineWidth = r.lineWidth;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y + 1.5, Math.max(1, rx - 2), Math.max(1, ry - 1), 0, 0, Math.PI * 2);
        ctx.stroke();

        // Bright specular water crest
        ctx.strokeStyle = r.tint
          ? `rgba(${r.tint[0]},${r.tint[1]},${r.tint[2]},${a * 0.95})`
          : `rgba(255, 254, 248, ${a * 0.88})`;
        ctx.lineWidth = r.lineWidth * (1 - t * 0.4);
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Silvery rising air bubbles
      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];
        const fade = clamp(1 - b.age / b.maxAge, 0, 1);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.28 * fade})`;
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.75 * fade})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Specular glint dot
        ctx.fillStyle = `rgba(255, 255, 255, ${0.95 * fade})`;
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.32, Math.max(0.7, b.r * 0.28), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawDropletsAndSteam(ctx) {
      // Falling water droplets (showerhead & bucket)
      ctx.save();
      for (let i = 0; i < this.droplets.length; i++) {
        const d = this.droplets[i];
        const tailX = d.x - d.vx * 0.028;
        const tailY = d.y - d.vy * 0.028;
        const grad = ctx.createLinearGradient(tailX, tailY, d.x, d.y);
        grad.addColorStop(0, 'rgba(235, 248, 255, 0.08)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = d.r * 1.45;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
      }

      // Tiny splash crown drops
      for (let i = 0; i < this.splashes.length; i++) {
        const s = this.splashes[i];
        const fade = clamp(1 - s.age / s.maxAge, 0, 1);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * fade})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft warm steam wisps drifting upward from bath
      const steamOpacity = lerp(0.055, 0.135, clamp(this.warmth, 0, 1));
      for (let i = 0; i < this.steam.length; i++) {
        const st = this.steam[i];
        const env = Math.sin(clamp(st.life, 0, 1) * Math.PI);
        const a = steamOpacity * env;
        if (a <= 0.004) continue;
        const g = ctx.createRadialGradient(st.x, st.y, 4, st.x, st.y, st.r);
        g.addColorStop(0, `rgba(255, 252, 246, ${a})`);
        g.addColorStop(0.55, `rgba(255, 250, 242, ${a * 0.45})`);
        g.addColorStop(1, 'rgba(255, 250, 242, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(st.x, st.y, st.r * 1.25, st.r * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Occasional translucent iridescent soap bubbles (if child tapped soap bar)
      for (let i = 0; i < this.soapBubbles.length; i++) {
        const sb = this.soapBubbles[i];
        const fade = clamp(1 - sb.age / sb.maxAge, 0, 1);
        const grad = ctx.createRadialGradient(
          sb.x - sb.r * 0.25, sb.y - sb.r * 0.25, sb.r * 0.1,
          sb.x, sb.y, sb.r
        );
        grad.addColorStop(0, `rgba(255, 255, 255, ${0.42 * fade})`);
        grad.addColorStop(0.65, `rgba(215, 242, 255, ${0.14 * fade})`);
        grad.addColorStop(0.88, `rgba(255, 215, 240, ${0.34 * fade})`);
        grad.addColorStop(1, `rgba(200, 245, 235, ${0.55 * fade})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sb.x, sb.y, sb.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(255, 255, 255, ${0.65 * fade})`;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 255, 255, ${0.9 * fade})`;
        ctx.beginPath();
        ctx.ellipse(sb.x - sb.r * 0.34, sb.y - sb.r * 0.34, sb.r * 0.22, sb.r * 0.12, -0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  window.WaterSystem = WaterSystem;
})();
