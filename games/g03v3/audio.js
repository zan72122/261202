window.SandboxGame = window.SandboxGame || {};

(function (G) {
  'use strict';

  /**
   * Real-time procedural park sandbox audio:
   * - Granular sand sculpting sound modulated by finger speed
   * - Crystalline water splashes & bubbles
   * - Continuous park faucet trickle -> rushing dam-breach river surge -> babbling brook!
   */
  class SandboxAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.noiseBuf = null;

      this.streamGain = null;
      this.streamFilter = null;
      this.sandGain = null;
      this.sandFilter = null;
      this.lastSplashTime = 0;
    }

    unlock() {
      if (this.muted) return;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.78;
        this.master.connect(this.ctx.destination);
        this._buildNoise();
        this._startContinuousBeds();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(muted) {
      this.muted = muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.78, this.ctx.currentTime, 0.04);
      }
    }

    _buildNoise() {
      const len = this.ctx.sampleRate * 3;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        // Pink-ish natural sand & water broadband noise
        prev = prev * 0.65 + w * 0.35;
        d[i] = prev * 0.8 + w * 0.25;
      }
      this.noiseBuf = buf;
    }

    _startContinuousBeds() {
      if (!this.ctx || !this.noiseBuf) return;

      // 1. Continuous flowing stream / faucet bed
      const sSrc = this.ctx.createBufferSource();
      sSrc.buffer = this.noiseBuf;
      sSrc.loop = true;

      const sFilter = this.ctx.createBiquadFilter();
      sFilter.type = 'bandpass';
      sFilter.frequency.value = 950;
      sFilter.Q.value = 0.85;

      // Subtle bubbling LFO modulation on stream frequency
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 2.6;
      const lfoG = this.ctx.createGain();
      lfoG.gain.value = 180;
      lfo.connect(lfoG);
      lfoG.connect(sFilter.frequency);
      lfo.start();

      const sGain = this.ctx.createGain();
      sGain.gain.value = 0.025;

      sSrc.connect(sFilter);
      sFilter.connect(sGain);
      sGain.connect(this.master);
      sSrc.start();

      this.streamFilter = sFilter;
      this.streamGain = sGain;

      // 2. Live granular sand carving bed (fades up smoothly while dragging through sand!)
      const dSrc = this.ctx.createBufferSource();
      dSrc.buffer = this.noiseBuf;
      dSrc.loop = true;

      const dFilter = this.ctx.createBiquadFilter();
      dFilter.type = 'bandpass';
      dFilter.frequency.value = 2600;
      dFilter.Q.value = 1.4;

      const dGain = this.ctx.createGain();
      dGain.gain.value = 0.0;

      dSrc.connect(dFilter);
      dFilter.connect(dGain);
      dGain.connect(this.master);
      dSrc.start();

      this.sandFilter = dFilter;
      this.sandGain = dGain;
    }

    /**
     * Smoothly updates flowing water ambience (0.15 = gentle trickle, 1.0 = rushing river breach).
     */
    setWaterFlow(level) {
      if (!this.ctx || !this.streamGain || this.muted) return;
      const now = this.ctx.currentTime;
      const clamped = Math.max(0, Math.min(1, level));
      this.streamGain.gain.setTargetAtTime(0.018 + clamped * 0.145, now, 0.16);
      this.streamFilter.frequency.setTargetAtTime(750 + clamped * 1150, now, 0.18);
    }

    /**
     * Live granular sand shifting sound when finger carves through sand.
     */
    setSandCarve(speedNorm, isWet) {
      if (!this.ctx || !this.sandGain || this.muted) return;
      const now = this.ctx.currentTime;
      const v = Math.max(0, Math.min(1, speedNorm));
      this.sandGain.gain.setTargetAtTime(v * (isWet ? 0.08 : 0.12), now, 0.045);
      this.sandFilter.frequency.setTargetAtTime(isWet ? 1400 + v * 900 : 2500 + v * 1500, now, 0.05);
    }

    /**
     * Joyful crystalline water splash ("ポチャッ!") when tapping water or dropping a splash.
     */
    playSplash(intensity = 1.0, panVal = 0) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      if (now - this.lastSplashTime < 0.055) return;
      this.lastSplashTime = now;

      // 1. Bubble bloop pitch glide
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const base = 340 + Math.random() * 240;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * 0.72, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.65, now + 0.09);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16 * intensity, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);

      osc.connect(g);
      this._connectPan(g, panVal);
      osc.start(now);
      osc.stop(now + 0.14);

      // 2. Short airy water splash spray
      if (this.noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1900 + Math.random() * 900, now);
        bp.Q.value = 1.1;

        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.12 * intensity, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

        src.connect(bp);
        bp.connect(ng);
        this._connectPan(ng, panVal);
        src.start(now, Math.random() * 1.8, 0.18);
      }
    }

    /**
     * Unmistakable rushing splash surge ("ザバーーッ！") right when the sand dam breaches!
     */
    playDamBreachSurge() {
      if (!this.ctx || !this.noiseBuf || this.muted) return;
      const now = this.ctx.currentTime;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now);
      bp.frequency.exponentialRampToValueAtTime(1850, now + 1.1);
      bp.frequency.exponentialRampToValueAtTime(980, now + 3.2);
      bp.Q.value = 0.75;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.45);
      g.gain.exponentialRampToValueAtTime(0.001, now + 3.4);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(now);
      src.stop(now + 3.5);

      // Sparkling cascade of playful bubbling water bloops as the flood rushes out!
      for (let i = 0; i < 8; i++) {
        setTimeout(() => {
          this.playSplash(0.75, -0.5 + (i / 7) * 1.0);
        }, 120 + i * 240 + Math.random() * 80);
      }
    }

    _connectPan(node, panVal) {
      if (this.ctx.createStereoPanner) {
        const pan = this.ctx.createStereoPanner();
        pan.pan.value = Math.max(-0.85, Math.min(0.85, panVal || 0));
        node.connect(pan);
        pan.connect(this.master);
      } else {
        node.connect(this.master);
      }
    }
  }

  G.SandboxAudio = SandboxAudio;
})(window.SandboxGame);
