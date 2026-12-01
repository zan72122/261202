window.GardenGame = window.GardenGame || {};

(function (G) {
  'use strict';

  class GardenAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.unlocked = false;
      this.breezeNode = null;
      this.breezeGain = null;
      this.lastBloomNoteTime = 0;
      this.bloomNoteIdx = 0;
      // Warm major pentatonic scale (C5..G6) for natural joyful marimba/harp chimes
      this.scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
    }

    unlock() {
      if (this.muted) return;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.7;
        this.master.connect(this.ctx.destination);
        this._startBreeze();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
    }

    setMuted(muted) {
      this.muted = muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.04);
      }
    }

    _startBreeze() {
      if (!this.ctx) return;
      const len = this.ctx.sampleRate * 3;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2) * 0.45;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.7;

      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.14;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      const gain = this.ctx.createGain();
      gain.gain.value = 0.035;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();

      this.breezeNode = src;
      this.breezeGain = gain;
    }

    _noiseBurst(duration, filterFreq, Q, volume, filterType = 'bandpass') {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = filterFreq;
      filter.Q.value = Q;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(now);
    }

    playWaterDrop(pitchScale = 1.0, volume = 0.16) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const base = (460 + Math.random() * 280) * pitchScale;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * 0.72, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.075);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    playSprinkle() {
      if (!this.ctx || this.muted) return;
      this._noiseBurst(0.22, 2400, 1.4, 0.09, 'bandpass');
      for (let i = 0; i < 4; i++) {
        setTimeout(() => {
          this.playWaterDrop(0.9 + Math.random() * 0.45, 0.09);
        }, i * 38 + Math.random() * 20);
      }
    }

    playObjectSound(kind, isDrop = false) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const vol = isDrop ? 0.22 : 0.17;

      if (kind === 'wateringCan') {
        // Galvanized tin metallic ping
        [520, 895, 1410].forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq * (isDrop ? 0.92 : 1.04), now);
          g.gain.setValueAtTime(vol / (idx + 1.4), now);
          g.gain.exponentialRampToValueAtTime(0.0008, now + 0.24 / (idx + 1));
          osc.connect(g);
          g.connect(this.master);
          osc.start(now);
          osc.stop(now + 0.26);
        });
      } else if (kind === 'bicycle') {
        if (!isDrop) {
          // Cute classic bicycle bell chirin!
          [1980, 3140].forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now);
            g.gain.setValueAtTime(0.11 / (idx + 1), now);
            g.gain.exponentialRampToValueAtTime(0.0005, now + 0.48);
            osc.connect(g);
            g.connect(this.master);
            osc.start(now);
            osc.stop(now + 0.5);
          });
        } else {
          // Soft rubber tire thump
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(140, now);
          osc.frequency.exponentialRampToValueAtTime(58, now + 0.11);
          g.gain.setValueAtTime(0.24, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
          osc.connect(g);
          g.connect(this.master);
          osc.start(now);
          osc.stop(now + 0.14);
        }
      } else if (kind === 'ladder' || kind === 'chair') {
        // Warm hollow cedar wood knock
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const base = kind === 'ladder' ? 235 : 195;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(base * (isDrop ? 0.88 : 1.12), now);
        osc.frequency.exponentialRampToValueAtTime(base * 0.65, now + 0.085);
        g.gain.setValueAtTime(vol * 1.1, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.11);
        this._noiseBurst(0.05, 850, 1.8, 0.08);
      } else if (kind === 'broom') {
        // Straw bristle rustle + bamboo tap
        this._noiseBurst(0.16, 3200, 1.2, 0.13, 'highpass');
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (kind === 'boot') {
        // Hollow bouncy rubber bop
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(isDrop ? 165 : 210, now);
        osc.frequency.exponentialRampToValueAtTime(isDrop ? 105 : 275, now + 0.09);
        g.gain.setValueAtTime(0.2, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.13);
      } else {
        // Terracotta pot clink
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(310, now);
        osc.frequency.exponentialRampToValueAtTime(255, now + 0.09);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.13);
      }
    }

    playTendrilLatch() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = 380 + Math.random() * 140;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.85, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.32, now + 0.09);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    playBloomPop(intensity = 1.0) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      // Throttle slightly during massive cascade so chords stay lush & clean
      if (now - this.lastBloomNoteTime < 0.055) return;
      this.lastBloomNoteTime = now;

      const freq = this.scale[this.bloomNoteIdx % this.scale.length];
      this.bloomNoteIdx = (this.bloomNoteIdx + 1 + (Math.random() < 0.25 ? 1 : 0)) % this.scale.length;

      // Warm marimba/harp pluck (fundamental + gentle 2nd harmonic)
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);

      const g2 = this.ctx.createGain();
      g2.gain.value = 0.18;

      const peak = 0.13 * Math.min(1.2, intensity);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0007, now + 0.65);

      osc1.connect(g);
      osc2.connect(g2);
      g2.connect(g);
      g.connect(this.master);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.68);
      osc2.stop(now + 0.68);
    }

    playBloomWaveStart() {
      if (!this.ctx || this.muted) return;
      // Warm shimmering sunlit swell chord
      const chord = [261.63, 329.63, 392.0, 523.25, 659.25];
      const now = this.ctx.currentTime;
      chord.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.07);
        g.gain.setValueAtTime(0.0008, now + idx * 0.07);
        g.gain.linearRampToValueAtTime(0.075, now + idx * 0.07 + 0.25);
        g.gain.exponentialRampToValueAtTime(0.0006, now + idx * 0.07 + 2.1);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now + idx * 0.07);
        osc.stop(now + idx * 0.07 + 2.2);
      });
    }
  }

  G.GardenAudio = GardenAudio;
})(window.GardenGame);
