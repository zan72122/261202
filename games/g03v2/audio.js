window.SkilletGame = window.SkilletGame || {};

(function (S) {
  'use strict';

  /**
   * Real-time procedural kitchen foley synthesizer using Web Audio API.
   * Produces: live sizzling butter crackle, hard corn kernel clinks on cast iron,
   * cast-iron skillet jolt, authentic pressurized stereo popcorn POPs, lid bonks,
   * and soft papery rustle when plowing through popped popcorn.
   */
  class KitchenAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.sizzleGain = null;
      this.sizzleFilter = null;
      this.noiseBuf = null;
      this.lastClinkTime = 0;
      this.lastRustleTime = 0;
      this.lastPopTime = 0;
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
        this._buildSharedNoise();
        this._startSizzleBed();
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

    _buildSharedNoise() {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        // Fine kitchen sizzle texture (white noise with subtle micro-crackles)
        const w = Math.random() * 2 - 1;
        d[i] = Math.random() < 0.012 ? w * 1.45 : w * 0.42;
      }
      this.noiseBuf = buf;
    }

    _startSizzleBed() {
      if (!this.ctx || !this.noiseBuf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 4600;
      hp.Q.value = 0.9;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.0;

      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.master);
      src.start();

      this.sizzleFilter = hp;
      this.sizzleGain = gain;
    }

    /**
     * Smoothly updates live butter sizzle loudness & brightness based on oil + pan heat.
     */
    setSizzle(intensity) {
      if (!this.ctx || !this.sizzleGain || this.muted) return;
      const clamped = Math.max(0, Math.min(1, intensity));
      const now = this.ctx.currentTime;
      this.sizzleGain.gain.setTargetAtTime(clamped * 0.075, now, 0.12);
      this.sizzleFilter.frequency.setTargetAtTime(3400 + clamped * 2800, now, 0.12);
    }

    _connectWithPan(node, panVal) {
      if (this.ctx.createStereoPanner) {
        const pan = this.ctx.createStereoPanner();
        pan.pan.value = Math.max(-0.8, Math.min(0.8, panVal || 0));
        node.connect(pan);
        pan.connect(this.master);
      } else {
        node.connect(this.master);
      }
    }

    /**
     * Crisp dried corn kernel hitting seasoned cast iron or another hard kernel.
     */
    playKernelClink(intensity = 0.7, panVal = 0) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      if (now - this.lastClinkTime < 0.028) return;
      this.lastClinkTime = now;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const freq = 1450 + Math.random() * 1150;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.52, now + 0.026);

      const peak = Math.min(0.16, 0.04 + intensity * 0.09);
      gain.gain.setValueAtTime(peak, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);

      osc.connect(gain);
      this._connectWithPan(gain, panVal);
      osc.start(now);
      osc.stop(now + 0.036);
    }

    /**
     * Soft wet buttery squish/sizzle burst when tapping or sliding cold butter on hot iron.
     */
    playButterSizzleBurst(panVal = 0) {
      if (!this.ctx || !this.noiseBuf || this.muted) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(5200, now);
      filter.Q.value = 1.1;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      src.connect(filter);
      filter.connect(g);
      this._connectWithPan(g, panVal);
      src.start(now, Math.random() * 1.2, 0.26);
    }

    /**
     * Authentic pressurized steam-burst POPCORN POP!!
     * Layered: (1) hollow pressurized pitch-drop "poh!" body + (2) crisp acoustic snap transient.
     */
    playPop(panVal = 0, sizeScale = 1.0) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      // Allow very rapid overlapping cascade pops during the big eruption!
      if (now - this.lastPopTime < 0.016) return;
      this.lastPopTime = now;

      // 1. Hollow pressurized burst body ("POH!")
      const osc = this.ctx.createOscillator();
      const bodyGain = this.ctx.createGain();
      const pitchJitter = 0.82 + Math.random() * 0.42;
      const startFreq = (420 + Math.random() * 160) * pitchJitter / Math.sqrt(sizeScale);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(startFreq * 0.26, now + 0.055);

      bodyGain.gain.setValueAtTime(0.001, now);
      bodyGain.gain.linearRampToValueAtTime(0.32, now + 0.004);
      bodyGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.072);

      osc.connect(bodyGain);
      this._connectWithPan(bodyGain, panVal);
      osc.start(now);
      osc.stop(now + 0.078);

      // 2. Crisp bursting hull snap (short bandpassed noise pop)
      if (this.noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1600 + Math.random() * 1300, now);
        bp.Q.value = 1.3;

        const snapGain = this.ctx.createGain();
        snapGain.gain.setValueAtTime(0.28, now);
        snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

        src.connect(bp);
        bp.connect(snapGain);
        this._connectWithPan(snapGain, panVal);
        src.start(now, Math.random() * 1.4, 0.055);
      }
    }

    /**
     * Soft glass-lid tap when a leaping popcorn piece bonks the overhead lid!
     */
    playLidBonk(panVal = 0) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920 + Math.random() * 240, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.035);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.04);
      osc.connect(g);
      this._connectWithPan(g, panVal);
      osc.start(now);
      osc.stop(now + 0.045);
    }

    /**
     * Deep solid cast-iron skillet jolt when the child taps the handle to toss the pan!
     */
    playPanShake() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      [118, 285, 470].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.14);
        g.gain.setValueAtTime(0.2 / (idx + 1), now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.16 / (idx + 1));
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.18);
      });
    }

    /**
     * Soft airy crispy rustle when plowing fingers through the deep popcorn mountain.
     */
    playPopcornRustle(panVal = 0) {
      if (!this.ctx || !this.noiseBuf || this.muted) return;
      const now = this.ctx.currentTime;
      if (now - this.lastRustleTime < 0.065) return;
      this.lastRustleTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200 + Math.random() * 900, now);
      bp.Q.value = 1.6;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.095, now + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      src.connect(bp);
      bp.connect(g);
      this._connectWithPan(g, panVal);
      src.start(now, Math.random() * 1.4, 0.095);
    }
  }

  S.KitchenAudio = KitchenAudio;
})(window.SkilletGame);
