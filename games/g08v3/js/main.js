(function () {
  window.SandboxRiver = window.SandboxRiver || {};

  const {
    SandboxSoundEngine,
    SandWaterSim,
    SandboxProps
  } = window.SandboxRiver;

  class SandboxRiverApp {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.sound = new SandboxSoundEngine();
      this.sim = new SandWaterSim(160, 112);
      this.props = new SandboxProps();

      this.W = window.innerWidth;
      this.H = window.innerHeight;
      this.dpr = Math.min(2, window.devicePixelRatio || 1);

      this.pointers = new Map();
      this.time = 0;
      this.elapsed = 0;

      this.phase = 'before'; // 'before' | 'flooding' | 'flooded'
      this.floodElapsed = 0;
      this.bigChangeStartTime = null;
      this.bigChangeCompleteTime = null;

      this.faucetBoostTimer = 0;
      this.playerInteractions = 0;
      this.digActivity = 0;
      this.digIsWet = false;
      this.postFloodDigs = 0;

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

      const pad = Math.max(18, Math.round(Math.min(this.W, this.H) * 0.025));
      this.props.resize(this.W, this.H, pad);
    }

    resetGame() {
      this.sim.reset();
      this.props.reset();
      this.pointers.clear();

      this.elapsed = 0;
      this.phase = 'before';
      this.floodElapsed = 0;
      this.bigChangeStartTime = null;
      this.bigChangeCompleteTime = null;
      this.faucetBoostTimer = 0;
      this.playerInteractions = 0;
      this.digActivity = 0;
      this.digIsWet = false;
      this.postFloodDigs = 0;
      this.sound.setDigging(0, false);
      this._exposeState();
    }

    _setupInput() {
      const c = this.canvas;
      const toNorm = (e) => {
        const rect = c.getBoundingClientRect();
        return {
          x: Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width)),
          y: Math.max(0.03, Math.min(0.97, (e.clientY - rect.top) / rect.height))
        };
      };

      c.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        c.setPointerCapture(e.pointerId);
        this.sound.unlock();
        const pt = toNorm(e);
        this.playerInteractions++;

        // Tapping the chrome park faucet opens it wide for a joyful surge of water!
        if (this.props.hitTestFaucet(pt.x, pt.y)) {
          this.faucetBoostTimer = Math.min(4.0, this.faucetBoostTimer + 2.2);
          this.sound.playSplash(1.0);
          this.props.addRipple(this.props.faucet.spoutX + 0.03, this.props.faucet.spoutY, 58);
          return;
        }

        this.pointers.set(e.pointerId, { x: pt.x, y: pt.y });

        const s = this.sim.sampleAt(pt.x, pt.y);
        if (s.water > 0.035) {
          // Tapping water splashes ripples & nudges floating leaf-boats / acorns!
          this.props.addRipple(pt.x, pt.y, 48);
          this.props.nudgeNear(pt.x, pt.y, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2, this.sound);
          this.sound.playSplash(0.85);
          // Slightly boost water splash wave
          this.sim.addWaterSource(pt.x, pt.y, 0.03, 0.015);
        } else {
          // Tapping dry sand scoops a nice smooth hollow pond!
          const canCutDam = this.elapsed >= 9 || this.sim.totalDugVolume >= 1200;
          const res = this.sim.digStroke(pt.x, pt.y, pt.x, pt.y, 0.046, 0.24, canCutDam);
          this.props.nudgeNear(pt.x, pt.y, 0, 0, this.sound);
          this.digActivity = Math.min(1, this.digActivity + 0.65);
          this.digIsWet = res.hitWet;
          if (this.phase === 'flooded') this.postFloodDigs++;
          if (this.phase === 'before' && res.cutDamY !== null) {
            this._triggerDamBreach(res.cutDamY);
          }
        }
      });

      c.addEventListener('pointermove', (e) => {
        const prev = this.pointers.get(e.pointerId);
        if (!prev) return;
        const pt = toNorm(e);
        const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
        if (dist < 0.002) return;

        // Carve real smooth sunlit riverbeds with displaced sand berms!
        const canCutDam = this.elapsed >= 9 || this.sim.totalDugVolume >= 1200;
        const res = this.sim.digStroke(prev.x, prev.y, pt.x, pt.y, 0.044, 0.18, canCutDam);

        const dvx = (pt.x - prev.x) * 8;
        const dvy = (pt.y - prev.y) * 8;
        this.props.nudgeNear(pt.x, pt.y, dvx, dvy, this.sound);

        const s = this.sim.sampleAt(pt.x, pt.y);
        if (s.water > 0.035) {
          if (Math.random() < 0.35) this.props.addRipple(pt.x, pt.y, 38);
          if (Math.random() < 0.14) this.sound.playSplash(0.6);
        } else if (res.dugHere > 0.01) {
          this.digActivity = Math.min(1, this.digActivity + Math.min(0.6, dist * 14));
          this.digIsWet = res.hitWet;
          if (this.phase === 'flooded') this.postFloodDigs++;
        }

        if (this.phase === 'before' && res.cutDamY !== null) {
          this._triggerDamBreach(res.cutDamY);
        }

        prev.x = pt.x;
        prev.y = pt.y;
      });

      const endPointer = (e) => {
        this.pointers.delete(e.pointerId);
      };
      c.addEventListener('pointerup', endPointer);
      c.addEventListener('pointercancel', endPointer);
    }

    // THE ONE BIG CHANGE: The brimming sand dam bursts open and a shimmering flood surges down the sandbox!
    _triggerDamBreach(breachY) {
      if (this.phase !== 'before') return;
      this.phase = 'flooding';
      this.floodElapsed = 0;
      this.bigChangeStartTime = this.elapsed;

      const by = breachY !== undefined ? breachY : this.sim.lastBreachY;
      this.sim.openDamBreach(by, 0.14);

      // If the player hasn't dug much (e.g., zero-touch idle insurance), real hydraulic surge carves
      // a natural winding forked riverbed across the dry sandbox so the flood forms a dramatic braided river & lagoons!
      if (this.sim.totalDugVolume < 450) {
        const pts1 = [
          [0.24, by], [0.36, by - 0.05], [0.50, by - 0.12], [0.68, 0.35], [0.80, 0.38], [0.90, 0.46]
        ];
        const pts2 = [
          [0.34, by], [0.48, by + 0.10], [0.64, 0.65], [0.78, 0.68], [0.90, 0.62]
        ];
        for (const path of [pts1, pts2]) {
          for (let i = 0; i < path.length - 1; i++) {
            this.sim.digStroke(path[i][0], path[i][1], path[i + 1][0], path[i + 1][1], 0.050, 0.34, true);
          }
        }
      }

      this.sound.playDamBreach();
      this.props.addRipple(0.26, by, 72);
    }

    _update(dt) {
      this.time += dt;
      this.elapsed += dt;

      if (this.faucetBoostTimer > 0) {
        this.faucetBoostTimer = Math.max(0, this.faucetBoostTimer - dt);
      }

      // Compute authentic faucet water flow rate based on physical phase!
      let flowVisual = 0.28;
      let waterInflow = 0.0;

      if (this.phase === 'before') {
        // Gentle steady park faucet visibly raising reservoir water toward the dam crest!
        const digFactor = Math.min(1, this.sim.totalDugVolume / 1100);
        const boost = this.faucetBoostTimer > 0 ? 0.55 : 0;
        flowVisual = 0.28 + digFactor * 0.30 + boost * 0.45;
        waterInflow = (0.11 + digFactor * 0.16 + boost * 0.38) * dt;

        this.sim.addWaterSource(0.115, 0.48, 0.048, waterInflow);

        // Real hydrostatic overtopping OR active digging readiness OR idle 36.5s overtop guarantee!
        const overtopped = this.sim.reservoirLevel >= 1.24;
        const activeReady = this.sim.totalDugVolume >= 1100 && this.elapsed >= 13.5 && this.sim.reservoirLevel >= 1.12;
        const idleOvertop = this.elapsed >= 36.5;
        if (overtopped || activeReady || idleOvertop) {
          this._triggerDamBreach(this.sim.lastBreachY);
        }
      } else if (this.phase === 'flooding') {
        this.floodElapsed += dt;
        // Dramatic high-volume dam-breach torrent rushing all the way across the entire sandbox!
        const surgeCurve = this.floodElapsed < 5.5 ? 1.0 : Math.max(0.45, 1.0 - (this.floodElapsed - 5.5) * 0.35);
        flowVisual = 1.0 * surgeCurve;
        waterInflow = 3.8 * surgeCurve * dt;

        // Pour surging water from faucet & breach throat so every dug channel & right-side lagoon fills rapidly!
        this.sim.addWaterSource(0.12, 0.48, 0.064, waterInflow * 0.48);
        this.sim.addWaterSource(0.27, this.sim.lastBreachY, 0.060, waterInflow * 0.62);

        // Gently carry reservoir leaf-boats straight out through the breach current into the rivers!
        for (const b of this.props.boats) {
          if (b.x < 0.38 && this.floodElapsed < 4.8) {
            b.vx += 0.28 * dt;
            b.vy += (this.sim.lastBreachY - b.y) * 0.36 * dt;
          }
        }

        if ((this.sim.mainWetFraction >= 0.42 && this.floodElapsed >= 4.4) || this.floodElapsed >= 6.8) {
          this.phase = 'flooded';
          this.bigChangeCompleteTime = this.elapsed;
        }
      } else if (this.phase === 'flooded') {
        // Sustaining lively brook flow keeps rivers full, sparkling, and flowing into any new dug branch!
        const boost = this.faucetBoostTimer > 0 ? 0.65 : 0;
        flowVisual = 0.44 + boost * 0.55;
        waterInflow = (0.72 + boost * 1.15) * dt;
        this.sim.addWaterSource(0.12, 0.48, 0.055, waterInflow * 0.62);
        this.sim.addWaterSource(0.27, this.sim.lastBreachY, 0.048, waterInflow * 0.38);
      }

      // Run fast direct-relaxation fluid passes per physics tick so waves & rivers rush swiftly all the way right!
      const fluidSub = this.phase === 'flooding' ? 10 : 6;
      for (let k = 0; k < fluidSub; k++) {
        this.sim.stepFluid(dt / fluidSub, this.phase === 'flooding');
      }
      if (this.phase === 'flooding') {
        this.sim.erodeActiveFlow(dt);
      }
      this.sim._measureMetrics();

      // Update floating bamboo leaf-boats, acorns, faucet stream, ripples
      this.props.update(dt, this.time, this.sim, flowVisual);

      // Smooth audio feedback
      this.digActivity = Math.max(0, this.digActivity - dt * 4.5);
      this.sound.setDigging(this.digActivity, this.digIsWet);
      this.sound.setWaterFlow(this.phase === 'flooding' ? 0.92 : (this.phase === 'flooded' ? 0.34 : 0.18));

      this._exposeState();
    }

    _exposeState() {
      const floatingBoats = this.props.boats.filter((b) => b.floating).length;
      const boatsInMain = this.props.boats.filter((b) => b.x > 0.30).length;
      window.__GAME_STATE__ = {
        elapsed: Number(this.elapsed.toFixed(2)),
        phase: this.phase,
        reservoirLevel: Number(this.sim.reservoirLevel.toFixed(3)),
        mainWetFraction: Number(this.sim.mainWetFraction.toFixed(3)),
        totalDugVolume: Number(this.sim.totalDugVolume.toFixed(1)),
        floatingBoats,
        boatsInMain,
        playerInteractions: this.playerInteractions,
        postFloodDigs: this.postFloodDigs,
        bigChangeStartTime: this.bigChangeStartTime !== null ? Number(this.bigChangeStartTime.toFixed(2)) : null,
        bigChangeCompleteTime: this.bigChangeCompleteTime !== null ? Number(this.bigChangeCompleteTime.toFixed(2)) : null
      };
    }

    _draw() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 1. Real-time normal-mapped sunlit sand heightfield + optical shallow-water fluid & caustics!
      this.sim.drawToMain(ctx, this.W, this.H, this.time);

      // 2. Real physical props (pebbles, seashells, acorns, bamboo leaf-boats, wooden sandbox rim, chrome park faucet!)
      this.props.draw(ctx, this.time);

      ctx.restore();
    }

    _loop(now) {
      const realDt = Math.min(0.25, Math.max(0.001, (now - this._lastFrame) / 1000));
      this._lastFrame = now;
      let remaining = realDt;
      while (remaining > 0.0001) {
        const step = Math.min(0.035, remaining);
        this._update(step);
        remaining -= step;
      }
      this._draw();
      requestAnimationFrame((t) => this._loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.sandboxRiverApp = new SandboxRiverApp();
  });
})();
