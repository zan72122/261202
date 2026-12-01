(function () {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.noiseBuffer = null;
      this.lastWindTime = 0;
      this.lastPinwheelTime = 0;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.noiseBuffer = this._createNoiseBuffer(2.5);
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    _createNoiseBuffer(seconds) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * seconds);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        // Soft pink-ish filtered noise for natural acoustic foley
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
      }
      return buf;
    }

    _ready() {
      return this.ctx && this.ctx.state === 'running' && this.noiseBuffer;
    }

    // Soft velvety tap / poof on the brown cattail head
    playVelvetPoof(intensity = 0.7) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      // Soft low muffled thud
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140 + Math.random() * 45, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.11);
      oscGain.gain.setValueAtTime(0.11 * intensity, now);
      oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
      osc.connect(oscGain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);

      // Dry botanical rustle
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800 + Math.random() * 900, now);
      filter.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14 * intensity, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(now, Math.random() * 1.2, 0.2);
    }

    // Delicate dry fibrous crack as tension builds
    playCrack(strength = 0.6) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const count = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < count; i++) {
        const t = now + i * (0.02 + Math.random() * 0.025);
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(2600 + Math.random() * 1800, t);
        hp.Q.value = 3.2;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11 * strength, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);
        src.connect(hp).connect(g).connect(this.ctx.destination);
        src.start(t, Math.random() * 1.5, 0.06);
      }
    }

    // The big silky cattail burst — warm soft pop + billowing airy cascade
    playBigBurst(index = 0) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      // 1. Deep soft elastic POP!
      const pop = this.ctx.createOscillator();
      const popGain = this.ctx.createGain();
      pop.type = 'triangle';
      const baseFreq = 190 - index * 22;
      pop.frequency.setValueAtTime(baseFreq, now);
      pop.frequency.exponentialRampToValueAtTime(44, now + 0.24);
      popGain.gain.setValueAtTime(0.24, now);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      pop.connect(popGain).connect(this.ctx.destination);
      pop.start(now);
      pop.stop(now + 0.3);

      // 2. Lush expanding silky whoosh (FOOOSH-SHWAAAH)
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, now);
      bp.frequency.exponentialRampToValueAtTime(3200, now + 0.35);
      bp.frequency.exponentialRampToValueAtTime(1100, now + 2.0);
      bp.Q.value = 0.7;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.09);
      g.gain.exponentialRampToValueAtTime(0.14, now + 0.65);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.2);

      src.connect(bp).connect(g).connect(this.ctx.destination);
      src.start(now, Math.random() * 0.3, 2.3);

      // 3. Soft sunlit glass-bottle / room-chime shimmer (gentle, magical yet natural)
      const notes = [523.25, 659.25, 783.99, 1046.5];
      const chimeFreq = notes[index % notes.length];
      const chime = this.ctx.createOscillator();
      const chimeGain = this.ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(chimeFreq, now + 0.06);
      chimeGain.gain.setValueAtTime(0.0001, now + 0.06);
      chimeGain.gain.linearRampToValueAtTime(0.045, now + 0.14);
      chimeGain.gain.exponentialRampToValueAtTime(0.0005, now + 1.5);
      chime.connect(chimeGain).connect(this.ctx.destination);
      chime.start(now + 0.06);
      chime.stop(now + 1.6);
    }

    // Gentle aerodynamic breeze when dragging fingers through air/fluff
    playWindSwish(speed) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastWindTime < 0.095) return;
      this.lastWindTime = now;

      const norm = Math.min(1, speed / 38);
      if (norm < 0.15) return;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420 + norm * 950, now);
      filter.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.075 * norm, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      src.connect(filter).connect(g).connect(this.ctx.destination);
      src.start(now, Math.random() * 1.4, 0.25);
    }

    // Warm wooden xylophone note (real beechwood bar tone)
    playXylophone(barIndex) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      // Pentatonic C5-D5-E5-G5-A5-C6 so every tap sounds lovely
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      const freq = scale[barIndex % scale.length];

      const osc = this.ctx.createOscillator();
      const harm = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const hg = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      harm.type = 'triangle';
      harm.frequency.setValueAtTime(freq * 3.0, now);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.55);

      hg.gain.setValueAtTime(0.001, now);
      hg.gain.linearRampToValueAtTime(0.04, now + 0.004);
      hg.gain.exponentialRampToValueAtTime(0.0005, now + 0.09);

      osc.connect(g).connect(this.ctx.destination);
      harm.connect(hg).connect(this.ctx.destination);
      osc.start(now);
      harm.start(now);
      osc.stop(now + 0.58);
      harm.stop(now + 0.12);
    }

    // Soft glass bottle clink
    playGlassClink() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180 + Math.random() * 90, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.35);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    }

    // Soft paper pinwheel flutter
    playPinwheelTick(speed) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const minGap = Math.max(0.05, 0.22 - speed * 0.02);
      if (now - this.lastPinwheelTime < minGap) return;
      this.lastPinwheelTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400;
      bp.Q.value = 2.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.035, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      src.connect(bp).connect(g).connect(this.ctx.destination);
      src.start(now, Math.random() * 1.6, 0.06);
    }

    // Gentle cat purr / tiny soft chirp-sneeze
    playCatSound(isSneeze = false) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (isSneeze) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(3200, now);
        bp.frequency.exponentialRampToValueAtTime(1200, now + 0.14);
        bp.Q.value = 1.8;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        src.connect(bp).connect(g).connect(this.ctx.destination);
        src.start(now, Math.random(), 0.18);
      } else {
        // Warm soft trill ("mrrp")
        const osc = this.ctx.createOscillator();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(480, now + 0.18);
        lfo.frequency.value = 28;
        lfoGain.gain.value = 22;
        lfo.connect(lfoGain).connect(osc.frequency);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.045, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now);
        lfo.start(now);
        osc.stop(now + 0.26);
        lfo.stop(now + 0.26);
      }
    }
  }

  window.G07Audio = SoundEngine;
})();
