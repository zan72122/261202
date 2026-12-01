(function () {
  'use strict';

  class EngawaAudio {
    constructor() {
      this.ctx = null;
      this.noiseBuf = null;
      this.unlocked = false;
      this.windGain = null;
      this.windFilter = null;
      this.humGain = null;
      this.humOsc = null;
      this.lastCrackleTime = 0;
      this.lastRubTime = 0;
      this.lastRustleTime = 0;
      this.lastPurrTime = 0;
    }

    unlock() {
      if (this.unlocked && this.ctx && this.ctx.state === 'running') return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!this.ctx) {
          this.ctx = new AudioCtx();
          this._initNoise();
          this._initAmbience();
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
        this.unlocked = true;
      } catch (e) {
        // Ignore audio restrictions silently
      }
    }

    _initNoise() {
      const sampleRate = this.ctx.sampleRate;
      const len = sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2 + w * 0.18) * 0.5;
      }
      this.noiseBuf = buf;
    }

    _initAmbience() {
      if (!this.ctx || !this.noiseBuf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 1.4;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.015;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();

      this.windFilter = filter;
      this.windGain = gain;

      // Subtle airy electrostatic shimmer hum (starts silent)
      const humOsc = this.ctx.createOscillator();
      humOsc.type = 'sine';
      humOsc.frequency.value = 188;
      const humGain = this.ctx.createGain();
      humGain.gain.value = 0.0;
      humOsc.connect(humGain);
      humGain.connect(this.ctx.destination);
      humOsc.start();
      this.humOsc = humOsc;
      this.humGain = humGain;
    }

    updateAmbience(windStrength, charge, transformed) {
      if (!this.ctx || !this.windGain) return;
      const now = this.ctx.currentTime;
      const targetWind = 0.012 + windStrength * 0.045;
      this.windGain.gain.setTargetAtTime(targetWind, now, 0.25);
      this.windFilter.frequency.setTargetAtTime(280 + windStrength * 360, now, 0.25);

      if (this.humGain) {
        const humTarget = transformed ? 0.014 : Math.max(0, (charge - 0.55) * 0.025);
        this.humGain.gain.setTargetAtTime(humTarget, now, 0.2);
        this.humOsc.frequency.setTargetAtTime(transformed ? 220 : 165 + charge * 65, now, 0.2);
      }
    }

    playCrackle(intensity) {
      if (!this.ctx || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastCrackleTime < 0.035) return;
      this.lastCrackleTime = now;

      const count = intensity > 0.7 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const t = now + i * (0.018 + Math.random() * 0.02);
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;

        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2600 + Math.random() * 2800;

        const gain = this.ctx.createGain();
        const peak = (0.06 + intensity * 0.14) * (0.7 + Math.random() * 0.5);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(peak, t + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.026 + Math.random() * 0.018);

        src.connect(hp);
        hp.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(t, Math.random() * 1.4, 0.06);
      }
    }

    playWoolRub(speedNorm) {
      if (!this.ctx || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastRubTime < 0.075) return;
      this.lastRubTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 650 + speedNorm * 700 + Math.random() * 180;
      bp.Q.value = 1.6;

      const gain = this.ctx.createGain();
      const peak = Math.min(0.11, 0.025 + speedNorm * 0.075);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.2, 0.13);
    }

    playBalloonBoing(pitchScale) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const base = (170 + Math.random() * 35) * (pitchScale || 1);
      osc.frequency.setValueAtTime(base * 0.85, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(base * 0.95, now + 0.22);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    }

    playPaperRustle(strength) {
      if (!this.ctx || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastRustleTime < 0.06) return;
      this.lastRustleTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1600 + Math.random() * 1100;
      bp.Q.value = 1.2;

      const gain = this.ctx.createGain();
      const peak = 0.025 + Math.min(1, strength || 0.5) * 0.055;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.2, 0.15);
    }

    playCatPurr() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastPurrTime < 0.45) return;
      this.lastPurrTime = now;

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 46;

      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 24;

      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 0.04;

      const amp = this.ctx.createGain();
      amp.gain.setValueAtTime(0.001, now);
      amp.gain.linearRampToValueAtTime(0.055, now + 0.1);
      amp.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 170;

      lfo.connect(lfoGain);
      lfoGain.connect(amp.gain);
      osc.connect(lp);
      lp.connect(amp);
      amp.connect(this.ctx.destination);

      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.6);
      lfo.stop(now + 0.6);
    }

    playCatChirp() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.22);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1600;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    }

    playBigLevitation() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      // Cascade of crisp static crackles
      for (let i = 0; i < 14; i++) {
        const delay = i * 0.045 + Math.random() * 0.025;
        setTimeout(() => this.playCrackle(0.95), delay * 1000);
      }

      // Warm airy upward lift shimmer (pentatonic glassy harmonics)
      const notes = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.075;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * 0.96, t);
        osc.frequency.exponentialRampToValueAtTime(freq, t + 0.18);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.055, t + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 1.3);
      });

      // Soft rustling lift whoosh
      if (this.noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(420, now);
        bp.frequency.exponentialRampToValueAtTime(2200, now + 0.9);
        bp.Q.value = 1.0;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.12, now + 0.28);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.3);

        src.connect(bp);
        bp.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now, 0, 1.35);
      }

      setTimeout(() => this.playCatChirp(), 380);
    }

    playWaterGround() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      // Soft water plink + gentle downward rustle
      const freqs = [660, 520, 410];
      freqs.forEach((f, idx) => {
        const t = now + idx * 0.065;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 1.18, t + 0.09);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.06, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    }
  }

  window.EngawaGame = window.EngawaGame || {};
  window.EngawaGame.EngawaAudio = EngawaAudio;
})();
