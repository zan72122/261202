// Realistic procedural 工芸茶 (Blooming Tea Bundles) & real botanical flowers:
// Woven dried tea-leaf balls that absorb warm bathwater, swell, release bubbles & amber infusion,
// and dramatically unfurl into lush underwater-and-surface blossoms:
//   0: Jasmine Garland Arch + Crimson Globe Amaranth (ジャスミンと千日紅)
//   1: Golden Calendula / Marigold (カレンデュラ)
//   2: Coral-Blush Lily (ユリ)
//   3: Snow Chrysanthemum + Berry Amaranth (白菊と千日紅)

(function () {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function easeOutBack(t) {
    const c1 = 1.15;
    const c3 = c1 + 1;
    const x = clamp(t, 0, 1) - 1;
    return 1 + c3 * x * x * x + c1 * x * x;
  }

  const SPECIES_PALETTE = [
    { name: 'jasmine_arch', peek: '#e85a7f', petalColors: ['#fffdf8', '#f9f2e4', '#e3557a'] },
    { name: 'calendula', peek: '#f3a72b', petalColors: ['#ffd447', '#f79c1d', '#e56f14'] },
    { name: 'lily', peek: '#f0868b', petalColors: ['#fff8f2', '#f7b2ad', '#e8787d'] },
    { name: 'chrysanthemum', peek: '#df4f82', petalColors: ['#fffef8', '#f8e6ee', '#db467c'] },
  ];

  class LoosePetal {
    constructor(x, y, color, angle, size) {
      this.x = x;
      this.y = y;
      this.vx = (Math.random() - 0.5) * 26;
      this.vy = (Math.random() - 0.5) * 18;
      this.angle = angle;
      this.angVel = (Math.random() - 0.5) * 0.9;
      this.color = color;
      this.size = size;
      this.age = 0;
      this.bobPhase = Math.random() * Math.PI * 2;
    }

    update(dt, layout, water) {
      this.age += dt;
      this.bobPhase += dt * 2.1;
      const vel = water.sampleVelocity(this.x, this.y, layout);
      this.vx = lerp(this.vx, vel.vx * 0.58 + Math.sin(this.bobPhase) * 4, Math.min(1, dt * 2.8));
      this.vy = lerp(this.vy, vel.vy * 0.58 + Math.cos(this.bobPhase * 0.8) * 3, Math.min(1, dt * 2.8));
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.angle += (this.angVel + (vel.vx - vel.vy) * 0.004) * dt;
      this.angVel *= Math.pow(0.45, dt);

      const pad = 26;
      if (this.x < layout.tubLeft + pad) { this.x = layout.tubLeft + pad; this.vx = Math.abs(this.vx) * 0.5; }
      if (this.x > layout.tubRight - pad) { this.x = layout.tubRight - pad; this.vx = -Math.abs(this.vx) * 0.5; }
      if (this.y < layout.waterTop + 18) { this.y = layout.waterTop + 18; this.vy = Math.abs(this.vy) * 0.5; }
      if (this.y > layout.waterBottom - 18) { this.y = layout.waterBottom - 18; this.vy = -Math.abs(this.vy) * 0.5; }
    }

    draw(ctx) {
      const fadeIn = clamp(this.age * 2.2, 0, 1);
      ctx.save();
      ctx.translate(this.x, this.y + Math.sin(this.bobPhase) * 1.6);
      ctx.rotate(this.angle);
      ctx.scale(fadeIn, fadeIn * 0.68); // perspective foreshortened on water surface

      // Soft water shadow under petal
      ctx.fillStyle = 'rgba(72, 60, 32, 0.16)';
      ctx.beginPath();
      ctx.ellipse(2, 5, this.size * 0.95, this.size * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();

      // Organic curved petal
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.moveTo(-this.size, 0);
      ctx.bezierCurveTo(-this.size * 0.4, -this.size * 0.72, this.size * 0.65, -this.size * 0.62, this.size, 0);
      ctx.bezierCurveTo(this.size * 0.65, this.size * 0.62, -this.size * 0.4, this.size * 0.72, -this.size, 0);
      ctx.closePath();
      ctx.fill();

      // Delicate translucent sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.beginPath();
      ctx.ellipse(-this.size * 0.15, -this.size * 0.14, this.size * 0.45, this.size * 0.18, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  class TeaBundle {
    constructor(id, speciesIdx, x, y, location, unit) {
      this.id = id;
      this.species = speciesIdx % SPECIES_PALETTE.length;
      this.palette = SPECIES_PALETTE[this.species];
      this.location = location; // 'tub' | 'saucer' | 'dragging'

      this.x = x;
      this.y = y;
      this.homeX = x;
      this.homeY = y;
      this.vx = 0;
      this.vy = 0;
      this.angle = (Math.random() - 0.5) * 0.5;
      this.angVel = 0;
      this.baseRadius = (23 + (id % 3) * 2.5) * unit;
      this.scaleSeed = 0.92 + ((id * 37) % 19) / 80; // ~0.92..1.16

      // Hydration & blooming state
      this.localHydration = 0; // 0..1 pre-bloom swelling
      this.blooming = false;
      this.bloomDelay = 0;
      this.bloomProgress = 0; // 0 = dry woven tea ball, 1 = fully unfurled giant flower!
      this.bloomNotePlayed = false;
      this.petalsSpawned = false;

      // Secondary spring physics for tactile bobs & fluid petal sway
      this.bobPhase = Math.random() * Math.PI * 2;
      this.dip = 0;
      this.dipVel = 0;
      this.swayX = 0;
      this.swayY = 0;
      this.swayVx = 0;
      this.swayVy = 0;
      this.bubbleAccum = Math.random() * 0.5;
      this.plumeAccum = Math.random() * 1.2;
      this.archDir = (id % 2 === 0 ? 1 : -1) * (0.82 + Math.random() * 0.32);

      // Unique leaf count & subtle random phase offsets
      this.leafCount = 9 + (id % 3);
      this.petalSeed = id * 1.618;
    }

    getHitRadius(unit) {
      const bloomExtra = this.bloomProgress * 58 * unit;
      return Math.max(36 * unit, this.baseRadius * 1.35 + bloomExtra);
    }

    poke(strength, water, petalsOut) {
      this.dipVel += 18 * strength;
      this.angVel += (Math.random() - 0.5) * 2.4 * strength;
      this.swayVx += (Math.random() - 0.5) * 90 * strength;
      this.swayVy += (Math.random() - 0.5) * 65 * strength;

      const bCount = Math.round(4 + strength * 5);
      for (let i = 0; i < bCount; i++) {
        water.addBubble(this.x + (Math.random() - 0.5) * 24, this.y + (Math.random() - 0.5) * 12);
      }
      water.addPlume(this.x, this.y, 26 + this.bloomProgress * 22, 0.22);

      if (this.bloomProgress > 0.72 && petalsOut && petalsOut.length < 48) {
        const count = 1 + (Math.random() < 0.55 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const cols = this.palette.petalColors;
          const c = cols[Math.floor(Math.random() * cols.length)];
          petalsOut.push(new LoosePetal(
            this.x + (Math.random() - 0.5) * 34,
            this.y + (Math.random() - 0.5) * 20,
            c,
            Math.random() * Math.PI * 2,
            7 + Math.random() * 5
          ));
        }
      }
    }

    startBloom(delaySeconds) {
      if (this.blooming) return;
      this.blooming = true;
      this.bloomDelay = Math.max(0, delaySeconds);
    }

    update(dt, layout, water, globalProgress, allBundles, petalsOut, audio) {
      this.bobPhase += dt * (1.85 + this.localHydration * 0.7);

      if (this.location === 'saucer') {
        // Resting dry on the porcelain saucer
        this.x = lerp(this.x, this.homeX, Math.min(1, dt * 10));
        this.y = lerp(this.y, this.homeY, Math.min(1, dt * 10));
        return;
      }

      if (this.location === 'dragging') {
        return;
      }

      // Sync pre-bloom hydration smoothly with global progress
      this.localHydration = Math.max(this.localHydration, globalProgress);

      // Update blooming choreography
      if (this.blooming) {
        if (this.bloomDelay > 0) {
          this.bloomDelay -= dt;
        } else {
          if (!this.bloomNotePlayed) {
            this.bloomNotePlayed = true;
            this.dipVel -= 14; // buoyant upward pop as outer leaves unlock!
            water.addRipple(this.x, this.y, 125 * layout.unit, 0.95, [255, 245, 210]);
            water.addPlume(this.x, this.y, 48 * layout.unit, 0.34);
            for (let i = 0; i < 12; i++) {
              water.addBubble(this.x + (Math.random() - 0.5) * 36, this.y + (Math.random() - 0.5) * 20, 2 + Math.random() * 3.8);
            }
            if (audio) audio.playFlowerUnfurlNote(this.id);
          }

          if (this.bloomProgress < 1) {
            const prev = this.bloomProgress;
            this.bloomProgress = Math.min(1, this.bloomProgress + dt * 0.31); // ~3.2s lush unfurl
            // Release shimmering bubbles & tea plumes throughout unfurling!
            if (Math.random() < dt * 7) {
              water.addBubble(this.x + (Math.random() - 0.5) * 48 * this.bloomProgress, this.y + (Math.random() - 0.5) * 26);
            }
            if (Math.random() < dt * 2.2) {
              water.addPlume(this.x, this.y, (32 + 30 * this.bloomProgress) * layout.unit, 0.22);
            }
            // Spawn a few delicate drifting petals once flower opens wide
            if (prev < 0.78 && this.bloomProgress >= 0.78 && !this.petalsSpawned) {
              this.petalsSpawned = true;
              const cols = this.palette.petalColors;
              for (let i = 0; i < 3; i++) {
                if (petalsOut.length < 44) {
                  petalsOut.push(new LoosePetal(
                    this.x + (Math.random() - 0.5) * 40,
                    this.y + (Math.random() - 0.5) * 22,
                    cols[i % cols.length],
                    Math.random() * Math.PI * 2,
                    6.5 + Math.random() * 4.5
                  ));
                }
              }
            }
          }
        }
      } else {
        // Pre-bloom subtle steeping bubbles & warm amber wisps (increases as hydration builds)
        const bubbleRate = 0.25 + this.localHydration * 3.2;
        this.bubbleAccum += dt * bubbleRate;
        if (this.bubbleAccum >= 1) {
          this.bubbleAccum -= 1;
          water.addBubble(this.x + (Math.random() - 0.5) * 16, this.y - 4, 1.5 + Math.random() * 2.2);
        }

        const plumeRate = 0.12 + this.localHydration * 0.65;
        this.plumeAccum += dt * plumeRate;
        if (this.plumeAccum >= 1) {
          this.plumeAccum -= 1;
          water.addPlume(this.x, this.y, 24 * layout.unit, 0.08 + this.localHydration * 0.12);
        }
      }

      // Sample 2D fluid current & drive buoyant motion + secondary petal sway
      const vel = water.sampleVelocity(this.x, this.y, layout);
      const dragFactor = lerp(0.55, 0.34, this.bloomProgress); // big flowers have graceful underwater drag
      this.vx = lerp(this.vx, vel.vx * dragFactor, Math.min(1, dt * 2.4));
      this.vy = lerp(this.vy, vel.vy * dragFactor, Math.min(1, dt * 2.4));

      // Gentle soft-body spacing so blooms naturally spread across the entire bathtub instead of clumping
      const minSpacing = lerp(74, 155, this.bloomProgress) * layout.unit;
      for (let i = 0; i < allBundles.length; i++) {
        const other = allBundles[i];
        if (other === this || other.location !== 'tub') continue;
        const dx = this.x - other.x;
        const dy = (this.y - other.y) * 1.38; // account for perspective foreshortening
        const dist = Math.hypot(dx, dy);
        if (dist > 0.1 && dist < minSpacing) {
          const push = (1 - dist / minSpacing) * 58 * dt;
          this.vx += (dx / dist) * push;
          this.vy += ((dy / dist) / 1.38) * push;
        }
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Soft bathtub boundary cushions
      const padX = lerp(52, 86, this.bloomProgress) * layout.unit;
      const padTop = lerp(42, 64, this.bloomProgress) * layout.unit;
      const padBot = lerp(44, 66, this.bloomProgress) * layout.unit;
      if (this.x < layout.tubLeft + padX) {
        this.x = layout.tubLeft + padX;
        this.vx = Math.abs(this.vx) * 0.45 + 6;
      }
      if (this.x > layout.tubRight - padX) {
        this.x = layout.tubRight - padX;
        this.vx = -Math.abs(this.vx) * 0.45 - 6;
      }
      if (this.y < layout.waterTop + padTop) {
        this.y = layout.waterTop + padTop;
        this.vy = Math.abs(this.vy) * 0.45 + 4;
      }
      if (this.y > layout.waterBottom - padBot) {
        this.y = layout.waterBottom - padBot;
        this.vy = -Math.abs(this.vy) * 0.45 - 4;
      }

      // Gentle rotational drift
      this.angVel += (vel.vx * 0.0022) * dt;
      this.angVel *= Math.pow(0.28, dt);
      this.angle += this.angVel * dt;

      // Dip spring (when poked or splashed)
      const dipAcc = -36 * this.dip - 5.2 * this.dipVel;
      this.dipVel += dipAcc * dt;
      this.dip += this.dipVel * dt;

      // Secondary petal sway spring driven by fluid current
      const targetSwayX = clamp(vel.vx * 0.14, -22, 22);
      const targetSwayY = clamp(vel.vy * 0.12, -16, 16);
      this.swayVx += ((targetSwayX - this.swayX) * 24 - this.swayVx * 4.5) * dt;
      this.swayVy += ((targetSwayY - this.swayY) * 24 - this.swayVy * 4.5) * dt;
      this.swayX += this.swayVx * dt;
      this.swayY += this.swayVy * dt;
    }

    draw(ctx, layout) {
      const unit = layout.unit * this.scaleSeed;
      const depthT = this.location === 'tub'
        ? clamp((this.y - layout.waterTop) / Math.max(1, layout.waterBottom - layout.waterTop), 0, 1)
        : 0.25;
      const perspScale = this.location === 'tub' ? lerp(0.84, 1.14, depthT) : 0.76;

      // Anticipation pulse just before blooming!
      const preTremble = (!this.blooming && this.location === 'tub' && this.localHydration > 0.65)
        ? Math.sin(this.bobPhase * 4.5) * (this.localHydration - 0.65) * 4.5
        : 0;
      const bobY = this.location === 'tub'
        ? Math.sin(this.bobPhase) * (2.6 + this.bloomProgress * 2.2) + this.dip * 0.9
        : 0;

      ctx.save();
      ctx.translate(this.x + preTremble, this.y + bobY);
      ctx.scale(perspScale, perspScale);

      // 1. Soft underwater cast shadow on the bathtub floor below
      if (this.location === 'tub') {
        const shadowRx = lerp(24, 72, this.bloomProgress) * unit;
        const shadowRy = shadowRx * 0.48;
        const shadowGrad = ctx.createRadialGradient(5 * unit, 22 * unit, 2, 5 * unit, 22 * unit, shadowRx);
        shadowGrad.addColorStop(0, `rgba(48, 52, 32, ${lerp(0.24, 0.28, this.bloomProgress)})`);
        shadowGrad.addColorStop(0.65, `rgba(56, 54, 34, ${lerp(0.11, 0.14, this.bloomProgress)})`);
        shadowGrad.addColorStop(1, 'rgba(56, 54, 34, 0)');
        ctx.fillStyle = shadowGrad;
        ctx.beginPath();
        ctx.ellipse(5 * unit, 22 * unit, shadowRx, shadowRy, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Crisp small shadow on porcelain saucer
        ctx.fillStyle = 'rgba(72, 66, 54, 0.22)';
        ctx.beginPath();
        ctx.ellipse(2 * unit, 10 * unit, 19 * unit, 8 * unit, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const leafOpen = smoothstep(0.0, 0.56, this.bloomProgress);
      const flowerOpen = smoothstep(0.22, 0.88, this.bloomProgress);

      // 2. Unfurling emerald-green tea leaf rosette (appears as bundle unlocks!)
      if (leafOpen > 0.01) {
        this.drawTeaLeafCrown(ctx, unit, leafOpen);
      }

      // 3. Dry / swelling woven tea ball core (shrinks smoothly into flower calyx as leaves open)
      const ballFade = 1 - smoothstep(0.15, 0.52, this.bloomProgress);
      if (ballFade > 0.01) {
        this.drawWovenTeaBall(ctx, unit, ballFade);
      }

      // 4. Real unfurling botanical centerpiece flower!
      if (flowerOpen > 0.01) {
        this.drawCenterpieceFlower(ctx, unit, flowerOpen);
      }

      // 5. Subtle glistening water meniscus ring around floating bud / bloom
      if (this.location === 'tub') {
        const ringR = lerp(24, 62, this.bloomProgress) * unit;
        ctx.strokeStyle = `rgba(255, 255, 250, ${lerp(0.26, 0.18, this.bloomProgress)})`;
        ctx.lineWidth = 1.4 * unit;
        ctx.beginPath();
        ctx.ellipse(0, 4 * unit, ringR, ringR * 0.46, 0, 0.12 * Math.PI, 0.88 * Math.PI);
        ctx.stroke();
      }

      ctx.restore();
    }

    drawWovenTeaBall(ctx, unit, visibility) {
      const swell = this.location === 'tub' ? (1 + this.localHydration * 0.24) : 0.86;
      const r = this.baseRadius * swell * lerp(0.65, 1.0, visibility);

      ctx.save();
      ctx.globalAlpha = visibility;
      ctx.rotate(this.angle * 0.35);

      // Base organic tear/peach silhouette of hand-tied 工芸茶 ball
      const baseG = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.12, 0, 0, r * 1.12);
      if (this.location === 'tub') {
        // Hydrating rich olive-sage green when wet
        baseG.addColorStop(0, '#8d9b67');
        baseG.addColorStop(0.48, '#627143');
        baseG.addColorStop(0.85, '#43512d');
        baseG.addColorStop(1, '#2f3a1f');
      } else {
        // Drier matte sage-olive tea ball resting on porcelain saucer
        baseG.addColorStop(0, '#969c77');
        baseG.addColorStop(0.5, '#6e7653');
        baseG.addColorStop(1, '#495035');
      }

      ctx.fillStyle = baseG;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.04);
      ctx.bezierCurveTo(r * 0.88, -r * 0.82, r * 1.08, r * 0.12, r * 0.72, r * 0.72);
      ctx.bezierCurveTo(r * 0.35, r * 1.02, -r * 0.35, r * 1.02, -r * 0.72, r * 0.72);
      ctx.bezierCurveTo(-r * 1.08, r * 0.12, -r * 0.88, -r * 0.82, 0, -r * 1.04);
      ctx.closePath();
      ctx.fill();

      // Overlapping hand-wrapped dried tea-leaf ribs curving vertically from base to crown
      const ribs = 7;
      for (let i = 0; i < ribs; i++) {
        const f = (i / (ribs - 1)) * 2 - 1; // -1..1
        const ctrlX = f * r * 1.05;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(34, 44, 22, 0.48)' : 'rgba(168, 184, 128, 0.35)';
        ctx.lineWidth = (1.6 + (1 - Math.abs(f)) * 0.8) * unit;
        ctx.beginPath();
        ctx.moveTo(f * r * 0.12, -r * 0.96);
        ctx.quadraticCurveTo(ctrlX, 0, f * r * 0.28, r * 0.88);
        ctx.stroke();
      }

      // Delicate natural cream cotton twine cinch near the base
      ctx.strokeStyle = 'rgba(222, 212, 186, 0.55)';
      ctx.lineWidth = 1.4 * unit;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.42, r * 0.74, r * 0.18, 0, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.stroke();

      // Tiny peeking dried flower petal bud at the very crown (grows slightly as hydration builds!)
      const peekSize = (3.5 + this.localHydration * 4.8) * unit;
      ctx.fillStyle = this.palette.peek;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.86, peekSize * 0.85, peekSize * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      // Wet glossy specular sheen when submerged in bathwater
      if (this.location === 'tub') {
        ctx.fillStyle = 'rgba(255, 255, 250, 0.36)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.32, -r * 0.34, r * 0.34, r * 0.18, -0.55, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawTeaLeafCrown(ctx, unit, openT) {
      const eased = easeOutBack(openT);
      const count = this.leafCount;
      const swayAng = this.swayX * 0.012;

      ctx.save();
      ctx.scale(1, 0.72); // subtle 3D perspective on the floating water surface
      ctx.rotate(this.angle * 0.65);

      for (let i = 0; i < count; i++) {
        const baseA = (i / count) * Math.PI * 2 + this.petalSeed;
        const wave = Math.sin(this.bobPhase * 1.1 + i * 0.9) * 0.055;
        const a = baseA + wave + swayAng * Math.sin(baseA);
        const leafLen = lerp(26, 94, eased) * unit * (0.88 + (i % 3) * 0.08);
        const leafW = lerp(8, 22, openT) * unit;

        ctx.save();
        ctx.rotate(a);

        // Rich emerald-to-jade tea leaf gradient
        const lg = ctx.createLinearGradient(0, 0, leafLen, 0);
        lg.addColorStop(0, '#2c5b34');
        lg.addColorStop(0.45, '#468249');
        lg.addColorStop(0.85, '#68a65c');
        lg.addColorStop(1, '#84bd6e');

        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(4 * unit, 0);
        ctx.bezierCurveTo(leafLen * 0.28, -leafW, leafLen * 0.72, -leafW * 0.82, leafLen, 0);
        ctx.bezierCurveTo(leafLen * 0.72, leafW * 0.82, leafLen * 0.28, leafW, 4 * unit, 0);
        ctx.closePath();
        ctx.fill();

        // Delicate darker edge outline for crispness under golden tea water
        ctx.strokeStyle = 'rgba(32, 68, 36, 0.38)';
        ctx.lineWidth = 1.0 * unit;
        ctx.stroke();

        // Central glossy leaf midrib vein
        ctx.strokeStyle = 'rgba(182, 226, 152, 0.58)';
        ctx.lineWidth = 1.3 * unit;
        ctx.beginPath();
        ctx.moveTo(8 * unit, 0);
        ctx.lineTo(leafLen * 0.88, 0);
        ctx.stroke();

        ctx.restore();
      }
      ctx.restore();
    }

    drawCenterpieceFlower(ctx, unit, openT) {
      ctx.save();
      ctx.translate(this.swayX * 0.42, this.swayY * 0.36);

      if (this.species === 0) {
        this.drawJasmineArchAndAmaranth(ctx, unit, openT);
      } else if (this.species === 1) {
        this.drawGoldenCalendula(ctx, unit, openT);
      } else if (this.species === 2) {
        this.drawCoralLily(ctx, unit, openT);
      } else {
        this.drawSnowChrysanthemum(ctx, unit, openT);
      }

      ctx.restore();
    }

    drawGlobeAmaranth(ctx, x, y, r, colorDark, colorMid, colorBright) {
      ctx.save();
      ctx.translate(x, y);
      const g = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.1, 0, 0, r);
      g.addColorStop(0, colorBright);
      g.addColorStop(0.55, colorMid);
      g.addColorStop(1, colorDark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Tiny overlapping bract scales characteristic of real 千日紅 (Globe Amaranth)
      ctx.fillStyle = 'rgba(255, 225, 240, 0.42)';
      for (let i = 0; i < 12; i++) {
        const a = i * 2.39996; // golden angle
        const rad = Math.sqrt((i + 0.5) / 12) * r * 0.72;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rad, Math.sin(a) * rad, r * 0.17, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawJasmineBlossom(ctx, x, y, size, rot) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);

      // Soft shadow beneath white petals
      ctx.fillStyle = 'rgba(74, 58, 32, 0.16)';
      ctx.beginPath();
      ctx.arc(2, 4, size * 0.82, 0, Math.PI * 2);
      ctx.fill();

      // 6 creamy-white star petals of real Jasmine
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i / 6) * Math.PI * 2);
        const pg = ctx.createLinearGradient(0, 0, size, 0);
        pg.addColorStop(0, '#f7eccd');
        pg.addColorStop(0.38, '#fffdf7');
        pg.addColorStop(1, '#ffffff');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(size * 0.32, -size * 0.34, size * 0.78, -size * 0.28, size, 0);
        ctx.bezierCurveTo(size * 0.78, size * 0.28, size * 0.32, size * 0.34, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Warm golden-yellow jasmine throat
      ctx.fillStyle = '#f2be42';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.22, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Species 0: Arching garland of creamy Jasmine flowers + ruby Globe Amaranth heart
    drawJasmineArchAndAmaranth(ctx, unit, openT) {
      const eased = easeOutBack(openT);
      // Central ruby-crimson Globe Amaranth
      const amR = lerp(6, 22, eased) * unit;
      this.drawGlobeAmaranth(ctx, 0, -2 * unit, amR, '#8d1c44', '#d63368', '#ff80ab');

      // Graceful arching green jasmine garland rising buoyantly out of the crown
      const archProgress = smoothstep(0.18, 1.0, openT);
      if (archProgress > 0.01) {
        const dir = this.archDir;
        const sway = Math.sin(this.bobPhase * 1.2) * 6 * unit + this.swayX * 0.55;
        const p0x = 0, p0y = -4 * unit;
        const p1x = dir * 24 * unit * archProgress + sway * 0.4;
        const p1y = -62 * unit * archProgress;
        const p2x = dir * 72 * unit * archProgress + sway;
        const p2y = -28 * unit * archProgress + this.swayY * 0.35;

        // Delicate curved translucent stem
        ctx.strokeStyle = '#6da862';
        ctx.lineWidth = 2.6 * unit;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0x, p0y);
        ctx.quadraticCurveTo(p1x, p1y, p2x, p2y);
        ctx.stroke();

        // 5 creamy white jasmine star-flowers strung along the arch!
        const blooms = 5;
        for (let i = 1; i <= blooms; i++) {
          const t = i / blooms;
          const bOpen = smoothstep((i - 1) * 0.14, (i - 1) * 0.14 + 0.42, archProgress);
          if (bOpen <= 0.01) continue;
          const omt = 1 - t;
          const bx = omt * omt * p0x + 2 * omt * t * p1x + t * t * p2x;
          const by = omt * omt * p0y + 2 * omt * t * p1y + t * t * p2y;
          const bSize = lerp(4, (14 + (i === blooms ? 3 : 0)), easeOutBack(bOpen)) * unit;
          this.drawJasmineBlossom(ctx, bx, by, bSize, this.angle + i * 0.7 + Math.sin(this.bobPhase + i) * 0.1);
        }
      }
    }

    // Species 1: Radiant Golden Calendula / Marigold with 3 concentric tiers of sunlit petals
    drawGoldenCalendula(ctx, unit, openT) {
      const eased = easeOutBack(openT);
      ctx.save();
      ctx.scale(1, 0.78);
      ctx.rotate(this.angle * 0.5);

      const tiers = [
        { count: 16, len: 56, width: 12, c0: '#df6b12', c1: '#f9a825', c2: '#ffd95b', delay: 0.0 },
        { count: 14, len: 43, width: 10.5, c0: '#e97d18', c1: '#ffbb33', c2: '#ffea80', delay: 0.18 },
        { count: 10, len: 28, width: 8.5, c0: '#f5981d', c1: '#ffd44d', c2: '#fff4a8', delay: 0.34 },
      ];

      for (let ti = 0; ti < tiers.length; ti++) {
        const tier = tiers[ti];
        const tOpen = smoothstep(tier.delay, Math.min(1, tier.delay + 0.65), openT);
        if (tOpen <= 0.01) continue;
        const te = easeOutBack(tOpen);

        for (let i = 0; i < tier.count; i++) {
          const a = (i / tier.count) * Math.PI * 2 + ti * 0.25 + Math.sin(this.bobPhase + i) * 0.035;
          const pLen = tier.len * te * unit;
          const pW = tier.width * tOpen * unit;

          ctx.save();
          ctx.rotate(a);
          const pg = ctx.createLinearGradient(0, 0, pLen, 0);
          pg.addColorStop(0, tier.c0);
          pg.addColorStop(0.55, tier.c1);
          pg.addColorStop(1, tier.c2);
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(pLen * 0.35, -pW, pLen * 0.82, -pW * 0.72, pLen, 0);
          ctx.bezierCurveTo(pLen * 0.82, pW * 0.72, pLen * 0.35, pW, 0, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // Rich saffron-amber center disc
      const cr = 13 * eased * unit;
      const cg = ctx.createRadialGradient(-cr * 0.25, -cr * 0.25, 1, 0, 0, cr);
      cg.addColorStop(0, '#ffdf6b');
      cg.addColorStop(0.55, '#d96912');
      cg.addColorStop(1, '#983d08');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, cr, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Species 2: Sweeping Coral-Blush & Cream Lily with delicate speckled throat & golden stamens
    drawCoralLily(ctx, unit, openT) {
      const eased = easeOutBack(openT);
      ctx.save();
      ctx.scale(1, 0.78);
      ctx.rotate(this.angle * 0.55);

      const petals = 6;
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2 + Math.sin(this.bobPhase * 0.9 + i) * 0.04;
        const len = lerp(14, 68, eased) * unit;
        const w = lerp(6, 24, openT) * unit;

        ctx.save();
        ctx.rotate(a);

        const pg = ctx.createLinearGradient(0, 0, len, 0);
        pg.addColorStop(0, '#fce9b5');
        pg.addColorStop(0.24, '#f8a5a8');
        pg.addColorStop(0.68, '#fcd0cb');
        pg.addColorStop(1, '#fff9f5');
        ctx.fillStyle = pg;

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(len * 0.24, -w * 0.95, len * 0.72, -w * 0.82, len, 0);
        ctx.bezierCurveTo(len * 0.72, w * 0.82, len * 0.24, w * 0.95, 0, 0);
        ctx.closePath();
        ctx.fill();

        // Soft blush midrib groove
        ctx.strokeStyle = 'rgba(222, 108, 118, 0.42)';
        ctx.lineWidth = 1.4 * unit;
        ctx.beginPath();
        ctx.moveTo(4 * unit, 0);
        ctx.lineTo(len * 0.82, 0);
        ctx.stroke();

        // Delicate warm lily speckles near the throat
        if (openT > 0.35) {
          ctx.fillStyle = 'rgba(186, 66, 78, 0.52)';
          for (let s = 0; s < 4; s++) {
            const sx = len * (0.22 + s * 0.09);
            const sy = (s % 2 === 0 ? 1 : -1) * w * 0.2;
            ctx.beginPath();
            ctx.arc(sx, sy, 1.5 * unit, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.restore();
      }

      // Delicate arched golden-tipped lily stamens
      const stOpen = smoothstep(0.3, 0.95, openT);
      if (stOpen > 0.01) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.52;
          const sl = 26 * stOpen * unit;
          ctx.strokeStyle = 'rgba(246, 224, 152, 0.9)';
          ctx.lineWidth = 1.5 * unit;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * sl, Math.sin(a) * sl);
          ctx.stroke();

          ctx.fillStyle = '#d98a1e';
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * sl, Math.sin(a) * sl, 3.6 * unit, 2.0 * unit, a, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    // Species 3: Ivory-Cream Snow Chrysanthemum halo + Berry-Pink Globe Amaranth heart
    drawSnowChrysanthemum(ctx, unit, openT) {
      const eased = easeOutBack(openT);
      ctx.save();
      ctx.scale(1, 0.78);
      ctx.rotate(this.angle * 0.45);

      const rays = 24;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2 + Math.sin(this.bobPhase + i * 0.7) * 0.03;
        const isOuter = i % 2 === 0;
        const len = lerp(10, isOuter ? 60 : 48, eased) * unit;
        const w = lerp(3, isOuter ? 7.8 : 6.6, openT) * unit;

        ctx.save();
        ctx.rotate(a);
        const pg = ctx.createLinearGradient(0, 0, len, 0);
        pg.addColorStop(0, '#f4d9e5');
        pg.addColorStop(0.35, '#fffaf7');
        pg.addColorStop(1, '#ffffff');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.moveTo(4 * unit, 0);
        ctx.bezierCurveTo(len * 0.35, -w, len * 0.85, -w * 0.65, len, 0);
        ctx.bezierCurveTo(len * 0.85, w * 0.65, len * 0.35, w, 4 * unit, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Bright berry-pink Globe Amaranth center
      const hr = lerp(6, 20, eased) * unit;
      this.drawGlobeAmaranth(ctx, 0, 0, hr, '#8c1d52', '#da3e84', '#ff9ec9');

      ctx.restore();
    }
  }

  function createInitialBundles(layout) {
    const bundles = [];
    const { tubLeft, tubRight, waterTop, waterBottom, saucer, unit } = layout;
    const w = tubRight - tubLeft;
    const h = waterBottom - waterTop;

    // 9 tea balls gracefully distributed across the clear bathtub
    const tubSpots = [
      [0.18, 0.34, 0],
      [0.34, 0.26, 1],
      [0.50, 0.36, 2],
      [0.67, 0.28, 3],
      [0.82, 0.37, 0],
      [0.24, 0.68, 2],
      [0.43, 0.72, 0],
      [0.62, 0.67, 1],
      [0.79, 0.73, 3],
    ];

    tubSpots.forEach(([fx, fy, sp], idx) => {
      const x = tubLeft + w * fx;
      const y = waterTop + h * fy;
      bundles.push(new TeaBundle(idx, sp, x, y, 'tub', unit));
    });

    // 4 spare dry tea balls resting neatly in the white porcelain saucer on the bathtub ledge
    // (gives unmistakable side-by-side Before/After contrast AND lets child drop more in!)
    const saucerOffsets = [
      [-28, -4, 1],
      [0, -8, 0],
      [27, -3, 2],
      [6, 7, 3],
    ];
    saucerOffsets.forEach(([ox, oy, sp], i) => {
      const x = saucer.x + ox * unit;
      const y = saucer.y + oy * unit;
      bundles.push(new TeaBundle(tubSpots.length + i, sp, x, y, 'saucer', unit));
    });

    return bundles;
  }

  window.TeaBundle = TeaBundle;
  window.LoosePetal = LoosePetal;
  window.createInitialBundles = createInitialBundles;
})();
