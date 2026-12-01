// Procedural Web Audio API park & water soundscape (no external files)

export class ParkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ready = false;
    this.masterGain = null;
    this.noiseBuffer = null;

    // Continuous nodes
    this.waterGain = null;
    this.waterFilter = null;
    this.waterBubbleFilter = null;
    this.breezeGain = null;
    this.lastSwishTime = 0;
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

      // Build 3-second white/pinkish noise buffer
      const sr = this.ctx.sampleRate;
      const len = sr * 3;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.18) * 1.15;
      }

      // 1. Soft park afternoon breeze
      const breezeSrc = this.ctx.createBufferSource();
      breezeSrc.buffer = this.noiseBuffer;
      breezeSrc.loop = true;
      const breezeFilter = this.ctx.createBiquadFilter();
      breezeFilter.type = 'lowpass';
      breezeFilter.frequency.value = 340;
      this.breezeGain = this.ctx.createGain();
      this.breezeGain.gain.value = 0.045;
      breezeSrc.connect(breezeFilter);
      breezeFilter.connect(this.breezeGain);
      this.breezeGain.connect(this.masterGain);
      breezeSrc.start();

      // 2. Continuous faucet water stream (modulated by flow & basin depth)
      const waterSrc = this.ctx.createBufferSource();
      waterSrc.buffer = this.noiseBuffer;
      waterSrc.loop = true;
      this.waterFilter = this.ctx.createBiquadFilter();
      this.waterFilter.type = 'bandpass';
      this.waterFilter.frequency.value = 1100;
      this.waterFilter.Q.value = 1.2;

      this.waterBubbleFilter = this.ctx.createBiquadFilter();
      this.waterBubbleFilter.type = 'peaking';
      this.waterBubbleFilter.frequency.value = 650;
      this.waterBubbleFilter.Q.value = 3.2;
      this.waterBubbleFilter.gain.value = 6;

      this.waterGain = this.ctx.createGain();
      this.waterGain.gain.value = 0.015;

      waterSrc.connect(this.waterFilter);
      this.waterFilter.connect(this.waterBubbleFilter);
      this.waterBubbleFilter.connect(this.waterGain);
      this.waterGain.connect(this.masterGain);
      waterSrc.start();

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.ready = true;
    } catch {
      // Audio unavailable in restricted context
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.05);
    }
  }

  updateContinuous(faucetFlow, waterLevel, overflowProgress, windStrength) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Faucet water stream sound scales with faucet flow and basin resonance
    const targetWaterGain = 0.012 + faucetFlow * 0.17;
    const resonanceFreq = 580 + waterLevel * 440 + overflowProgress * 180;
    const bandFreq = 950 + faucetFlow * 900 + waterLevel * 250;

    this.waterGain.gain.setTargetAtTime(targetWaterGain, now, 0.08);
    this.waterFilter.frequency.setTargetAtTime(bandFreq, now, 0.1);
    this.waterBubbleFilter.frequency.setTargetAtTime(resonanceFreq, now, 0.12);

    const targetBreeze = 0.032 + windStrength * 0.045;
    this.breezeGain.gain.setTargetAtTime(targetBreeze, now, 0.25);
  }

  playDrip(waterLevel = 0.2) {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const base = 780 + waterLevel * 320 + Math.random() * 140;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.85, now + 0.065);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playFaucetPress() {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // Brass mechanical click/clunk
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.07);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);

    // Metallic overtone ping
    const ping = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1420, now);
    ping.frequency.exponentialRampToValueAtTime(980, now + 0.05);
    pg.gain.setValueAtTime(0.05, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    ping.connect(pg);
    pg.connect(this.masterGain);
    ping.start(now);
    ping.stop(now + 0.065);
  }

  playLeafRustle(soft = false) {
    if (!this.ready || !this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const offset = Math.random() * 2.2;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600 + Math.random() * 1400;
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    const peak = soft ? 0.065 : 0.13;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, offset, 0.16);
  }

  playPebblePlop(inWater = true) {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    if (inWater) {
      // Classic resonant water plop (descending impact -> ascending bubble)
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const base = 290 + Math.random() * 90;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * 0.85, now);
      osc.frequency.exponentialRampToValueAtTime(base * 2.35, now + 0.11);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.15);
    } else {
      // Dry stone clack on concrete/gravel
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980 + Math.random() * 320, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.035);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.05);
    }
  }

  playWaterTap(intensity = 0.7) {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSwishTime < 0.055) return;
    this.lastSwishTime = now;

    // Gentle bubble bloop
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const f0 = 420 + Math.random() * 240;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.9, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13 * intensity, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);

    // Subtle splash hiss
    if (this.noiseBuffer && intensity > 0.35) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 1750 + Math.random() * 600;
      filt.Q.value = 1.1;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.075 * intensity, now + 0.015);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(filt);
      filt.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, Math.random() * 2, 0.16);
    }
  }

  playOverflowWave() {
    if (!this.ready || !this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Lush rushing water sheet spreading across concrete/gravel (~4.5s)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 1.2);
    filter.frequency.exponentialRampToValueAtTime(620, now + 4.8);
    filter.Q.value = 0.85;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.9);
    gain.gain.setValueAtTime(0.24, now + 2.4);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 5.0);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 5.2);

    // Sparkling cascade of tiny water-rim droplets as the puddle settles
    for (let i = 0; i < 8; i++) {
      const delay = 0.4 + i * 0.34 + Math.random() * 0.15;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = 540 + i * 65 + Math.random() * 110;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + delay);
      osc.frequency.exponentialRampToValueAtTime(f * 1.65, now + delay + 0.08);
      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.linearRampToValueAtTime(0.055, now + delay + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, now + delay + 0.12);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + 0.13);
    }
  }

  playSparrowChirp() {
    if (!this.ready || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const notes = [0, 0.14];
    notes.forEach((dt, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const startF = idx === 0 ? 3150 : 3450;
      osc.frequency.setValueAtTime(startF, now + dt);
      osc.frequency.exponentialRampToValueAtTime(startF * 1.32, now + dt + 0.032);
      osc.frequency.exponentialRampToValueAtTime(startF * 0.86, now + dt + 0.085);

      gain.gain.setValueAtTime(0.001, now + dt);
      gain.gain.linearRampToValueAtTime(0.075, now + dt + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dt + 0.095);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + dt);
      osc.stop(now + dt + 0.1);
    });
  }
}
