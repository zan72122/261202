// Tactile procedural Web Audio API sound engine for the home bathroom.
// Synthesizes warm water trickle, shower spray, hinoki wooden bucket pour,
// water plops, tiny underwater bubble pops, and organic bloom chimes.

(function () {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.unlocked = false;
      this.master = null;
      this.faucetGain = null;
      this.showerGain = null;
      this.bucketGain = null;
      this.swishGain = null;
      this.swishFilter = null;
      this.lastBubbleTime = 0;
      this.lastPlopTime = 0;
    }

    unlock() {
      if (this.unlocked) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.42;
        this.master.connect(this.ctx.destination);

        // Create looped pink/brown-tinted noise buffer for realistic water streams
        const len = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          data[i] = (b0 + b1 + b2 + white * 0.06) * 1.4;
        }

        // 1. Continuous gentle faucet trickle stream
        const faucetSrc = this.ctx.createBufferSource();
        faucetSrc.buffer = buf;
        faucetSrc.loop = true;
        const faucetFilter = this.ctx.createBiquadFilter();
        faucetFilter.type = 'bandpass';
        faucetFilter.frequency.value = 1150;
        faucetFilter.Q.value = 1.1;
        this.faucetGain = this.ctx.createGain();
        this.faucetGain.gain.value = 0.06;
        faucetSrc.connect(faucetFilter).connect(this.faucetGain).connect(this.master);
        faucetSrc.start();

        // 2. Showerhead fine warm spray noise
        const showerSrc = this.ctx.createBufferSource();
        showerSrc.buffer = buf;
        showerSrc.loop = true;
        const showerFilter = this.ctx.createBiquadFilter();
        showerFilter.type = 'bandpass';
        showerFilter.frequency.value = 2400;
        showerFilter.Q.value = 0.7;
        this.showerGain = this.ctx.createGain();
        this.showerGain.gain.value = 0;
        showerSrc.connect(showerFilter).connect(this.showerGain).connect(this.master);
        showerSrc.start();

        // 3. Hinoki bucket hollow warm water pour
        const bucketSrc = this.ctx.createBufferSource();
        bucketSrc.buffer = buf;
        bucketSrc.loop = true;
        const bucketFilter = this.ctx.createBiquadFilter();
        bucketFilter.type = 'bandpass';
        bucketFilter.frequency.value = 540;
        bucketFilter.Q.value = 1.6;
        this.bucketGain = this.ctx.createGain();
        this.bucketGain.gain.value = 0;
        bucketSrc.connect(bucketFilter).connect(this.bucketGain).connect(this.master);
        bucketSrc.start();

        // 4. Finger-through-water gentle swish
        const swishSrc = this.ctx.createBufferSource();
        swishSrc.buffer = buf;
        swishSrc.loop = true;
        this.swishFilter = this.ctx.createBiquadFilter();
        this.swishFilter.type = 'bandpass';
        this.swishFilter.frequency.value = 680;
        this.swishFilter.Q.value = 1.3;
        this.swishGain = this.ctx.createGain();
        this.swishGain.gain.value = 0;
        swishSrc.connect(this.swishFilter).connect(this.swishGain).connect(this.master);
        swishSrc.start();

        this.unlocked = true;
      } catch (_err) {
        // Ignore audio errors on restricted devices
      }
    }

    setWaterLevels(faucetFlow, showerLevel, bucketLevel) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.faucetGain.gain.setTargetAtTime(0.035 + faucetFlow * 0.11, now, 0.08);
      this.showerGain.gain.setTargetAtTime(showerLevel * 0.18, now, 0.06);
      this.bucketGain.gain.setTargetAtTime(bucketLevel * 0.22, now, 0.06);
    }

    setSwish(speed) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      const level = Math.min(0.18, speed * 0.00035);
      this.swishGain.gain.setTargetAtTime(level, now, 0.05);
      this.swishFilter.frequency.setTargetAtTime(420 + Math.min(1100, speed * 1.4), now, 0.06);
    }

    playWaterPlop(pitchScale = 1.0, volume = 0.22) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastPlopTime < 0.045) return;
      this.lastPlopTime = now;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const base = (240 + Math.random() * 90) * pitchScale;
      osc.frequency.setValueAtTime(base * 0.72, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.65, now + 0.095);
      osc.frequency.exponentialRampToValueAtTime(base * 1.1, now + 0.17);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(gain).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.21);
    }

    playWoodKnock() {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(310, now);
      osc.frequency.exponentialRampToValueAtTime(175, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    playBubblePop() {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastBubbleTime < 0.06) return;
      this.lastBubbleTime = now;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const f = 620 + Math.random() * 580;
      osc.frequency.setValueAtTime(f * 0.78, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.055);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

      osc.connect(gain).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    playFaucetClick() {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.065);
    }

    playFlowerUnfurlNote(index) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      // Warm gentle pentatonic glassy water-kalimba notes (C5, D5, E5, G5, A5, C6, D6, E6)
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
      const freq = scale[index % scale.length];

      // Fundamental warm sine + gentle harmonic shimmer
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq * 0.99, now);
      osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.14);
      osc2.frequency.setValueAtTime(freq * 2, now);

      const g2 = this.ctx.createGain();
      g2.gain.value = 0.12;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

      osc1.connect(gain);
      osc2.connect(g2).connect(gain);
      gain.connect(this.master);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 1.5);
      osc2.stop(now + 1.5);
    }
  }

  window.SoundEngine = SoundEngine;
})();
