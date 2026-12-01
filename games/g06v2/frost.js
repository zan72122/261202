(function () {
  'use strict';

  class FrostEngine {
    constructor(vista, audio) {
      this.vista = vista;
      this.audio = audio;
      this.W = vista.W;
      this.H = vista.H;

      // Dedicated high-resolution offscreen canvas for crystalline dendritic window frost
      this.canvas = document.createElement('canvas');
      this.canvas.width = this.W;
      this.canvas.height = this.H;
      this.ctx = this.canvas.getContext('2d');

      // Coarse occupancy grid (8px cells) so crystal fronds weave naturally without turning into a white blob
      this.cell = 8;
      this.cols = Math.ceil(this.W / this.cell);
      this.rows = Math.ceil(this.H / this.cell);
      this.grid = new Uint8Array(this.cols * this.rows);

      this.runners = [];
      this.glints = [];
      this.meltGlows = [];
      this.regrowQueue = [];
      this.frostedCells = 0;
      this.totalGlassCells = this._countGlassCells();
      this.nextRunnerId = 1;

      // Seed subtle tiny corner frost needles at t=0 (real cold-window-edge foreshadowing!)
      this._seedCornerPreviewFrost();
    }

    _countGlassCells() {
      const g = this.vista.glass;
      const cW = Math.floor((g.right - g.left) / this.cell);
      const cH = Math.floor((g.bottom - g.top) / this.cell);
      return Math.max(1, cW * cH);
    }

    _inGlass(x, y, pad) {
      const p = pad || 2;
      const g = this.vista.glass;
      return x >= g.left + p && x <= g.right - p && y >= g.top + p && y <= g.bottom - p;
    }

    _gridIdx(x, y) {
      const cx = Math.floor(x / this.cell);
      const cy = Math.floor(y / this.cell);
      if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return -1;
      return cy * this.cols + cx;
    }

    _markCell(x, y, ownerTag) {
      const idx = this._gridIdx(x, y);
      if (idx < 0) return;
      if (this.grid[idx] === 0) {
        this.frostedCells++;
      }
      this.grid[idx] = ownerTag;
    }

    getCoverageRatio() {
      return Math.min(1, this.frostedCells / this.totalGlassCells);
    }

    _seedCornerPreviewFrost() {
      const g = this.vista.glass;
      // Quiet delicate frost whispers right at the coldest 4 wooden window corners
      const corners = [
        { x: g.left + 3, y: g.top + 3, a: 0.72 },
        { x: g.left + 42, y: g.top + 3, a: 1.15 },
        { x: g.right - 3, y: g.top + 3, a: 2.38 },
        { x: g.right - 44, y: g.top + 3, a: 1.98 },
        { x: g.left + 3, y: g.bottom - 3, a: -0.74 },
        { x: g.left + 48, y: g.bottom - 3, a: -1.18 },
        { x: g.right - 3, y: g.bottom - 3, a: -2.42 },
        { x: g.right - 48, y: g.bottom - 3, a: -1.96 }
      ];
      corners.forEach((c) => {
        this.spawnRunner(c.x, c.y, c.a, 0, 28 + Math.random() * 24, 52);
      });
    }

    // Subtle edge creep while temperature approaches freezing before the Big Transformation
    creepEdgeFrost(strength) {
      if (this.runners.length > 26) return;
      const g = this.vista.glass;
      const side = Math.floor(Math.random() * 4);
      let x, y, ang;
      if (side === 0) {
        x = g.left + 4 + Math.random() * (g.right - g.left - 8);
        y = g.top + 3;
        ang = Math.PI * 0.5 + (Math.random() - 0.5) * 0.85;
      } else if (side === 1) {
        x = g.left + 4 + Math.random() * (g.right - g.left - 8);
        y = g.bottom - 3;
        ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 0.85;
      } else if (side === 2) {
        x = g.left + 3;
        y = g.top + 4 + Math.random() * (g.bottom - g.top - 8);
        ang = (Math.random() - 0.5) * 0.85;
      } else {
        x = g.right - 3;
        y = g.top + 4 + Math.random() * (g.bottom - g.top - 8);
        ang = Math.PI + (Math.random() - 0.5) * 0.85;
      }
      this.spawnRunner(x, y, ang, 1, 24 + strength * 42, 48 + strength * 35);
    }

    spawnRunner(x, y, angle, gen, maxDist, speed, opts) {
      if (this.runners.length > 420) return;
      const o = opts || {};
      const tag = (this.nextRunnerId++ % 250) + 1;
      this.runners.push({
        x,
        y,
        angle,
        gen,
        dist: 0,
        maxDist: maxDist || (gen === 0 ? 380 : gen === 1 ? 155 : 58),
        speed: speed || (gen === 0 ? 225 : gen === 1 ? 195 : 165),
        turnRate: o.turnRate !== undefined ? o.turnRate : (Math.random() - 0.5) * (gen === 0 ? 0.55 : 0.95),
        turnWobble: Math.random() * Math.PI * 2,
        nextBranchAt: gen === 0 ? 18 + Math.random() * 14 : 14 + Math.random() * 12,
        branchSide: Math.random() > 0.5 ? 1 : -1,
        featherStep: 0,
        ownerTag: tag,
        ignoreOccupancyDist: o.ignoreOccupancyDist || 22,
        isStar: !!o.isStar
      });
    }

    // THE BIG TRANSFORMATION: Flash Dendritic Crystallization racing across the entire windowpane!
    launchFlashCrystallization(seedPoints) {
      const g = this.vista.glass;
      const w = g.right - g.left;
      const h = g.bottom - g.top;

      // 1. Nucleate sweeping fern fronds from ALL 4 cold perimeter window edges
      const topBottomCount = 12;
      for (let i = 0; i < topBottomCount; i++) {
        const frac = (i + 0.5) / topBottomCount;
        const bx = g.left + frac * w + (Math.random() - 0.5) * 40;
        // Top frame growing down
        this.spawnRunner(bx, g.top + 4, Math.PI * 0.5 + (Math.random() - 0.5) * 0.7, 0, 290 + Math.random() * 210, 200 + Math.random() * 75);
        // Bottom frame growing up
        this.spawnRunner(bx, g.bottom - 4, -Math.PI * 0.5 + (Math.random() - 0.5) * 0.7, 0, 310 + Math.random() * 220, 205 + Math.random() * 75);
      }

      const sideCount = 8;
      for (let i = 0; i < sideCount; i++) {
        const frac = (i + 0.5) / sideCount;
        const by = g.top + frac * h + (Math.random() - 0.5) * 35;
        // Left frame growing right
        this.spawnRunner(g.left + 4, by, (Math.random() - 0.5) * 0.65, 0, 320 + Math.random() * 240, 210 + Math.random() * 75);
        // Right frame growing left
        this.spawnRunner(g.right - 4, by, Math.PI + (Math.random() - 0.5) * 0.65, 0, 320 + Math.random() * 240, 210 + Math.random() * 75);
      }

      // 2. Nucleate crystal rosettes directly from the player's own wiped trails & water droplets!
      const chosen = (seedPoints || []).slice(0, 14);
      chosen.forEach((pt) => {
        if (!this._inGlass(pt.x, pt.y, 24)) return;
        const arms = 3 + Math.floor(Math.random() * 3);
        const baseA = Math.random() * Math.PI * 2;
        for (let k = 0; k < arms; k++) {
          const ang = baseA + (k / arms) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
          this.spawnRunner(pt.x, pt.y, ang, 0, 210 + Math.random() * 170, 195 + Math.random() * 70);
        }
        this._addGlint(pt.x, pt.y, 1.0);
      });

      // 3. Even if untouched (zero-touch failsafe), also seed 4 organic interior condensation nucleation blooms!
      if (chosen.length < 4) {
        const interiorSeeds = [
          { x: g.left + w * 0.3, y: g.top + h * 0.36 },
          { x: g.left + w * 0.68, y: g.top + h * 0.32 },
          { x: g.left + w * 0.38, y: g.top + h * 0.68 },
          { x: g.left + w * 0.72, y: g.top + h * 0.64 }
        ];
        interiorSeeds.forEach((pt) => {
          const baseA = Math.random() * Math.PI * 2;
          for (let k = 0; k < 5; k++) {
            const ang = baseA + (k / 5) * Math.PI * 2;
            this.spawnRunner(pt.x, pt.y, ang, 0, 230 + Math.random() * 150, 200 + Math.random() * 65);
          }
          this._addGlint(pt.x, pt.y, 1.0);
        });
      }
    }

    // Tap after freezing: bloom a delicate 6-pointed ice crystal star right under her finger!
    spawnIceStar(x, y) {
      if (!this._inGlass(x, y, 16)) return;
      const base = Math.random() * Math.PI;
      for (let k = 0; k < 6; k++) {
        const ang = base + (k / 6) * Math.PI * 2;
        this.spawnRunner(x, y, ang, 1, 68 + Math.random() * 44, 210, {
          turnRate: 0,
          ignoreOccupancyDist: 65,
          isStar: true
        });
      }
      for (let i = 0; i < 6; i++) {
        this._addGlint(x + (Math.random() - 0.5) * 44, y + (Math.random() - 0.5) * 44, 1.0);
      }
    }

    // Warm human fingertip melts clear golden luminous windows through the frost!
    meltAt(x, y, radius, elapsed) {
      const r = radius || 46;
      const ctx = this.ctx;

      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      const grad = ctx.createRadialGradient(x, y, r * 0.35, x, y, r);
      grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
      grad.addColorStop(0.72, 'rgba(0, 0, 0, 0.88)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Clear occupancy cells inside melted circle so delicate new frost can regrow later
      const minC = Math.max(0, Math.floor((x - r) / this.cell));
      const maxC = Math.min(this.cols - 1, Math.ceil((x + r) / this.cell));
      const minR = Math.max(0, Math.floor((y - r) / this.cell));
      const maxR = Math.min(this.rows - 1, Math.ceil((y + r) / this.cell));
      const rSq = (r * 0.9) * (r * 0.9);
      for (let cy = minR; cy <= maxR; cy++) {
        for (let cx = minC; cx <= maxC; cx++) {
          const px = (cx + 0.5) * this.cell;
          const py = (cy + 0.5) * this.cell;
          if ((px - x) * (px - x) + (py - y) * (py - y) <= rSq) {
            const idx = cy * this.cols + cx;
            if (this.grid[idx] !== 0) {
              this.grid[idx] = 0;
              this.frostedCells = Math.max(0, this.frostedCells - 1);
            }
          }
        }
      }

      // Warm golden liquid shimmer rim
      if (this.meltGlows.length < 28) {
        this.meltGlows.push({ x, y, r: r * 0.95, life: 0.65, maxLife: 0.65 });
      }

      // Schedule gentle delicate baby frost tendrils to feather back in along the cool wet rim after ~5.5s
      if (this.regrowQueue.length < 36 && Math.random() < 0.32) {
        const ang = Math.random() * Math.PI * 2;
        this.regrowQueue.push({
          x: x + Math.cos(ang) * (r * 0.96),
          y: y + Math.sin(ang) * (r * 0.96),
          ang: ang + Math.PI + (Math.random() - 0.5) * 0.8,
          at: elapsed + 5.0 + Math.random() * 3.0
        });
      }
    }

    _addGlint(x, y, strength) {
      if (this.glints.length > 75) return;
      this.glints.push({
        x,
        y,
        size: 5 + Math.random() * 11 * (strength || 0.8),
        life: 0.55 + Math.random() * 0.9,
        maxLife: 1.45,
        phase: Math.random() * Math.PI * 2,
        warm: Math.random() > 0.35
      });
    }

    update(dt, elapsed, isFrozen) {
      const ctx = this.ctx;
      const sunX = this.vista.sunPos.x;
      const sunY = this.vista.sunPos.y;

      // Advance active dendritic frost-fern runners
      for (let i = this.runners.length - 1; i >= 0; i--) {
        const r = this.runners[i];
        const step = Math.min(18, r.speed * dt);
        if (step <= 0.1) continue;

        const subSteps = Math.max(1, Math.ceil(step / 3.8));
        const ds = step / subSteps;
        let alive = true;

        for (let s = 0; s < subSteps; s++) {
          const prevX = r.x;
          const prevY = r.y;

          // Organic sweeping frost-fern curvature
          if (!r.isStar) {
            r.angle += (r.turnRate + Math.sin(r.dist * 0.035 + r.turnWobble) * 0.25) * (ds * 0.015);
          }

          r.x += Math.cos(r.angle) * ds;
          r.y += Math.sin(r.angle) * ds;
          r.dist += ds;
          r.featherStep += ds;

          if (!this._inGlass(r.x, r.y, 2) || r.dist >= r.maxDist) {
            alive = false;
            break;
          }

          // Stop gracefully when hitting another fern frond (keeps feathery lacework crisp!)
          if (r.dist > r.ignoreOccupancyDist) {
            const idx = this._gridIdx(r.x, r.y);
            if (idx >= 0 && this.grid[idx] !== 0 && this.grid[idx] !== r.ownerTag) {
              alive = false;
              break;
            }
          }

          this._markCell(r.x, r.y, r.ownerTag);

          // Render realistic backlit ice crystal spine segment
          const lifeFrac = 1 - r.dist / r.maxDist;
          const spineW = (r.gen === 0 ? 2.6 : r.gen === 1 ? 1.85 : 1.15) * (0.45 + lifeFrac * 0.75);
          const distSun = Math.hypot(r.x - sunX, r.y - sunY);
          const sunWarmth = Math.max(0, 1 - distSun / 680);

          // 0. Soft translucent crystalline frost sheen halo hugging primary & secondary fronds!
          if (r.gen <= 1) {
            ctx.strokeStyle = sunWarmth > 0.35
              ? `rgba(255, 246, 224, ${0.11 + lifeFrac * 0.08})`
              : `rgba(222, 240, 255, ${0.11 + lifeFrac * 0.08})`;
            ctx.lineWidth = spineW + (r.gen === 0 ? 14 : 8);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(r.x, r.y);
            ctx.stroke();
          }

          // 1. Translucent icy blue refracted edge shadow (gives genuine 3D thickness on glass!)
          ctx.strokeStyle = `rgba(98, 154, 206, ${0.26 + lifeFrac * 0.14})`;
          ctx.lineWidth = spineW + 1.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(prevX - 1.4, prevY + 1.8);
          ctx.lineTo(r.x - 1.4, r.y + 1.8);
          ctx.stroke();

          // 2. Crisp white-silver crystalline ice core
          ctx.strokeStyle = sunWarmth > 0.35
            ? `rgba(255, 250, 238, ${0.74 + lifeFrac * 0.22})`
            : `rgba(240, 248, 255, ${0.72 + lifeFrac * 0.22})`;
          ctx.lineWidth = spineW;
          ctx.beginPath();
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(r.x, r.y);
          ctx.stroke();

          // 3. Delicate crystallographic feathery fern barbs (±52°) along both sides of the spine!
          const featherInterval = r.gen === 0 ? 4.8 : r.gen === 1 ? 4.2 : 5.2;
          if (r.featherStep >= featherInterval) {
            r.featherStep = 0;
            const barbLen = (r.gen === 0 ? 15 : r.gen === 1 ? 10.5 : 5.5) * (0.35 + lifeFrac * 0.82);
            const spread = 0.88; // ~50.4 degrees — classic dendritic fern frost angle!

            [-1, 1].forEach((side) => {
              const ba = r.angle + side * spread;
              const bx = r.x + Math.cos(ba) * barbLen;
              const by = r.y + Math.sin(ba) * barbLen;

              // Subtle icy blue translucent shadow barb
              ctx.strokeStyle = 'rgba(116, 174, 224, 0.22)';
              ctx.lineWidth = Math.max(0.7, spineW * 0.55);
              ctx.beginPath();
              ctx.moveTo(r.x - 0.9, r.y + 1.2);
              ctx.lineTo(bx - 0.9, by + 1.2);
              ctx.stroke();

              // Crystalline sunlit frost needle
              ctx.strokeStyle = sunWarmth > 0.3
                ? `rgba(255, 248, 226, ${0.56 + lifeFrac * 0.3})`
                : `rgba(238, 248, 255, ${0.55 + lifeFrac * 0.3})`;
              ctx.lineWidth = Math.max(0.6, spineW * 0.48);
              ctx.beginPath();
              ctx.moveTo(r.x, r.y);
              ctx.lineTo(bx, by);
              ctx.stroke();

              // Tertiary micro-pinnules on primary spines for photographic fern intricacy!
              if (r.gen === 0 && barbLen > 9) {
                const mx = r.x + Math.cos(ba) * barbLen * 0.55;
                const my = r.y + Math.sin(ba) * barbLen * 0.55;
                const subL = barbLen * 0.38;
                ctx.lineWidth = 0.65;
                ctx.beginPath();
                ctx.moveTo(mx, my);
                ctx.lineTo(mx + Math.cos(ba + side * 0.72) * subL, my + Math.sin(ba + side * 0.72) * subL);
                ctx.moveTo(mx, my);
                ctx.lineTo(mx + Math.cos(ba - side * 0.72) * subL, my + Math.sin(ba - side * 0.72) * subL);
                ctx.stroke();
              }
            });
          }

          // 4. Spawn daughter dendritic fern branches at authentic crystallographic intervals!
          if (r.gen < 2 && r.dist >= r.nextBranchAt && lifeFrac > 0.14) {
            const side = r.branchSide;
            r.branchSide *= -1;
            const branchAng = r.angle + side * (0.82 + Math.random() * 0.24);
            const childDist = (r.gen === 0 ? 105 + Math.random() * 115 : 38 + Math.random() * 38) * (0.45 + lifeFrac * 0.75);
            this.spawnRunner(r.x, r.y, branchAng, r.gen + 1, childDist, r.speed * 0.92, {
              turnRate: r.isStar ? 0 : side * (0.35 + Math.random() * 0.55),
              ignoreOccupancyDist: 16,
              isStar: r.isStar
            });
            r.nextBranchAt = r.dist + (r.gen === 0 ? 22 + Math.random() * 16 : 16 + Math.random() * 12);
          }

          // Occasional sparkling glint right at the active freezing crystal tip!
          if (Math.random() < 0.032) {
            this._addGlint(r.x, r.y, 0.85);
            if (isFrozen && Math.random() < 0.25) {
              this.audio.playFrostCrackle(0.55);
            }
          }
        }

        if (!alive) {
          this.runners.splice(i, 1);
        }
      }

      // Process gentle baby-frost regrowth along melted edges
      for (let i = this.regrowQueue.length - 1; i >= 0; i--) {
        const rq = this.regrowQueue[i];
        if (elapsed >= rq.at) {
          this.regrowQueue.splice(i, 1);
          if (isFrozen && this._inGlass(rq.x, rq.y, 8)) {
            this.spawnRunner(rq.x, rq.y, rq.ang, 1, 36 + Math.random() * 34, 65, {
              ignoreOccupancyDist: 18
            });
          }
        }
      }

      // Ambient sunlight diamond-facet twinkles across frosted glass
      if (isFrozen && Math.random() < 4.5 * dt) {
        const g = this.vista.glass;
        const gx = g.left + Math.random() * (g.right - g.left);
        const gy = g.top + Math.random() * (g.bottom - g.top);
        const idx = this._gridIdx(gx, gy);
        if (idx >= 0 && this.grid[idx] !== 0) {
          this._addGlint(gx, gy, 0.75);
        }
      }

      // Update glints & warm melt glows
      for (let i = this.glints.length - 1; i >= 0; i--) {
        this.glints[i].life -= dt;
        if (this.glints[i].life <= 0) this.glints.splice(i, 1);
      }
      for (let i = this.meltGlows.length - 1; i >= 0; i--) {
        this.meltGlows[i].life -= dt;
        if (this.meltGlows[i].life <= 0) this.meltGlows.splice(i, 1);
      }
    }

    draw(ctx) {
      // 1. Draw the intricate dendritic crystal canvas
      ctx.drawImage(this.canvas, 0, 0);

      // 2. Active growing crystal tips glow faintly like catching sunrise!
      if (this.runners.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < this.runners.length; i++) {
          const r = this.runners[i];
          const rad = r.gen === 0 ? 11 : 6.5;
          const g = ctx.createRadialGradient(r.x, r.y, 0.5, r.x, r.y, rad);
          g.addColorStop(0, 'rgba(255, 252, 240, 0.85)');
          g.addColorStop(0.45, 'rgba(202, 236, 255, 0.35)');
          g.addColorStop(1, 'rgba(202, 236, 255, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. Warm golden melt shimmer rings where her fingertip melted frost
      if (this.meltGlows.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < this.meltGlows.length; i++) {
          const m = this.meltGlows[i];
          const a = Math.max(0, m.life / m.maxLife);
          ctx.strokeStyle = `rgba(255, 236, 192, ${(a * 0.45).toFixed(3)})`;
          ctx.lineWidth = 3 * a;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. Delicate 4-point diamond sunlight facet glints across the ice crystals
      if (this.glints.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < this.glints.length; i++) {
          const gl = this.glints[i];
          const u = gl.life / gl.maxLife;
          const a = Math.sin(u * Math.PI);
          const s = gl.size * (0.65 + a * 0.5);

          ctx.strokeStyle = gl.warm
            ? `rgba(255, 246, 214, ${(a * 0.92).toFixed(3)})`
            : `rgba(218, 244, 255, ${(a * 0.92).toFixed(3)})`;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(gl.x - s, gl.y);
          ctx.lineTo(gl.x + s, gl.y);
          ctx.moveTo(gl.x, gl.y - s);
          ctx.lineTo(gl.x, gl.y + s);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 255, 255, ${(a * 0.95).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(gl.x, gl.y, 1.8 * a + 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  window.WinterWindow = window.WinterWindow || {};
  window.WinterWindow.FrostEngine = FrostEngine;
})();
