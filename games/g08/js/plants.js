(function () {
  window.VerandaGame = window.VerandaGame || {};

  // Authentic Impatiens balsamina (ホウセンカ) botanical color varieties
  const FLOWER_PALETTES = [
    { outer: '#d63767', mid: '#ed5f8a', inner: '#ff9ebb', highlight: '#ffd5e3', deep: '#a41e4a', throat: 'rgba(145,20,58,0.45)', center: '#fff0a4' }, // Rose pink
    { outer: '#d43a32', mid: '#ed5e50', inner: '#ff9b8e', highlight: '#ffd3cb', deep: '#9e211b', throat: 'rgba(140,26,20,0.45)', center: '#fff3a8' }, // Coral red
    { outer: '#e26a52', mid: '#f38e77', inner: '#ffc0ae', highlight: '#ffe2d6', deep: '#b84632', throat: 'rgba(170,62,42,0.38)', center: '#fff4b4' }, // Peach blush
    { outer: '#ac327c', mid: '#ce579e', inner: '#f095cd', highlight: '#fbd0ea', deep: '#7a1956', throat: 'rgba(108,20,76,0.45)', center: '#ffeda0' }, // Magenta violet
    { outer: '#e5d3da', mid: '#f9eef2', inner: '#ffffff', highlight: '#ffffff', deep: '#d6b2bf', throat: 'rgba(222,148,172,0.38)', center: '#ffdf98' }  // Ivory pink-blush
  ];

  // Build pre-rendered ultra-detailed flower & serrated leaf sprites once for silky 60fps!
  let SPRITE_CACHE = null;
  function getSprites() {
    if (SPRITE_CACHE) return SPRITE_CACHE;
    const T = window.VerandaGame.Textures;
    SPRITE_CACHE = {
      flowers: FLOWER_PALETTES.map((pal, idx) => [
        T.createBalsamFlowerSprite(pal, 3001 + idx * 97),
        T.createBalsamFlowerSprite(pal, 7103 + idx * 131)
      ]),
      leafLight: T.createBalsamLeafSprite(false),
      leafDark: T.createBalsamLeafSprite(true)
    };
    return SPRITE_CACHE;
  }

  // Elastic curled pod shell fragments flying off when a pod snaps ("パチン!")
  class CurledPodValve {
    constructor(x, y, z, vx, vy, vz, angle, spin) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.vx = vx;
      this.vy = vy;
      this.vz = vz;
      this.angle = angle;
      this.spin = spin;
      this.curl = 0.15;
      this.life = 1.0;
      this.age = 0;
    }

    update(dt) {
      this.age += dt;
      this.curl = Math.min(1, this.curl + dt * 11);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;
      this.vz -= 0.72 * dt;
      this.vx *= Math.pow(0.28, dt);
      this.vy *= Math.pow(0.28, dt);
      this.angle += this.spin * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = Math.abs(this.vz) * 0.25;
        this.vx *= 0.45;
        this.vy *= 0.45;
        this.spin *= 0.4;
      }
      if (this.age > 2.2) {
        this.life -= dt * 0.85;
      }
    }

    draw(ctx, W, H) {
      if (this.life <= 0) return;
      const sx = this.x * W;
      const sy = (this.y - this.z) * H;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, this.life));
      ctx.translate(sx, sy);
      ctx.rotate(this.angle);

      ctx.strokeStyle = '#6da24d';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const turns = 0.8 + this.curl * 1.45;
      const steps = 12;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = t * Math.PI * 2 * turns;
        const r = 9 * (1 - t * 0.62);
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = '#b9dc8c';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }
  }

  class BalsamPlant {
    constructor(opts) {
      this.x = opts.x;
      this.y = opts.y;
      this.baseZ = opts.baseZ || 0;
      this.habitat = opts.habitat || 'floor';
      this.isStarter = !!opts.isStarter;
      this.paletteIdx = opts.paletteIdx % FLOWER_PALETTES.length;
      this.scale = opts.scale || 1.0;

      this.growth = this.isStarter ? 1.0 : 0.0;
      this.growDelay = opts.growDelay || 0;
      this.growSpeed = opts.growSpeed || 0.42;
      this.sproutSoundPlayed = this.isStarter;
      this.bloomSoundPlayed = this.isStarter;

      this.sway = 0;
      this.swayV = 0;
      this.phase = Math.random() * Math.PI * 2;
      this.lean = opts.lean !== undefined ? opts.lean : (Math.random() - 0.5) * 0.24;

      this.stems = [];
      this.pods = [];
      this._buildArchitecture(opts.stemCount || (this.isStarter ? 4 : 1 + (Math.random() > 0.58 ? 1 : 0)));
    }

    _buildArchitecture(stemCount) {
      for (let s = 0; s < stemCount; s++) {
        const spread = stemCount === 1 ? 0 : (s / (stemCount - 1) - 0.5) * 2;
        const stemAngle = this.lean + spread * (this.isStarter ? 0.42 : 0.28) + (Math.random() - 0.5) * 0.1;
        const stemLen = (this.isStarter ? (0.195 + Math.random() * 0.05) : (0.105 + Math.random() * 0.07)) * this.scale;

        const leaves = [];
        const leafCount = this.isStarter ? 7 : 5;
        for (let l = 0; l < leafCount; l++) {
          const t = 0.22 + (l / leafCount) * 0.70;
          const side = l % 2 === 0 ? -1 : 1;
          leaves.push({
            t,
            side,
            dark: l % 3 === 0,
            len: (this.isStarter ? 40 : 28) * this.scale * (0.76 + Math.sin(t * Math.PI) * 0.38),
            angleOffset: side * (0.68 + Math.random() * 0.32)
          });
        }

        const flowers = [];
        const flowerCount = this.isStarter ? 2 : (Math.random() > 0.28 ? 2 : 1);
        for (let f = 0; f < flowerCount; f++) {
          const t = f === 0 ? 0.94 : (0.58 + Math.random() * 0.2);
          const side = f % 2 === 0 ? (spread >= 0 ? 1 : -1) : (spread >= 0 ? -1 : 1);
          const palIdx = Math.random() < 0.84 ? this.paletteIdx : Math.floor(Math.random() * FLOWER_PALETTES.length);
          flowers.push({
            t,
            side: f === 0 ? 0 : side,
            size: (this.isStarter ? 24 : 19 + Math.random() * 5.5) * this.scale,
            rot: (Math.random() - 0.5) * 1.4,
            palIdx,
            variant: Math.random() > 0.5 ? 1 : 0,
            bounce: 0,
            bounceV: 0
          });
        }

        const stemObj = {
          index: s,
          angle: stemAngle,
          len: stemLen,
          curve: (Math.random() - 0.5) * 0.28 + spread * 0.14,
          thickness: (this.isStarter ? 6.2 : 4.2) * this.scale,
          leaves,
          flowers
        };
        this.stems.push(stemObj);

        const podCount = this.isStarter ? 2 : 1;
        for (let p = 0; p < podCount; p++) {
          const t = this.isStarter ? (0.42 + p * 0.28 + Math.random() * 0.08) : (0.55 + Math.random() * 0.24);
          const side = (s + p) % 2 === 0 ? 1 : -1;
          this.pods.push({
            plant: this,
            stem: stemObj,
            t,
            side,
            ripeness: this.isStarter ? (0.88 + Math.random() * 0.12) : 0.0,
            regrowDelay: this.isStarter ? 0 : (1.5 + Math.random() * 3.5),
            quiverPhase: Math.random() * Math.PI * 2,
            screenX: 0,
            screenY: 0,
            worldX: this.x,
            worldY: this.y,
            worldZ: this.baseZ + 0.08,
            wobble: 0
          });
        }
      }
    }

    nudge(impulse = 0.35) {
      this.swayV += impulse;
      for (const st of this.stems) {
        for (const fl of st.flowers) {
          fl.bounceV += (Math.random() * 0.6 + 0.6) * Math.abs(impulse);
        }
      }
    }

    waterBoost(dt) {
      for (const pod of this.pods) {
        if (this.growth >= 0.95) {
          pod.regrowDelay = Math.max(0, pod.regrowDelay - dt * 2.5);
          if (pod.regrowDelay <= 0 && pod.ripeness < 1) {
            pod.ripeness = Math.min(1, pod.ripeness + dt * 0.55);
          }
        }
      }
    }

    update(dt, time, sound) {
      const breeze = Math.sin(time * 1.45 + this.phase + this.x * 5) * 0.045
                   + Math.sin(time * 2.7 + this.phase * 1.7) * 0.018;
      this.swayV += (breeze - this.sway) * 24 * dt;
      this.swayV *= Math.pow(0.14, dt);
      this.sway += this.swayV * dt;

      if (this.growth < 1.0) {
        if (this.growDelay > 0) {
          this.growDelay -= dt;
        } else {
          const prev = this.growth;
          this.growth = Math.min(1.0, this.growth + dt * this.growSpeed);
          if (!this.sproutSoundPlayed && this.growth > 0.08) {
            this.sproutSoundPlayed = true;
            this.swayV += (Math.random() - 0.5) * 0.35;
            if (sound) sound.playSproutPop();
          }
          if (!this.bloomSoundPlayed && prev < 0.72 && this.growth >= 0.72) {
            this.bloomSoundPlayed = true;
            this.nudge((Math.random() - 0.5) * 0.35);
            if (sound) sound.playFlowerBloom();
          }
        }
      }

      for (const st of this.stems) {
        for (const fl of st.flowers) {
          fl.bounceV += -fl.bounce * 38 * dt;
          fl.bounceV *= Math.pow(0.12, dt);
          fl.bounce += fl.bounceV * dt;
        }
      }

      for (const pod of this.pods) {
        if (this.growth >= 0.96) {
          if (pod.regrowDelay > 0) {
            pod.regrowDelay -= dt;
          } else if (pod.ripeness < 1.0) {
            const rate = this.isStarter ? 0.25 : 0.14;
            pod.ripeness = Math.min(1.0, pod.ripeness + dt * rate);
          }
        }
        pod.wobble *= Math.pow(0.05, dt);
      }
    }

    _stemPoint(stem, t, W, H, growthScale) {
      const baseX = this.x * W;
      const baseY = (this.y - this.baseZ) * H;
      const lenPx = stem.len * H * growthScale;
      const a = stem.angle + this.sway * (0.6 + t * 0.9);
      const cX = baseX + Math.sin(a) * lenPx * 0.55;
      const cY = baseY - Math.cos(a) * lenPx * 0.55;
      const endA = a + stem.curve + this.sway * 0.45;
      const eX = baseX + Math.sin(endA) * lenPx;
      const eY = baseY - Math.cos(endA) * lenPx;

      const omt = 1 - t;
      const x = omt * omt * baseX + 2 * omt * t * cX + t * t * eX;
      const y = omt * omt * baseY + 2 * omt * t * cY + t * t * eY;
      const dx = 2 * omt * (cX - baseX) + 2 * t * (eX - cX);
      const dy = 2 * omt * (cY - baseY) + 2 * t * (eY - cY);
      return { x, y, angle: Math.atan2(dx, -dy) };
    }

    draw(ctx, W, H, time, highlightPod) {
      if (this.growth <= 0.005) return;
      const sprites = getSprites();

      const baseX = this.x * W;
      const baseY = (this.y - this.baseZ) * H;

      if (this.habitat !== 'pot1' && this.habitat !== 'pot2' && this.habitat !== 'starter') {
        ctx.fillStyle = `rgba(48, 56, 40, ${0.22 * Math.min(1, this.growth * 1.4)})`;
        ctx.beginPath();
        ctx.ellipse(baseX + 5, baseY + 2, 15 * this.scale * Math.min(1, this.growth), 4.5 * this.scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (this.growth < 0.55) {
        const cotScale = Math.sin(Math.min(1, this.growth / 0.25) * Math.PI * 0.5) * (1 - Math.max(0, (this.growth - 0.35) / 0.2));
        if (cotScale > 0.02) {
          ctx.save();
          ctx.translate(baseX, baseY - 7 * cotScale);
          ctx.fillStyle = '#92cc5b';
          for (const side of [-1, 1]) {
            ctx.save();
            ctx.rotate(side * 0.65);
            ctx.beginPath();
            ctx.ellipse(side * 6 * cotScale, 0, 6.5 * cotScale, 4 * cotScale, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.restore();
        }
      }

      const stemGrow = Math.min(1, Math.max(0, (this.growth - 0.04) / 0.68));
      const easedStem = 1 - Math.pow(1 - stemGrow, 2.3);
      if (easedStem <= 0.01) return;

      // Draw stems & serrated leaves using crisp sprites
      for (const stem of this.stems) {
        const p0 = { x: baseX, y: baseY };
        const pMid = this._stemPoint(stem, 0.5, W, H, easedStem);
        const pTip = this._stemPoint(stem, 1.0, W, H, easedStem);

        ctx.strokeStyle = '#5e9642';
        ctx.lineWidth = stem.thickness * (0.45 + 0.55 * easedStem);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.quadraticCurveTo(pMid.x * 2 - (p0.x + pTip.x) * 0.5, pMid.y * 2 - (p0.y + pTip.y) * 0.5, pTip.x, pTip.y);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(218, 245, 175, 0.36)';
        ctx.lineWidth = Math.max(1, stem.thickness * 0.25);
        ctx.stroke();

        const leafPhase = Math.min(1, Math.max(0, (this.growth - 0.16) / 0.58));
        for (const lf of stem.leaves) {
          const localOpen = Math.min(1, Math.max(0, (leafPhase - lf.t * 0.35) / 0.55));
          if (localOpen <= 0.04) continue;
          const pt = this._stemPoint(stem, lf.t, W, H, easedStem);
          const len = lf.len * localOpen;
          const h = len * 0.46;
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.angle + lf.angleOffset - Math.PI * 0.5);
          ctx.drawImage(lf.dark ? sprites.leafDark : sprites.leafLight, -2, -h * 0.5, len, h);
          ctx.restore();
        }
      }

      // Update & draw plump balsam seed pods
      for (const pod of this.pods) {
        const pt = this._stemPoint(pod.stem, pod.t, W, H, easedStem);
        const hangX = pt.x + pod.side * (14 * this.scale);
        const hangY = pt.y + (9 * this.scale);
        pod.screenX = hangX;
        pod.screenY = hangY;
        pod.worldX = hangX / W;
        pod.worldY = this.y;
        pod.worldZ = Math.max(0.03, (this.y * H - hangY) / H);

        if (pod.ripeness > 0.08 && this.growth > 0.92) {
          this._drawSeedPod(ctx, pt.x, pt.y, pod, time, pod === highlightPod);
        }
      }

      // Draw lush ruffled balsam blossoms using pre-rendered botanical sprites!
      const bloomPhase = Math.min(1, Math.max(0, (this.growth - 0.62) / 0.38));
      if (bloomPhase > 0.01) {
        const popScale = bloomPhase < 1
          ? (1 - Math.pow(1 - bloomPhase, 3)) * (1 + Math.sin(bloomPhase * Math.PI) * 0.16)
          : 1;
        for (const stem of this.stems) {
          for (const fl of stem.flowers) {
            const pt = this._stemPoint(stem, fl.t, W, H, easedStem);
            const fx = pt.x + fl.side * 12 * this.scale;
            const fy = pt.y - (fl.side === 0 ? 4 : 0);
            const sz = fl.size * popScale * (1 + fl.bounce * 0.22);
            const sprite = sprites.flowers[fl.palIdx][fl.variant];
            ctx.save();
            ctx.translate(fx, fy);
            ctx.rotate(fl.rot + this.sway * 0.5);
            ctx.drawImage(sprite, -sz * 1.15, -sz * 1.15, sz * 2.3, sz * 2.3);
            ctx.restore();
          }
        }
      }
    }

    _drawSeedPod(ctx, stemX, stemY, pod, time, isHighlighted) {
      const ripe = pod.ripeness;
      const isRipe = ripe >= 0.85;
      const s = (0.35 + ripe * 0.65) * this.scale;

      let quiver = 0;
      if (isRipe) {
        const pulse = Math.sin(time * 3.1 + pod.quiverPhase);
        if (pulse > 0.72) {
          quiver = Math.sin(time * 42 + pod.quiverPhase) * 0.15;
        }
      }
      if (isHighlighted && isRipe) {
        quiver += Math.sin(time * 18) * 0.09;
      }

      ctx.save();
      ctx.strokeStyle = '#6da64a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(stemX, stemY);
      ctx.quadraticCurveTo((stemX + pod.screenX) * 0.5, stemY + 4, pod.screenX, pod.screenY - 9 * s);
      ctx.stroke();

      ctx.translate(pod.screenX, pod.screenY);
      ctx.rotate(pod.side * -0.25 + quiver + pod.wobble);

      if (isHighlighted && isRipe) {
        const glowR = 26 * s * (0.94 + Math.sin(time * 4.5) * 0.1);
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, glowR);
        aura.addColorStop(0, 'rgba(255, 250, 198, 0.58)');
        aura.addColorStop(1, 'rgba(255, 250, 198, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      const rx = (isRipe ? 10.6 : 6.8) * s;
      const ry = (isRipe ? 15.2 : 11.2) * s;

      const podGrad = ctx.createRadialGradient(-rx * 0.35, -ry * 0.25, 1.5, 0, 0, ry * 1.15);
      if (isRipe) {
        podGrad.addColorStop(0, '#eaf9b0');
        podGrad.addColorStop(0.48, '#aad962');
        podGrad.addColorStop(1, '#5a9436');
      } else {
        podGrad.addColorStop(0, '#9bd06a');
        podGrad.addColorStop(0.6, '#67a343');
        podGrad.addColorStop(1, '#44762a');
      }

      ctx.fillStyle = podGrad;
      ctx.beginPath();
      ctx.moveTo(0, -ry);
      ctx.bezierCurveTo(rx * 1.35, -ry * 0.35, rx * 1.25, ry * 0.65, 0, ry);
      ctx.bezierCurveTo(-rx * 1.25, ry * 0.65, -rx * 1.35, -ry * 0.35, 0, -ry);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isRipe ? 'rgba(250, 255, 215, 0.78)' : 'rgba(65, 110, 40, 0.45)';
      ctx.lineWidth = isRipe ? 1.4 : 0.9;
      ctx.beginPath();
      ctx.moveTo(0, -ry * 0.88);
      ctx.quadraticCurveTo(rx * 0.48, 0, 0, ry * 0.9);
      ctx.moveTo(0, -ry * 0.88);
      ctx.quadraticCurveTo(-rx * 0.48, 0, 0, ry * 0.9);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 245, 0.76)';
      ctx.beginPath();
      ctx.ellipse(-rx * 0.34, -ry * 0.22, rx * 0.22, ry * 0.26, -0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  window.VerandaGame.BalsamPlant = BalsamPlant;
  window.VerandaGame.CurledPodValve = CurledPodValve;
  window.VerandaGame.FLOWER_PALETTES = FLOWER_PALETTES;
})();
