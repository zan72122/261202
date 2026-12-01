// Hi-DPI Park Sandbox Wooden Frame, Faucet, Tipping Enamel Bucket, Floating Leaves, Pebbles & Particles
(function (global) {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createFineGrainOverlay(w = 512, h = 512) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const rand = mulberry32(99103);
    for (let i = 0; i < 14000; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const bright = rand() > 0.5;
      ctx.fillStyle = bright ? 'rgba(255,250,238,0.14)' : 'rgba(92,68,42,0.12)';
      ctx.fillRect(x, y, 1.4, 1.4);
    }
    return c;
  }

  function createWoodFrameTexture(w = 512, h = 64) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const rand = mulberry32(7731);

    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#c8a374');
    g.addColorStop(0.45, '#b48b5c');
    g.addColorStop(1, '#926c42');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 2) {
      ctx.strokeStyle = rand() > 0.4
        ? `rgba(82, 52, 24, ${0.06 + rand() * 0.12})`
        : `rgba(248, 224, 186, ${0.05 + rand() * 0.08})`;
      ctx.lineWidth = 0.8 + rand() * 1.4;
      ctx.beginPath();
      const amp = 1.2 + rand() * 2.2;
      const ph = rand() * Math.PI * 2;
      for (let x = 0; x <= w; x += 16) {
        const wy = y + Math.sin(x * 0.018 + ph) * amp;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    return c;
  }

  class SandboxProps {
    constructor(sandboxRect) {
      this.rect = sandboxRect; // { x, y, w, h }
      this.rand = mulberry32(20260503);
      this.time = 0;

      this.grainTex = createFineGrainOverlay(384, 384);
      this.woodTex = createWoodFrameTexture(512, 64);

      // Faucet & Tipping Enamel Water Bucket anchor (upper-left corner of sandbox)
      this.bucket = {
        x: sandboxRect.x + 88,
        y: sandboxRect.y + 74,
        fill: 0.14,       // 0..1 visible water inside bucket
        tipAngle: 0,      // 0 upright .. 1.22 fully tipped pouring!
        pourStrength: 0,  // 0..1 arched waterfall stream intensity
        wobble: 0,
      };

      // 15 Smooth rounded park river pebbles resting in the sand (turn glossy when wet!)
      this.pebbles = [];
      for (let i = 0; i < 15; i++) {
        const px = sandboxRect.x + 150 + this.rand() * (sandboxRect.w - 220);
        const py = sandboxRect.y + 110 + this.rand() * (sandboxRect.h - 180);
        const shade = Math.floor(110 + this.rand() * 80);
        const warm = Math.floor((this.rand() - 0.3) * 28);
        this.pebbles.push({
          x: px,
          y: py,
          rx: 7 + this.rand() * 8.5,
          ry: 5.5 + this.rand() * 6.5,
          rot: this.rand() * Math.PI * 2,
          color: `rgb(${clamp(shade + warm, 70, 210)}, ${clamp(shade + warm * 0.5, 68, 200)}, ${clamp(shade - warm * 0.3, 66, 195)})`,
          wet: 0,
        });
      }

      // 24 Real fallen park leaves & flower petals (sail rapidly when water reaches them!)
      this.leaves = [];
      const types = ['zelkova', 'ginkgo', 'petal', 'zelkova', 'petal', 'ginkgo'];
      for (let i = 0; i < 24; i++) {
        const t = types[i % types.length];
        // Scatter naturally across the sandbox, with a nice cluster along the upper-mid valley so they immediately launch!
        const alongValley = i < 12;
        let lx, ly;
        if (alongValley) {
          const u = 0.12 + (i / 12) * 0.68;
          lx = sandboxRect.x + u * sandboxRect.w + (this.rand() - 0.5) * 140;
          ly = sandboxRect.y + (0.16 + u * 0.58 + Math.sin(u * Math.PI * 1.8) * 0.08) * sandboxRect.h + (this.rand() - 0.5) * 130;
        } else {
          lx = sandboxRect.x + 120 + this.rand() * (sandboxRect.w - 200);
          ly = sandboxRect.y + 100 + this.rand() * (sandboxRect.h - 180);
        }
        this.leaves.push({
          type: t,
          x: clamp(lx, sandboxRect.x + 70, sandboxRect.x + sandboxRect.w - 60),
          y: clamp(ly, sandboxRect.y + 70, sandboxRect.y + sandboxRect.h - 60),
          vx: 0,
          vy: 0,
          rot: this.rand() * Math.PI * 2,
          angVel: 0,
          scale: 0.85 + this.rand() * 0.42,
          floating: false,
          bobPhase: this.rand() * Math.PI * 2,
        });
      }

      // Dynamic splash droplets & kicked sand flecks
      this.particles = [];
    }

    spawnSandFlecks(x, y, vx, vy, count = 4) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          kind: 'sand',
          x: x + (Math.random() - 0.5) * 20,
          y: y + (Math.random() - 0.5) * 20,
          vx: vx * 0.25 + (Math.random() - 0.5) * 120,
          vy: vy * 0.25 + (Math.random() - 0.5) * 120 - 30,
          r: 1.8 + Math.random() * 2.4,
          life: 0,
          maxLife: 0.26 + Math.random() * 0.22,
        });
      }
      if (this.particles.length > 140) this.particles.splice(0, this.particles.length - 140);
    }

    spawnWaterDrops(x, y, vx, vy, count = 6) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          kind: 'water',
          x: x + (Math.random() - 0.5) * 22,
          y: y + (Math.random() - 0.5) * 22,
          vx: vx * 0.3 + (Math.random() - 0.5) * 180,
          vy: vy * 0.3 + (Math.random() - 0.5) * 180 - 45,
          r: 2.4 + Math.random() * 4.0,
          life: 0,
          maxLife: 0.34 + Math.random() * 0.28,
        });
      }
      if (this.particles.length > 140) this.particles.splice(0, this.particles.length - 140);
    }

    pushLeavesNear(stageX, stageY, dvx, dvy, radius = 65) {
      for (let i = 0; i < this.leaves.length; i++) {
        const lf = this.leaves[i];
        const d = Math.hypot(lf.x - stageX, lf.y - stageY);
        if (d < radius) {
          const w = 1 - d / radius;
          lf.vx += dvx * 0.45 * w + (Math.random() - 0.5) * 40 * w;
          lf.vy += dvy * 0.45 * w + (Math.random() - 0.5) * 40 * w;
          lf.angVel += (Math.random() - 0.5) * 5.5 * w;
        }
      }
    }

    update(dt, sim, stageToGrid) {
      this.time += dt;
      const r = this.rect;

      // Update pebble wetness from real water simulation
      for (let i = 0; i < this.pebbles.length; i++) {
        const pb = this.pebbles[i];
        const g = stageToGrid(pb.x, pb.y);
        const s = sim.sampleWaterAt(g.x, g.y);
        pb.wet = s.wet;
      }

      // Advect floating leaves & flower petals genuinely along the shallow-water velocity field!
      let floatingCount = 0;
      for (let i = 0; i < this.leaves.length; i++) {
        const lf = this.leaves[i];
        const g = stageToGrid(lf.x, lf.y);
        const s = sim.sampleWaterAt(g.x, g.y);

        if (s.depth > 0.0075) {
          lf.floating = true;
          floatingCount++;
          // Convert shallow-water grid velocity to brisk joyful stage velocity!
          const flowVx = s.u * 4600;
          const flowVy = s.v * 4600;
          lf.vx += (flowVx - lf.vx) * Math.min(1, dt * 6.5);
          lf.vy += (flowVy - lf.vy) * Math.min(1, dt * 6.5);

          // Sample slight curl around leaf for natural spinning down rapids!
          const sR = sim.sampleWaterAt(g.x + 2, g.y);
          const sB = sim.sampleWaterAt(g.x, g.y + 2);
          const curl = ((sR.v - s.v) - (sB.u - s.u)) * 120;
          lf.angVel += (curl - lf.angVel * 2.2) * dt;
        } else {
          lf.floating = false;
          lf.vx *= Math.pow(0.015, dt);
          lf.vy *= Math.pow(0.015, dt);
          lf.angVel *= Math.pow(0.02, dt);
        }

        lf.x += lf.vx * dt;
        lf.y += lf.vy * dt;
        lf.rot += lf.angVel * dt;

        // Soft bounce off wooden sandbox walls so leaves never get lost
        const pad = 28;
        if (lf.x < r.x + pad) { lf.x = r.x + pad; lf.vx = Math.abs(lf.vx) * 0.4; }
        if (lf.x > r.x + r.w - pad) { lf.x = r.x + r.w - pad; lf.vx = -Math.abs(lf.vx) * 0.4; }
        if (lf.y < r.y + pad) { lf.y = r.y + pad; lf.vy = Math.abs(lf.vy) * 0.4; }
        if (lf.y > r.y + r.h - pad) { lf.y = r.y + r.h - pad; lf.vy = -Math.abs(lf.vy) * 0.4; }
      }

      // Update splash & sand fleck particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.18, dt);
        p.vy = p.vy * Math.pow(0.18, dt) + 210 * dt;
      }

      // Live splash droplets while the tipped bucket is pouring its huge surge!
      if (this.bucket.pourStrength > 0.15 && Math.random() < dt * 28 * this.bucket.pourStrength) {
        this.spawnWaterDrops(
          this.bucket.x + 88 + (Math.random() - 0.5) * 38,
          this.bucket.y + 62 + (Math.random() - 0.5) * 30,
          140,
          110,
          2
        );
      }

      return floatingCount;
    }

    drawSandGrainOverlay(ctx) {
      const r = this.rect;
      ctx.save();
      ctx.globalAlpha = 0.24;
      const pat = ctx.createPattern(this.grainTex, 'repeat');
      ctx.fillStyle = pat;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.restore();
    }

    drawPebblesAndLeaves(ctx) {
      // 1) Smooth river pebbles
      ctx.save();
      for (let i = 0; i < this.pebbles.length; i++) {
        const pb = this.pebbles[i];
        ctx.save();
        ctx.translate(pb.x, pb.y);
        ctx.rotate(pb.rot);

        // Ground shadow
        ctx.fillStyle = 'rgba(65, 48, 28, 0.30)';
        ctx.beginPath();
        ctx.ellipse(2.5, 3.0, pb.rx, pb.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Smooth stone body (darkens slightly & gains crisp gloss when wet!)
        ctx.fillStyle = pb.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, pb.rx, pb.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        if (pb.wet > 0.2) {
          ctx.fillStyle = `rgba(38, 28, 18, ${pb.wet * 0.26})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, pb.rx, pb.ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Top-left sunlight specular
        ctx.fillStyle = `rgba(255, 253, 245, ${0.22 + pb.wet * 0.52})`;
        ctx.beginPath();
        ctx.ellipse(-pb.rx * 0.32, -pb.ry * 0.30, pb.rx * 0.34, pb.ry * 0.22, -0.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
      ctx.restore();

      // 2) Real fallen park leaves & flower petals
      ctx.save();
      for (let i = 0; i < this.leaves.length; i++) {
        const lf = this.leaves[i];
        const bob = lf.floating ? Math.sin(this.time * 4.5 + lf.bobPhase) * 1.4 : 0;

        ctx.save();
        ctx.translate(lf.x, lf.y + bob);

        // Subtle water ripple ring when floating & moving!
        if (lf.floating) {
          const spd = Math.hypot(lf.vx, lf.vy);
          const ripA = clamp(0.16 + spd * 0.002, 0.16, 0.45);
          ctx.strokeStyle = `rgba(245, 252, 255, ${ripA})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, 17 * lf.scale, 13 * lf.scale, lf.rot, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.rotate(lf.rot);
        ctx.scale(lf.scale, lf.scale);

        // Contact shadow (closer on dry sand, softer & deeper when floating!)
        ctx.save();
        ctx.translate(lf.floating ? 5 : 2.5, lf.floating ? 6 : 3);
        ctx.fillStyle = lf.floating ? 'rgba(35, 52, 58, 0.22)' : 'rgba(72, 54, 32, 0.26)';
        this._traceLeafShape(ctx, lf.type);
        ctx.fill();
        ctx.restore();

        // Real botanical leaf/petal shading
        if (lf.type === 'zelkova') {
          const g = ctx.createLinearGradient(-14, -8, 14, 8);
          g.addColorStop(0, '#72a846');
          g.addColorStop(0.55, '#558b32');
          g.addColorStop(1, '#3d6b24');
          ctx.fillStyle = g;
          this._traceLeafShape(ctx, 'zelkova');
          ctx.fill();
          // Central vein
          ctx.strokeStyle = 'rgba(186, 224, 130, 0.55)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(13, 0);
          ctx.stroke();
        } else if (lf.type === 'ginkgo') {
          const g = ctx.createLinearGradient(-12, -10, 14, 10);
          g.addColorStop(0, '#f5d24c');
          g.addColorStop(0.6, '#e2b22c');
          g.addColorStop(1, '#c6921c');
          ctx.fillStyle = g;
          this._traceLeafShape(ctx, 'ginkgo');
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 242, 170, 0.45)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(-11, 0);
          ctx.lineTo(8, -5);
          ctx.moveTo(-11, 0);
          ctx.lineTo(8, 5);
          ctx.stroke();
        } else {
          // Soft pink cherry / camellia flower petal
          const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, 14);
          g.addColorStop(0, '#fff4f7');
          g.addColorStop(0.55, '#fbd2de');
          g.addColorStop(1, '#ee9fb6');
          ctx.fillStyle = g;
          this._traceLeafShape(ctx, 'petal');
          ctx.fill();
        }

        ctx.restore();
      }
      ctx.restore();
    }

    _traceLeafShape(ctx, type) {
      ctx.beginPath();
      if (type === 'zelkova') {
        ctx.moveTo(-15, 0);
        ctx.quadraticCurveTo(-2, -10.5, 15, 0);
        ctx.quadraticCurveTo(-2, 10.5, -15, 0);
      } else if (type === 'ginkgo') {
        ctx.moveTo(-12, 0);
        ctx.quadraticCurveTo(-2, -12, 11, -9);
        ctx.quadraticCurveTo(14, -2, 8, 0);
        ctx.quadraticCurveTo(14, 2, 11, 9);
        ctx.quadraticCurveTo(-2, 12, -12, 0);
      } else {
        // Cherry/camellia notched heart petal
        ctx.moveTo(-10, 0);
        ctx.bezierCurveTo(-6, -10, 8, -11, 12, -3);
        ctx.lineTo(8, 0);
        ctx.lineTo(12, 3);
        ctx.bezierCurveTo(8, 11, -6, 10, -10, 0);
      }
      ctx.closePath();
    }

    drawParticles(ctx) {
      if (this.particles.length === 0) return;
      ctx.save();
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const a = 1 - p.life / p.maxLife;
        if (p.kind === 'sand') {
          ctx.fillStyle = `rgba(218, 188, 142, ${a * 0.85})`;
        } else {
          ctx.fillStyle = `rgba(232, 248, 255, ${a * 0.88})`;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.6 + a * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawWoodenSandboxFrame(ctx, stageW, stageH) {
      const r = this.rect;
      ctx.save();

      // Inner sunlight drop shadow cast by wooden frame onto the sand (top & left beams)
      const topSh = ctx.createLinearGradient(0, r.y, 0, r.y + 22);
      topSh.addColorStop(0, 'rgba(65, 45, 22, 0.34)');
      topSh.addColorStop(1, 'rgba(65, 45, 22, 0)');
      ctx.fillStyle = topSh;
      ctx.fillRect(r.x, r.y, r.w, 22);

      const leftSh = ctx.createLinearGradient(r.x, 0, r.x + 22, 0);
      leftSh.addColorStop(0, 'rgba(65, 45, 22, 0.30)');
      leftSh.addColorStop(1, 'rgba(65, 45, 22, 0)');
      ctx.fillStyle = leftSh;
      ctx.fillRect(r.x, r.y, 22, r.h);

      const pat = ctx.createPattern(this.woodTex, 'repeat');

      // Four sturdy wooden sandbox border planks (extending slightly beyond virtual bounds for zero black bars!)
      const drawPlank = (x, y, w, h, vertical = false) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        if (vertical) {
          ctx.translate(x + w, y);
          ctx.rotate(Math.PI * 0.5);
          ctx.fillStyle = pat;
          ctx.fillRect(0, 0, h, w);
        } else {
          ctx.fillStyle = pat;
          ctx.fillRect(x, y, w, h);
        }
        // Subtle sunlit wood top bevel & shadow rim
        ctx.strokeStyle = 'rgba(255, 244, 222, 0.38)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
        ctx.restore();
      };

      drawPlank(-180, -120, stageW + 360, r.y + 120, false);
      drawPlank(-180, r.y + r.h, stageW + 360, stageH - (r.y + r.h) + 120, false);
      drawPlank(-180, r.y, r.x + 180, r.h, true);
      drawPlank(r.x + r.w, r.y, stageW - (r.x + r.w) + 180, r.h, true);

      // Clean dark seam around inner sandbox rim
      ctx.strokeStyle = 'rgba(72, 48, 22, 0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(r.x, r.y, r.w, r.h);

      // Corner brass carriage bolts for authentic park carpentry realism!
      const bolts = [
        [r.x - 24, r.y - 24],
        [r.x + r.w + 24, r.y - 24],
        [r.x - 24, r.y + r.h + 24],
        [r.x + r.w + 24, r.y + r.h + 24],
      ];
      bolts.forEach(([bx, by]) => {
        ctx.fillStyle = '#6f5c43';
        ctx.beginPath();
        ctx.arc(bx + 1.5, by + 1.5, 7, 0, Math.PI * 2);
        ctx.fill();
        const bg = ctx.createRadialGradient(bx - 2, by - 2, 1, bx, by, 7);
        bg.addColorStop(0, '#e5d4b2');
        bg.addColorStop(0.65, '#9e845c');
        bg.addColorStop(1, '#5e4b32');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    }

    // Draw the upper-left Park Metal Faucet & Tipping Enamel Water Bucket (100% real visual fill & surge!)
    drawFaucetAndBucket(ctx, faucetBoost) {
      const b = this.bucket;
      ctx.save();

      // 1) Arched pouring waterfall sheet when the full bucket tips over!!
      if (b.pourStrength > 0.04) {
        const ps = b.pourStrength;
        ctx.save();
        const sx = b.x + 36;
        const sy = b.y + 18;
        const dx = b.x + 96;
        const dy = b.y + 72;

        const wGrad = ctx.createLinearGradient(sx, sy, dx, dy);
        wGrad.addColorStop(0, `rgba(218, 246, 255, ${0.88 * ps})`);
        wGrad.addColorStop(0.45, `rgba(116, 206, 232, ${0.82 * ps})`);
        wGrad.addColorStop(1, `rgba(240, 252, 255, ${0.72 * ps})`);

        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.moveTo(sx - 10 * ps, sy - 14 * ps);
        ctx.quadraticCurveTo(sx + 48, sy - 6, dx + 24 * ps, dy);
        ctx.quadraticCurveTo(dx, dy + 22 * ps, dx - 22 * ps, dy + 6);
        ctx.quadraticCurveTo(sx + 18, sy + 24, sx - 12 * ps, sy + 16 * ps);
        ctx.closePath();
        ctx.fill();

        // Sparkling flow streaks inside pouring sheet
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.72 * ps})`;
        ctx.lineWidth = 2.4;
        for (let k = -1; k <= 1; k++) {
          const off = k * 8 * ps;
          const wave = Math.sin(this.time * 22 + k * 2) * 3;
          ctx.beginPath();
          ctx.moveTo(sx + off, sy + off * 0.5);
          ctx.quadraticCurveTo(sx + 38 + wave, sy + 12 + off, dx + off * 1.4, dy + off * 0.6);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2) Enamel Park Water Bucket (cream enamel with navy-blue rolled rim, visibly filling with water!)
      ctx.save();
      const wob = b.wobble * Math.sin(this.time * 13.5);
      // Ground shadow under bucket
      ctx.fillStyle = 'rgba(58, 40, 20, 0.34)';
      ctx.beginPath();
      ctx.ellipse(b.x + 10 + b.tipAngle * 14, b.y + 22, 54, 42, 0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(b.x, b.y);
      ctx.rotate(b.tipAngle + wob);

      // Outer enamel body (seen from steep top-down angle!)
      const bodyG = ctx.createRadialGradient(-14, -14, 8, 0, 0, 56);
      bodyG.addColorStop(0, '#f7f4ec');
      bodyG.addColorStop(0.65, '#e2ddd0');
      bodyG.addColorStop(1, '#b8b09e');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.arc(0, 0, 50, 0, Math.PI * 2);
      ctx.fill();

      // Inner shaded cavity of the bucket
      const innerG = ctx.createRadialGradient(8, 8, 4, 0, 0, 44);
      innerG.addColorStop(0, '#b5afa2');
      innerG.addColorStop(0.7, '#d5d0c4');
      innerG.addColorStop(1, '#eae5da');
      ctx.fillStyle = innerG;
      ctx.beginPath();
      ctx.arc(0, 0, 43, 0, Math.PI * 2);
      ctx.fill();

      // RISING SHIMMERING WATER INSIDE THE BUCKET!
      // As bucket.fill climbs 0 -> 1, the water circle visibly grows right up to the navy enamel rim!
      const waterR = lerp(11, 42.5, Math.sqrt(clamp(b.fill, 0, 1)));
      if (b.fill > 0.02) {
        const wg = ctx.createRadialGradient(-waterR * 0.25, -waterR * 0.25, 2, 0, 0, waterR);
        wg.addColorStop(0, 'rgba(182, 236, 250, 0.94)');
        wg.addColorStop(0.55, 'rgba(84, 184, 214, 0.92)');
        wg.addColorStop(1, 'rgba(46, 134, 168, 0.95)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(0, 0, waterR, 0, Math.PI * 2);
        ctx.fill();

        // Live splash ripples inside the filling bucket!
        const rip1 = ((this.time * 1.6) % 1) * waterR * 0.85;
        const rip2 = (((this.time * 1.6) + 0.5) % 1) * waterR * 0.85;
        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - rip1 / waterR) * 0.65})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(-4, -4, rip1, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - rip2 / waterR) * 0.65})`;
        ctx.beginPath();
        ctx.arc(-4, -4, rip2, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp sunlit specular crescent on bucket water surface
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.ellipse(-waterR * 0.35, -waterR * 0.35, waterR * 0.28, waterR * 0.14, -0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      // Classic rolled navy-blue enamel rim around bucket lip
      ctx.strokeStyle = '#2d4d73';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.arc(0, 0, 46, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 47.5, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();

      // Wire bail handle resting along the back rim
      ctx.strokeStyle = '#9b9994';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 54, Math.PI * 0.68, Math.PI * 1.48);
      ctx.stroke();

      ctx.restore();

      // 3) Park Brushed-Brass/Chrome Water Spigot overhanging the top-left wooden rim!
      ctx.save();
      const fx = this.rect.x - 16;
      const fy = this.rect.y - 10;

      // Cast shadow of faucet pipe
      ctx.strokeStyle = 'rgba(48, 32, 16, 0.32)';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx + 6, fy + 10);
      ctx.lineTo(b.x - 8, b.y - 6);
      ctx.stroke();

      // Brushed metal faucet body
      const pipeG = ctx.createLinearGradient(fx, fy - 12, fx + 20, fy + 16);
      pipeG.addColorStop(0, '#eceae4');
      pipeG.addColorStop(0.5, '#b6b4ae');
      pipeG.addColorStop(1, '#706e69');
      ctx.strokeStyle = pipeG;
      ctx.lineWidth = 19;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(b.x - 12, b.y - 12);
      ctx.stroke();

      // Classic park cross-handle valve on the faucet!
      const vx = fx + 44;
      const vy = fy + 26;
      ctx.save();
      ctx.translate(vx, vy);
      ctx.rotate(this.time * (faucetBoost > 0.2 ? 3.5 : 0) + 0.4);
      ctx.strokeStyle = '#d9d7d1';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-16, 0); ctx.lineTo(16, 0);
      ctx.moveTo(0, -16); ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.fillStyle = '#5287c4';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Continuous glistening stream of water pouring from spout into the bucket!
      const streamW = 4.5 + faucetBoost * 4.5;
      const stG = ctx.createLinearGradient(b.x - 14, b.y - 14, b.x - 2, b.y - 2);
      stG.addColorStop(0, 'rgba(235, 250, 255, 0.92)');
      stG.addColorStop(1, 'rgba(130, 215, 240, 0.80)');
      ctx.strokeStyle = stG;
      ctx.lineWidth = streamW + Math.sin(this.time * 28) * 0.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x - 14, b.y - 12);
      ctx.lineTo(b.x - 2, b.y - 2);
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    }
  }

  global.SandboxProps = SandboxProps;
})(window);
