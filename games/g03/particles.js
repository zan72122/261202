window.GardenGame = window.GardenGame || {};

(function (G) {
  'use strict';

  class ParticleSystem {
    constructor() {
      this.droplets = [];
      this.ripples = [];
      this.wetPatches = [];
      this.dewSparkles = [];
      this.sunMotes = [];
    }

    initSunMotes(W, H) {
      this.sunMotes = [];
      for (let i = 0; i < 24; i++) {
        this.sunMotes.push({
          x: Math.random() * W,
          y: Math.random() * H * 0.85,
          r: 1.2 + Math.random() * 2.2,
          vx: 6 + Math.random() * 10,
          vy: -2 + Math.random() * 4,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.16 + Math.random() * 0.24,
        });
      }
    }

    reset() {
      this.droplets = [];
      this.ripples = [];
      this.wetPatches = [];
      this.dewSparkles = [];
    }

    /**
     * Sprinkle realistic water droplets falling onto a tapped spot.
     */
    spawnWaterSprinkle(x, y, scale, count = 14, fromSpout = false) {
      for (let i = 0; i < count; i++) {
        const spreadX = fromSpout ? (-25 - Math.random() * 55) * scale : (Math.random() - 0.5) * 64 * scale;
        const startX = fromSpout ? x + (Math.random() - 0.5) * 14 * scale : x + (Math.random() - 0.5) * 44 * scale;
        const startY = fromSpout ? y + (Math.random() - 0.5) * 12 * scale : y - (28 + Math.random() * 48) * scale;
        this.droplets.push({
          x: startX,
          y: startY,
          vx: spreadX * (fromSpout ? 1.8 : 0.7),
          vy: fromSpout ? (20 + Math.random() * 65) * scale : (-50 + Math.random() * 75) * scale,
          r: (2.3 + Math.random() * 2.2) * scale,
          targetY: y + (Math.random() * 95 + 10) * scale,
          life: 1.0,
          bounced: false,
        });
      }
    }

    /**
     * Spawn sparkling morning dew mist when a morning glory flower pops open or is tapped.
     */
    spawnDewBurst(x, y, scale, count = 6, tint = 'rgba(255, 255, 255, 0.9)') {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (26 + Math.random() * 62) * scale;
        this.dewSparkles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 24 * scale,
          r: (1.6 + Math.random() * 2.3) * scale,
          life: 1.0,
          maxLife: 0.55 + Math.random() * 0.4,
          tint,
        });
      }
    }

    /**
     * Soft earth/grass puff when placing an object down.
     */
    spawnLandPuff(x, y, scale) {
      for (let i = 0; i < 8; i++) {
        const a = Math.PI + (Math.random() - 0.5) * Math.PI * 0.95;
        const sp = (24 + Math.random() * 44) * scale;
        this.dewSparkles.push({
          x: x + (Math.random() - 0.5) * 32 * scale,
          y: y - 2 * scale,
          vx: Math.cos(a) * sp,
          vy: -Math.abs(Math.sin(a) * sp) * 0.45 - 8 * scale,
          r: (2.5 + Math.random() * 3.5) * scale,
          life: 1.0,
          maxLife: 0.42 + Math.random() * 0.25,
          tint: 'rgba(218, 202, 168, 0.55)',
        });
      }
    }

    addWetPatch(x, y, scale) {
      // Cap patches for clean performance
      if (this.wetPatches.length > 36) this.wetPatches.shift();
      this.wetPatches.push({
        x,
        y,
        rx: (16 + Math.random() * 14) * scale,
        ry: (5 + Math.random() * 4) * scale,
        alpha: 0.26,
      });
    }

    update(dt, W, H, groundMinY, scale, audio) {
      const gravity = 560 * scale;

      // Water droplets
      for (let i = this.droplets.length - 1; i >= 0; i--) {
        const d = this.droplets[i];
        d.vy += gravity * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        const floorY = Math.max(groundMinY, Math.min(H - 12 * scale, d.targetY));
        if (d.y >= floorY) {
          if (!d.bounced && Math.random() < 0.45) {
            d.bounced = true;
            d.y = floorY;
            d.vy = -d.vy * 0.28;
            d.vx *= 0.65;
            d.r *= 0.65;
            this.ripples.push({
              x: d.x,
              y: floorY,
              r: 2 * scale,
              maxR: (14 + Math.random() * 10) * scale,
              alpha: 0.48,
            });
            if (Math.random() < 0.35) {
              this.addWetPatch(d.x, floorY, scale);
            }
          } else {
            this.droplets.splice(i, 1);
          }
        }
      }

      // Splash ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += 34 * scale * dt;
        rp.alpha -= dt * 1.15;
        if (rp.alpha <= 0 || rp.r >= rp.maxR) {
          this.ripples.splice(i, 1);
        }
      }

      // Wet darkened soil patches dry gently in the sun
      for (let i = this.wetPatches.length - 1; i >= 0; i--) {
        const wp = this.wetPatches[i];
        wp.alpha -= dt * 0.015;
        if (wp.alpha <= 0.005) {
          this.wetPatches.splice(i, 1);
        }
      }

      // Dew sparkles & dust puffs
      for (let i = this.dewSparkles.length - 1; i >= 0; i--) {
        const s = this.dewSparkles[i];
        s.vy += 120 * scale * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.exp(-dt * 2.5);
        s.life -= dt / s.maxLife;
        if (s.life <= 0) {
          this.dewSparkles.splice(i, 1);
        }
      }

      // Sunlit floating garden motes
      for (let i = 0; i < this.sunMotes.length; i++) {
        const m = this.sunMotes[i];
        m.phase += dt * 1.2;
        m.x += (m.vx + Math.sin(m.phase) * 5) * dt;
        m.y += (m.vy + Math.cos(m.phase * 0.8) * 4) * dt;
        if (m.x > W + 10) m.x = -10;
        if (m.y < -10) m.y = H * 0.85;
        if (m.y > H * 0.9) m.y = 10;
      }
    }

    drawGroundEffects(ctx) {
      // Wet darkened soil patches
      for (let i = 0; i < this.wetPatches.length; i++) {
        const wp = this.wetPatches[i];
        ctx.save();
        ctx.fillStyle = `rgba(48, 34, 18, ${wp.alpha})`;
        ctx.beginPath();
        ctx.ellipse(wp.x, wp.y, wp.rx, wp.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Tiny water splash rings
      for (let i = 0; i < this.ripples.length; i++) {
        const rp = this.ripples[i];
        ctx.save();
        ctx.strokeStyle = `rgba(235, 248, 255, ${rp.alpha})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawForegroundEffects(ctx) {
      // Drifting sunlit motes
      for (let i = 0; i < this.sunMotes.length; i++) {
        const m = this.sunMotes[i];
        const pulse = 0.65 + 0.35 * Math.sin(m.phase * 1.7);
        ctx.fillStyle = `rgba(255, 250, 224, ${m.alpha * pulse})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Realistic translucent teardrop water droplets
      for (let i = 0; i < this.droplets.length; i++) {
        const d = this.droplets[i];
        const ang = Math.atan2(d.vy, d.vx);
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(ang - Math.PI * 0.5);
        ctx.beginPath();
        ctx.moveTo(0, -d.r * 2.1);
        ctx.quadraticCurveTo(d.r * 1.15, 0, 0, d.r);
        ctx.quadraticCurveTo(-d.r * 1.15, 0, 0, -d.r * 2.1);
        ctx.fillStyle = 'rgba(210, 240, 255, 0.78)';
        ctx.fill();
        // Specular droplet glint
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.arc(-d.r * 0.28, 0, d.r * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Morning dew sparkles
      for (let i = 0; i < this.dewSparkles.length; i++) {
        const s = this.dewSparkles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (0.4 + 0.6 * s.life), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  G.ParticleSystem = ParticleSystem;
})(window.GardenGame);
