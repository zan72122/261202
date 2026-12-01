(function () {
  'use strict';

  class SandboxAudio {
    constructor() {
      this.ctx = null;
      this.noiseBuf = null;
      this.unlocked = false;
      this.streamGain = null;
      this.streamFilter = null;
      this.lastDigTime = 0;
      this.lastSplashTime = 0;
      this.lastClinkTime = 0;
    }

    unlock() {
      if (this.unlocked && this.ctx && this.ctx.state === 'running') return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!this.ctx) {
          this.ctx = new AudioCtx();
          this._buildNoise();
          this._initStreamAmbience();
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
        this.unlocked = true;
      } catch (_) {
        // Ignore audio restrictions silently
      }
    }

    _buildNoise() {
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.996 * b0 + w * 0.032;
        b1 = 0.984 * b1 + w * 0.034;
        b2 = 0.942 * b2 + w * 0.052;
        data[i] = (b0 + b1 + b2 + w * 0.24) * 0.48;
      }
      this.noiseBuf = buf;
    }

    _initStreamAmbience() {
      if (!this.ctx || !this.noiseBuf) return;
      // Continuous subtle running water stream (grows richer as rivers flood the sandbox!)
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 620;
      bp.Q.value = 0.9;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.006;

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();

      this.streamFilter = bp;
      this.streamGain = gain;
    }

    updateStream(waterCoverage, flooded) {
      if (!this.ctx || !this.streamGain) return;
      const now = this.ctx.currentTime;
      const targetGain = flooded
        ? 0.025 + Math.min(0.065, waterCoverage * 0.14)
        : 0.008 + waterCoverage * 0.02;
      const targetFreq = flooded ? 920 + waterCoverage * 650 : 620;
      this.streamGain.gain.setTargetAtTime(targetGain, now, 0.25);
      this.streamFilter.frequency.setTargetAtTime(targetFreq, now, 0.25);
    }

    // Crisp dry granular sand-scooping or wet-sand squishing foley
    playSandDig(speedNorm, isWet) {
      if (!this.ctx || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastDigTime < 0.06) return;
      this.lastDigTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = isWet
        ? 540 + speedNorm * 480
        : 1850 + speedNorm * 1400 + Math.random() * 300;
      bp.Q.value = isWet ? 2.2 : 1.1;

      const gain = this.ctx.createGain();
      const peak = Math.min(0.095, 0.025 + speedNorm * 0.065);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.095);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.2, 0.12);
    }

    // Juicy realistic water splash / droplet plop
    playWaterSplash(strength) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastSplashTime < 0.06) return;
      this.lastSplashTime = now;

      const s = Math.min(1, Math.max(0.2, strength || 0.6));
      // Bubble pitch-up bloop
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const base = 340 + (1 - s) * 280 + Math.random() * 120;
      osc.frequency.setValueAtTime(base * 0.72, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.68, now + 0.08);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.08 * s, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.13);

      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);

      // Soft splash noise spray
      if (this.noiseBuf) {
        const nsrc = this.ctx.createBufferSource();
        nsrc.buffer = this.noiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1350 + Math.random() * 550;
        bp.Q.value = 1.4;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.0005, now);
        ng.gain.linearRampToValueAtTime(0.05 * s, now + 0.02);
        ng.gain.exponentialRampToValueAtTime(0.0005, now + 0.15);
        nsrc.connect(bp);
        bp.connect(ng);
        ng.connect(this.ctx.destination);
        nsrc.start(now, Math.random() * 1.2, 0.18);
      }
    }

    // Metallic brass park faucet turn clink
    playFaucetTurn() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const freqs = [980, 1460];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = f + Math.random() * 50;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now + idx * 0.025);
        g.gain.linearRampToValueAtTime(0.055, now + idx * 0.025 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.025 + 0.14);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now + idx * 0.025);
        osc.stop(now + idx * 0.025 + 0.15);
      });
      this.playWaterSplash(0.7);
    }

    // Subtle glassy marble / smooth pebble clink when uncovering treasures!
    playTreasureClink(isMarble) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastClinkTime < 0.08) return;
      this.lastClinkTime = now;

      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = isMarble
        ? 1850 + Math.random() * 650
        : 640 + Math.random() * 240;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(isMarble ? 0.048 : 0.036, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0005, now + (isMarble ? 0.18 : 0.09));

      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    }

    // Grand rushing water cascade when the stone catch-basin overflows across the sandbox!
    playFloodOverflow() {
      if (!this.ctx || !this.noiseBuf) return;
      const now = this.ctx.currentTime;

      // Sweeping resonant waterfall rush
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(1450, now + 0.9);
      bp.frequency.exponentialRampToValueAtTime(860, now + 2.6);
      bp.Q.value = 0.75;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.15, now + 0.45);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.8);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 2.9);

      // Joyful cascade of bubbly water splashes as water hits dry trenches
      for (let i = 0; i < 8; i++) {
        setTimeout(() => this.playWaterSplash(0.55 + Math.random() * 0.4), i * 190 + 120);
      }
    }
  }

  window.ParkSandbox = window.ParkSandbox || {};
  window.ParkSandbox.SandboxAudio = SandboxAudio;
})();
