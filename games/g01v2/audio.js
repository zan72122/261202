// Organic Spring Meadow & Interactive Wind Foley Engine (Web Audio API)
(function (global) {
  'use strict';

  class MeadowAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.breezeGain = null;
      this.breezeFilter = null;
      this.rustleGain = null;
      this.rustleFilter = null;
      this.swipeGain = null;
      this.swipeFilter = null;
      this.unlocked = false;
      this.lastReleaseSound = 0;
      this.lastBirdTime = 0;
    }

    unlock() {
      if (this.unlocked && this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 20;
        comp.ratio.value = 3.5;

        this.master = this.ctx.createGain();
        this.master.gain.value = 0.62;
        this.master.connect(comp);
        comp.connect(this.ctx.destination);

        this.noiseBuffer = this._createPinkNoise(3.0);
        this._startWindLayers();
        this.unlocked = true;

        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch (_) {}
    }

    _createPinkNoise(seconds) {
      const len = Math.floor(this.ctx.sampleRate * seconds);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        b3 = 0.850 * b3 + w * 0.065;
        data[i] = (b0 + b1 + b2 + b3 + w * 0.08) * 1.25;
      }
      return buf;
    }

    _startWindLayers() {
      // 1) Low airy park breeze bed
      const src1 = this.ctx.createBufferSource();
      src1.buffer = this.noiseBuffer;
      src1.loop = true;
      this.breezeFilter = this.ctx.createBiquadFilter();
      this.breezeFilter.type = 'bandpass';
      this.breezeFilter.frequency.value = 280;
      this.breezeFilter.Q.value = 1.2;
      this.breezeGain = this.ctx.createGain();
      this.breezeGain.gain.value = 0.028;
      src1.connect(this.breezeFilter);
      this.breezeFilter.connect(this.breezeGain);
      this.breezeGain.connect(this.master);
      src1.start();

      // 2) Higher leafy grass & tree rustle (swells vividly during the big spring gust!)
      const src2 = this.ctx.createBufferSource();
      src2.buffer = this.noiseBuffer;
      src2.loop = true;
      this.rustleFilter = this.ctx.createBiquadFilter();
      this.rustleFilter.type = 'bandpass';
      this.rustleFilter.frequency.value = 1250;
      this.rustleFilter.Q.value = 0.7;
      this.rustleGain = this.ctx.createGain();
      this.rustleGain.gain.value = 0.012;
      src2.connect(this.rustleFilter);
      this.rustleFilter.connect(this.rustleGain);
      this.rustleGain.connect(this.master);
      src2.start(0, 1.1);

      // 3) Direct tactile finger-swipe air whoosh
      const src3 = this.ctx.createBufferSource();
      src3.buffer = this.noiseBuffer;
      src3.loop = true;
      this.swipeFilter = this.ctx.createBiquadFilter();
      this.swipeFilter.type = 'bandpass';
      this.swipeFilter.frequency.value = 650;
      this.swipeFilter.Q.value = 1.6;
      this.swipeGain = this.ctx.createGain();
      this.swipeGain.gain.value = 0.0001;
      src3.connect(this.swipeFilter);
      this.swipeFilter.connect(this.swipeGain);
      this.swipeGain.connect(this.master);
      src3.start(0, 2.0);
    }

    // Continuous update driven by ambient wind strength (0..1) and finger drag speed (0..1)
    updateWind(windIntensity, swipeIntensity) {
      if (!this.ctx || !this.breezeGain) return;
      const now = this.ctx.currentTime;
      const w = Math.max(0, Math.min(1, windIntensity));
      const s = Math.max(0, Math.min(1, swipeIntensity));

      this.breezeGain.gain.setTargetAtTime(0.025 + w * 0.24, now, 0.14);
      this.breezeFilter.frequency.setTargetAtTime(240 + w * 520, now, 0.16);

      this.rustleGain.gain.setTargetAtTime(0.01 + w * 0.16, now, 0.14);
      this.rustleFilter.frequency.setTargetAtTime(1100 + w * 1450, now, 0.16);

      this.swipeGain.gain.setTargetAtTime(s > 0.02 ? s * 0.17 : 0.0001, now, 0.05);
      this.swipeFilter.frequency.setTargetAtTime(420 + s * 980, now, 0.05);
    }

    // Ultra-delicate feathery silk puff when dandelion seeds detach
    playSeedRelease(count = 5) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastReleaseSound < 0.065) return;
      this.lastReleaseSound = now;

      const strength = Math.min(1.0, 0.25 + count * 0.045);

      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2600 + Math.random() * 900, now);
      hp.frequency.exponentialRampToValueAtTime(1600, now + 0.18);
      hp.Q.value = 1.4;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.075 * strength, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);

      n.connect(hp);
      hp.connect(g);
      g.connect(this.master);
      n.start(now, Math.random() * 1.5);
      n.stop(now + 0.24);
    }

    // Soft botanical stem tap / puffball pat
    playStemPat() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const f = 195 + Math.random() * 45;
      osc.frequency.setValueAtTime(f * 1.25, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.085);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    // THE BIG SPRING GUST: warm roaring-yet-airy wind sweep crescendo across the park!
    playBigGustBloom() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      n.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(320, now);
      bp.frequency.exponentialRampToValueAtTime(1150, now + 1.8);
      bp.frequency.exponentialRampToValueAtTime(760, now + 4.8);
      bp.frequency.exponentialRampToValueAtTime(300, now + 7.2);
      bp.Q.value = 1.45;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 1.4);
      g.gain.linearRampToValueAtTime(0.24, now + 4.2);
      g.gain.exponentialRampToValueAtTime(0.001, now + 7.4);

      n.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      n.start(now);
      n.stop(now + 7.5);
    }

    // Subtle distant spring sparrow chirp during calm sunlit moments
    maybePlayDistantBird(timeNow, isGusting) {
      if (!this.ctx || isGusting) return;
      if (timeNow - this.lastBirdTime < 7.5) return;
      if (Math.random() > 0.015) return;
      this.lastBirdTime = timeNow;

      const now = this.ctx.currentTime;
      const notes = [0, 0.14];
      notes.forEach((offset, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const base = idx === 0 ? 3150 : 3520;
        osc.frequency.setValueAtTime(base, now + offset);
        osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + offset + 0.05);
        osc.frequency.exponentialRampToValueAtTime(base * 0.94, now + offset + 0.11);

        g.gain.setValueAtTime(0.0001, now + offset);
        g.gain.linearRampToValueAtTime(0.022, now + offset + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.115);

        osc.connect(g);
        g.connect(this.master);
        osc.start(now + offset);
        osc.stop(now + offset + 0.125);
      });
    }
  }

  global.MeadowAudio = MeadowAudio;
})(window);
