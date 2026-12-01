// Procedural Web Audio API sound engine for realistic Japanese sparrows (Passer montanus),
// soft wing-flutters, breadcrumb scatter, kraft paper bag rustle, and joyful 100-sparrow arrival!
(function () {
  class ParkAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuf = null;
      this.lastChirp = 0;
      this.lastFlutter = 0;
      this.lastCrumb = 0;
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

    // Authentic short Japanese sparrow chirp ("チュン!" / "チュチュン!")
    playChirp(pitchOffset = 1.0, volume = 0.055, force = false) {
      if (!this._ok()) return;
      const now = this.ctx.currentTime;
      if (!force && now - this.lastChirp < 0.055) return;
      this.lastChirp = now;

      const double = Math.random() < 0.36;
      const count = double ? 2 : 1;

      for (let c = 0; c < count; c++) {
        const t = now + c * (0.095 + Math.random() * 0.035);
        const osc = this.ctx.createOscillator();
        const mod = this.ctx.createOscillator();
        const modGain = this.ctx.createGain();
        const gain = this.ctx.createGain();

        const base = (3150 + Math.random() * 750) * pitchOffset;
        const dur = 0.058 + Math.random() * 0.028;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * 0.88, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.32, t + dur * 0.38);
        osc.frequency.exponentialRampToValueAtTime(base * 0.78, t + dur);

        // Subtle vocal-tract syrinx trill adds organic bird realism
        mod.type = 'sine';
        mod.frequency.value = 55 + Math.random() * 35;
        modGain.gain.value = 180;
        mod.connect(modGain);
        modGain.connect(osc.frequency);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(volume, t + 0.009);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.015);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        mod.start(t);
        osc.stop(t + dur + 0.025);
        mod.stop(t + dur + 0.025);
      }
    }

    // Soft feathered wing flutter ("バサッ" / "バサササッ")
    playWingFlutter(intensity = 0.7, duration = 0.28) {
      if (!this._ok() || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastFlutter < 0.08) return;
      this.lastFlutter = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520 + Math.random() * 240, now);
      bp.Q.value = 1.1;

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 15 + Math.random() * 4; // real sparrow wingbeat ~16 Hz!
      lfoGain.gain.value = 0.045 * intensity;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.065 * intensity, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);

      src.start(now, Math.random() * 1.2, duration + 0.04);
      lfo.start(now);
      lfo.stop(now + duration + 0.04);
    }

    // Soft breadcrumb toss / scatter onto park gravel
    playCrumbScatter(strength = 0.6) {
      if (!this._ok() || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastCrumb < 0.045) return;
      this.lastCrumb = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2100 + Math.random() * 900, now);
      bp.Q.value = 2.0;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.032 * strength, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.5, 0.06);
    }

    // Warm kraft paper bakery bag crinkle when tapping the bread roll
    playPaperBag() {
      if (!this._ok() || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450 + Math.random() * 500, now);
      bp.Q.value = 1.4;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.075, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.3, 0.16);
    }

    // THE BIG CHANGE: Joyful chorus of 100 sparrows swooping down together!
    playBigFlockArrival() {
      if (!this._ok()) return;
      // Layered fluttering wave of wings
      this.playWingFlutter(1.25, 1.15);
      setTimeout(() => this.playWingFlutter(1.1, 0.95), 420);
      setTimeout(() => this.playWingFlutter(0.9, 0.8), 950);

      // Lively overlapping sparrow chorus over 2.6 seconds
      for (let i = 0; i < 20; i++) {
        const delay = i * 115 + Math.random() * 90;
        setTimeout(() => {
          this.playChirp(0.86 + Math.random() * 0.3, 0.038 + Math.random() * 0.025, true);
        }, delay);
      }
    }
  }

  window.ParkAudio = ParkAudio;
})();
