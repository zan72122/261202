(function () {
  'use strict';

  class AcousticEngine {
    constructor() {
      this.ctx = null;
      this.noiseBuf = null;
      this.lastSandTime = 0;

      // Continuous warm singing-bowl resonance drone (active once locked / building)
      this.humMaster = null;
      this.humOsc1 = null;
      this.humOsc2 = null;
      this.humOsc3 = null;
      this.humActive = false;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.noiseBuf = this._createNoiseBuffer(2.0);
        this._initResonanceHum();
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
      const out = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        out[i] = Math.random() * 2 - 1;
      }
      return buf;
    }

    _initResonanceHum() {
      const ctx = this.ctx;
      const master = ctx.createGain();
      master.gain.value = 0.0001;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const o3 = ctx.createOscillator();
      const g1 = ctx.createGain();
      const g2 = ctx.createGain();
      const g3 = ctx.createGain();

      o1.type = 'sine';
      o2.type = 'sine';
      o3.type = 'triangle';

      o1.frequency.value = 261.63; // C4
      o2.frequency.value = 392.0;  // G4
      o3.frequency.value = 523.25; // C5

      g1.gain.value = 0.55;
      g2.gain.value = 0.28;
      g3.gain.value = 0.12;

      o1.connect(g1).connect(filter);
      o2.connect(g2).connect(filter);
      o3.connect(g3).connect(filter);
      filter.connect(master).connect(ctx.destination);

      o1.start();
      o2.start();
      o3.start();

      this.humMaster = master;
      this.humOsc1 = o1;
      this.humOsc2 = o2;
      this.humOsc3 = o3;
      this.humActive = true;
    }

    // Smoothly adjust the singing-plate resonance hum level & harmonic pitch
    setResonanceHum(level, baseFreq) {
      if (!this._ready() || !this.humActive) return;
      const now = this.ctx.currentTime;
      const clamped = Math.max(0.0001, Math.min(0.085, level * 0.068));
      this.humMaster.gain.setTargetAtTime(clamped, now, 0.18);
      if (baseFreq) {
        this.humOsc1.frequency.setTargetAtTime(baseFreq, now, 0.14);
        this.humOsc2.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.14);
        this.humOsc3.frequency.setTargetAtTime(baseFreq * 2.0, now, 0.14);
      }
    }

    // Crisp granular salt drag sound ("shara-shara" on metal lid)
    playSaltBrush(speed) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastSandTime < 0.055) return;
      this.lastSandTime = now;

      const norm = Math.min(1, speed / 32);
      if (norm < 0.08) return;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3400 + norm * 2400 + Math.random() * 500, now);
      bp.Q.value = 2.4;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0008, now);
      g.gain.linearRampToValueAtTime(0.055 * norm, now + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0006, now + 0.09);

      src.connect(bp).connect(g).connect(this.ctx.destination);
      src.start(now, Math.random() * 1.3, 0.11);
    }

    // Warm resonant tin-lid strike (like a handpan / singing steel lid)
    playLidTap(freq = 293.66, strength = 0.8) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      // Fundamental warm body ring
      const osc = this.ctx.createOscillator();
      const ov = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const ovg = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      ov.type = 'sine';
      ov.frequency.setValueAtTime(freq * 2.756, now); // authentic circular plate modal overtone ratio!

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16 * strength, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 1.35);

      ovg.gain.setValueAtTime(0.001, now);
      ovg.gain.linearRampToValueAtTime(0.055 * strength, now + 0.005);
      ovg.gain.exponentialRampToValueAtTime(0.0005, now + 0.42);

      osc.connect(g).connect(this.ctx.destination);
      ov.connect(ovg).connect(this.ctx.destination);
      osc.start(now);
      ov.start(now);
      osc.stop(now + 1.4);
      ov.stop(now + 0.45);

      // Soft fingertip touch click
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1900;
      bp.Q.value = 1.8;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.06 * strength, now);
      ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.035);
      src.connect(bp).connect(ng).connect(this.ctx.destination);
      src.start(now, Math.random(), 0.05);
    }

    // THE BIG CHANGE SOUND — Lush singing-bowl resonance bloom!
    playResonanceBloom(baseFreq = 261.63) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;

      const ratios = [1.0, 1.5, 2.0, 2.5, 3.0];
      const amps = [0.15, 0.10, 0.08, 0.045, 0.035];
      ratios.forEach((r, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * r, now);
        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(amps[idx], now + 0.12 + idx * 0.04);
        g.gain.exponentialRampToValueAtTime(0.0006, now + 2.8);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 2.9);
      });

      // Shimmering crystalline salt-sweep rush as all 22,000 grains dance into place!
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, now);
      bp.frequency.exponentialRampToValueAtTime(6200, now + 0.65);
      bp.frequency.exponentialRampToValueAtTime(3400, now + 2.1);
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0005, now);
      ng.gain.linearRampToValueAtTime(0.11, now + 0.18);
      ng.gain.exponentialRampToValueAtTime(0.0006, now + 2.2);
      src.connect(bp).connect(ng).connect(this.ctx.destination);
      src.start(now, 0, 2.3);
    }

    // Crisp salt shaker rattle (double shake burst)
    playSaltShake() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.085;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 4200;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.075);
        src.connect(hp).connect(g).connect(this.ctx.destination);
        src.start(t, Math.random(), 0.09);
      }
    }

    // Clear drinking-glass chime ("ting!")
    playGlassChime() {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(1046.5, now);
      osc2.frequency.setValueAtTime(2097.0, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.095, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 1.2);
      osc.connect(g).connect(this.ctx.destination);
      osc2.connect(g);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 1.25);
      osc2.stop(now + 1.25);
    }

    // Wooden spoon striking the metal rim
    playSpoonClink(freq = 392.0) {
      if (!this._ready()) return;
      const now = this.ctx.currentTime;
      // Warm woody knock + bright metallic ring
      const wood = this.ctx.createOscillator();
      const wg = this.ctx.createGain();
      wood.type = 'triangle';
      wood.frequency.setValueAtTime(680, now);
      wood.frequency.exponentialRampToValueAtTime(240, now + 0.045);
      wg.gain.setValueAtTime(0.11, now);
      wg.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
      wood.connect(wg).connect(this.ctx.destination);
      wood.start(now);
      wood.stop(now + 0.06);

      this.playLidTap(freq, 0.95);
    }
  }

  window.G07V2Audio = AcousticEngine;
})();
