(function () {
  'use strict';

  class WindowSimulation {
    constructor(vista, frost, audio) {
      this.vista = vista;
      this.frost = frost;
      this.audio = audio;
      this.W = vista.W;
      this.H = vista.H;

      // Mutable condensation fog layer (starts 100% coated in milky steamed glass)
      this.fogCanvas = document.createElement('canvas');
      this.fogCanvas.width = this.W;
      this.fogCanvas.height = this.H;
      this.fogCtx = this.fogCanvas.getContext('2d');
      this.fogCtx.drawImage(vista.fogOutside, 0, 0);

      this.elapsed = 0; // Strictly real wall-clock seconds!
      this.coldProgress = 0; // 0.0 -> 1.0 until flash crystallization
      this.frozen = false;
      this.frozenAtSec = null;
      this.timeSinceFreeze = 0;
      this.fogOpacity = 1.0; // Sublimates softly as vapor deposits into ice crystals!
      this.freezeFlash = 0;

      this.lastUserTime = -10;
      this.hasUserInteracted = false;
      this._didIntroDrip = false;
      this._edgeCreepAccum = 0;

      // Track recent player wipe points so flash frost blooms DIRECTLY out of her own drawings!
      this.playerSeeds = [];
      this.pointers = new Map();

      // Real surface-tension condensation water droplets
      this.droplets = [];
      this._seedInitialMicroDroplets();
    }

    _seedInitialMicroDroplets() {
      const g = this.vista.glass;
      // Scatter ~22 quiet stationary condensation beads resting naturally on the steamed pane
      for (let i = 0; i < 22; i++) {
        this.droplets.push({
          x: g.left + 30 + Math.random() * (g.right - g.left - 60),
          y: g.top + 30 + Math.random() * (g.bottom - g.top - 90),
          r: 3.0 + Math.random() * 4.0,
          vx: 0,
          vy: 0,
          wobblePhase: Math.random() * Math.PI * 2,
          meanderSeed: Math.random() * 100,
          frozen: false,
          slipAt: 7.4 + Math.random() * 1.4
        });
      }
    }

    _inGlass(x, y) {
      const g = this.vista.glass;
      return x >= g.left + 4 && x <= g.right - 4 && y >= g.top + 4 && y <= g.bottom - 4;
    }

    _recordSeed(x, y) {
      if (!this._inGlass(x, y)) return;
      // Keep seeds well-spaced so crystal blooms look lush and balanced
      for (let i = 0; i < this.playerSeeds.length; i++) {
        if (Math.hypot(this.playerSeeds[i].x - x, this.playerSeeds[i].y - y) < 88) {
          return;
        }
      }
      this.playerSeeds.push({ x, y });
      if (this.playerSeeds.length > 24) {
        this.playerSeeds.shift();
      }
    }

    _spawnDroplet(x, y, r, initialVy) {
      if (!this._inGlass(x, y)) return;
      if (this.droplets.length >= 96) {
        // Replace oldest tiny static bead
        const idx = this.droplets.findIndex((d) => d.r < 6 && !d.frozen);
        if (idx >= 0) this.droplets.splice(idx, 1);
        else this.droplets.shift();
      }
      this.droplets.push({
        x,
        y,
        r: r || (5 + Math.random() * 4.5),
        vx: (Math.random() - 0.5) * 6,
        vy: initialVy || 0,
        wobblePhase: Math.random() * Math.PI * 2,
        meanderSeed: Math.random() * 100,
        frozen: false,
        slipAt: 7.2 + Math.random() * 1.3
      });
    }

    // Soft realistic wet wiping through the milky condensation fog
    wipeFogAt(x, y, radius, alpha) {
      const r = radius || 50;
      const a = alpha !== undefined ? alpha : 0.92;
      const ctx = this.fogCtx;

      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      const grad = ctx.createRadialGradient(x, y, r * 0.28, x, y, r);
      grad.addColorStop(0.0, `rgba(0, 0, 0, ${a})`);
      grad.addColorStop(0.68, `rgba(0, 0, 0, ${a * 0.85})`);
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Smooth continuous wet finger stroke between two points
    wipeFogSegment(x0, y0, x1, y1, radius) {
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const step = Math.max(8, radius * 0.34);
      const count = Math.max(1, Math.ceil(dist / step));
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        this.wipeFogAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radius, 0.88);
      }
    }

    _addColdProgress(amount) {
      if (this.frozen) return;
      this.coldProgress = Math.min(1.0, this.coldProgress + amount);
      if (this.coldProgress >= 1.0) {
        this.triggerFlashFreeze();
      }
    }

    // THE ONE BIG TRANSFORMATION: Supercooled Flash Crystallization (結露 → 窓霜)!
    triggerFlashFreeze() {
      if (this.frozen) return;
      this.frozen = true;
      this.frozenAtSec = Number(this.elapsed.toFixed(2));
      this.timeSinceFreeze = 0;
      this.freezeFlash = 1.0;

      this.audio.playFlashFreezeStart();

      // Freeze existing water droplets in place as sparkling ice beads & nucleation points
      const seeds = this.playerSeeds.slice();
      for (let i = 0; i < this.droplets.length; i++) {
        const d = this.droplets[i];
        d.frozen = true;
        d.vx = 0;
        d.vy = 0;
        if (d.r >= 7.0 && seeds.length < 18) {
          seeds.push({ x: d.x, y: d.y });
        }
      }

      // Launch sweeping, branching dendritic frost ferns across the entire windowpane!
      this.frost.launchFlashCrystallization(seeds);
    }

    // Unified Pointer / Touch Handlers (zero precision required, works anywhere on the glass!)
    onPointerDown(id, x, y) {
      this.audio.unlock();
      this.lastUserTime = this.elapsed;
      this.hasUserInteracted = true;

      this.pointers.set(id, { x, y, prevX: x, prevY: y, moved: 0 });
      if (!this._inGlass(x, y)) return;

      if (!this.frozen) {
        // BEFORE FREEZE: Tap creates a clear wet handprint-splash + glistening water droplets!
        this.wipeFogAt(x, y, 54, 0.96);
        this._recordSeed(x, y);
        this.audio.playWaterDrop(0.75);

        // Spawn 2-3 coalescing droplets at the lower edge of her wet tap
        this._spawnDroplet(x + (Math.random() - 0.5) * 18, y + 26, 7.8 + Math.random() * 2.8, 12);
        this._spawnDroplet(x + (Math.random() - 0.5) * 34, y + 10, 4.5 + Math.random() * 2.5, 0);

        this._addColdProgress(0.07);
      } else {
        // AFTER FREEZE: Tap chimes like a crystal glass bell & blooms a 6-pointed frost star!
        this.audio.playIceStarChime();
        this.frost.spawnIceStar(x, y);
        // Also gently warms a tiny glistening droplet right below
        if (Math.random() < 0.55) {
          this._spawnDroplet(x + (Math.random() - 0.5) * 14, y + 18, 6.2 + Math.random() * 2.5, 10);
        }
      }
    }

    onPointerMove(id, x, y) {
      const p = this.pointers.get(id);
      if (!p) return;

      const dx = x - p.x;
      const dy = y - p.y;
      const dist = Math.hypot(dx, dy);
      p.prevX = p.x;
      p.prevY = p.y;
      p.x = x;
      p.y = y;
      p.moved += dist;

      this.lastUserTime = this.elapsed;
      this.hasUserInteracted = true;

      if (dist < 1.2 || !this._inGlass(x, y)) return;
      const speedNorm = Math.min(1, dist / 30);

      if (!this.frozen) {
        // BEFORE FREEZE: Silky wet wiping reveals the luminous winter morning outside!
        const brushR = 46 + speedNorm * 14;
        this.wipeFogSegment(p.prevX, p.prevY, x, y, brushR);
        this.audio.playGlassWipe(speedNorm);

        if (Math.random() < 0.24) {
          this._recordSeed(x, y);
        }
        // Deposit sliding water beads along wiped rim
        if (Math.random() < 0.28) {
          this._spawnDroplet(
            x + (Math.random() - 0.5) * 28,
            y + 18 + Math.random() * 14,
            5.2 + Math.random() * 4.4,
            8
          );
        }

        // Accumulate exposure to freezing winter air (~10-20s of playful wiping triggers flash frost!)
        this._addColdProgress(0.00055 * Math.min(28, dist));
      } else {
        // AFTER FREEZE: Her warm fingertip MELTS clear golden sunlit ribbons through the crystal forest!
        const meltStep = Math.max(10, 18);
        const steps = Math.max(1, Math.ceil(dist / meltStep));
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const mx = p.prevX + dx * t;
          const my = p.prevY + dy * t;
          this.frost.meltAt(mx, my, 42 + speedNorm * 10, this.elapsed);
          this.wipeFogAt(mx, my, 46, 0.9);
        }
        this.audio.playWarmMelt(speedNorm);

        // Spawn fresh sparkling liquid meltwater droplets trickling down through the crystals!
        if (Math.random() < 0.34) {
          this._spawnDroplet(
            x + (Math.random() - 0.5) * 20,
            y + 20,
            6.8 + Math.random() * 3.4,
            18
          );
          if (Math.random() < 0.35) this.audio.playWaterDrop(0.45);
        }
      }
    }

    onPointerUp(id) {
      this.pointers.delete(id);
    }

    update(dt, wallDt) {
      const realDt = wallDt !== undefined ? wallDt : dt;
      this.elapsed += realDt;

      if (this.freezeFlash > 0) {
        this.freezeFlash = Math.max(0, this.freezeFlash - realDt * 0.95);
      }

      // Organic zero-text visual invitation at t = 2.2s if untouched:
      // One real heavy condensation drop breaks loose near the golden sun and trickles down carving a clear track!
      if (!this._didIntroDrip && !this.hasUserInteracted && this.elapsed >= 2.2) {
        this._didIntroDrip = true;
        this._spawnDroplet(this.vista.sunPos.x - 45, this.vista.glass.top + 38, 11.2, 26);
        this._spawnDroplet(this.vista.sunPos.x - 210, this.vista.glass.top + 85, 9.6, 18);
      }

      if (!this.frozen) {
        // Automatic failsafe: real winter morning cold steadily creeps in from t=4s -> triggers at ~36-39 real seconds even with ZERO touches!
        if (this.elapsed >= 4.0) {
          const idle = this.elapsed - this.lastUserTime > 4.0;
          const passiveRate = idle ? 0.0305 : 0.0155;
          this._addColdProgress(passiveRate * realDt);
        }

        // Subtle realistic pre-freeze edge frost creeping gently inward as temperature nears 0°C
        if (this.coldProgress > 0.25) {
          const creepRate = (this.coldProgress - 0.25) * 2.8;
          this._edgeCreepAccum += creepRate * realDt;
          if (this._edgeCreepAccum >= 1.0) {
            this._edgeCreepAccum = 0;
            this.frost.creepEdgeFrost(this.coldProgress);
          }
        }
      } else {
        this.timeSinceFreeze += realDt;
        // Wegener-Bergeron-Findeisen sublimation: as ice crystals bloom across the pane,
        // surrounding hazy mist vapor deposits onto the crystals, clearing the sky behind the sparkling frost!
        const targetFogOpacity = 0.12;
        this.fogOpacity += (targetFogOpacity - this.fogOpacity) * Math.min(1, realDt * 0.72);
      }

      // Update real gravity + surface-tension + coalescing water droplets
      this._updateDroplets(dt);

      // Update real-time dendritic frost crystal growth & sparkles
      this.frost.update(dt, this.elapsed, this.frozen);
    }

    _updateDroplets(dt) {
      const g = this.vista.glass;

      for (let i = this.droplets.length - 1; i >= 0; i--) {
        const d = this.droplets[i];
        if (d.frozen) continue;

        // Droplets heavy enough to overcome surface-tension stiction slide down under gravity!
        if (d.r >= d.slipAt) {
          const weightFactor = (d.r - d.slipAt + 1.2) * 26;
          d.vy = Math.min(260, d.vy + weightFactor * dt);
          // Natural subtle glass-roughness meandering
          d.vx = Math.sin(d.y * 0.025 + d.meanderSeed) * (10 + d.r * 1.1);

          const prevX = d.x;
          const prevY = d.y;
          d.x += d.vx * dt;
          d.y += d.vy * dt;

          // Carve a realistic thin clear glistening trail through the milky fog as the drop slides!
          if (!this.frozen) {
            this.wipeFogSegment(prevX, prevY, d.x, d.y, Math.max(5, d.r * 1.05));
            // Slightly grow by absorbing micro-condensation mist along its path
            d.r = Math.min(14.5, d.r + 0.004 * Math.abs(d.y - prevY));
          }

          // Leave tiny trailing micro-beads behind large sliding drops
          if (d.r > 9.2 && Math.random() < 2.2 * dt && this.droplets.length < 90) {
            this._spawnDroplet(prevX + (Math.random() - 0.5) * 4, prevY - d.r * 0.8, 2.8 + Math.random() * 1.8, 0);
          }
        } else {
          d.vy *= Math.pow(0.05, dt);
          d.vx *= Math.pow(0.05, dt);
        }

        // Reach bottom wooden windowsill -> pool & disappear softly
        if (d.y > g.bottom - 5) {
          this.droplets.splice(i, 1);
          continue;
        }
        if (d.x < g.left + 8) d.x = g.left + 8;
        if (d.x > g.right - 8) d.x = g.right - 8;
      }

      // Volume-conserving droplet coalescence! (Merging drops grow heavier & accelerate!)
      for (let i = 0; i < this.droplets.length; i++) {
        const a = this.droplets[i];
        if (a.frozen) continue;
        for (let j = this.droplets.length - 1; j > i; j--) {
          const b = this.droplets[j];
          if (b.frozen) continue;
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < (a.r + b.r) * 0.82) {
            // Merge b into a conserving spherical volume
            const rNew = Math.min(15.5, Math.cbrt(a.r * a.r * a.r + b.r * b.r * b.r));
            a.x = (a.x * a.r + b.x * b.r) / (a.r + b.r);
            a.y = (a.y * a.r + b.y * b.r) / (a.r + b.r);
            a.r = rNew;
            a.vy = Math.max(a.vy, b.vy) + 12;
            this.droplets.splice(j, 1);
            if (rNew > 8.2 && Math.random() < 0.35) {
              this.audio.playWaterDrop(0.5);
            }
          }
        }
      }
    }

    draw(ctx) {
      const g = this.vista.glass;

      // 1. Crisp sunlit winter morning vista right outside the glass
      ctx.drawImage(this.vista.sharpOutside, 0, 0);

      // 2. Milky steamed condensation fog layer (optically blurred outside + micro-beads)
      if (this.fogOpacity > 0.01) {
        ctx.save();
        ctx.globalAlpha = this.fogOpacity;
        ctx.drawImage(this.fogCanvas, 0, 0);
        ctx.restore();
      }

      // 3. Real optical refracting water droplets on the glass!
      this._drawDroplets(ctx);

      // 4. Intricate dendritic frost-fern crystals & diamond sunlight glints!
      this.frost.draw(ctx);

      // 5. Subtle warm indoor glass reflection sheen & brief crystallization luminous shimmer
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const sheen = ctx.createLinearGradient(g.left, g.top, g.right * 0.72, g.bottom * 0.72);
      sheen.addColorStop(0.0, 'rgba(255, 250, 240, 0.08)');
      sheen.addColorStop(0.28, 'rgba(255, 250, 240, 0.02)');
      sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
      sheen.addColorStop(1.0, 'rgba(220, 240, 255, 0.05)');
      ctx.fillStyle = sheen;
      ctx.fillRect(g.left, g.top, g.right - g.left, g.bottom - g.top);

      if (this.freezeFlash > 0.01) {
        const rad = ctx.createRadialGradient(this.W * 0.55, this.H * 0.45, 40, this.W * 0.5, this.H * 0.5, 860);
        rad.addColorStop(0, `rgba(232, 248, 255, ${(this.freezeFlash * 0.38).toFixed(3)})`);
        rad.addColorStop(0.6, `rgba(255, 248, 224, ${(this.freezeFlash * 0.22).toFixed(3)})`);
        rad.addColorStop(1, 'rgba(220, 242, 255, 0)');
        ctx.fillStyle = rad;
        ctx.fillRect(g.left, g.top, g.right - g.left, g.bottom - g.top);
      }
      ctx.restore();

      // 6. Real wooden home window frame & dark-bronze sash sealing the perimeter
      ctx.drawImage(this.vista.frameCanvas, 0, 0);
    }

    _drawDroplets(ctx) {
      const sharp = this.vista.sharpOutside;

      for (let i = 0; i < this.droplets.length; i++) {
        const d = this.droplets[i];
        const stretch = d.frozen ? 1.0 : Math.min(1.42, 1.0 + d.vy * 0.0022);
        const rx = d.r / Math.sqrt(stretch);
        const ry = d.r * stretch;

        ctx.save();
        ctx.translate(d.x, d.y);

        // Soft drop shadow cast down-left from the morning sun
        ctx.fillStyle = 'rgba(28, 42, 58, 0.26)';
        ctx.beginPath();
        ctx.ellipse(-1.4, 2.2, rx * 0.98, ry * 0.96, 0, 0, Math.PI * 2);
        ctx.fill();

        // Organic teardrop / bead contour
        ctx.beginPath();
        if (stretch > 1.08) {
          ctx.moveTo(0, -ry * 1.15);
          ctx.bezierCurveTo(rx * 1.05, -ry * 0.25, rx * 1.12, ry * 0.85, 0, ry);
          ctx.bezierCurveTo(-rx * 1.12, ry * 0.85, -rx * 1.05, -ry * 0.25, 0, -ry * 1.15);
        } else {
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        }
        ctx.closePath();

        if (d.frozen) {
          // Frozen crystalline ice bead!
          const fg = ctx.createRadialGradient(rx * 0.25, -ry * 0.25, 0.5, 0, 0, ry * 1.1);
          fg.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
          fg.addColorStop(0.55, 'rgba(218, 238, 252, 0.72)');
          fg.addColorStop(1, 'rgba(148, 192, 224, 0.55)');
          ctx.fillStyle = fg;
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
          ctx.lineWidth = 0.9;
          ctx.stroke();
        } else {
          // Real optical liquid lens refraction: inverted miniature sample of the morning sky inside the bead!
          ctx.save();
          ctx.clip();
          const sampleSize = Math.max(24, d.r * 5.2);
          const sx = Math.max(0, Math.min(this.W - sampleSize, d.x - sampleSize * 0.5));
          const sy = Math.max(0, Math.min(this.H - sampleSize, d.y - sampleSize * 0.5));
          ctx.scale(1, -1);
          ctx.drawImage(sharp, sx, sy, sampleSize, sampleSize, -rx * 1.25, -ry * 1.25, rx * 2.5, ry * 2.5);
          ctx.restore();

          // Dark upper meniscus rim + bright sunlit caustic crescent concentrated at bottom of drop!
          const innerGrad = ctx.createLinearGradient(0, -ry, 0, ry);
          innerGrad.addColorStop(0.0, 'rgba(32, 54, 78, 0.34)');
          innerGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
          innerGrad.addColorStop(0.88, 'rgba(255, 248, 224, 0.58)');
          innerGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.72)');
          ctx.fillStyle = innerGrad;
          ctx.fill();

          // Crisp glass meniscus outline
          ctx.strokeStyle = 'rgba(42, 66, 92, 0.28)';
          ctx.lineWidth = 0.85;
          ctx.stroke();

          // Razor-sharp tiny white specular window glint on upper-right
          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.beginPath();
          ctx.ellipse(rx * 0.32, -ry * 0.34, Math.max(1.1, rx * 0.24), Math.max(0.8, ry * 0.16), -0.45, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    }

    getSnapshot() {
      return {
        elapsed: Number(this.elapsed.toFixed(2)),
        coldProgress: Number(this.coldProgress.toFixed(3)),
        frozen: this.frozen,
        frozenAtSec: this.frozenAtSec,
        timeSinceFreeze: Number(this.timeSinceFreeze.toFixed(2)),
        fogOpacity: Number(this.fogOpacity.toFixed(3)),
        frostCoverage: Number(this.frost.getCoverageRatio().toFixed(3)),
        activeRunners: this.frost.runners.length,
        dropletCount: this.droplets.length
      };
    }
  }

  window.WinterWindow = window.WinterWindow || {};
  window.WinterWindow.WindowSimulation = WindowSimulation;
})();
