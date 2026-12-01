(function () {
  window.FrostWindow = window.FrostWindow || {};

  const {
    FrostSoundEngine,
    WinterWindowView,
    FrostSystem,
    DropletSystem
  } = window.FrostWindow;

  class FrostWindowApp {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.sound = new FrostSoundEngine();
      this.view = new WinterWindowView();
      this.frost = new FrostSystem();
      this.droplets = new DropletSystem();

      this.W = window.innerWidth;
      this.H = window.innerHeight;
      this.dpr = Math.min(2, window.devicePixelRatio || 1);

      this.pointers = new Map();
      this.ripples = []; // Subtle cold/warm tactile glass touch rings

      this.time = 0;
      this.elapsed = 0;
      this.phase = 'before'; // 'before' | 'freezing' | 'frozen'
      this.freezeEnergy = 0; // 0..100 triggers flash crystallization!
      this.seedCount = 0;
      this.playerInteractions = 0;
      this.meltInteractions = 0;
      this.bigChangeStartTime = null;
      this.bigChangeCompleteTime = null;

      this.autoChillTimer = 3.2;
      this.introSeedDone = false;
      this.meltingIntensity = 0;

      this._setupUI();
      this._setupInput();
      this._resize();
      window.addEventListener('resize', () => this._resize());

      this.resetGame();
      this._lastFrame = performance.now();
      requestAnimationFrame((t) => this._loop(t));
    }

    _setupUI() {
      const btnSound = document.getElementById('btn-sound');
      const btnReset = document.getElementById('btn-reset');
      const icoOn = btnSound.querySelector('.ico-sound-on');
      const icoOff = btnSound.querySelector('.ico-sound-off');

      btnSound.addEventListener('pointerdown', (e) => e.stopPropagation());
      btnSound.addEventListener('click', (e) => {
        e.stopPropagation();
        this.sound.unlock();
        const nextMuted = !this.sound.muted;
        this.sound.setMuted(nextMuted);
        icoOn.style.display = nextMuted ? 'none' : 'block';
        icoOff.style.display = nextMuted ? 'block' : 'none';
      });

      btnReset.addEventListener('pointerdown', (e) => e.stopPropagation());
      btnReset.addEventListener('click', (e) => {
        e.stopPropagation();
        this.sound.unlock();
        this.resetGame();
      });
    }

    _resize() {
      this.W = window.innerWidth;
      this.H = window.innerHeight;
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.canvas.width = Math.round(this.W * this.dpr);
      this.canvas.height = Math.round(this.H * this.dpr);
      this.canvas.style.width = this.W + 'px';
      this.canvas.style.height = this.H + 'px';

      this.view.resize(this.W, this.H, this.dpr);
      this.frost.resize(this.W, this.H, this.view.framePad);
      this.droplets.resize(this.W, this.H, this.view.framePad);
    }

    resetGame() {
      this.frost.clear();
      this.droplets.reset();
      this.ripples = [];
      this.pointers.clear();

      this.elapsed = 0;
      this.phase = 'before';
      this.freezeEnergy = 0;
      this.seedCount = 0;
      this.playerInteractions = 0;
      this.meltInteractions = 0;
      this.bigChangeStartTime = null;
      this.bigChangeCompleteTime = null;
      this.autoChillTimer = 3.2;
      this.introSeedDone = false;
      this.meltingIntensity = 0;
      this.sound.setMeltingIntensity(0);
      this._exposeState();
    }

    _clampToGlass(px, py) {
      const pad = this.view.framePad + 8;
      return {
        x: Math.max(pad, Math.min(this.W - pad, px)),
        y: Math.max(pad, Math.min(this.H - pad, py))
      };
    }

    _setupInput() {
      const c = this.canvas;
      const toPx = (e) => {
        const rect = c.getBoundingClientRect();
        return this._clampToGlass(e.clientX - rect.left, e.clientY - rect.top);
      };

      c.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        c.setPointerCapture(e.pointerId);
        this.sound.unlock();
        const pt = toPx(e);
        this.playerInteractions++;

        this.pointers.set(e.pointerId, {
          x: pt.x,
          y: pt.y,
          dragDist: 0,
          meltDropAccum: 0
        });

        if (this.phase === 'before') {
          // Tap on supercooled wet glass -> nucleate a sparkling 6-fold ice crystal right under the fingertip!
          this._spawnPlayerCrystal(pt.x, pt.y, 58 + Math.random() * 28, 8.8);
          this.droplets.interactAt(pt.x, pt.y, 0, 12, 46, this.sound);
        } else if (this.phase === 'freezing') {
          // Tapping during the flash-freeze adds joyful extra star crystals!
          this.frost.nucleateCrystal(pt.x, pt.y, { radius: 95 + Math.random() * 45, isFlash: true });
          this.sound.playCrystalSeed(1.0);
          this._addRipple(pt.x, pt.y, false);
        } else if (this.phase === 'frozen') {
          // AFTER the Big Change: warm fingertip melts a crisp clear peephole right through the frost!
          const melted = this.frost.meltAt(pt.x, pt.y, 44);
          this.meltInteractions++;
          this.meltingIntensity = 1.0;
          this._addRipple(pt.x, pt.y, true);
          if (melted > 0.05) {
            // Spawn warm glistening meltwater beads at the rim of the melted peephole!
            for (let i = 0; i < 2; i++) {
              const a = Math.PI * 0.25 + Math.random() * Math.PI * 0.5;
              this.droplets.spawnMeltDroplet(
                pt.x + Math.cos(a) * 28,
                pt.y + Math.sin(a) * 28,
                6.5 + Math.random() * 4.0
              );
            }
            this.sound.playDropMerge(0.75);
          } else {
            this.droplets.interactAt(pt.x, pt.y, 0, 14, 42, this.sound);
          }
        }
      });

      c.addEventListener('pointermove', (e) => {
        const p = this.pointers.get(e.pointerId);
        if (!p) return;
        const pt = toPx(e);
        const dx = pt.x - p.x;
        const dy = pt.y - p.y;
        const step = Math.hypot(dx, dy);
        if (step < 1.5) return;

        if (this.phase === 'before') {
          // Dragging pushes & coalesces real water droplets AND seeds shimmering crystal trails!
          this.droplets.interactAt(pt.x, pt.y, dx * 6, dy * 6, 42, this.sound);
          p.dragDist += step;
          if (p.dragDist >= 56) {
            p.dragDist = 0;
            this._spawnPlayerCrystal(pt.x, pt.y, 44 + Math.random() * 24, 5.2);
          }
        } else if (this.phase === 'freezing') {
          p.dragDist += step;
          if (p.dragDist >= 70) {
            p.dragDist = 0;
            this.frost.nucleateCrystal(pt.x, pt.y, { radius: 85, isFlash: true });
            this.sound.playCrystalSeed(0.8);
          }
        } else if (this.phase === 'frozen') {
          // Warm finger smoothly melts crystal-clear drawings through the frosted glass!
          const melted = this.frost.meltAt(pt.x, pt.y, 40, p.x, p.y);
          this.droplets.interactAt(pt.x, pt.y, dx * 4.5, dy * 4.5, 36, null);
          if (melted > 0.04) {
            this.meltInteractions++;
            this.meltingIntensity = Math.min(1, this.meltingIntensity + 0.65);
            p.meltDropAccum += step;
            if (p.meltDropAccum >= 52) {
              p.meltDropAccum = 0;
              this.droplets.spawnMeltDroplet(
                pt.x + (Math.random() - 0.5) * 18,
                pt.y + 12 + Math.random() * 10,
                6.2 + Math.random() * 4.6
              );
            }
          }
        }

        p.x = pt.x;
        p.y = pt.y;
      });

      const endPointer = (e) => {
        this.pointers.delete(e.pointerId);
      };
      c.addEventListener('pointerup', endPointer);
      c.addEventListener('pointercancel', endPointer);
    }

    _addRipple(x, y, isWarm) {
      this.ripples.push({
        x,
        y,
        r: 8,
        maxR: isWarm ? 56 : 44,
        alpha: 0.62,
        isWarm
      });
    }

    _spawnPlayerCrystal(x, y, radius, energyGain) {
      this.frost.nucleateCrystal(x, y, { radius, isFlash: false });
      this.seedCount++;
      this.freezeEnergy = Math.min(100, this.freezeEnergy + energyGain);
      this.sound.playCrystalSeed(0.95);
      this._addRipple(x, y, false);
    }

    // Natural winter chill nucleating frost along cold window edges (automatic insurance if barely touched!)
    _spawnColdEdgeCrystal() {
      const pad = this.view.framePad + 22;
      const edge = Math.floor(Math.random() * 4);
      let x, y;
      if (edge === 0) { // top chilled edge
        x = pad + Math.random() * (this.W - pad * 2);
        y = pad + Math.random() * (this.H * 0.16);
      } else if (edge === 1) { // bottom chilled sill
        x = pad + Math.random() * (this.W - pad * 2);
        y = this.H - pad - Math.random() * (this.H * 0.16);
      } else if (edge === 2) { // left frame
        x = pad + Math.random() * (this.W * 0.16);
        y = pad + Math.random() * (this.H - pad * 2);
      } else { // right frame
        x = this.W - pad - Math.random() * (this.W * 0.16);
        y = pad + Math.random() * (this.H - pad * 2);
      }
      this.frost.nucleateCrystal(x, y, { radius: 52 + Math.random() * 34, isFlash: false });
      this.seedCount++;
      this.freezeEnergy = Math.min(100, this.freezeEnergy + 7.6);
      this.sound.playCrystalSeed(0.55);
    }

    _triggerBigChange() {
      if (this.phase !== 'before') return;
      this.phase = 'freezing';
      this.bigChangeStartTime = this.elapsed;
      this.frost.triggerFlashFreeze();
      this.sound.playCrystalSeed(1.15);
    }

    _update(dt) {
      this.time += dt;
      this.elapsed += dt;

      this.view.update(dt);
      this.frost.update(dt, this.sound);
      this.droplets.update(dt, this.frost, this.sound, this.phase);

      // Update touch ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += dt * 110;
        rp.alpha -= dt * 1.45;
        if (rp.alpha <= 0 || rp.r > rp.maxR) this.ripples.splice(i, 1);
      }

      // Decay warm-finger melting audio cleanly when finger stops moving
      this.meltingIntensity = Math.max(0, this.meltingIntensity - dt * 3.8);
      this.sound.setMeltingIntensity(this.meltingIntensity);

      if (this.phase === 'before') {
        // Subtle natural zero-text visual cue at t=0.6s: one small delicate ice star forms near upper-left chilled glass!
        if (!this.introSeedDone && this.elapsed >= 0.6) {
          this.introSeedDone = true;
          this.frost.nucleateCrystal(this.W * 0.18, this.H * 0.24, { radius: 46, isFlash: false });
          this.seedCount++;
        }

        // Steady winter chill + automatic edge nucleation insurance (guarantees Big Change < 60s even with 0 touches!)
        this.freezeEnergy = Math.min(100, this.freezeEnergy + dt * 0.62);
        this.autoChillTimer -= dt;
        if (this.autoChillTimer <= 0) {
          this.autoChillTimer = 3.2 + Math.random() * 0.6;
          this._spawnColdEdgeCrystal();
        }

        // Trigger the ONE BIG CHANGE when critical nucleation is reached (or hard ceiling at 41s!)
        if (this.freezeEnergy >= 100 || this.elapsed >= 41) {
          this._triggerBigChange();
        }
      } else if (this.phase === 'freezing') {
        if ((this.frost.coverage >= 0.90 && this.frost.flashElapsed >= 3.2) || this.frost.flashElapsed >= 5.2) {
          this.phase = 'frozen';
          this.bigChangeCompleteTime = this.elapsed;
        }
      }

      this._exposeState();
    }

    _exposeState() {
      window.__GAME_STATE__ = {
        elapsed: Number(this.elapsed.toFixed(2)),
        phase: this.phase,
        freezeEnergy: Number(this.freezeEnergy.toFixed(1)),
        frostCoverage: Number(this.frost.coverage.toFixed(3)),
        activeCrystalTips: this.frost.tips.length,
        seedCount: this.seedCount,
        dropletCount: this.droplets.droplets.length,
        playerInteractions: this.playerInteractions,
        meltInteractions: this.meltInteractions,
        bigChangeStartTime: this.bigChangeStartTime !== null ? Number(this.bigChangeStartTime.toFixed(2)) : null,
        bigChangeCompleteTime: this.bigChangeCompleteTime !== null ? Number(this.bigChangeCompleteTime.toFixed(2)) : null
      };
    }

    _draw() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 1. Crisp, luminous winter morning view outside the window
      this.view.drawClearView(ctx, this.time);

      // 2. Backlit frosted-glass transmission + silver-white dendritic frost crystal lattice!
      this.frost.draw(ctx, this.view.frostedBg, this.time);

      // 3. Real optical refractive condensation & meltwater droplets gliding over the glass!
      this.droplets.draw(ctx, this.view.clearBg);

      // 4. Subtle tactile touch rings (icy crystalline ring before freeze, warm golden ring when melting!)
      for (const rp of this.ripples) {
        ctx.save();
        ctx.strokeStyle = rp.isWarm
          ? `rgba(255, 240, 205, ${rp.alpha})`
          : `rgba(232, 248, 255, ${rp.alpha})`;
        ctx.lineWidth = rp.isWarm ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Real wooden home window sash framing the glass pane
      this.view.drawFrame(ctx);

      ctx.restore();
    }

    _loop(now) {
      const realDt = Math.min(0.25, Math.max(0.001, (now - this._lastFrame) / 1000));
      this._lastFrame = now;
      // Sub-step physics at <= 0.04s so crystal growth & droplets stay silky AND wall-clock 60s timing stays exact!
      let remaining = realDt;
      while (remaining > 0.0001) {
        const step = Math.min(0.04, remaining);
        this._update(step);
        remaining -= step;
      }
      this._draw();
      requestAnimationFrame((t) => this._loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.frostWindowApp = new FrostWindowApp();
  });
})();
