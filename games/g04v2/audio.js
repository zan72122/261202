// Realistic physical Web Audio API foley for water, ice crystals, flash-freeze, cracks & pebbles
(function () {
  class PuddleAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuf = null;
      this.lastSwirl = 0;
      this.lastSlide = 0;
      this.lastCrack = 0;
      this.lastClack = 0;
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this._buildNoise();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(m) {
      this.muted = !!m;
    }

    _ok() {
      return !this.muted && this.ctx && this.ctx.state === 'running';
    }

    _buildNoise() {
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const buf = this.ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }

    // Real water drop / tap plop (Minnaert bubble acoustic chirp: rapid upward sine sweep + soft splash)
    playWaterPlop(strength = 0.7) {
      if (!this._ok()) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const base = 360 + Math.random() * 240 - strength * 70;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 2.15, now + 0.085);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11 * Math.min(1.2, strength + 0.3), now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);

      // Soft splash spray
      if (this.noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1400 + Math.random() * 600, now);
        bp.Q.value = 1.6;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.linearRampToValueAtTime(0.045 * strength, now + 0.012);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(this.ctx.destination);
        src.start(now, Math.random() * 1.4, 0.11);
      }
    }

    // Soft water swirling while dragging finger through puddle
    playWaterSwirl(speed = 0.5) {
      if (!this._ok() || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastSwirl < 0.075) return;
      this.lastSwirl = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(650 + speed * 850 + Math.random() * 220, now);
      bp.Q.value = 2.6;

      const g = this.ctx.createGain();
      const v = Math.min(0.07, 0.018 + speed * 0.045);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(v, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.5, 0.14);
    }

    // Tiny delicate ice-needle nucleation chime (チリン…)
    playCrystalSeed() {
      if (!this._ok()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const f = 2200 + Math.random() * 1300;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.03, now + 0.18);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.028, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    // THE BIG CHANGE: Real supercooled flash-freeze crystalline cascade!
    // Crisp crackling crystallization fronts + shimmering icy glass harmonics
    playFlashFreeze() {
      if (!this._ok()) return;
      const now = this.ctx.currentTime;

      // 1. Rapid sequence of crisp freezing crystal crackles racing across the puddle (3.2s)
      if (this.noiseBuf) {
        for (let i = 0; i < 28; i++) {
          const t = now + i * 0.095 + Math.random() * 0.045;
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuf;

          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(2400 + i * 110 + Math.random() * 1800, t);
          bp.Q.value = 3.2;

          const g = this.ctx.createGain();
          const env = Math.sin((i / 28) * Math.PI);
          const amp = 0.03 + env * 0.09;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(amp, t + 0.003);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035 + Math.random() * 0.02);

          src.connect(bp);
          bp.connect(g);
          g.connect(this.ctx.destination);
          src.start(t, Math.random() * 1.5, 0.07);
        }
      }

      // 2. Delicate icy glass harmonic shimmer (bright high crystal partials)
      const notes = [1046.5, 1318.5, 1568.0, 2093.0, 2637.0, 3136.0];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.22 + Math.random() * 0.06;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.026, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 1.55);
      });
    }

    // Crisp brittle ice crack when tapping solid ice (ピキッ！パキッ！)
    playIceCrack(intensity = 0.8) {
      if (!this._ok()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastCrack < 0.05) return;
      this.lastCrack = now;

      // Sharp brittle snap
      if (this.noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(3600 + Math.random() * 1800, now);
        bp.Q.value = 2.4;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.14 * intensity, now + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

        src.connect(bp);
        bp.connect(g);
        g.connect(this.ctx.destination);
        src.start(now, Math.random() * 1.4, 0.06);
      }

      // Glassy resonant ice ping
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const f = 1450 + Math.random() * 900;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.09);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.065 * intensity, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    // Smooth pebble gliding on ice (シャーッ)
    playIceSlide(speed = 0.5) {
      if (!this._ok() || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastSlide < 0.09) return;
      this.lastSlide = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2800 + speed * 1400, now);
      hp.Q.value = 1.9;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(Math.min(0.045, 0.012 + speed * 0.03), now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      src.connect(hp);
      hp.connect(g);
      g.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.2, 0.13);
    }

    // Smooth stone/acorn clack on ice (コツン！)
    playStoneClack(strength = 0.6) {
      if (!this._ok()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastClack < 0.04) return;
      this.lastClack = now;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const f = 920 + Math.random() * 420;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.038);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.08 * Math.min(1, strength), now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  }

  window.PuddleAudio = PuddleAudio;
})();
