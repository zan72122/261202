(function () {
  window.FrostWindow = window.FrostWindow || {};

  // Authentic crystalline ice, glass resonance, droplet coalesce, and warm-finger melt Foley!
  class FrostSoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuffer = null;
      this.meltGain = null;
      this.meltFilter = null;
      this.lastCrackle = 0;
      this.lastDrop = 0;
      this.chimeIdx = 0;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this._buildNoise();
        this._setupMeltLoop();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(m) {
      this.muted = m;
      if (this.meltGain && this.ctx) {
        this.meltGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
    }

    _buildNoise() {
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    _setupMeltLoop() {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2400;
      bp.Q.value = 1.4;

      const g = this.ctx.createGain();
      g.gain.value = 0;

      src.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      src.start();

      this.meltFilter = bp;
      this.meltGain = g;
    }

    setMeltingIntensity(intensity) {
      if (!this.ctx || !this.meltGain) return;
      const now = this.ctx.currentTime;
      const target = this.muted ? 0 : Math.min(0.075, intensity * 0.065);
      this.meltGain.gain.setTargetAtTime(target, now, 0.045);
      if (this.meltFilter) {
        this.meltFilter.frequency.setTargetAtTime(1900 + intensity * 1400, now, 0.05);
      }
    }

    // Crisp glassy ice-crystal nucleation chime ("ピキッ…チリン!")
    playCrystalSeed(intensity = 1) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      // High icy pentatonic glass harmonics
      const freqs = [1318.5, 1567.98, 1760.0, 2093.0, 2349.32, 2637.02, 3135.96];
      const f = freqs[(this.chimeIdx++ + Math.floor(Math.random() * 2)) % freqs.length];

      // 1. Delicate crisp ice snap transient
      if (this.noiseBuffer) {
        const ns = this.ctx.createBufferSource();
        ns.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 4200;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, now);
        ng.gain.linearRampToValueAtTime(0.11 * intensity, now + 0.002);
        ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.022);
        ns.connect(hp);
        hp.connect(ng);
        ng.connect(this.ctx.destination);
        ns.start(now, Math.random() * 1.5, 0.03);
      }

      // 2. Pure crystalline glass overtone shimmer
      [1, 2.01].forEach((mult, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * mult, now);
        g.gain.setValueAtTime(0.0008, now);
        g.gain.linearRampToValueAtTime((idx === 0 ? 0.075 : 0.028) * intensity, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0006, now + (idx === 0 ? 0.42 : 0.22));
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.45);
      });
    }

    // Rapid delicate crystalline frost crackle during the Flash-Freeze Big Change wave!
    playFreezeCrackle(energy = 1) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (now - this.lastCrackle < 0.035) return;
      this.lastCrackle = now;

      // Tiny bright ice-lattice crackle tick
      if (this.noiseBuffer) {
        const ns = this.ctx.createBufferSource();
        ns.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 3400 + Math.random() * 3800;
        bp.Q.value = 3.2;

        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, now);
        ng.gain.linearRampToValueAtTime(0.085 * energy, now + 0.002);
        ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.028);

        ns.connect(bp);
        bp.connect(ng);
        ng.connect(this.ctx.destination);
        ns.start(now, Math.random() * 1.4, 0.035);
      }

      // Shimmering crystalline sparkle chime woven softly beneath crackles
      if (Math.random() < 0.52) {
        const scale = [1046.5, 1174.66, 1318.5, 1567.98, 1760.0, 2093.0, 2349.32, 2637.02];
        const freq = scale[Math.floor(Math.random() * scale.length)];
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0008, now);
        g.gain.linearRampToValueAtTime(0.042 * energy, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0006, now + 0.34);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
      }
    }

    // Soft pure water-bead coalescence sound ("ぷるん・ぽつっ")
    playDropMerge(strength = 0.7) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (now - this.lastDrop < 0.045) return;
      this.lastDrop = now;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f0 = 420 + (1 - Math.min(1, strength)) * 340;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.75, now + 0.048);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.055 * Math.max(0.3, strength), now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.062);

      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    }
  }

  window.FrostWindow.FrostSoundEngine = FrostSoundEngine;
})();
