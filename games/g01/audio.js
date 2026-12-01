// Kitchen Foley & Acoustic Synthesizer (Web Audio API, zero external assets)
(function (global) {
  'use strict';

  class KitchenAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.burnerGain = null;
      this.burnerFilter = null;
      this.unlocked = false;
      this.targetFlame = 0.45;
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
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        comp.attack.value = 0.005;
        comp.release.value = 0.15;

        this.master = this.ctx.createGain();
        this.master.gain.value = 0.65;
        this.master.connect(comp);
        comp.connect(this.ctx.destination);

        this.noiseBuffer = this._createNoiseBuffer(2.0);
        this._startBurnerLoop();
        this.unlocked = true;

        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch (_) {
        // Ignore audio errors on restricted environments
      }
    }

    _createNoiseBuffer(seconds) {
      const len = Math.floor(this.ctx.sampleRate * seconds);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      // Pink-ish warm noise for authentic gas & steam sounds
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2 + w * 0.18) * 1.4;
      }
      return buf;
    }

    _startBurnerLoop() {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.7;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.035;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();

      this.burnerFilter = filter;
      this.burnerGain = gain;
      this.setFlameLevel(this.targetFlame);
    }

    setFlameLevel(level) {
      this.targetFlame = level;
      if (!this.ctx || !this.burnerGain) return;
      const now = this.ctx.currentTime;
      const g = 0.02 + level * 0.065;
      const f = 320 + level * 420;
      this.burnerGain.gain.setTargetAtTime(g, now, 0.08);
      this.burnerFilter.frequency.setTargetAtTime(f, now, 0.08);
    }

    // Hard cold mochi tap: dry woody-ceramic "kon!"
    playHardTap(pitchScale = 1.0) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const base = (360 + Math.random() * 50) * pitchScale;
      osc.frequency.setValueAtTime(base * 1.5, now);
      osc.frequency.exponentialRampToValueAtTime(base, now + 0.045);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.09);

      // Subtle dry tap transient
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800;
      bp.Q.value = 2.0;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.16, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.master);
      n.start(now, Math.random());
      n.stop(now + 0.04);
    }

    // Softening warm mochi poke: cushioned "poku / puni!"
    playSoftPoke(softness = 0.5) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const startF = 240 - softness * 60 + Math.random() * 25;
      const endF = startF * (0.62 + softness * 0.15);
      osc.frequency.setValueAtTime(startF, now);
      osc.frequency.exponentialRampToValueAtTime(endF, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(startF * 0.9, now + 0.14);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.18);
    }

    // Giant pillowy inflated mochi poke: lush hollow "boyo-yo-yon!" + warm air puff
    playGiantBounce(strength = 1.0) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const s = Math.min(1.4, Math.max(0.4, strength));

      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const g = this.ctx.createGain();

      osc.type = 'sine';
      const base = 135 + Math.random() * 22;
      osc.frequency.setValueAtTime(base * 0.82, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(base * 0.94, now + 0.34);

      lfo.type = 'sine';
      lfo.frequency.value = 11.5;
      lfoGain.gain.setValueAtTime(22 * s, now);
      lfoGain.gain.exponentialRampToValueAtTime(1.5, now + 0.36);

      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28 * s, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.4);
      lfo.stop(now + 0.4);

      this.playSteamPuff(0.45 * s);
    }

    // Flipping / moving on the wire grill: light metallic wire clack
    playWireClack() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const freqs = [920, 1480, 2240];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f + (Math.random() - 0.5) * 80;
        g.gain.setValueAtTime(0.07 / (idx + 1), now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.065 + idx * 0.01);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.09);
      });
    }

    // Crisp rice crust crackle: "pichi! paku!"
    playCrackle(intensity = 1.0) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 2600 + Math.random() * 1800;
      hp.Q.value = 3.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18 * intensity, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

      n.connect(hp);
      hp.connect(g);
      g.connect(this.master);
      n.start(now, Math.random());
      n.stop(now + 0.045);
    }

    // Soft steam puff: "shuuu..."
    playSteamPuff(intensity = 0.7) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, now);
      bp.frequency.exponentialRampToValueAtTime(900, now + 0.35);
      bp.Q.value = 0.9;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11 * intensity, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      n.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      n.start(now, Math.random());
      n.stop(now + 0.42);
    }

    // THE BIG INFLATION: deep, warm, unmistakable swelling bloom + steam rush + toasted crackles
    playBigInflation() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      // 1. Warm rising pressurized steam/starch swell
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(168, now + 2.8);
      osc.frequency.exponentialRampToValueAtTime(142, now + 5.0);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.8);
      g.gain.linearRampToValueAtTime(0.16, now + 3.6);
      g.gain.exponentialRampToValueAtTime(0.001, now + 5.2);

      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 5.3);

      // 2. Breathy steam expansion bed
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      n.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(750, now);
      bp.frequency.exponentialRampToValueAtTime(1750, now + 3.2);
      bp.frequency.exponentialRampToValueAtTime(1050, now + 5.2);
      bp.Q.value = 1.1;

      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.16, now + 0.6);
      ng.gain.linearRampToValueAtTime(0.14, now + 3.5);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 5.2);

      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.master);
      n.start(now);
      n.stop(now + 5.3);

      // 3. Organic sequence of toasted crust stretch crackles
      const crackleTimes = [0.1, 0.35, 0.72, 1.15, 1.6, 2.05, 2.55, 3.1, 3.85];
      crackleTimes.forEach((dt) => {
        setTimeout(() => this.playCrackle(0.85 + Math.random() * 0.45), dt * 1000);
      });
    }

    // Soy sauce droplet hitting hot mochi: "poto... juwaaa!"
    playSoySizzle() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      // Cute liquid drop blip
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.055);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.15, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.08);

      // Warm sizzle
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(3400, now + 0.05);
      hp.frequency.exponentialRampToValueAtTime(2100, now + 0.55);
      hp.Q.value = 0.8;

      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now + 0.04);
      ng.gain.linearRampToValueAtTime(0.18, now + 0.09);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

      n.connect(hp);
      hp.connect(ng);
      ng.connect(this.master);
      n.start(now + 0.04, Math.random());
      n.stop(now + 0.65);
    }

    // Stove flame lever notch click
    playLeverClick(flameLevel) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(600 + flameLevel * 380, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.028);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.04);
    }

    // Hanging stainless ladle / whisk soft metallic ring
    playUtensilClink(high = false) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const base = high ? 1380 : 940;
      [1, 2.32, 3.87].forEach((mult, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = base * mult;
        g.gain.setValueAtTime(0.075 / (i + 1), now);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 0.45 / (i + 1));
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.5);
      });
    }

    // Gentle cozy deflation when swapping to a fresh mochi
    playDeflateSigh() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(520, now + 0.65);
      bp.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      n.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      n.start(now, Math.random());
      n.stop(now + 0.75);
    }
  }

  global.KitchenAudio = KitchenAudio;
})(window);
