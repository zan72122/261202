(function () {
  'use strict';

  class WindowAudio {
    constructor() {
      this.ctx = null;
      this.noiseBuf = null;
      this.unlocked = false;
      this.lastWipeTime = 0;
      this.lastDropTime = 0;
      this.lastCrackleTime = 0;
      this.lastMeltTime = 0;
      this.ambGain = null;
    }

    unlock() {
      if (this.unlocked && this.ctx && this.ctx.state === 'running') return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!this.ctx) {
          this.ctx = new AudioCtx();
          this._buildNoise();
          this._initAmbience();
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
        b0 = 0.996 * b0 + w * 0.03;
        b1 = 0.984 * b1 + w * 0.032;
        b2 = 0.945 * b2 + w * 0.05;
        data[i] = (b0 + b1 + b2 + w * 0.2) * 0.48;
      }
      this.noiseBuf = buf;
    }

    _initAmbience() {
      if (!this.ctx || !this.noiseBuf) return;
      // Very quiet hushed winter morning air behind closed glass
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.012;

      src.connect(lp);
      lp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
      this.ambGain = gain;
    }

    // Soft realistic damp-glass wiping foley + subtle clean-glass squeak
    playGlassWipe(speedNorm) {
      if (!this.ctx || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastWipeTime < 0.065) return;
      this.lastWipeTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100 + speedNorm * 1400 + Math.random() * 220;
      bp.Q.value = 3.2;

      const gain = this.ctx.createGain();
      const peak = Math.min(0.085, 0.02 + speedNorm * 0.055);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.11);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.2, 0.13);

      // Occasional subtle realistic clean-glass fingertip squeak on faster wipes
      if (speedNorm > 0.55 && Math.random() < 0.22) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        const f = 1850 + Math.random() * 620;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.055);

        const sg = this.ctx.createGain();
        sg.gain.setValueAtTime(0.0001, now);
        sg.gain.linearRampToValueAtTime(0.014, now + 0.015);
        sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

        osc.connect(sg);
        sg.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.08);
      }
    }

    // Crisp realistic water-droplet plop / splash on glass
    playWaterDrop(sizeNorm) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastDropTime < 0.055) return;
      this.lastDropTime = now;

      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const base = 760 - (sizeNorm || 0.5) * 320 + Math.random() * 140;
      osc.frequency.setValueAtTime(base * 0.72, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.55, now + 0.065);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    // Delicate crystalline ice-formation crackle as dendritic frost needles grow
    playFrostCrackle(intensity) {
      if (!this.ctx || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastCrackleTime < 0.045) return;
      this.lastCrackleTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 4200 + Math.random() * 2600;

      const gain = this.ctx.createGain();
      const peak = (0.025 + (intensity || 0.5) * 0.055) * (0.7 + Math.random() * 0.5);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032 + Math.random() * 0.02);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.4, 0.07);

      // Delicate crystalline twinkle overtone
      if (Math.random() < 0.45) {
        const notes = [1567.98, 1760.0, 2093.0, 2349.32, 2637.02, 3135.96];
        const freq = notes[Math.floor(Math.random() * notes.length)];
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;

        const tg = this.ctx.createGain();
        tg.gain.setValueAtTime(0.0001, now);
        tg.gain.linearRampToValueAtTime(0.016 * (intensity || 0.6), now + 0.008);
        tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

        osc.connect(tg);
        tg.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.26);
      }
    }

    // Grand crystalline cascade sound when Flash Crystallization begins!
    playFlashFreezeStart() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      // Shimmering rising crystal arpeggio (delicate winter glass bell harmonics)
      const freqs = [783.99, 1046.5, 1174.66, 1567.98, 1975.53, 2349.32, 3135.96];
      freqs.forEach((f, idx) => {
        const t = now + idx * 0.09;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.042, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 1.5);
      });

      // Cascading rapid delicate freezing crackles over ~3.2s
      for (let i = 0; i < 22; i++) {
        const delay = i * 135 + Math.random() * 65;
        setTimeout(() => this.playFrostCrackle(0.85 - i * 0.02), delay);
      }
    }

    // Soft warm-finger frost melting shimmer
    playWarmMelt(speedNorm) {
      if (!this.ctx || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      if (now - this.lastMeltTime < 0.07) return;
      this.lastMeltTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2400 + speedNorm * 1400;
      bp.Q.value = 2.4;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.032 + speedNorm * 0.03, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now, Math.random() * 1.2, 0.13);
    }

    // Delicate musical ice-star bell chime when tapping frozen glass
    playIceStarChime() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0];
      const f = notes[Math.floor(Math.random() * notes.length)];

      [1, 2.01].forEach((mult, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f * mult;

        const gain = this.ctx.createGain();
        const peak = idx === 0 ? 0.055 : 0.02;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + (idx === 0 ? 0.72 : 0.36));

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.75);
      });
    }
  }

  window.WinterWindow = window.WinterWindow || {};
  window.WinterWindow.WindowAudio = WindowAudio;
})();
