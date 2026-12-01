(function () {
  window.VerandaGame = window.VerandaGame || {};

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuffer = null;
      this.waterGain = null;
      this.waterFilter = null;
      this.waterSource = null;
      this.lastBounceTime = 0;
      this.lastBloomTime = 0;
      this.bloomNoteIndex = 0;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this._buildNoiseBuffer();
        this._setupWaterLoop();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(m) {
      this.muted = m;
      if (this.waterGain && this.ctx) {
        this.waterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
    }

    _buildNoiseBuffer() {
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
      }
      this.noiseBuffer = buf;
    }

    _setupWaterLoop() {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1850;
      filter.Q.value = 0.7;

      const gain = this.ctx.createGain();
      gain.gain.value = 0;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();

      this.waterSource = src;
      this.waterFilter = filter;
      this.waterGain = gain;
    }

    setWaterPouring(intensity) {
      if (!this.ctx || !this.waterGain) return;
      const now = this.ctx.currentTime;
      const target = this.muted ? 0 : Math.min(0.11, intensity * 0.095);
      this.waterGain.gain.setTargetAtTime(target, now, 0.06);
      if (this.waterFilter) {
        this.waterFilter.frequency.setTargetAtTime(1400 + intensity * 900, now, 0.08);
      }
    }

    // Crisp organic balsam pod "パチン!" snap
    playPodSnap(intensity = 1) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      // 1. Crisp skin split transient (filtered noise burst)
      if (this.noiseBuffer) {
        const nSrc = this.ctx.createBufferSource();
        nSrc.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 2600 + Math.random() * 1400;
        hp.Q.value = 1.6;

        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.001, now);
        nGain.gain.linearRampToValueAtTime(0.24 * intensity, now + 0.003);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

        nSrc.connect(hp);
        hp.connect(nGain);
        nGain.connect(this.ctx.destination);
        nSrc.start(now, Math.random() * 1.5, 0.045);
      }

      // 2. Elastic woody "pachin" pop
      const osc = this.ctx.createOscillator();
      const oGain = this.ctx.createGain();
      const baseFreq = 520 + Math.random() * 190;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq * 1.45, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, now + 0.045);

      oGain.gain.setValueAtTime(0.001, now);
      oGain.gain.linearRampToValueAtTime(0.22 * intensity, now + 0.004);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.062);

      osc.connect(oGain);
      oGain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    }

    // Surface-specific realistic seed bounce Foley
    playSeedHit(surface, speed) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      // Gentle rate-limiting so bursts sound crisp, never muddy
      if (now - this.lastBounceTime < 0.022) return;
      this.lastBounceTime = now;

      const vol = Math.min(0.18, Math.max(0.02, speed * 0.16));

      if (surface === 'water') {
        // Liquid "pochan" upward droplet blip
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const f0 = 380 + Math.random() * 160;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f0 * 2.35, now + 0.055);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol * 0.9, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.08);
        return;
      }

      if (surface === 'metal' || surface === 'rail') {
        // Galvanized tin bucket "kan!" or aluminum rail "chin!"
        const f1 = surface === 'rail' ? (1750 + Math.random() * 260) : (980 + Math.random() * 180);
        const f2 = f1 * (surface === 'rail' ? 1.51 : 1.63);
        const decay = surface === 'rail' ? 0.14 : 0.12;
        [f1, f2].forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(vol * (idx === 0 ? 0.85 : 0.42), now + 0.002);
          g.gain.exponentialRampToValueAtTime(0.0008, now + decay);
          osc.connect(g);
          g.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + decay + 0.01);
        });
        return;
      }

      if (surface === 'terracotta') {
        // Warm clay pot "kotsun"
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const f = 620 + Math.random() * 140;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.045);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol * 0.9, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.06);
        return;
      }

      if (surface === 'wood') {
        // Warm cedar slat "kotsu"
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const f = 430 + Math.random() * 110;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.68, now + 0.038);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol * 0.8, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.05);
        return;
      }

      if (surface === 'sandal') {
        // Soft rubbery "pofu"
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240 + Math.random() * 50, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.04);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol * 0.75, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.05);
        return;
      }

      // Default: concrete dry tap "kotsu"
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = 920 + Math.random() * 340;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, now + 0.022);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol * 0.65, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.035);
    }

    // Real sparrow "chun-chun!" chirp
    playSparrowChirp(double = true) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const notes = double ? [0, 0.13] : [0];
      notes.forEach((offset) => {
        const t = now + offset;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const f0 = 3300 + Math.random() * 450;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.38, t + 0.038);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.86, t + 0.088);

        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.085, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);

        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.1);
      });
    }

    // Soft leaf brush / flower rustle
    playLeafRustle() {
      if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1700 + Math.random() * 700;
      bp.Q.value = 1.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.06, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.4, 0.12);
    }

    // Sprouting & blooming wave sounds during the Big Change
    playSproutPop() {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (now - this.lastBloomTime < 0.045) return;
      this.lastBloomTime = now;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = 270 + Math.random() * 130;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.65, now + 0.06);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }

    playFlowerBloom() {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (now - this.lastBloomTime < 0.055) return;
      this.lastBloomTime = now;

      // Gentle pentatonic wooden kalimba-like natural bloom chime
      const scale = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      const freq = scale[this.bloomNoteIndex % scale.length];
      this.bloomNoteIndex++;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.96, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.025);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);

      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  }

  window.VerandaGame.SoundEngine = SoundEngine;
})();
