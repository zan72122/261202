// Procedural Web Audio kitchen & popcorn foley engine (zero external audio files)

export class KitchenAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ready = false;
    this.masterGain = null;
    this.noiseBuffer = null;

    this.sizzleGain = null;
    this.sizzleFilter = null;

    this.lastPopTime = 0;
    this.lastBonkTime = 0;
    this.lastClinkTime = 0;
    this.lastRustleTime = 0;
  }

  unlock() {
    if (this.ready) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.78;
      this.masterGain.connect(this.ctx.destination);

      // Build 2-second crisp noise buffer with subtle sizzle micro-cracks
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        let s = (Math.random() * 2 - 1) * 0.55;
        if (Math.random() < 0.0025) s *= 2.4; // tiny butter sizzle crackle
        data[i] = Math.max(-1, Math.min(1, s));
      }

      // Continuous warm butter sizzle inside the glass pot
      const sizzleSrc = this.ctx.createBufferSource();
      sizzleSrc.buffer = this.noiseBuffer;
      sizzleSrc.loop = true;

      this.sizzleFilter = this.ctx.createBiquadFilter();
      this.sizzleFilter.type = 'bandpass';
      this.sizzleFilter.frequency.value = 3600;
      this.sizzleFilter.Q.value = 1.1;

      this.sizzleGain = this.ctx.createGain();
      this.sizzleGain.gain.value = 0.006;

      sizzleSrc.connect(this.sizzleFilter);
      this.sizzleFilter.connect(this.sizzleGain);
      this.sizzleGain.connect(this.masterGain);
      sizzleSrc.start();

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.ready = true;
    } catch {
      // Restricted audio context fallback
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.78, this.ctx.currentTime, 0.04);
    }
  }

  updateSizzle(heat, remainingKernelsRatio) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const active = Math.max(0.06, remainingKernelsRatio);
    const targetGain = (0.004 + heat * 0.068) * active;
    const targetFreq = 2600 + heat * 2400;
    this.sizzleGain.gain.setTargetAtTime(targetGain, now, 0.12);
    this.sizzleFilter.frequency.setTargetAtTime(targetFreq, now, 0.15);
  }

  // Authentic, crisp, joyful popcorn POP!
  playPop(energy = 1.0) {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPopTime < 0.024) return;
    this.lastPopTime = now;

    // 1. Punchy resonant burst body ("PON!")
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    const startF = 440 + Math.random() * 340;
    const endF = 125 + Math.random() * 65;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + 0.042);

    og.gain.setValueAtTime(0.001, now);
    og.gain.linearRampToValueAtTime(0.32 * energy, now + 0.004);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);

    // 2. Crisp starch snap transient ("PA!")
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 1900 + Math.random() * 1400;
      filt.Q.value = 1.5;

      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.28 * energy, now + 0.003);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

      src.connect(filt);
      filt.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, Math.random() * 1.5, 0.04);
    }
  }

  // Clear borosilicate glass lid/wall bonk ("KON!")
  playGlassBonk(intensity = 0.7) {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBonkTime < 0.045) return;
    this.lastBonkTime = now;

    const partials = [
      { f: 1280 + Math.random() * 140, g: 0.095, d: 0.095 },
      { f: 2140 + Math.random() * 220, g: 0.05, d: 0.065 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.f, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(p.g * intensity, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, now + p.d);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + p.d + 0.01);
    }
  }

  // Tiny hard dried corn kernel clink on glass ("tik-koro")
  playKernelClink(intensity = 0.6) {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastClinkTime < 0.045) return;
    this.lastClinkTime = now;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const f = 2500 + Math.random() * 1100;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.022);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.065 * intensity, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.028);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  // Tactile rotary dial detent click
  playDialClick(pitchBoost = 0) {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620 + pitchBoost * 240, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.028);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.034);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  // Steam whoosh + glass lid lift clatter when the popcorn mountain lifts the lid!
  playLidLift() {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    this.playGlassBonk(1.0);
    setTimeout(() => this.playGlassBonk(0.65), 110);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(1600, now);
      filt.frequency.exponentialRampToValueAtTime(750, now + 0.75);
      filt.Q.value = 0.9;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

      src.connect(filt);
      filt.connect(g);
      g.connect(this.masterGain);
      src.start(now, 0.2, 0.9);
    }
  }

  // Crisp fluffy popcorn rustle when digging/sweeping through the mountain
  playPopcornRustle(intensity = 0.7) {
    if (!this.ready || !this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastRustleTime < 0.07) return;
    this.lastRustleTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 2400 + Math.random() * 900;
    filt.Q.value = 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11 * intensity, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 1.4, 0.13);
  }
}
