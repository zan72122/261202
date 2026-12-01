(function () {
  'use strict';

  class ParkAudio {
    constructor() {
      this.ctx = null;
      this.noiseBuf = null;
      this.lastChirpTime = 0;
      this.lastWingTime = 0;
      this.lastCrumbTime = 0;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.noiseBuf = this._createNoiseBuffer(2.0);
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    _ready() {
      return this.ctx && this.ctx.state === 'running' && this.noiseBuf;
    }

    _createNoiseBuffer(seconds) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * seconds);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        prev = prev * 0.65 + w * 0.35;
        data[i] = prev;
      }
      return buf;
    }

    // Authentic Japanese tree sparrow chirp ("chun!", "chichi!", "pipi!")
    playChirp(style = 'single', volume = 0.7) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastChirpTime < 0.055) return;
      this.lastChirpTime = now;

      const notes = style === 'double' ? 2 : style === 'excited' ? 3 : 1;
      for (let i = 0; i < notes; i++) {
        const t = now + i * (0.09 + Math.random() * 0.035);
        const base = 3150 + Math.random() * 950;
        const dur = 0.068 + Math.random() * 0.032;

        const osc = this.ctx.createOscillator();
        const mod = this.ctx.createOscillator();
        const modGain = this.ctx.createGain();
        const env = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = 'sine';
        // Characteristic rising-then-falling sparrow syrinx sweep
        osc.frequency.setValueAtTime(base * 0.86, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.18, t + dur * 0.38);
        osc.frequency.exponentialRampToValueAtTime(base * 0.78, t + dur);

        // Subtle fast syrinx warble for real bird timbre (not synthetic beep!)
        mod.frequency.value = 55 + Math.random() * 35;
        modGain.gain.value = 180;
        mod.connect(modGain).connect(osc.frequency);

        filter.type = 'bandpass';
        filter.frequency.value = base;
        filter.Q.value = 2.2;

        env.gain.setValueAtTime(0.0005, t);
        env.gain.linearRampToValueAtTime(0.085 * volume, t + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0006, t + dur);

        osc.connect(filter).connect(env).connect(this.ctx.destination);
        osc.start(t);
        mod.start(t);
        osc.stop(t + dur + 0.01);
        mod.stop(t + dur + 0.01);
      }
    }

    // Soft rapid wing-flap flutter ("basa-basa!")
    playWingFlutter(intensity = 0.65) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastWingTime < 0.08) return;
      this.lastWingTime = now;

      const beats = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < beats; i++) {
        const t = now + i * 0.052;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(650 + Math.random() * 350, t);
        bp.Q.value = 1.1;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.095 * intensity, t + 0.014);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.058);
        src.connect(bp).connect(g).connect(this.ctx.destination);
        src.start(t, Math.random() * 1.4, 0.07);
      }
    }

    // THE GREAT FLOCK ARRIVAL: joyful treetop chorus + sweeping rush of 70 fluttering wings!
    playFlockArrival() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      // Sweeping layered rush of dozens of wings descending through the air
      for (let w = 0; w < 5; w++) {
        const t = now + 0.2 + w * 0.42;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(520 + w * 90, t);
        bp.frequency.exponentialRampToValueAtTime(1250, t + 0.25);
        bp.frequency.exponentialRampToValueAtTime(480, t + 0.72);
        bp.Q.value = 0.85;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.16, t + 0.16);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.78);
        src.connect(bp).connect(g).connect(this.ctx.destination);
        src.start(t, Math.random() * 0.7, 0.82);
      }

      // Lively staggered sparrow chorus ("chun-chun-chichi-pipi!")
      for (let c = 0; c < 14; c++) {
        setTimeout(() => {
          this.lastChirpTime = 0;
          this.playChirp(c % 3 === 0 ? 'double' : 'single', 0.48 + Math.random() * 0.35);
        }, 120 + c * 170 + Math.random() * 90);
      }
    }

    // Crisp crunchy bread crumb landing tap
    playCrumbDrop() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastCrumbTime < 0.045) return;
      this.lastCrumbTime = now;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760 + Math.random() * 340, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.035);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.04);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    }

    // Tiny delicate beak peck on stone/wood ("kotsu!")
    playPeck() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1650 + Math.random() * 450, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.022);
      g.gain.setValueAtTime(0.032, now);
      g.gain.exponentialRampToValueAtTime(0.0006, now + 0.026);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.03);
    }

    // Dry kraft paper bakery bag rustle/crinkle
    playPaperBag() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const t = now + i * 0.045;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(2400 + Math.random() * 1400, t);
        hp.Q.value = 1.8;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.085, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
        src.connect(hp).connect(g).connect(this.ctx.destination);
        src.start(t, Math.random() * 1.2, 0.08);
      }
    }

    // Bright shallow birdbath water splash
    playSplash(strength = 0.7) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1200, now);
      bp.frequency.exponentialRampToValueAtTime(2800, now + 0.14);
      bp.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.095 * strength, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
      src.connect(bp).connect(g).connect(this.ctx.destination);
      src.start(now, Math.random(), 0.25);

      // Cute water droplet plip
      const plip = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      plip.type = 'sine';
      plip.frequency.setValueAtTime(640, now + 0.03);
      plip.frequency.exponentialRampToValueAtTime(1280, now + 0.11);
      pg.gain.setValueAtTime(0.045 * strength, now + 0.03);
      pg.gain.exponentialRampToValueAtTime(0.0006, now + 0.13);
      plip.connect(pg).connect(this.ctx.destination);
      plip.start(now + 0.03);
      plip.stop(now + 0.14);
    }
  }

  window.G07V3Audio = ParkAudio;
})();
