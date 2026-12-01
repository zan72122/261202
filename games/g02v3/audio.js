// Procedural Web Audio API sound engine for a winter morning home window:
// Soft muffled winter breeze outside glass, damp fingertip glide on condensation/frost,
// water droplet merges, and delicate crystalline ice-growth crackles & frost harmonics.

(function () {
  'use strict';

  class WinterWindowAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.unlocked = false;
      this.noiseBuf = null;
      this.windGain = null;
      this.wipeGain = null;
      this.wipeFilter = null;
      this.freezeBedGain = null;
      this.lastCrackleTime = 0;
      this.lastDropTime = 0;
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

        // Create 2.5s smooth pink-tinted noise buffer
        const len = Math.floor(this.ctx.sampleRate * 2.5);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.996 * b0 + w * 0.032;
          b1 = 0.980 * b1 + w * 0.042;
          b2 = 0.920 * b2 + w * 0.065;
          d[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.08) * 1.4));
        }

        // 1. Soft muffled outdoor winter morning breeze behind closed glass
        const windSrc = this.ctx.createBufferSource();
        windSrc.buffer = this.noiseBuf;
        windSrc.loop = true;
        const windFilter = this.ctx.createBiquadFilter();
        windFilter.type = 'lowpass';
        windFilter.frequency.value = 260;
        this.windGain = this.ctx.createGain();
        this.windGain.gain.value = 0.08;
        windSrc.connect(windFilter).connect(this.windGain).connect(this.master);
        windSrc.start();

        // 2. Damp glass / warm-finger melting glide sound
        const wipeSrc = this.ctx.createBufferSource();
        wipeSrc.buffer = this.noiseBuf;
        wipeSrc.loop = true;
        this.wipeFilter = this.ctx.createBiquadFilter();
        this.wipeFilter.type = 'bandpass';
        this.wipeFilter.frequency.value = 1450;
        this.wipeFilter.Q.value = 1.6;
        this.wipeGain = this.ctx.createGain();
        this.wipeGain.gain.value = 0;
        wipeSrc.connect(this.wipeFilter).connect(this.wipeGain).connect(this.master);
        wipeSrc.start();

        // 3. Crystalline rushing frost shimmer bed during flash-crystallization
        const frSrc = this.ctx.createBufferSource();
        frSrc.buffer = this.noiseBuf;
        frSrc.loop = true;
        const frFilter = this.ctx.createBiquadFilter();
        frFilter.type = 'highpass';
        frFilter.frequency.value = 3400;
        this.freezeBedGain = this.ctx.createGain();
        this.freezeBedGain.gain.value = 0;
        frSrc.connect(frFilter).connect(this.freezeBedGain).connect(this.master);
        frSrc.start();

        this.unlocked = true;
      } catch (_err) {
        // Ignore restricted audio environments
      }
    }

    setWipe(speed, isMeltingFrost) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      const lvl = Math.min(0.16, speed * 0.00022);
      this.wipeGain.gain.setTargetAtTime(lvl, now, 0.04);
      const baseF = isMeltingFrost ? 2250 : 1250;
      this.wipeFilter.frequency.setTargetAtTime(baseF + Math.min(1200, speed * 0.9), now, 0.05);
    }

    setFreezeWaveLevel(level) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.freezeBedGain.gain.setTargetAtTime(Math.min(0.16, level * 0.14), now, 0.12);
    }

    // Soft glass water-drop tap or droplet merge
    playDroplet(pitchScale = 1.0) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastDropTime < 0.045) return;
      this.lastDropTime = now;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const f = (460 + Math.random() * 240) * pitchScale;
      osc.frequency.setValueAtTime(f * 0.72, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.48, now + 0.055);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.connect(g).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    // Delicate crystalline frost needle crackle + airy glass harmonic shimmer!
    playCrystalSparkle(intensity = 0.7) {
      if (!this.unlocked || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastCrackleTime < 0.032) return;
      this.lastCrackleTime = now;

      // Pentatonic high crystalline glass tones (D6, E6, F#6, A6, B6, D7)
      const notes = [1174.66, 1318.51, 1479.98, 1760.0, 1975.53, 2349.32];
      const freq = notes[Math.floor(Math.random() * notes.length)] * (0.985 + Math.random() * 0.03);

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const vol = Math.min(0.14, 0.045 + intensity * 0.075);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48 + Math.random() * 0.35);

      osc.connect(g).connect(this.master);
      osc.start(now);
      osc.stop(now + 0.9);

      // Tiny crisp ice-facet micro-crackle impulse
      if (this.noiseBuf && Math.random() < 0.7) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 4200 + Math.random() * 3400;
        f.Q.value = 3.2;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, now);
        ng.gain.linearRampToValueAtTime(0.11 * intensity, now + 0.002);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
        src.connect(f).connect(ng).connect(this.master);
        src.start(now, Math.random() * 1.8, 0.03);
      }
    }
  }

  window.WinterWindowAudio = WinterWindowAudio;
})();
