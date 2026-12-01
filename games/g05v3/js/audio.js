// Procedural acoustic resonance, crystal glass singing, cast-iron plate strike,
// and dry salt-grain sweeping Web Audio engine (no external audio files).

export class ResonanceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ready = false;
    this.masterGain = null;
    this.noiseBuffer = null;

    // Continuous sympathetic plate/glass singing harmonic
    this.humOsc1 = null;
    this.humOsc2 = null;
    this.humGain = null;

    // Continuous dancing salt grain micro-shimmer
    this.saltShimmerGain = null;
    this.saltShimmerFilter = null;

    this.lastSweepTime = 0;
    this.lastStrikeTime = 0;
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
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      // 2-second fine crystalline white/pink noise buffer for dry salt grains
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        let n = Math.random() * 2 - 1;
        if (Math.random() < 0.015) n *= 1.8; // tiny crystalline salt sparkle
        data[i] = Math.max(-1, Math.min(1, n * 0.65));
      }

      // 1. Warm sympathetic singing harmonic (glass + iron tray resonance)
      this.humOsc1 = this.ctx.createOscillator();
      this.humOsc2 = this.ctx.createOscillator();
      this.humOsc1.type = 'sine';
      this.humOsc2.type = 'sine';
      this.humOsc1.frequency.value = 261.63; // C4
      this.humOsc2.frequency.value = 392.0; // G4 (warm fifth)

      const hum2Gain = this.ctx.createGain();
      hum2Gain.gain.value = 0.36;

      this.humGain = this.ctx.createGain();
      this.humGain.gain.value = 0.0005;

      this.humOsc1.connect(this.humGain);
      this.humOsc2.connect(hum2Gain);
      hum2Gain.connect(this.humGain);
      this.humGain.connect(this.masterGain);

      this.humOsc1.start();
      this.humOsc2.start();

      // 2. Subtle crystalline salt-dance shimmer when grains vibrate strongly
      const shimSrc = this.ctx.createBufferSource();
      shimSrc.buffer = this.noiseBuffer;
      shimSrc.loop = true;

      this.saltShimmerFilter = this.ctx.createBiquadFilter();
      this.saltShimmerFilter.type = 'bandpass';
      this.saltShimmerFilter.frequency.value = 5200;
      this.saltShimmerFilter.Q.value = 1.6;

      this.saltShimmerGain = this.ctx.createGain();
      this.saltShimmerGain.gain.value = 0.0005;

      shimSrc.connect(this.saltShimmerFilter);
      this.saltShimmerFilter.connect(this.saltShimmerGain);
      this.saltShimmerGain.connect(this.masterGain);
      shimSrc.start();

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.ready = true;
    } catch {
      // Restricted audio context
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  updateContinuous(resonance, modeFreq, grainActivity) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    this.humOsc1.frequency.setTargetAtTime(modeFreq, now, 0.14);
    this.humOsc2.frequency.setTargetAtTime(modeFreq * 1.498, now, 0.14);

    // Gentle singing hum rises smoothly with resonance, settles to a soft warm glow after bloom
    const humVol = Math.min(0.085, 0.004 + resonance * 0.052 + grainActivity * 0.032);
    this.humGain.gain.setTargetAtTime(humVol, now, 0.12);

    // Subtle crisp salt-crystal dance rustle proportional to airborne vibrating grains
    const shimVol = Math.min(0.095, grainActivity * 0.085);
    this.saltShimmerGain.gain.setTargetAtTime(shimVol, now, 0.09);
  }

  // Warm resonant cast-iron plate tap ("BOOOONG!")
  playPlateStrike(freq = 261.63, intensity = 0.85) {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStrikeTime < 0.04) return;
    this.lastStrikeTime = now;

    // Warm fundamental + octave + subtle authentic plate harmonic
    const partials = [
      { mult: 1.0, gain: 0.22, decay: 0.95 },
      { mult: 2.0, gain: 0.095, decay: 0.55 },
      { mult: 2.756, gain: 0.045, decay: 0.34 },
    ];

    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * p.mult, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(p.gain * intensity, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, now + p.decay);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + p.decay + 0.02);
    }

    // Soft tactile mallet thump
    const thump = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(160, now);
    thump.frequency.exponentialRampToValueAtTime(64, now + 0.055);
    tg.gain.setValueAtTime(0.18 * intensity, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    thump.connect(tg);
    tg.connect(this.masterGain);
    thump.start(now);
    thump.stop(now + 0.07);
  }

  // Crisp dry salt / sand sweeping sound when dragging finger across the tray
  playSaltSweep(speedNorm = 0.6) {
    if (!this.ready || !this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSweepTime < 0.055) return;
    this.lastSweepTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 3400 + speedNorm * 2200 + Math.random() * 500;
    filt.Q.value = 1.4;

    const g = this.ctx.createGain();
    const peak = Math.min(0.14, 0.04 + speedNorm * 0.095);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 1.4, 0.11);
  }

  // Warm wooden kitchen spoon tap ("KON!")
  playWoodTap() {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(490 + Math.random() * 60, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.06);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  // Pure clear water glass chime ("CHIIIING!")
  playGlassRing(baseFreq = 523.25) {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [baseFreq * 2, baseFreq * 2.004, baseFreq * 3.0];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      const peak = idx < 2 ? 0.11 : 0.045;
      const dur = idx < 2 ? 1.45 : 0.85;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    });
  }

  // Lush blooming singing-bowl chord when the big Chladni flower forms or morphs!
  playResonanceBloom(rootFreq = 261.63) {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const ratios = [1.0, 1.25, 1.5, 2.0]; // Warm major triad + octave
    ratios.forEach((r, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const delay = idx * 0.055;
      osc.frequency.setValueAtTime(rootFreq * r, now + delay);
      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.16 : 0.095, now + delay + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0008, now + delay + 2.4);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + 2.5);
    });
  }
}
