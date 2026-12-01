(function () {
  window.SandboxRiver = window.SandboxRiver || {};

  // Procedural real-world Foley: granular sand digging, faucet trickle, roaring dam-breach flood, splashes & pebble clicks!
  class SandboxSoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuf = null;
      this.digGain = null;
      this.digFilter = null;
      this.flowGain = null;
      this.flowFilter = null;
      this.lastSplash = 0;
      this.lastClick = 0;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this._buildNoise();
        this._setupLoops();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(m) {
      this.muted = m;
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (this.digGain) this.digGain.gain.setTargetAtTime(0, now, 0.04);
      if (this.flowGain) this.flowGain.gain.setTargetAtTime(0, now, 0.06);
    }

    _buildNoise() {
      const sr = this.ctx.sampleRate;
      const len = sr * 3;
      const buf = this.ctx.createBuffer(1, len, sr);
      const d = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.996 * b0 + w * 0.032;
        b1 = 0.982 * b1 + w * 0.045;
        b2 = 0.935 * b2 + w * 0.070;
        d[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.25) * 1.15));
      }
      this.noiseBuf = buf;
    }

    _setupLoops() {
      if (!this.ctx || !this.noiseBuf) return;

      // 1. Granular sand-digging sound loop ("ザクザク、さらさら")
      const digSrc = this.ctx.createBufferSource();
      digSrc.buffer = this.noiseBuf;
      digSrc.loop = true;
      const digF = this.ctx.createBiquadFilter();
      digF.type = 'bandpass';
      digF.frequency.value = 1650;
      digF.Q.value = 0.85;
      const digG = this.ctx.createGain();
      digG.gain.value = 0;
      digSrc.connect(digF);
      digF.connect(digG);
      digG.connect(this.ctx.destination);
      digSrc.start();
      this.digFilter = digF;
      this.digGain = digG;

      // 2. Continuous water stream & dam-breach river rush ("ちょろちょろ" -> "ザバーーーッ!")
      const flowSrc = this.ctx.createBufferSource();
      flowSrc.buffer = this.noiseBuf;
      flowSrc.loop = true;
      const flowF = this.ctx.createBiquadFilter();
      flowF.type = 'bandpass';
      flowF.frequency.value = 950;
      flowF.Q.value = 0.6;
      const flowG = this.ctx.createGain();
      flowG.gain.value = 0;
      flowSrc.connect(flowF);
      flowF.connect(flowG);
      flowG.connect(this.ctx.destination);
      flowSrc.start();
      this.flowFilter = flowF;
      this.flowGain = flowG;
    }

    setDigging(intensity, isWet) {
      if (!this.ctx || !this.digGain) return;
      const now = this.ctx.currentTime;
      const target = this.muted ? 0 : Math.min(0.14, intensity * 0.12);
      this.digGain.gain.setTargetAtTime(target, now, 0.035);
      if (this.digFilter) {
        // Dry sand sounds crisper/higher; wet sand sounds deeper/softer!
        this.digFilter.frequency.setTargetAtTime(isWet ? 950 : (1750 + intensity * 650), now, 0.05);
      }
    }

    setWaterFlow(level) {
      // level: 0.15 = gentle faucet trickle, 1.0 = roaring dam-breach torrent!
      if (!this.ctx || !this.flowGain) return;
      const now = this.ctx.currentTime;
      const target = this.muted ? 0 : Math.min(0.18, level * 0.15);
      this.flowGain.gain.setTargetAtTime(target, now, 0.12);
      if (this.flowFilter) {
        this.flowFilter.frequency.setTargetAtTime(620 + level * 880, now, 0.12);
      }
    }

    playSplash(strength = 0.8) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (now - this.lastSplash < 0.06) return;
      this.lastSplash = now;

      // Bubbly upward liquid plop + soft water spray burst
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f0 = 260 + Math.random() * 140;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 2.45, now + 0.075);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09 * strength, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);

      if (this.noiseBuf) {
        const ns = this.ctx.createBufferSource();
        ns.buffer = this.noiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1400 + Math.random() * 600;
        bp.Q.value = 1.1;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, now);
        ng.gain.linearRampToValueAtTime(0.09 * strength, now + 0.015);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        ns.connect(bp);
        bp.connect(ng);
        ng.connect(this.ctx.destination);
        ns.start(now, Math.random() * 1.5, 0.18);
      }
    }

    // Crisp hollow stone click when digging nudges river pebbles or seashells
    playPebbleClick(strength = 0.7) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (now - this.lastClick < 0.07) return;
      this.lastClick = now;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = 980 + Math.random() * 420;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.62, now + 0.032);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.08 * strength, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    }

    // Dramatic soft rumble + wave crash the instant the sand dam bursts!
    playDamBreach() {
      if (this.muted || !this.ctx || this.ctx.state !== 'running' || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      const ns = this.ctx.createBufferSource();
      ns.buffer = this.noiseBuf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(280, now);
      lp.frequency.exponentialRampToValueAtTime(1450, now + 0.55);
      lp.frequency.exponentialRampToValueAtTime(700, now + 2.4);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.8);

      ns.connect(lp);
      lp.connect(g);
      g.connect(this.ctx.destination);
      ns.start(now, 0.1, 2.9);
    }
  }

  window.SandboxRiver.SandboxSoundEngine = SandboxSoundEngine;
})();
