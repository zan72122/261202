// Procedural Web Audio API kitchen foley engine:
// Dried corn kernel clinks on cast iron, warm butter sizzle,
// authentic punchy popcorn pops, fluffy popcorn rustle, and tactile stove dial click.

(function () {
  'use strict';

  class KitchenAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.unlocked = false;
      this.noiseBuf = null;
      this.sizzleGain = null;
      this.sizzleFilter = null;
      this.rustleGain = null;
      this.lastClinkTime = 0;
      this.lastPopTime = 0;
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
        this.master.gain.value = 0.45;
        this.master.connect(this.ctx.destination);

        // 2-second crisp white/crackle noise buffer for sizzle, pops, and popcorn rustle
        const len = this.ctx.sampleRate * 2;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          let w = Math.random() * 2 - 1;
          // Occasional tiny crisp sizzle spikes
          if (Math.random() < 0.0025) w *= 2.4;
          d[i] = Math.max(-1, Math.min(1, w));
        }

        // Continuous warm butter sizzle bed
        const sSrc = this.ctx.createBufferSource();
        sSrc.buffer = this.noiseBuf;
        sSrc.loop = true;
        this.sizzleFilter = this.ctx.createBiquadFilter();
        this.sizzleFilter.type = 'bandpass';
        this.sizzleFilter.frequency.value = 4600;
        this.sizzleFilter.Q.value = 0.85;
        this.sizzleGain = this.ctx.createGain();
        this.sizzleGain.gain.value = 0;
        sSrc.connect(this.sizzleFilter).connect(this.sizzleGain).connect(this.master);
        sSrc.start();

        // Continuous soft papery rustle when fingers plow through popped popcorn
        const rSrc = this.ctx.createBufferSource();
        rSrc.buffer = this.noiseBuf;
        rSrc.loop = true;
        const rFilter = this.ctx.createBiquadFilter();
        rFilter.type = 'bandpass';
        rFilter.frequency.value = 1850;
        rFilter.Q.value = 1.2;
        this.rustleGain = this.ctx.createGain();
        this.rustleGain.gain.value = 0;
        rSrc.connect(rFilter).connect(this.rustleGain).connect(this.master);
        rSrc.start();

        this.unlocked = true;
      } catch (_err) {
        // Ignore restricted audio environments
      }
    }

    setSizzle(heatLevel, butterAmount) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      const lvl = Math.max(0, (heatLevel - 0.12)) * (0.045 + butterAmount * 0.075);
      this.sizzleGain.gain.setTargetAtTime(Math.min(0.14, lvl), now, 0.12);
      this.sizzleFilter.frequency.setTargetAtTime(3400 + heatLevel * 2800, now, 0.12);
    }

    setRustle(intensity) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.rustleGain.gain.setTargetAtTime(Math.min(0.18, intensity * 0.18), now, 0.04);
    }

    // Crisp hard corn seed clinking against seasoned cast iron or another seed
    playKernelClink(intensity = 0.6) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastClinkTime < 0.022) return;
      this.lastClinkTime = now;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const base = 1450 + Math.random() * 950;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.48, now + 0.028);

      const vol = Math.min(0.18, 0.04 + intensity * 0.12);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

      osc.connect(gain).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.036);
    }

    // Authentic layered acoustic POPCORN POP ("PON!")
    playPop(energy = 1.0) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastPopTime < 0.024) return;
      this.lastPopTime = now;

      const pitch = 0.84 + Math.random() * 0.36;

      // 1. Hollow air-burst body ("POMP!")
      const bodyOsc = this.ctx.createOscillator();
      const bodyGain = this.ctx.createGain();
      bodyOsc.type = 'sine';
      bodyOsc.frequency.setValueAtTime(340 * pitch, now);
      bodyOsc.frequency.exponentialRampToValueAtTime(118 * pitch, now + 0.068);

      bodyGain.gain.setValueAtTime(0.001, now);
      bodyGain.gain.linearRampToValueAtTime(0.34 * energy, now + 0.005);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.078);

      bodyOsc.connect(bodyGain).connect(this.master);
      bodyOsc.start(now);
      bodyOsc.stop(now + 0.085);

      // 2. Crisp hull-burst snap transient
      if (this.noiseBuf) {
        const snap = this.ctx.createBufferSource();
        snap.buffer = this.noiseBuf;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 2100 * pitch;
        filter.Q.value = 1.4;
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.001, now);
        nGain.gain.linearRampToValueAtTime(0.28 * energy, now + 0.003);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

        snap.connect(filter).connect(nGain).connect(this.master);
        snap.start(now, Math.random() * 1.5, 0.055);
      }
    }

    playPopcornBounce(intensity = 0.5) {
      if (!this.unlocked || !this.ctx || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastClinkTime < 0.03) return;
      this.lastClinkTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1100 + Math.random() * 500;
      f.Q.value = 1.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(Math.min(0.12, intensity * 0.09), now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

      src.connect(f).connect(g).connect(this.master);
      src.start(now, Math.random() * 1.4, 0.045);
    }

    playDialClick() {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.025);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      osc.connect(g).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.035);
    }
  }

  window.KitchenAudio = KitchenAudio;
})();
