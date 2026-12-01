(function () {
  'use strict';

  class FluffSystem {
    constructor() {
      this.w = 1200;
      this.h = 800;
      this.particles = [];
      this.maxParticles = 760;

      // Transient aerodynamic wind impulses from multi-touch drags & taps
      this.windSources = [];
      // Subtle translucent wind-trail ribbons so finger breezes feel tangible
      this.windTrails = [];

      // Surface accumulation drifts (soft pillowy white snowdrifts of settled fluff!)
      this.drifts = [];

      // Pre-rendered botanical pappus fluff sprites (regular & sunlit golden glow)
      this.sprites = {
        normal: [],
        sunlit: [],
        cluster: [],
        clusterSun: []
      };
      this._buildSprites();
    }

    _buildSprites() {
      // 3 delicate single botanical pappus fluff variations (tiny brown seed + silky radiating hairs)
      for (let v = 0; v < 3; v++) {
        this.sprites.normal.push(this._makeFluffSprite(44, false, v));
        this.sprites.sunlit.push(this._makeFluffSprite(44, true, v));
      }
      // 2 larger fluffy cottony fluff-clump variations for dramatic volume during & after the burst
      for (let v = 0; v < 2; v++) {
        this.sprites.cluster.push(this._makeClusterSprite(72, false, v));
        this.sprites.clusterSun.push(this._makeClusterSprite(72, true, v));
      }
    }

    _makeFluffSprite(size, sunlit, variant) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      const cx = size * 0.5;
      const cy = size * 0.52;

      // Soft translucent cottony aura
      const aura = ctx.createRadialGradient(cx, cy - 2, 1, cx, cy - 1, size * 0.44);
      if (sunlit) {
        aura.addColorStop(0, 'rgba(255, 254, 245, 0.92)');
        aura.addColorStop(0.45, 'rgba(255, 249, 226, 0.52)');
        aura.addColorStop(1, 'rgba(255, 246, 214, 0)');
      } else {
        aura.addColorStop(0, 'rgba(248, 244, 236, 0.85)');
        aura.addColorStop(0.45, 'rgba(238, 232, 220, 0.44)');
        aura.addColorStop(1, 'rgba(232, 226, 214, 0)');
      }
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy - 1, size * 0.44, 0, Math.PI * 2);
      ctx.fill();

      // Delicate radiating silky botanical pappus filaments
      const rays = 11 + variant * 2;
      ctx.strokeStyle = sunlit ? 'rgba(255, 253, 242, 0.92)' : 'rgba(245, 240, 230, 0.82)';
      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      for (let i = 0; i < rays; i++) {
        const frac = i / rays;
        const ang = frac * Math.PI * 2 + variant * 0.4;
        const len = size * (0.28 + ((i * 7 + variant * 3) % 5) * 0.036);
        const curve = ((i % 2 === 0 ? 1 : -1) * 2.4);
        ctx.beginPath();
        ctx.moveTo(cx, cy + 1);
        ctx.quadraticCurveTo(
          cx + Math.cos(ang) * len * 0.55 + curve,
          cy + Math.sin(ang) * len * 0.55,
          cx + Math.cos(ang) * len,
          cy + Math.sin(ang) * len
        );
        ctx.stroke();
      }

      // Authentic tiny warm-tan cattail seed kernel at center-bottom
      ctx.fillStyle = sunlit ? '#b08b5a' : '#8a6840';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2.5, 1.35, 2.3, 0.15, 0, Math.PI * 2);
      ctx.fill();

      return c;
    }

    _makeClusterSprite(size, sunlit, variant) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      const cx = size * 0.5;
      const cy = size * 0.5;

      // Multi-lobe billowing silky fluff cloud
      const lobes = variant === 0
        ? [[-8, -4, 16], [7, -6, 15], [10, 6, 14], [-6, 7, 15], [0, 0, 18]]
        : [[-10, 2, 15], [0, -8, 16], [10, -2, 14], [4, 9, 15], [-3, 1, 17]];

      for (const [ox, oy, rad] of lobes) {
        const g = ctx.createRadialGradient(cx + ox - 2, cy + oy - 2, 1, cx + ox, cy + oy, rad * 1.25);
        if (sunlit) {
          g.addColorStop(0, 'rgba(255, 254, 246, 0.92)');
          g.addColorStop(0.55, 'rgba(255, 248, 228, 0.62)');
          g.addColorStop(1, 'rgba(255, 244, 212, 0)');
        } else {
          g.addColorStop(0, 'rgba(249, 245, 237, 0.88)');
          g.addColorStop(0.55, 'rgba(237, 230, 218, 0.54)');
          g.addColorStop(1, 'rgba(228, 220, 206, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, rad * 1.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine wispy stray hairs around the perimeter
      ctx.strokeStyle = sunlit ? 'rgba(255, 253, 244, 0.78)' : 'rgba(242, 237, 226, 0.68)';
      ctx.lineWidth = 1.0;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + variant * 0.3;
        const r1 = size * 0.16;
        const r2 = size * (0.36 + (i % 3) * 0.045);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }
      return c;
    }

    resize(w, h, room) {
      this.w = w;
      this.h = h;
      this._initDrifts(room);
    }

    _initDrifts(room) {
      const surfaces = room.getSurfaces();
      const prevMap = new Map();
      for (const d of this.drifts) {
        prevMap.set(d.id, d.bins);
      }

      this.drifts = surfaces.map((surf) => {
        const binsCount = 26;
        const oldBins = prevMap.get(surf.id);
        const bins = oldBins && oldBins.length === binsCount
          ? oldBins.slice()
          : new Float32Array(binsCount);
        return {
          id: surf.id,
          x1: surf.x1,
          x2: surf.x2,
          y: surf.y,
          priority: surf.priority,
          bins
        };
      });
    }

    reset(room) {
      this.particles = [];
      this.windSources = [];
      this.windTrails = [];
      for (const d of this.drifts) {
        d.bins.fill(0);
      }
      if (room && this.drifts.length === 0) {
        this._initDrifts(room);
      }
    }

    // Add aerodynamic wind impulse from finger drag or tap
    addWind(x, y, vx, vy, radius = 145, life = 0.28) {
      this.windSources.push({ x, y, vx, vy, radius, life, maxLife: life });
      if (this.windSources.length > 40) {
        this.windSources.shift();
      }

      // Scoop settled fluff right off the snowdrifts when dragging/tapping across them!
      this._scoopDrifts(x, y, vx, vy, radius * 0.72);
    }

    // Visual translucent breeze ribbon from finger drag
    addWindTrail(x1, y1, x2, y2) {
      this.windTrails.push({ x1, y1, x2, y2, life: 0.34, maxLife: 0.34 });
      if (this.windTrails.length > 60) {
        this.windTrails.shift();
      }
    }

    // Radial puff when tapping open air (lifts nearby fluff & drifts!)
    addTapPuff(x, y) {
      const puffRadius = 175;
      for (const p of this.particles) {
        const dx = p.x - x;
        const dy = p.y - y;
        const d = Math.hypot(dx, dy);
        if (d < puffRadius && d > 1) {
          const force = (1 - d / puffRadius) * 260;
          p.vx += (dx / d) * force;
          p.vy += (dy / d) * force - 85 * (1 - d / puffRadius);
          p.spin += (Math.random() - 0.5) * 6;
        }
      }
      this.addWind(x, y, 0, -140, puffRadius, 0.25);
      this._scoopDrifts(x, y, 0, -180, puffRadius * 0.78);
    }

    _scoopDrifts(x, y, vx, vy, radius) {
      for (const d of this.drifts) {
        if (Math.abs(y - d.y) > radius * 0.85) continue;
        if (x < d.x1 - radius || x > d.x2 + radius) continue;
        const span = d.x2 - d.x1;
        const n = d.bins.length;
        for (let i = 0; i < n; i++) {
          const bx = d.x1 + ((i + 0.5) / n) * span;
          const dist = Math.hypot(bx - x, d.y - y);
          if (dist < radius && d.bins[i] > 2.2) {
            const scoop = Math.min(d.bins[i] * 0.45, (1 - dist / radius) * 7.5);
            d.bins[i] = Math.max(0, d.bins[i] - scoop);
            if (scoop > 1.2 && Math.random() < 0.75) {
              this._pushParticle({
                x: bx + (Math.random() - 0.5) * 14,
                y: d.y - Math.random() * (d.bins[i] + 6),
                vx: vx * 0.7 + (Math.random() - 0.5) * 120,
                vy: Math.min(-45, vy * 0.6 - 70 - Math.random() * 90),
                isCluster: Math.random() < 0.28,
                scale: 0.7 + Math.random() * 0.7
              });
            }
          }
        }
      }
    }

    // Evaluate combined wind velocity at any room coordinate (x, y)
    windAt(x, y) {
      let vx = 0;
      let vy = 0;
      for (const s of this.windSources) {
        const dx = x - s.x;
        const dy = y - s.y;
        const distSq = dx * dx + dy * dy;
        const rSq = s.radius * s.radius;
        if (distSq < rSq) {
          const falloff = (1 - Math.sqrt(distSq) / s.radius) * (s.life / s.maxLife);
          vx += s.vx * falloff;
          vy += s.vy * falloff;
        }
      }
      return { vx, vy };
    }

    // Small puff of fluff when poking/rubbing cattails
    spawnBurst(x, y, count, baseVx = 0, baseVy = -40, includeClusters = false) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * 140;
        this._pushParticle({
          x: x + (Math.random() - 0.5) * 18,
          y: y + (Math.random() - 0.5) * 18,
          vx: baseVx + Math.cos(ang) * spd,
          vy: baseVy + Math.sin(ang) * spd * 0.85,
          isCluster: includeClusters && Math.random() < 0.22,
          scale: 0.62 + Math.random() * 0.72
        });
      }
    }

    // Huge pressurized helical fountain eruption during THE BIG BURST!
    spawnFountain(x, y, count, spreadBiasX = 0) {
      for (let i = 0; i < count; i++) {
        // Real cattail elastic decompression shoots fast outward in all directions,
        // slightly biased upward & wide across the whole kids' room, then high air-drag brakes it softly!
        const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.55;
        const spd = 160 + Math.random() * 520;
        const isCluster = Math.random() < 0.24;
        this._pushParticle({
          x: x + (Math.random() - 0.5) * 26,
          y: y + (Math.random() - 0.5) * 22,
          vx: Math.cos(ang) * spd + spreadBiasX + (Math.random() - 0.5) * 210,
          vy: Math.sin(ang) * spd - 90 - Math.random() * 160,
          isCluster,
          scale: isCluster ? 0.78 + Math.random() * 0.82 : 0.65 + Math.random() * 0.85
        });
      }
    }

    _pushParticle(opts) {
      if (this.particles.length >= this.maxParticles) {
        // Recycle oldest settled/low particle to keep memory & 60fps rock-steady
        this.particles.shift();
      }
      this.particles.push({
        x: opts.x,
        y: opts.y,
        vx: opts.vx,
        vy: opts.vy,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 3.2,
        scale: opts.scale || 1,
        isCluster: !!opts.isCluster,
        variant: Math.floor(Math.random() * (opts.isCluster ? 2 : 3)),
        phase: Math.random() * Math.PI * 2,
        buoyancy: 0.7 + Math.random() * 0.6,
        alpha: 0.15, // fades in quickly for silky feel
        age: 0
      });
    }

    // Total accumulated fluff mound depth (useful for checking before/after contrast)
    getTotalDriftVolume() {
      let sum = 0;
      for (const d of this.drifts) {
        for (let i = 0; i < d.bins.length; i++) sum += d.bins[i];
      }
      return sum;
    }

    update(dt, time, room) {
      // Decay wind sources & trails
      for (let i = this.windSources.length - 1; i >= 0; i--) {
        this.windSources[i].life -= dt;
        if (this.windSources[i].life <= 0) this.windSources.splice(i, 1);
      }
      for (let i = this.windTrails.length - 1; i >= 0; i--) {
        this.windTrails[i].life -= dt;
        if (this.windTrails[i].life <= 0) this.windTrails.splice(i, 1);
      }

      const w = this.w;
      const h = this.h;

      // Update airborne silky fluffs with real ultra-light high-drag aerodynamics!
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.age += dt;
        p.phase += dt * (1.8 + p.buoyancy);
        p.alpha = Math.min(1, p.alpha + dt * 5.5);

        // 1. Air drag (silky seed fluff decelerates rapidly from burst speed into lazy floating!)
        const drag = Math.exp(-(p.isCluster ? 2.5 : 3.2) * dt);
        p.vx *= drag;
        p.vy *= drag;

        // 2. Very gentle gravity + sunlit thermal updraft + natural room convection swirl
        const sun = room.sunbeamIntensity(p.x, p.y);
        const thermalUp = sun * 18 * p.buoyancy;
        const terminalDown = (p.isCluster ? 25 : 16) / p.buoyancy;
        const flutterX = Math.sin(p.phase * 1.3 + p.y * 0.015) * 24;
        const flutterY = Math.cos(p.phase * 0.9 + p.x * 0.012) * 10;

        // Subtle draft from open left window gently circulates fluff across the room
        const windowDraft = p.x < w * 0.45 ? 10 : -4;

        p.vx += (flutterX + windowDraft) * dt * 1.8;
        p.vy += (terminalDown - thermalUp + flutterY) * dt * 1.8;

        // 3. Player multi-touch wind forces
        const mw = this.windAt(p.x, p.y);
        if (mw.vx !== 0 || mw.vy !== 0) {
          p.vx += mw.vx * dt * 6.5;
          p.vy += mw.vy * dt * 6.5;
          p.spin += (mw.vx * 0.012 - p.spin) * dt * 3;
        }

        // Integrate position & gentle tumble rotation
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += (p.spin + p.vx * 0.008) * dt;
        p.spin *= Math.exp(-1.5 * dt);

        // Soft room wall & ceiling bounce
        if (p.x < 12) {
          p.x = 12;
          p.vx = Math.abs(p.vx) * 0.45 + 14;
        } else if (p.x > w - 12) {
          p.x = w - 12;
          p.vx = -Math.abs(p.vx) * 0.45 - 14;
        }
        if (p.y < 14) {
          p.y = 14;
          p.vy = Math.abs(p.vy) * 0.35 + 10;
        }

        // Settle onto surfaces (desk, windowsill, floor) into lush soft snowdrifts!
        // Keep ~280+ lighter fluffs buoyantly drifting in warm sunlit convection currents so the room stays alive!
        if (p.vy > 2 && p.age > 1.5) {
          let settled = false;
          const keepAirborneFactor = this.particles.length > 300 ? 1.0 : this.particles.length > 220 ? 0.25 : 0.04;
          for (const d of this.drifts) {
            if (p.x >= d.x1 && p.x <= d.x2 && p.y >= d.y - 6 && p.y <= d.y + 14) {
              const binIdx = Math.max(
                0,
                Math.min(d.bins.length - 1, Math.floor(((p.x - d.x1) / (d.x2 - d.x1)) * d.bins.length))
              );
              const maxDepth = d.id === 'desk' ? 42 : d.id === 'sill' ? 28 : 48;
              // Prefer settling when drift isn't already huge, otherwise bounce softly back into air
              const settleChance = d.bins[binIdx] < maxDepth ? 0.58 * d.priority * keepAirborneFactor : 0.02;
              if (Math.random() < settleChance) {
                const add = p.isCluster ? 5.6 : 2.9;
                d.bins[binIdx] = Math.min(maxDepth, d.bins[binIdx] + add);
                // Smooth neighboring bins for soft natural pillowy snowdrift shape
                if (binIdx > 0) d.bins[binIdx - 1] = Math.min(maxDepth, d.bins[binIdx - 1] + add * 0.5);
                if (binIdx < d.bins.length - 1) d.bins[binIdx + 1] = Math.min(maxDepth, d.bins[binIdx + 1] + add * 0.5);
                this.particles.splice(i, 1);
                settled = true;
                break;
              } else {
                // Soft airy rebound off the fluffy pile into the sunlit thermal!
                p.y = d.y - 7;
                p.vy = -26 - Math.random() * 34;
                p.vx += (Math.random() - 0.5) * 48;
              }
            }
          }
          if (settled) continue;
        }

        // Bottom safety bound
        if (p.y > h - 10) {
          p.y = h - 10;
          p.vy = -18 - Math.random() * 25;
        }
      }

      // Gentle ambient relaxation of drift peaks so mounds look pillowy, never spiky
      for (const d of this.drifts) {
        const b = d.bins;
        for (let i = 1; i < b.length - 1; i++) {
          const avg = (b[i - 1] + b[i] * 4 + b[i + 1]) / 6;
          b[i] += (avg - b[i]) * Math.min(1, dt * 1.2);
        }
      }
    }

    // Draw accumulated soft silky fluff drifts on desk, sill, and floor
    drawDrifts(ctx, room) {
      ctx.save();
      for (const d of this.drifts) {
        let maxH = 0;
        for (let i = 0; i < d.bins.length; i++) {
          if (d.bins[i] > maxH) maxH = d.bins[i];
        }
        if (maxH < 1.0) continue;

        const n = d.bins.length;
        const span = d.x2 - d.x1;

        // 1. Soft translucent pillowy mound silhouette
        const grad = ctx.createLinearGradient(0, d.y - maxH - 6, 0, d.y + 4);
        grad.addColorStop(0, 'rgba(255, 253, 245, 0.95)');
        grad.addColorStop(0.58, 'rgba(247, 240, 226, 0.88)');
        grad.addColorStop(1, 'rgba(226, 214, 194, 0.72)');
        ctx.fillStyle = grad;

        ctx.beginPath();
        ctx.moveTo(d.x1, d.y + 2);
        for (let i = 0; i < n; i++) {
          const bx = d.x1 + ((i + 0.5) / n) * span;
          const by = d.y - d.bins[i];
          if (i === 0) {
            ctx.lineTo(bx, by);
          } else {
            const prevX = d.x1 + ((i - 0.5) / n) * span;
            const prevY = d.y - d.bins[i - 1];
            const midX = (prevX + bx) * 0.5;
            const midY = (prevY + by) * 0.5;
            ctx.quadraticCurveTo(prevX, prevY, midX, midY);
          }
        }
        ctx.lineTo(d.x2, d.y + 2);
        ctx.closePath();
        ctx.fill();

        // 2. Soft fuzzy cotton tufts along the crest so it looks fibrous like real cattail fluff, not flat snow!
        for (let i = 0; i < n; i++) {
          const hVal = d.bins[i];
          if (hVal < 2.2) continue;
          const bx = d.x1 + ((i + 0.5) / n) * span;
          const by = d.y - hVal * 0.88;
          const sun = room.sunbeamIntensity(bx, by);
          const puffR = 7 + hVal * 0.34;
          ctx.fillStyle = sun > 0.3
            ? 'rgba(255, 254, 246, 0.72)'
            : 'rgba(245, 239, 228, 0.62)';
          ctx.beginPath();
          ctx.arc(bx, by, puffR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Draw airborne botanical fluffs & subtle finger wind ribbons
    drawParticles(ctx, room) {
      // 1. Subtle shimmering air-current ribbons from finger drag
      if (this.windTrails.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        for (const tr of this.windTrails) {
          const a = (tr.life / tr.maxLife) * 0.24;
          ctx.strokeStyle = `rgba(255, 252, 240, ${a.toFixed(3)})`;
          ctx.lineWidth = 3.5 * (tr.life / tr.maxLife);
          ctx.beginPath();
          ctx.moveTo(tr.x1, tr.y1);
          ctx.lineTo(tr.x2, tr.y2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Airborne silky fluffs (using fast pre-rendered high-detail sprites!)
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const sun = room.sunbeamIntensity(p.x, p.y);
        const useSun = sun > 0.28;

        const img = p.isCluster
          ? (useSun ? this.sprites.clusterSun[p.variant] : this.sprites.cluster[p.variant])
          : (useSun ? this.sprites.sunlit[p.variant] : this.sprites.normal[p.variant]);

        const drawSize = (p.isCluster ? 52 : 28) * p.scale;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.globalAlpha = p.alpha * (useSun ? 0.96 : 0.88);
        ctx.drawImage(img, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
        ctx.restore();
      }
    }
  }

  window.G07Fluff = FluffSystem;
})();
