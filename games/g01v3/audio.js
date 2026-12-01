// Tactile Park Sandbox & Real Flowing Water Acoustic Synthesizer (Web Audio API)
(function (global) {
  'use strict';

  class SandboxAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.sandGain = null;
      this.sandFilter = null;
      this.streamGain = null;
      this.streamFilter = null;
      this.unlocked = false;
      this.lastDripTime = 0;
    }

    unlock() {
      if (this.unlocked && this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 4;

        this.master = this.ctx.createGain();
        this.master.gain.value = 0.65;
        this.master.connect(comp);
        comp.connect(this.ctx.destination);

        this.noiseBuffer = this._createGranularNoise(2.5);
        this._startContinuousLayers();
        this.unlocked = true;

        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      } catch (_) {}
    }

    _createGranularNoise(seconds) {
      const len = Math.floor(this.ctx.sampleRate * seconds);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.996 * b0 + w * 0.032;
        b1 = 0.978 * b1 + w * 0.044;
        b2 = 0.920 * b2 + w * 0.075;
        data[i] = (b0 + b1 + b2 + w * 0.25) * 1.1;
      }
      return buf;
    }

    _startContinuousLayers() {
      // 1) Tactile granular sand-digging scrape ("zaku-zaku-sara!")
      const src1 = this.ctx.createBufferSource();
      src1.buffer = this.noiseBuffer;
      src1.loop = true;
      this.sandFilter = this.ctx.createBiquadFilter();
      this.sandFilter.type = 'bandpass';
      this.sandFilter.frequency.value = 1850;
      this.sandFilter.Q.value = 0.85;
      this.sandGain = this.ctx.createGain();
      this.sandGain.gain.value = 0.0001;
      src1.connect(this.sandFilter);
      this.sandFilter.connect(this.sandGain);
      this.sandGain.connect(this.master);
      src1.start();

      // 2) Flowing park stream / babbling river bed ("choro-choro -> sarasara-gobo!")
      const src2 = this.ctx.createBufferSource();
      src2.buffer = this.noiseBuffer;
      src2.loop = true;
      this.streamFilter = this.ctx.createBiquadFilter();
      this.streamFilter.type = 'bandpass';
      this.streamFilter.frequency.value = 920;
      this.streamFilter.Q.value = 0.65;
      this.streamGain = this.ctx.createGain();
      this.streamGain.gain.value = 0.02;
      src2.connect(this.streamFilter);
      this.streamFilter.connect(this.streamGain);
      this.streamGain.connect(this.master);
      src2.start(0, 0.9);
    }

    updateContinuous(digIntensity, inWater, flowIntensity) {
      if (!this.ctx || !this.sandGain) return;
      const now = this.ctx.currentTime;
      const d = Math.max(0, Math.min(1, digIntensity));
      const f = Math.max(0, Math.min(1, flowIntensity));

      // Sand scrape sounds crisp & grainy on dry sand, softer & splashier inside water!
      this.sandGain.gain.setTargetAtTime(d > 0.02 ? d * (inWater ? 0.16 : 0.19) : 0.0001, now, 0.045);
      this.sandFilter.frequency.setTargetAtTime(inWater ? (680 + d * 780) : (1600 + d * 1350), now, 0.05);

      // Rushing river bed scales naturally with real flowing water momentum!
      this.streamGain.gain.setTargetAtTime(0.018 + f * 0.24, now, 0.12);
      this.streamFilter.frequency.setTargetAtTime(750 + f * 980, now, 0.14);
    }

    // Soft sandy pat when tapping dry sand
    playSandPat() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 950 + Math.random() * 450;
      lp.Q.value = 1.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.15, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      n.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      n.start(now, Math.random());
      n.stop(now + 0.11);
    }

    // Playful water plop / splash when tapping in water or splashing bucket
    playWaterSplash(power = 0.8) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const s = Math.max(0.3, Math.min(1.4, power));

      // Resonant water bubble blip ("pochan!")
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'sine';
      const f0 = 320 + Math.random() * 140;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 2.1, now + 0.085);
      og.gain.setValueAtTime(0.001, now);
      og.gain.linearRampToValueAtTime(0.16 * s, now + 0.01);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(og);
      og.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.13);

      // Sparkling splash spray
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, now);
      bp.frequency.exponentialRampToValueAtTime(980, now + 0.24);
      bp.Q.value = 0.7;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.14 * s, now + 0.015);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.master);
      n.start(now, Math.random());
      n.stop(now + 0.28);
    }

    // Subtle faucet water droplet into filling bucket (pitch rises gently as bucket fills!)
    maybePlayBucketDrip(timeNow, fillFraction) {
      if (!this.ctx) return;
      if (timeNow - this.lastDripTime < 0.36) return;
      this.lastDripTime = timeNow;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      // Real physics: resonant pitch of a filling bucket rises subtly as water gets higher!
      const base = 420 + fillFraction * 360 + (Math.random() - 0.5) * 45;
      osc.frequency.setValueAtTime(base * 0.85, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.055);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.07);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    // THE BIG BUCKET TIP & RIVER SURGE: thrilling "ZABAAAAN!!" + lively rushing river cascade!
    playBigSurgeSplash() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      // 1) Low resonant water body impact ("ZABAAAN!")
      const n1 = this.ctx.createBufferSource();
      n1.buffer = this.noiseBuffer;
      n1.loop = true;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(420, now);
      lp.frequency.exponentialRampToValueAtTime(1450, now + 0.45);
      lp.frequency.exponentialRampToValueAtTime(720, now + 3.8);
      lp.Q.value = 0.7;

      const g1 = this.ctx.createGain();
      g1.gain.setValueAtTime(0.001, now);
      g1.gain.linearRampToValueAtTime(0.36, now + 0.16);
      g1.gain.linearRampToValueAtTime(0.24, now + 2.2);
      g1.gain.exponentialRampToValueAtTime(0.001, now + 4.8);

      n1.connect(lp);
      lp.connect(g1);
      g1.connect(this.master);
      n1.start(now);
      n1.stop(now + 5.0);

      // 2) Crisp sparkling foam hiss & cascading bubbles
      for (let i = 0; i < 6; i++) {
        setTimeout(() => this.playWaterSplash(0.55 + Math.random() * 0.45), i * 190);
      }
    }
  }

  global.SandboxAudio = SandboxAudio;
})(window);
