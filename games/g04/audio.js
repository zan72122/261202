// Procedural Web Audio API foley engine for realistic living-room physics sounds
(function () {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuf = null;
      this.lastRubTime = 0;
      this.lastCrackleTime = 0;
      this.lastPaperTime = 0;
      this.lastCanTime = 0;
      this.lastPurrTime = 0;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this._buildNoiseBuffer();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(m) {
      this.muted = !!m;
    }

    _ready() {
      return !this.muted && this.ctx && this.ctx.state === 'running';
    }

    _buildNoiseBuffer() {
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuf = buf;
    }

    // Soft rubber-on-wool rubbing texture
    playRub(intensity = 0.5) {
      if (!this._ready() || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastRubTime < 0.065) return;
      this.lastRubTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.playbackRate.value = 0.8 + Math.random() * 0.4;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(620 + intensity * 520 + Math.random() * 180, now);
      bp.Q.value = 2.4;

      const gain = this.ctx.createGain();
      const vol = Math.min(0.11, 0.025 + intensity * 0.07);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.4, 0.11);
    }

    // Crisp realistic electrostatic micro-crackle (パチッ / チリッ)
    playCrackle(intensity = 0.5) {
      if (!this._ready() || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastCrackleTime < 0.045) return;
      this.lastCrackleTime = now;

      const bursts = intensity > 0.7 ? 2 : 1;
      for (let b = 0; b < bursts; b++) {
        const t = now + b * (0.018 + Math.random() * 0.025);
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;

        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(3200 + Math.random() * 2600, t);
        hp.Q.value = 1.8;

        const gain = this.ctx.createGain();
        const peak = Math.min(0.16, 0.04 + intensity * 0.1);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(peak, t + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.024 + Math.random() * 0.015);

        src.connect(hp);
        hp.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(t, Math.random() * 1.6, 0.05);
      }
    }

    // Rubbery hollow balloon tap / bounce (ポンッ)
    playBalloonTap(pitchScale = 1.0) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc2.type = 'triangle';
      const base = (165 + Math.random() * 30) * pitchScale;
      osc.frequency.setValueAtTime(base * 1.38, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.86, now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(base * 1.04, now + 0.17);

      osc2.frequency.setValueAtTime(base * 2.1, now);
      osc2.frequency.exponentialRampToValueAtTime(base * 1.4, now + 0.1);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);

      const g2 = this.ctx.createGain();
      g2.gain.value = 0.18;

      osc.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.23);
      osc2.stop(now + 0.23);
    }

    // Soft paper / tissue flutter (ヒラッ / カサッ)
    playPaperRustle(intensity = 0.5) {
      if (!this._ready() || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastPaperTime < 0.07) return;
      this.lastPaperTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900 + Math.random() * 900, now);
      bp.Q.value = 1.4;

      const gain = this.ctx.createGain();
      const peak = Math.min(0.09, 0.025 + intensity * 0.055);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.3, 0.18);
    }

    // Hollow aluminum can rolling on wood (コロコロ)
    playCanRoll(speed = 0.5) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastCanTime < 0.13) return;
      this.lastCanTime = now;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const f = 540 + Math.random() * 120;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + 0.08);

      const vol = Math.min(0.06, 0.015 + speed * 0.035);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    }

    // Soft dandelion puff
    playPuff() {
      if (!this._ready() || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(1100, now);
      lp.frequency.exponentialRampToValueAtTime(520, now + 0.22);
      lp.Q.value = 1.1;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

      src.connect(lp);
      lp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.2, 0.27);
    }

    // Gentle realistic cat purr
    playCatPurr() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastPurrTime < 0.75) return;
      this.lastPurrTime = now;

      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.value = 54;
      lp.type = 'lowpass';
      lp.frequency.value = 160;

      lfo.type = 'sine';
      lfo.frequency.value = 25;
      lfoGain.gain.value = 0.035;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.14);
      gain.gain.setValueAtTime(0.055, now + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);

      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.8);
      lfo.stop(now + 0.8);
    }

    // Big Change climax cascade: joyful room-wide static crackles + airy lifting rustle
    playClimaxCascade() {
      if (!this._ready() || !this.noiseBuf) return;
      const now = this.ctx.currentTime;

      // 1. Cascading crisp static crackles over 2.4 seconds
      for (let i = 0; i < 18; i++) {
        const delay = i * 0.11 + Math.random() * 0.06;
        const t = now + delay;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2600 + i * 140 + Math.random() * 1400, t);
        bp.Q.value = 2.0;

        const gain = this.ctx.createGain();
        const amp = (0.05 + (i < 10 ? i * 0.009 : (18 - i) * 0.008));
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(amp, t + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);

        src.connect(bp);
        bp.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(t, Math.random() * 1.5, 0.05);
      }

      // 2. Soft airy lifting whoosh of tissues & papers rising
      const air = this.ctx.createBufferSource();
      air.buffer = this.noiseBuf;
      const airFilter = this.ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.setValueAtTime(420, now);
      airFilter.frequency.exponentialRampToValueAtTime(1650, now + 1.8);
      airFilter.frequency.exponentialRampToValueAtTime(880, now + 3.2);
      airFilter.Q.value = 0.9;

      const airGain = this.ctx.createGain();
      airGain.gain.setValueAtTime(0.0001, now);
      airGain.gain.linearRampToValueAtTime(0.095, now + 0.9);
      airGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.3);

      air.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(this.ctx.destination);
      air.start(now, 0, 3.4);

      // 3. Subtle warm acoustic air-resonance hum (gentle, magical, grounded)
      const tones = [261.6, 329.6, 392.0, 523.2];
      tones.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const t0 = now + idx * 0.16;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.032, t0 + 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.4);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 2.5);
      });
    }
  }

  window.SoundEngine = SoundEngine;
})();
