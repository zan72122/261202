(function () {
  'use strict';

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

  class SandboxProps {
    constructor(terrain, audio) {
      this.terrain = terrain;
      this.audio = audio;
      this.W = terrain.W;
      this.H = terrain.H;

      // Park brass faucet & granite catch-basin anchored cleanly in upper-left sandbox corner
      this.basin = {
        x: 162,
        y: 162,
        rx: 76,
        ry: 64,
        spillX: 224,
        spillY: 214,
        fill: 0.16, // Visibly rises 0.16 -> 1.00 before overflowing!
        overflowed: false,
        overflowAtSec: null,
        timeSinceOverflow: 0,
        faucetAngle: 0,
        faucetSpinVel: 0,
        dripTimer: 0
      };

      this.frameCanvas = this._buildTimberFrame();

      this.items = [];
      this.particles = []; // flying sand grains & water splash droplets
      this.ripples = [];   // expanding water rings
      this._spawnSandboxTreasures();
    }

    _buildTimberFrame() {
      const W = this.W;
      const H = this.H;
      const b = this.terrain.bounds;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');
      const rand = mulberry32(91827);

      // Outer park grass rim peeking subtly around the sandbox logs
      ctx.fillStyle = '#5d7a47';
      ctx.fillRect(0, 0, W, b.top);
      ctx.fillRect(0, b.bottom, W, H - b.bottom);
      ctx.fillRect(0, 0, b.left, H);
      ctx.fillRect(b.right, 0, W - b.right, H);

      // Subtle grass blades & tiny white park clover dots on very outer edge
      for (let i = 0; i < 180; i++) {
        const edge = Math.floor(rand() * 4);
        let gx, gy;
        if (edge === 0) { gx = rand() * W; gy = rand() * 14; }
        else if (edge === 1) { gx = rand() * W; gy = H - rand() * 14; }
        else if (edge === 2) { gx = rand() * 14; gy = rand() * H; }
        else { gx = W - rand() * 14; gy = rand() * H; }
        ctx.fillStyle = rand() > 0.85 ? 'rgba(255, 252, 238, 0.72)' : 'rgba(72, 102, 52, 0.65)';
        ctx.beginPath();
        ctx.arc(gx, gy, rand() > 0.85 ? 2.4 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shadow cast by timber logs onto the edges of the sand bed
      const sh = 18;
      const topSh = ctx.createLinearGradient(0, b.top, 0, b.top + sh);
      topSh.addColorStop(0, 'rgba(62, 42, 20, 0.36)');
      topSh.addColorStop(1, 'rgba(62, 42, 20, 0)');
      ctx.fillStyle = topSh;
      ctx.fillRect(b.left, b.top, b.right - b.left, sh);

      const rightSh = ctx.createLinearGradient(b.right - sh, 0, b.right, 0);
      rightSh.addColorStop(0, 'rgba(62, 42, 20, 0)');
      rightSh.addColorStop(1, 'rgba(62, 42, 20, 0.28)');
      ctx.fillStyle = rightSh;
      ctx.fillRect(b.right - sh, b.top, sh, b.bottom - b.top);

      // Sun-bleached weathered cedar timber sandbox logs (4 sides)
      const paintLog = (x, y, w, h, horiz) => {
        const g = horiz
          ? ctx.createLinearGradient(x, y, x, y + h)
          : ctx.createLinearGradient(x, y, x + w, y);
        g.addColorStop(0.0, '#785a3d');
        g.addColorStop(0.22, '#a8845d');
        g.addColorStop(0.55, '#b69269');
        g.addColorStop(0.84, '#8d6c4a');
        g.addColorStop(1.0, '#5e442c');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);

        // Realistic horizontal/vertical woodgrain cracks & weathered grain
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        for (let i = 0; i < 24; i++) {
          ctx.strokeStyle = rand() > 0.4
            ? `rgba(62, 40, 20, ${0.12 + rand() * 0.16})`
            : `rgba(245, 224, 192, ${0.08 + rand() * 0.12})`;
          ctx.lineWidth = 0.9 + rand() * 1.4;
          ctx.beginPath();
          if (horiz) {
            const ly = y + rand() * h;
            ctx.moveTo(x, ly);
            ctx.bezierCurveTo(x + w * 0.33, ly + (rand() - 0.5) * 6, x + w * 0.66, ly + (rand() - 0.5) * 6, x + w, ly);
          } else {
            const lx = x + rand() * w;
            ctx.moveTo(lx, y);
            ctx.bezierCurveTo(lx + (rand() - 0.5) * 6, y + h * 0.33, lx + (rand() - 0.5) * 6, y + h * 0.66, lx, y + h);
          }
          ctx.stroke();
        }
        ctx.restore();

        ctx.strokeStyle = 'rgba(48, 32, 16, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      };

      const pad = 10;
      paintLog(pad, pad, W - pad * 2, b.top - pad, true);           // Top log
      paintLog(pad, b.bottom, W - pad * 2, H - b.bottom - pad, true); // Bottom log
      paintLog(pad, b.top, b.left - pad, b.bottom - b.top, false);    // Left log
      paintLog(b.right, b.top, W - b.right - pad, b.bottom - b.top, false); // Right log

      // Recessed weathered dark-iron corner bolts on the 4 log corners
      const bolts = [
        [33, 33], [W - 33, 33], [33, H - 33], [W - 33, H - 33]
      ];
      bolts.forEach(([bx, by]) => {
        ctx.fillStyle = 'rgba(35, 24, 14, 0.45)';
        ctx.beginPath();
        ctx.arc(bx + 1.5, by + 2, 10, 0, Math.PI * 2);
        ctx.fill();

        const bg = ctx.createRadialGradient(bx - 3, by - 3, 1, bx, by, 9);
        bg.addColorStop(0, '#8d877e');
        bg.addColorStop(0.6, '#56524c');
        bg.addColorStop(1, '#322f2b');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(bx, by, 9, 0, Math.PI * 2);
        ctx.fill();
      });

      return c;
    }

    _spawnSandboxTreasures() {
      const rand = mulberry32(42069);
      const b = this.terrain.bounds;

      const pickPos = (avoidBasin) => {
        for (let tries = 0; tries < 15; tries++) {
          const x = b.left + 75 + rand() * (b.right - b.left - 150);
          const y = b.top + 75 + rand() * (b.bottom - b.top - 150);
          if (avoidBasin && Math.hypot(x - this.basin.x, y - this.basin.y) < 165) continue;
          return { x, y };
        }
        return { x: 450 + rand() * 600, y: 300 + rand() * 450 };
      };

      // 11 Buoyant Acorn-Cap Boats (どんぐりの帽子 — float & sail smoothly along HER rivers!)
      for (let i = 0; i < 11; i++) {
        const pos = i < 3
          ? { x: 265 + i * 95 + (rand() - 0.5) * 40, y: 245 + i * 75 + (rand() - 0.5) * 40 }
          : pickPos(true);
        const h0 = this.terrain.sampleAtWorld(pos.x, pos.y).h;
        this.items.push({
          kind: 'acornCap',
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          rot: rand() * Math.PI * 2,
          vrot: 0,
          r: 16 + rand() * 4,
          floatable: true,
          floating: false,
          bobPhase: rand() * Math.PI * 2,
          baseHeight: h0,
          buried: 0 // always resting visibly on top of sand, ready to sail!
        });
      }

      // 9 Fallen Park Leaves (golden ginkgo & warm autumn leaves — also float & spin down streams!)
      const leafPalettes = [
        { c1: '#e6b83a', c2: '#be8a1c', shape: 'ginkgo' },
        { c1: '#d96832', c2: '#9e3e18', shape: 'oval' },
        { c1: '#e09a34', c2: '#b26b1b', shape: 'ginkgo' },
        { c1: '#c94a2b', c2: '#8e2816', shape: 'oval' }
      ];
      for (let i = 0; i < 9; i++) {
        const pos = i < 2
          ? { x: 310 + i * 160, y: 310 + i * 110 }
          : pickPos(true);
        const pal = leafPalettes[i % leafPalettes.length];
        this.items.push({
          kind: 'leaf',
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          rot: rand() * Math.PI * 2,
          vrot: 0,
          r: 18 + rand() * 6,
          c1: pal.c1,
          c2: pal.c2,
          shape: pal.shape,
          floatable: true,
          floating: false,
          bobPhase: rand() * Math.PI * 2,
          baseHeight: this.terrain.sampleAtWorld(pos.x, pos.y).h,
          buried: 0
        });
      }

      // 10 Translucent Colorful Glass Marbles (ビー玉 — half-buried treasures gleaming when uncovered!)
      const marbleColors = [
        ['#88f0d8', '#1ca898', '#0a5e5a'], // aquamarine
        ['#98d0ff', '#2878d8', '#103c84'], // cobalt
        ['#ffe68a', '#e69820', '#96540c'], // honey amber
        ['#ffb0c8', '#de4878', '#8a1c42'], // rose glass
        ['#a8f098', '#38a642', '#185e24']  // emerald
      ];
      for (let i = 0; i < 10; i++) {
        const pos = pickPos(true);
        const pal = marbleColors[i % marbleColors.length];
        this.items.push({
          kind: 'marble',
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          rot: rand() * Math.PI * 2,
          vrot: 0,
          r: 13.5 + rand() * 3.5,
          colors: pal,
          floatable: false,
          floating: false,
          baseHeight: this.terrain.sampleAtWorld(pos.x, pos.y).h,
          buried: 0.45 + rand() * 0.4 // half-buried, pops out shining when she digs around it!
        });
      }

      // 9 Glossy Chestnuts / Acorns (どんぐり)
      for (let i = 0; i < 9; i++) {
        const pos = pickPos(true);
        this.items.push({
          kind: 'acorn',
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          rot: rand() * Math.PI * 2,
          vrot: 0,
          r: 13 + rand() * 3,
          floatable: false,
          floating: false,
          baseHeight: this.terrain.sampleAtWorld(pos.x, pos.y).h,
          buried: 0.25 + rand() * 0.35
        });
      }

      // 11 Smooth Speckled River Pebbles (丸い小石)
      const pebbleCols = ['#8f8a82', '#b8ad9d', '#767a80', '#a68d76', '#9e9b93'];
      for (let i = 0; i < 11; i++) {
        const pos = pickPos(true);
        this.items.push({
          kind: 'pebble',
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          rot: rand() * Math.PI,
          vrot: 0,
          r: 13 + rand() * 8,
          aspect: 0.68 + rand() * 0.26,
          color: pebbleCols[i % pebbleCols.length],
          floatable: false,
          floating: false,
          baseHeight: this.terrain.sampleAtWorld(pos.x, pos.y).h,
          buried: 0.2 + rand() * 0.35
        });
      }
    }

    isPointOnFaucetOrBasin(wx, wy) {
      return Math.hypot(wx - this.basin.x, wy - this.basin.y) < 118;
    }

    tapFaucet(elapsed) {
      this.basin.faucetSpinVel = 9.5;
      this.audio.playFaucetTurn();
      this.spawnRipple(this.basin.x + 8, this.basin.y + 4, 48, 'rgba(255, 255, 255, 0.72)');
      this.spawnSpray(this.basin.x + 8, this.basin.y + 4, 9, true);

      if (!this.basin.overflowed) {
        this.basin.fill = Math.min(1.0, this.basin.fill + 0.14);
        if (this.basin.fill >= 1.0) {
          this.triggerOverflow(elapsed);
        }
      } else {
        // Already overflowing -> joyful extra surge of sparkling water down the rivers!
        this.terrain.addWaterAtWorld(this.basin.spillX, this.basin.spillY, 54, 0.24);
        this.terrain.splashWaterAtWorld(this.basin.spillX, this.basin.spillY, 80, 0.08);
      }
    }

    addBasinFill(amount, elapsed) {
      if (this.basin.overflowed) return;
      this.basin.fill = Math.min(1.0, this.basin.fill + amount);
      if (this.basin.fill >= 1.0) {
        this.triggerOverflow(elapsed);
      }
    }

    // THE ONE BIG TRANSFORMATION: The full stone park catch-basin overflows in a rushing sparkling wave!
    triggerOverflow(elapsed) {
      if (this.basin.overflowed) return;
      this.basin.overflowed = true;
      this.basin.fill = 1.0;
      this.basin.overflowAtSec = Number(elapsed.toFixed(2));
      this.basin.timeSinceOverflow = 0;
      this.basin.faucetSpinVel = 14.0;

      this.audio.playFloodOverflow();
      this.spawnRipple(this.basin.spillX, this.basin.spillY, 110, 'rgba(230, 248, 255, 0.85)');
      this.spawnSpray(this.basin.spillX, this.basin.spillY, 24, true);

      // Initial dramatic rushing wave bursting over the stone catch-basin rim!
      this.terrain.addWaterAtWorld(this.basin.spillX + 12, this.basin.spillY + 8, 95, 0.55, 0.72);
      this.terrain.addWaterAtWorld(this.basin.spillX + 55, this.basin.spillY + 35, 85, 0.38, 0.68);
    }

    spawnSpray(x, y, count, isWater) {
      for (let i = 0; i < count; i++) {
        if (this.particles.length > 120) break;
        const ang = Math.random() * Math.PI * 2;
        const spd = (isWater ? 55 : 35) + Math.random() * (isWater ? 110 : 65);
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (isWater ? 35 : 22),
          r: isWater ? 2.2 + Math.random() * 2.8 : 1.6 + Math.random() * 1.8,
          life: 0.35 + Math.random() * 0.32,
          maxLife: 0.67,
          isWater
        });
      }
    }

    spawnRipple(x, y, maxR, color) {
      if (this.ripples.length > 26) return;
      this.ripples.push({
        x,
        y,
        r: 6,
        maxR: maxR || 70,
        life: 0.62,
        maxLife: 0.62,
        color: color || 'rgba(255, 255, 255, 0.65)'
      });
    }

    // Nudge treasures when the child's finger digs or swirls near them
    interactNear(wx, wy, dx, dy, isWater) {
      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        const d = Math.hypot(it.x - wx, it.y - wy);
        if (d < 85) {
          // Uncover buried glass marbles, acorns & pebbles when digging around them!
          if (it.buried > 0.05) {
            const wasBuried = it.buried > 0.3;
            it.buried = Math.max(0, it.buried - 0.35);
            if (wasBuried && it.buried <= 0.3) {
              this.audio.playTreasureClink(it.kind === 'marble');
            }
          }
          const push = (1 - d / 85) * (it.floating ? 6.2 : 2.6);
          it.vx += dx * push + (it.x - wx) * 0.6;
          it.vy += dy * push + (it.y - wy) * 0.6;
          it.vrot += (dx - dy) * 0.04;
          if (it.kind === 'marble' && Math.hypot(dx, dy) > 8 && Math.random() < 0.25) {
            this.audio.playTreasureClink(true);
          }
        }
      }
    }

    update(dt, wallDt, elapsed) {
      const realDt = wallDt !== undefined ? wallDt : dt;
      const bs = this.basin;

      // Brass faucet handle rotation physics
      bs.faucetAngle += bs.faucetSpinVel * dt;
      bs.faucetSpinVel *= Math.pow(0.06, dt);

      // Dripping park faucet droplets visibly filling the stone catch-basin!
      bs.dripTimer += realDt;
      const dripInterval = bs.overflowed ? 0.14 : (0.55 - bs.fill * 0.25);
      if (bs.dripTimer >= dripInterval) {
        bs.dripTimer = 0;
        this.spawnRipple(bs.x + 6, bs.y + 8, bs.overflowed ? 48 : 34, 'rgba(255, 255, 255, 0.62)');
        if (!bs.overflowed && Math.random() < 0.4) {
          this.audio.playWaterSplash(0.28);
        }
      }

      if (bs.overflowed) {
        bs.timeSinceOverflow += realDt;
        // Pour a generous rushing river cascade from the overflowing basin until rivers & pools
        // richly fill ~42-50% of the sandbox, then keep a gentle lively stream flowing!
        const wf = this.terrain.waterFraction;
        let flowRate = 0.08;
        if (wf < 0.42) {
          flowRate = bs.timeSinceOverflow < 9.0 ? 0.58 : 0.36;
        } else if (wf < 0.50) {
          flowRate = 0.14;
        }
        this.terrain.addWaterAtWorld(bs.spillX + 10, bs.spillY + 8, 76, flowRate * realDt * 4.2, 0.72);
        this.terrain.splashWaterAtWorld(bs.spillX - 24, bs.spillY - 18, 96, 0.035);

        if (Math.random() < 7.5 * dt) {
          this.spawnSpray(bs.spillX + (Math.random() - 0.5) * 28, bs.spillY + (Math.random() - 0.5) * 18, 1, true);
        }
      }

      // Update sandbox treasures: uncovering, gravity downhill rolling, AND floating along shallow-water currents!
      const b = this.terrain.bounds;
      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        const sample = this.terrain.sampleAtWorld(it.x, it.y);

        // If sand was dug away beneath a buried treasure, uncover it!
        if (it.buried > 0 && sample.h < it.baseHeight - 0.05) {
          it.buried = Math.max(0, it.buried - dt * 2.5);
        }

        if (it.floatable && sample.w > 0.012) {
          // BUOYANT FLOATING! Acorn-cap boats & leaves sail & spin smoothly with the real water velocity!
          if (!it.floating) {
            it.floating = true;
            this.spawnRipple(it.x, it.y, 34, 'rgba(255, 255, 255, 0.58)');
          }
          // Water velocity pushes boat downstream!
          it.vx += sample.vx * 11500 * dt;
          it.vy += sample.vy * 11500 * dt;
          // Gentle natural drift along local surface slope
          const sR = this.terrain.sampleAtWorld(it.x + 14, it.y);
          const sL = this.terrain.sampleAtWorld(it.x - 14, it.y);
          const sB = this.terrain.sampleAtWorld(it.x, it.y + 14);
          const sT = this.terrain.sampleAtWorld(it.x, it.y - 14);
          it.vx += ((sL.h + sL.w) - (sR.h + sR.w)) * 520 * dt;
          it.vy += ((sT.h + sT.w) - (sB.h + sB.w)) * 520 * dt;

          it.vrot += (sample.vx * 180 - sample.vy * 140) * dt;
          it.vx *= Math.pow(0.18, dt);
          it.vy *= Math.pow(0.18, dt);
          it.vrot *= Math.pow(0.25, dt);

          // Subtle wake ripple behind moving boats
          if (Math.hypot(it.vx, it.vy) > 38 && Math.random() < 2.2 * dt) {
            this.spawnRipple(it.x, it.y, 26, 'rgba(255, 255, 255, 0.42)');
          }
        } else {
          it.floating = false;
          // Heavy treasures (marbles, acorns, pebbles) gently roll downhill into carved trenches!
          if (it.buried < 0.35) {
            const sR = this.terrain.sampleAtWorld(it.x + 12, it.y).h;
            const sL = this.terrain.sampleAtWorld(it.x - 12, it.y).h;
            const sB = this.terrain.sampleAtWorld(it.x, it.y + 12).h;
            const sT = this.terrain.sampleAtWorld(it.x, it.y - 12).h;
            const slopeScale = it.kind === 'marble' ? 420 : 190;
            it.vx += (sL - sR) * slopeScale * dt;
            it.vy += (sT - sB) * slopeScale * dt;
          }
          it.vx *= Math.pow(0.03, dt);
          it.vy *= Math.pow(0.03, dt);
          it.vrot *= Math.pow(0.05, dt);
        }

        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.rot += it.vrot * dt;

        // Keep gently inside the timber sandbox walls & outside stone basin
        const pad = 26;
        if (it.x < b.left + pad) { it.x = b.left + pad; it.vx = Math.abs(it.vx) * 0.4; }
        if (it.x > b.right - pad) { it.x = b.right - pad; it.vx = -Math.abs(it.vx) * 0.4; }
        if (it.y < b.top + pad) { it.y = b.top + pad; it.vy = Math.abs(it.vy) * 0.4; }
        if (it.y > b.bottom - pad) { it.y = b.bottom - pad; it.vy = -Math.abs(it.vy) * 0.4; }

        const dBasin = Math.hypot(it.x - bs.x, it.y - bs.y);
        if (dBasin < 94) {
          const ang = Math.atan2(it.y - bs.y, it.x - bs.x);
          it.x = bs.x + Math.cos(ang) * 94;
          it.y = bs.y + Math.sin(ang) * 94;
        }
      }

      // Soft separation between floating boats so they don't stack identically
      for (let i = 0; i < this.items.length; i++) {
        const a = this.items[i];
        for (let j = i + 1; j < this.items.length; j++) {
          const c = this.items[j];
          const minD = a.r + c.r + 2;
          const dx = c.x - a.x;
          const dy = c.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.1 && d < minD) {
            const push = (minD - d) * 0.25;
            const nx = dx / d;
            const ny = dy / d;
            a.x -= nx * push; a.y -= ny * push;
            c.x += nx * push; c.y += ny * push;
          }
        }
      }

      // Update spray particles & expanding water ripples
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        p.vy += 240 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.life -= dt;
        const u = 1 - r.life / r.maxLife;
        r.r = 6 + u * (r.maxR - 6);
        if (r.life <= 0) this.ripples.splice(i, 1);
      }
    }

    draw(ctx, t) {
      // 1. Expanding water ripples on river surface
      this._drawRipples(ctx);

      // 2. Real park sandbox treasures (pebbles, acorns, glass marbles, floating acorn-cap boats & leaves!)
      this._drawItems(ctx, t);

      // 3. Weathered cedar timber sandbox frame & outer park grass rim
      ctx.drawImage(this.frameCanvas, 0, 0);

      // 4. Granite stone catch-basin & weathered brass park water faucet (upper-left corner!)
      this._drawFaucetAndBasin(ctx, t);

      // 5. Flying sand grains & water splash spray droplets
      this._drawParticles(ctx);

      // 6. Gentle sunlit park tree-canopy dappled shadow swaying lazily over one corner
      this._drawDappledParkLight(ctx, t);
    }

    _drawRipples(ctx) {
      if (!this.ripples.length) return;
      ctx.save();
      for (let i = 0; i < this.ripples.length; i++) {
        const r = this.ripples[i];
        const a = Math.max(0, r.life / r.maxLife);
        ctx.strokeStyle = r.color.replace(/[\d.]+\)$/, `${(a * 0.55).toFixed(3)})`);
        ctx.lineWidth = 2.0 * a + 0.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawItems(ctx, t) {
      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        const bob = it.floating ? Math.sin(t * 4.2 + it.bobPhase) * 2.2 : 0;
        const scale = 1.0 - it.buried * 0.24 + (it.floating ? 0.06 : 0);

        ctx.save();
        ctx.translate(it.x, it.y + bob);

        // Realistic grounded contact shadow (shifts down-left from upper-right sunlight)
        ctx.fillStyle = it.floating ? 'rgba(18, 56, 78, 0.26)' : 'rgba(62, 40, 18, 0.34)';
        ctx.beginPath();
        ctx.ellipse(-3.5, 4.5, it.r * scale * 0.96, it.r * scale * 0.82, it.rot, 0, Math.PI * 2);
        ctx.fill();

        // Subtle sunlit meniscus ring around floating boats & leaves!
        if (it.floating) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, it.r * scale + 3 + Math.sin(t * 5 + it.bobPhase) * 1.5, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.rotate(it.rot);
        ctx.scale(scale, scale);

        if (it.kind === 'acornCap') {
          this._drawAcornCapBoat(ctx, it.r);
        } else if (it.kind === 'leaf') {
          this._drawParkLeaf(ctx, it.r, it.c1, it.c2, it.shape);
        } else if (it.kind === 'marble') {
          this._drawGlassMarble(ctx, it.r, it.colors, it.buried);
        } else if (it.kind === 'acorn') {
          this._drawAcorn(ctx, it.r);
        } else if (it.kind === 'pebble') {
          this._drawPebble(ctx, it.r, it.aspect, it.color);
        }

        ctx.restore();
      }
    }

    _drawAcornCapBoat(ctx, r) {
      // Woody cup-shaped acorn cap (どんぐりの帽子) floating right-side-up like a real tiny boat!
      const outer = ctx.createRadialGradient(r * 0.25, -r * 0.25, 2, 0, 0, r);
      outer.addColorStop(0, '#9e7448');
      outer.addColorStop(0.65, '#73502e');
      outer.addColorStop(1, '#4c3219');
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Recessed hollow wooden cup interior
      const inner = ctx.createRadialGradient(-r * 0.15, r * 0.15, 2, 0, 0, r * 0.78);
      inner.addColorStop(0, '#473019');
      inner.addColorStop(0.65, '#6a4a2a');
      inner.addColorStop(1, '#a88154');
      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
      ctx.fill();

      // Subtle concentric woody ring & tiny rim highlight
      ctx.strokeStyle = 'rgba(232, 200, 155, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.85, -Math.PI * 0.8, Math.PI * 0.2);
      ctx.stroke();

      // Tiny inner nut-scar dot at center of boat floor
      ctx.fillStyle = '#c49e6c';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawParkLeaf(ctx, r, c1, c2, shape) {
      const g = ctx.createLinearGradient(-r, -r, r, r);
      g.addColorStop(0, c1);
      g.addColorStop(1, c2);
      ctx.fillStyle = g;

      if (shape === 'ginkgo') {
        // Authentic fan-shaped golden ginkgo leaf (いちょうの葉)!
        ctx.beginPath();
        ctx.moveTo(0, r * 0.85);
        ctx.quadraticCurveTo(-r * 0.95, r * 0.15, -r * 0.82, -r * 0.58);
        ctx.quadraticCurveTo(-r * 0.35, -r * 0.95, -r * 0.06, -r * 0.65);
        ctx.lineTo(0, -r * 0.35);
        ctx.lineTo(r * 0.06, -r * 0.65);
        ctx.quadraticCurveTo(r * 0.35, -r * 0.95, r * 0.82, -r * 0.58);
        ctx.quadraticCurveTo(r * 0.95, r * 0.15, 0, r * 0.85);
        ctx.closePath();
        ctx.fill();
        // Slender stem
        ctx.strokeStyle = '#7c5c22';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.8);
        ctx.lineTo(0, r * 1.25);
        ctx.stroke();
      } else {
        // Pointed oval park autumn leaf
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.bezierCurveTo(r * 0.78, -r * 0.35, r * 0.72, r * 0.45, 0, r * 0.95);
        ctx.bezierCurveTo(-r * 0.72, r * 0.45, -r * 0.78, -r * 0.35, 0, -r);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(92, 34, 14, 0.38)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.8);
        ctx.lineTo(0, r * 1.15);
        ctx.stroke();
      }
    }

    _drawGlassMarble(ctx, r, colors, buried) {
      // Translucent sunlit Japanese glass marble (ビー玉) with internal swirled color & refraction!
      const g = ctx.createRadialGradient(r * 0.3, -r * 0.32, r * 0.1, 0, 0, r);
      g.addColorStop(0.0, colors[0]);
      g.addColorStop(0.55, colors[1]);
      g.addColorStop(1.0, colors[2]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Internal glass swirl ribbon
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.46)';
      ctx.lineWidth = r * 0.28;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, -0.4, 2.2);
      ctx.stroke();

      // Internal bottom caustic refraction glow (sunlight focusing through the glass sphere!)
      ctx.fillStyle = 'rgba(255, 255, 240, 0.48)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, r * 0.42, r * 0.42, r * 0.22, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Crisp tiny upper-right specular highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.ellipse(r * 0.34, -r * 0.34, r * 0.24, r * 0.14, -0.65, 0, Math.PI * 2);
      ctx.fill();

      // If still half-buried in sand, paint a subtle sandy veil over lower half
      if (buried > 0.15) {
        ctx.fillStyle = `rgba(218, 186, 138, ${(buried * 0.72).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, 0, r + 0.5, 0.15, Math.PI - 0.15);
        ctx.fill();
      }
    }

    _drawAcorn(ctx, r) {
      // Glossy smooth brown acorn nut (どんぐり)
      const g = ctx.createRadialGradient(r * 0.28, -r * 0.22, 1, 0, 0, r * 1.15);
      g.addColorStop(0, '#c8894c');
      g.addColorStop(0.55, '#8a5122');
      g.addColorStop(1, '#4c280e');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.78, r * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pale circular cap scar at top
      ctx.fillStyle = '#d4b48c';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.82, r * 0.48, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp glossy nut reflection
      ctx.fillStyle = 'rgba(255, 240, 215, 0.58)';
      ctx.beginPath();
      ctx.ellipse(r * 0.26, -r * 0.12, r * 0.18, r * 0.45, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawPebble(ctx, r, aspect, color) {
      const g = ctx.createRadialGradient(r * 0.25, -r * 0.25, 1, 0, 0, r);
      g.addColorStop(0, '#dbd4c8');
      g.addColorStop(0.35, color);
      g.addColorStop(1, '#4e4b47');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * aspect, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawFaucetAndBasin(ctx, t) {
      const bs = this.basin;
      ctx.save();

      // 1. Carved grey granite stone catch-basin (石の水受け) nested into upper-left corner of sandbox
      ctx.fillStyle = 'rgba(54, 36, 18, 0.34)';
      ctx.beginPath();
      ctx.ellipse(bs.x - 4, bs.y + 8, bs.rx + 8, bs.ry + 8, 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Outer granite stone rim
      const stoneGrad = ctx.createLinearGradient(bs.x - bs.rx, bs.y - bs.ry, bs.x + bs.rx, bs.y + bs.ry);
      stoneGrad.addColorStop(0, '#b8b3a8');
      stoneGrad.addColorStop(0.5, '#969188');
      stoneGrad.addColorStop(1, '#6f6b64');
      ctx.fillStyle = stoneGrad;
      ctx.beginPath();
      ctx.ellipse(bs.x, bs.y, bs.rx, bs.ry, 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Carved spill notch pointing toward the sandbox at lower-right
      ctx.fillStyle = '#7e7970';
      ctx.beginPath();
      ctx.moveTo(bs.x + 28, bs.y + 44);
      ctx.lineTo(bs.spillX + 8, bs.spillY - 12);
      ctx.lineTo(bs.spillX - 18, bs.spillY + 12);
      ctx.lineTo(bs.x + 12, bs.y + 52);
      ctx.closePath();
      ctx.fill();

      // Recessed dark stone interior cavity
      ctx.fillStyle = '#525456';
      ctx.beginPath();
      ctx.ellipse(bs.x, bs.y + 2, bs.rx * 0.78, bs.ry * 0.76, 0.35, 0, Math.PI * 2);
      ctx.fill();

      // 2. VISIBLY RISING SPARKLING WATER INSIDE THE STONE BASIN! (100% honest, obvious causality!)
      // As fill climbs 0.16 -> 1.00, the luminous aqua-blue water pool expands right up to the stone brim!
      const waterScale = 0.44 + bs.fill * 0.56;
      const wrx = bs.rx * 0.77 * waterScale;
      const wry = bs.ry * 0.75 * waterScale;

      const waterGrad = ctx.createRadialGradient(bs.x + 12, bs.y - 8, 4, bs.x, bs.y + 2, wrx * 1.15);
      waterGrad.addColorStop(0.0, '#c6f0fc');
      waterGrad.addColorStop(0.45, '#5cc0df');
      waterGrad.addColorStop(0.85, '#2b88ad');
      waterGrad.addColorStop(1.0, '#1d6688');
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.ellipse(bs.x, bs.y + 2, wrx, wry, 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit sky glint & animated concentric rings on rising basin water
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = 1.6;
      const ringProg = (t * 1.4) % 1;
      ctx.beginPath();
      ctx.ellipse(bs.x + 6, bs.y + 6, wrx * (0.2 + ringProg * 0.65), wry * (0.2 + ringProg * 0.65), 0.35, 0, Math.PI * 2);
      ctx.stroke();

      // When overflowing: bright foaming waterfall ribbon cascading over the carved stone spill lip into the sand!
      if (bs.overflowed) {
        const flowPulse = Math.sin(t * 14) * 3;
        const wfGrad = ctx.createLinearGradient(bs.x + 28, bs.y + 22, bs.spillX + 16, bs.spillY + 14);
        wfGrad.addColorStop(0, 'rgba(130, 224, 248, 0.92)');
        wfGrad.addColorStop(0.5, 'rgba(225, 248, 255, 0.94)');
        wfGrad.addColorStop(1, 'rgba(110, 206, 236, 0.55)');
        ctx.strokeStyle = wfGrad;
        ctx.lineWidth = 24 + flowPulse;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bs.x + 26, bs.y + 24);
        ctx.quadraticCurveTo(bs.x + 52, bs.y + 42, bs.spillX + 6, bs.spillY + 6);
        ctx.stroke();

        // White frothy cascade foam streaks
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(bs.x + 30, bs.y + 28);
        ctx.lineTo(bs.spillX + flowPulse * 0.6, bs.spillY - 2);
        ctx.stroke();
      }

      // 3. Weathered Brass Park Water Faucet (公園の真鍮の蛇口) mounted at upper-left corner!
      const fx = 66;
      const fy = 66;
      const spoutX = bs.x + 2;
      const spoutY = bs.y - 6;

      // Cast shadow of faucet pipe
      ctx.strokeStyle = 'rgba(42, 32, 18, 0.36)';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx - 4, fy + 10);
      ctx.lineTo(spoutX - 8, spoutY + 12);
      ctx.stroke();

      // Sparkling falling water stream / droplets pouring from brass spout into the stone basin
      if (bs.overflowed) {
        ctx.strokeStyle = 'rgba(220, 248, 255, 0.88)';
        ctx.lineWidth = 9 + Math.sin(t * 20) * 1.5;
        ctx.beginPath();
        ctx.moveTo(spoutX, spoutY + 4);
        ctx.lineTo(spoutX + 12, spoutY + 26);
        ctx.stroke();
      } else {
        // Animated falling crystal water droplet
        const dropPhase = (t * (1.8 + bs.fill * 1.4)) % 1;
        const dy = spoutY + 4 + dropPhase * 22;
        ctx.fillStyle = 'rgba(210, 244, 255, 0.9)';
        ctx.beginPath();
        ctx.ellipse(spoutX + 4, dy, 4.2, 6.2, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Brass pipe barrel reaching from corner post over the stone basin
      const brassGrad = ctx.createLinearGradient(fx, fy - 12, fx + 40, fy + 26);
      brassGrad.addColorStop(0, '#f2d98a');
      brassGrad.addColorStop(0.45, '#c89e46');
      brassGrad.addColorStop(0.85, '#8c6824');
      brassGrad.addColorStop(1, '#5e4314');
      ctx.strokeStyle = brassGrad;
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(spoutX, spoutY);
      ctx.stroke();

      // Highlight line along top of brass pipe
      ctx.strokeStyle = 'rgba(255, 250, 224, 0.65)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(fx + 6, fy - 3);
      ctx.lineTo(spoutX - 8, spoutY - 5);
      ctx.stroke();

      // Brass faucet mount flange
      ctx.fillStyle = '#a67f32';
      ctx.beginPath();
      ctx.arc(fx, fy, 20, 0, Math.PI * 2);
      ctx.fill();

      // Rotating classic park faucet cross-handle (turns smoothly when tapped or overflowing!)
      const hx = (fx + spoutX) * 0.52;
      const hy = (fy + spoutY) * 0.52;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(bs.faucetAngle + 0.45);
      ctx.strokeStyle = '#d4aa4c';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.lineTo(24, 0);
      ctx.moveTo(0, -24);
      ctx.lineTo(0, 24);
      ctx.stroke();

      // Brass handle knobs
      [[-24, 0], [24, 0], [0, -24], [0, 24]].forEach(([kx, ky]) => {
        ctx.fillStyle = '#e8c468';
        ctx.beginPath();
        ctx.arc(kx, ky, 6.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Center brass screw cap
      ctx.fillStyle = '#f8e6a8';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    _drawParticles(ctx) {
      if (!this.particles.length) return;
      ctx.save();
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const a = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.isWater
          ? `rgba(225, 248, 255, ${(a * 0.9).toFixed(2)})`
          : `rgba(232, 198, 145, ${(a * 0.85).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawDappledParkLight(ctx, t) {
      // Very gentle warm sunlit park canopy shadow swaying softly near upper-right edge
      ctx.save();
      const swayX = Math.sin(t * 0.65) * 14;
      const swayY = Math.cos(t * 0.5) * 9;
      ctx.fillStyle = 'rgba(42, 54, 34, 0.065)';
      const blobs = [
        [1180, 120, 140, 62, 0.3],
        [1245, 230, 115, 52, -0.2],
        [1060, 88, 95, 42, 0.45]
      ];
      blobs.forEach(([x, y, rx, ry, rot]) => {
        ctx.beginPath();
        ctx.ellipse(x + swayX, y + swayY, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    getFloatingCount() {
      let n = 0;
      for (let i = 0; i < this.items.length; i++) {
        if (this.items[i].floating) n++;
      }
      return n;
    }
  }

  window.ParkSandbox = window.ParkSandbox || {};
  window.ParkSandbox.SandboxProps = SandboxProps;
})();
