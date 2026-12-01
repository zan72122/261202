window.SkilletGame = window.SkilletGame || {};

(function (S) {
  'use strict';

  /**
   * 2.5D Cast-Iron Skillet Physics & Real Popcorn Eruption Engine.
   * Simulates: melting butter oil film, thermal buildup, kernel-to-kernel & pan-wall collisions,
   * 3D vertical leaps with shadows & overhead glass-lid bounces, steam puffs, and popcorn plowing!
   */
  class SkilletPhysics {
    constructor() {
      this.cx = 640;
      this.cy = 417;
      this.panR = 320;
      this.scale = 1;

      this.items = [];
      this.steamPuffs = [];
      this.sizzleBubbles = [];
      this.lidGlints = [];

      // Melting pat of real yellow butter
      this.butter = { x: 0, y: 0, vx: 0, vy: 0, rot: 0.2, vrot: 0, mass: 1.0 };

      // Offscreen golden melted-butter oil sheen canvas
      this.oilCanvas = document.createElement('canvas');
      this.oilCtx = this.oilCanvas.getContext('2d');
      this.oilCoverage = 0;

      // Skillet physical shake impulse (when handle is tapped!)
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeVx = 0;
      this.shakeVy = 0;

      // Thermal & eruption state
      this.panTemp = 0; // 0..1 (~40°C -> ~185°C popping point)
      this.playerHeatBonus = 0;
      this.teaserStage = 0;
      this.eruptionStarted = false;
      this.eruptionStartedAt = null;
      this.eruptionTime = 0;
      this.eruptionComplete = false;
      this.poppedCount = 0;
      this.maxItems = 250;
    }

    configure(W, H, cx, cy, panR, scale) {
      const prevCx = this.cx;
      const prevCy = this.cy;
      const prevR = this.panR || panR;
      const ratio = panR / prevR;

      this.cx = cx;
      this.cy = cy;
      this.panR = panR;
      this.scale = scale;

      // Resize oil canvas cleanly
      const oilSize = Math.max(128, Math.round(panR * 2));
      if (this.oilCanvas.width !== oilSize) {
        const oldOil = document.createElement('canvas');
        oldOil.width = this.oilCanvas.width || 1;
        oldOil.height = this.oilCanvas.height || 1;
        if (this.oilCanvas.width > 0) oldOil.getContext('2d').drawImage(this.oilCanvas, 0, 0);
        this.oilCanvas.width = oilSize;
        this.oilCanvas.height = oilSize;
        this.oilCtx.drawImage(oldOil, 0, 0, oilSize, oilSize);
      }

      // Reposition existing items proportionally on viewport resize
      if (this.items.length > 0 && prevR > 0) {
        for (let i = 0; i < this.items.length; i++) {
          const it = this.items[i];
          it.x = cx + (it.x - prevCx) * ratio;
          it.y = cy + (it.y - prevCy) * ratio;
        }
        this.butter.x = cx + (this.butter.x - prevCx) * ratio;
        this.butter.y = cy + (this.butter.y - prevCy) * ratio;
      }
    }

    reset() {
      this.items = [];
      this.steamPuffs = [];
      this.sizzleBubbles = [];
      this.lidGlints = [];
      this.oilCoverage = 0;
      this.oilCtx.clearRect(0, 0, this.oilCanvas.width, this.oilCanvas.height);

      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeVx = 0;
      this.shakeVy = 0;

      this.panTemp = 0.05;
      this.playerHeatBonus = 0;
      this.teaserStage = 0;
      this.eruptionStarted = false;
      this.eruptionStartedAt = null;
      this.eruptionTime = 0;
      this.eruptionComplete = false;
      this.poppedCount = 0;

      // Place cold pat of yellow butter slightly upper-left of skillet center
      this.butter = {
        x: this.cx - this.panR * 0.16,
        y: this.cy - this.panR * 0.14,
        vx: 0,
        vy: 0,
        rot: -0.25,
        vrot: 0,
        mass: 1.0,
      };

      // Seed 158 small glossy dried corn kernels naturally scattered on the dark cast iron
      // (~6% floor coverage -> 94% dark iron clearly visible before popping; expands ~30x to fill entire pan!)
      const startCount = 158;
      for (let i = 0; i < startCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * this.panR * 0.74;
        this.items.push(this._makeKernel(
          this.cx + Math.cos(a) * r,
          this.cy + Math.sin(a) * r,
          0,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10
        ));
      }
      // Run a few quiet relaxation iterations so initial kernels never overlap
      for (let step = 0; step < 6; step++) {
        this._resolveCollisions(0.016, null);
      }
    }

    _makeKernel(x, y, z = 0, vx = 0, vy = 0) {
      return {
        x,
        y,
        z,
        vx,
        vy,
        vz: 0,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 3.5,
        popped: false,
        popScale: 1.0,
        popDelay: -1, // scheduled eruption time
        postPopTimer: -1, // for kernels tossed in AFTER eruption
        kernelSpriteIdx: Math.floor(Math.random() * 5),
        popSpriteIdx: Math.floor(Math.random() * 8),
        sizeVar: 0.90 + Math.random() * 0.30,
        pileLayer: Math.random() < 0.36 ? 1 : 0, // top mound layer for realistic overflowing 3D pile!
        shiverPhase: Math.random() * Math.PI * 2,
        inAirLast: z > 1,
      };
    }

    /**
     * Toss a handful of glossy dried corn kernels into the skillet from above!
     */
    dropKernels(x, y, count = 6, audio) {
      const dx = x - this.cx;
      const dy = y - this.cy;
      const dist = Math.hypot(dx, dy);
      const maxDropR = this.panR * 0.76;
      const clampedX = dist > maxDropR ? this.cx + (dx / dist) * maxDropR : x;
      const clampedY = dist > maxDropR ? this.cy + (dy / dist) * maxDropR : y;

      for (let i = 0; i < count; i++) {
        if (this.items.length >= this.maxItems) break;
        const ox = (Math.random() - 0.5) * 46 * this.scale;
        const oy = (Math.random() - 0.5) * 46 * this.scale;
        const k = this._makeKernel(
          clampedX + ox,
          clampedY + oy,
          (120 + Math.random() * 75) * this.scale,
          (Math.random() - 0.5) * 90 * this.scale,
          (Math.random() - 0.5) * 90 * this.scale
        );
        if (this.eruptionStarted) {
          k.postPopTimer = 0.75 + Math.random() * 0.85;
        }
        this.items.push(k);
      }

      if (!this.eruptionStarted) {
        this.playerHeatBonus += 0.045;
      }
      if (audio) {
        const pan = (clampedX - this.cx) / this.panR;
        audio.playKernelClink(0.8, pan);
      }
    }

    /**
     * Apply finger stirring / plowing / butter sliding force inside the skillet.
     */
    applyFingerSweep(x, y, dx, dy, isTap, audio) {
      const s = this.scale;
      const panVal = (x - this.cx) / this.panR;

      // 1. Check interaction with melting butter pat
      if (this.butter.mass > 0.04) {
        const bDist = Math.hypot(this.butter.x - x, this.butter.y - y);
        const bRadius = (56 * Math.sqrt(this.butter.mass) + 28) * s;
        if (bDist < bRadius) {
          if (isTap) {
            this.butter.vx += (Math.random() - 0.5) * 260 * s;
            this.butter.vy += (Math.random() - 0.5) * 260 * s;
            this.butter.vrot += (Math.random() - 0.5) * 7;
            this._paintOil(this.butter.x, this.butter.y, 44 * s, 0.22);
            this.butter.mass = Math.max(0, this.butter.mass - 0.08);
            if (!this.eruptionStarted) this.playerHeatBonus += 0.055;
            if (audio) audio.playButterSizzleBurst(panVal);
          } else {
            this.butter.vx += dx * 28;
            this.butter.vy += dy * 28;
            this.butter.vrot += (dx - dy) * 0.03;
            this._paintOil(this.butter.x, this.butter.y, 34 * s, 0.14);
            this.butter.mass = Math.max(0, this.butter.mass - 0.012);
            if (!this.eruptionStarted) this.playerHeatBonus += 0.012;
            if (Math.hypot(dx, dy) > 6 && audio && Math.random() < 0.25) {
              audio.playButterSizzleBurst(panVal);
            }
          }
        }
      }

      // 2. Sweep or tap kernels & popped popcorn!
      const sweepR = (isTap ? 92 : 76) * s;
      let hitPopped = 0;
      let hitUnpopped = 0;

      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        const rx = it.x - x;
        const ry = it.y - y;
        const d = Math.hypot(rx, ry);
        if (d < sweepR) {
          const falloff = 1 - d / sweepR;
          if (isTap) {
            // Playful upward hop!
            const push = (140 + Math.random() * 110) * s * falloff;
            const ang = d > 1 ? Math.atan2(ry, rx) : Math.random() * Math.PI * 2;
            it.vx += Math.cos(ang) * push;
            it.vy += Math.sin(ang) * push;
            it.vz = Math.max(it.vz, (it.popped ? 340 : 210) * s * (0.55 + falloff * 0.55));
            it.vrot += (Math.random() - 0.5) * 14;
          } else {
            // Tactile spoon/finger plowing through kernels or fluffy popcorn mountain!
            const nx = d > 1 ? rx / d : 0;
            const ny = d > 1 ? ry / d : 0;
            it.vx += (dx * 16 + nx * 130 * s) * falloff;
            it.vy += (dy * 16 + ny * 130 * s) * falloff;
            it.vz = Math.max(it.vz, (it.popped ? 115 : 40) * s * falloff);
            it.vrot += (dx * 0.08 - dy * 0.08) * falloff;
          }
          if (it.popped) hitPopped++;
          else hitUnpopped++;
        }
      }

      if (!this.eruptionStarted && (hitUnpopped > 0 || hitPopped > 0)) {
        this.playerHeatBonus += isTap ? 0.025 : 0.0045;
      }
      if (audio) {
        if (hitPopped > 0) audio.playPopcornRustle(panVal);
        else if (hitUnpopped > 1) audio.playKernelClink(0.65, panVal);
      }

      return hitPopped > 0 || hitUnpopped > 0;
    }

    /**
     * Chef pan-toss shake when tapping the cast-iron handle!
     */
    shakeSkillet(audio) {
      this.shakeVx += (Math.random() < 0.5 ? -1 : 1) * 520 * this.scale;
      this.shakeVy += -260 * this.scale;

      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        it.vz = Math.max(it.vz, (260 + Math.random() * 210) * this.scale);
        it.vx += (Math.random() - 0.5) * 210 * this.scale;
        it.vy += (Math.random() - 0.5) * 210 * this.scale;
        it.vrot += (Math.random() - 0.5) * 16;
      }
      if (this.butter.mass > 0.04) {
        this.butter.vx += (Math.random() - 0.5) * 280 * this.scale;
        this.butter.vy += (Math.random() - 0.5) * 280 * this.scale;
      }

      if (!this.eruptionStarted) {
        this.playerHeatBonus += 0.075;
      }
      if (audio) {
        audio.playPanShake();
        setTimeout(() => audio.playKernelClink(0.9, 0), 55);
      }
    }

    _paintOil(wx, wy, radius, alpha) {
      const ox = wx - (this.cx - this.panR);
      const oy = wy - (this.cy - this.panR);
      const g = this.oilCtx;
      // Warm translucent liquid golden butter sheen (low-alpha wet glaze, never chalky yellow!)
      const grad = g.createRadialGradient(ox, oy, radius * 0.1, ox, oy, radius);
      grad.addColorStop(0, `rgba(246, 194, 58, ${alpha * 0.55})`);
      grad.addColorStop(0.65, `rgba(218, 152, 24, ${alpha * 0.32})`);
      grad.addColorStop(1, 'rgba(218, 152, 24, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(ox, oy, radius, 0, Math.PI * 2);
      g.fill();

      // Subtle glossy wet liquid specular crescent catching the overhead kitchen light
      g.fillStyle = `rgba(255, 250, 224, ${alpha * 0.28})`;
      g.beginPath();
      g.ellipse(ox - radius * 0.22, oy - radius * 0.22, radius * 0.28, radius * 0.12, -0.5, 0, Math.PI * 2);
      g.fill();

      this.oilCoverage = Math.min(1, this.oilCoverage + alpha * 0.09);
    }

    /**
     * Pops one individual corn kernel with realistic 30x expansion, vertical steam launch,
     * puff of translucent white steam, and stereo pressurized POP sound!
     */
    _popKernel(it, audio) {
      if (it.popped) return;
      it.popped = true;
      it.popScale = 0.25;
      this.poppedCount++;

      const s = this.scale;
      // Launch violently upward toward the viewer / glass lid!
      it.vz = (430 + Math.random() * 320) * s;
      const a = Math.random() * Math.PI * 2;
      const horiz = (70 + Math.random() * 195) * s;
      it.vx += Math.cos(a) * horiz;
      it.vy += Math.sin(a) * horiz;
      it.vrot = (Math.random() - 0.5) * 22;

      // Tiny real burst of translucent white steam!
      for (let p = 0; p < 3; p++) {
        const pa = Math.random() * Math.PI * 2;
        const psp = (25 + Math.random() * 55) * s;
        this.steamPuffs.push({
          x: it.x + (Math.random() - 0.5) * 10 * s,
          y: it.y + (Math.random() - 0.5) * 10 * s,
          vx: Math.cos(pa) * psp,
          vy: Math.sin(pa) * psp - 16 * s,
          r: (10 + Math.random() * 12) * s,
          life: 1.0,
          decay: 1.6 + Math.random() * 0.7,
        });
      }

      if (audio) {
        const pan = (it.x - this.cx) / this.panR;
        audio.playPop(pan, it.sizeVar);
      }
    }

    _popRandomUnpopped(count, audio) {
      const candidates = [];
      for (let i = 0; i < this.items.length; i++) {
        if (!this.items[i].popped) candidates.push(this.items[i]);
      }
      for (let c = 0; c < count && candidates.length > 0; c++) {
        const idx = Math.floor(Math.random() * candidates.length);
        const chosen = candidates.splice(idx, 1)[0];
        this._popKernel(chosen, audio);
      }
    }

    /**
     * THE ONE BIG CHANGE: Starts the realistic accelerating-then-tapering
     * Popcorn Chain-Reaction Eruption across ALL remaining kernels!
     */
    _startBigEruption(realElapsed, audio) {
      if (this.eruptionStarted) return;
      this.eruptionStarted = true;
      this.eruptionStartedAt = realElapsed;
      this.eruptionTime = 0;

      // Schedule every remaining unpopped kernel along a realistic stovetop popcorn bell curve (0s..4.9s)!
      // Slow kickoff -> frantic machine-gun crescendo at 1.0s..3.4s -> cheerful trailing pops!
      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        if (!it.popped) {
          // Box-Muller-ish bell concentration around 2.1s inside [0.05s, 4.9s]
          const u = (Math.random() + Math.random() + Math.random()) / 3;
          it.popDelay = 0.05 + u * 4.85;
        }
      }

      // Immediate celebratory first burst so the moment hits unmistakably right away!
      this._popRandomUnpopped(4, audio);
    }

    update(dt, realDt, realElapsed, time, audio) {
      const s = this.scale;

      // 1. Real thermal progression (wall-clock stove heating guarantees eruption at ~40s even idle,
      //    while player butter-sliding / stirring / kernel-tossing accelerates it to ~22-32s!)
      if (!this.eruptionStarted) {
        this.panTemp = Math.min(1.0, (realElapsed / 40.0) + this.playerHeatBonus);

        // Realistic pre-pop teaser pops that build delicious suspense!
        if (this.teaserStage === 0 && this.panTemp >= 0.68) {
          this.teaserStage = 1;
          this._popRandomUnpopped(1, audio);
        } else if (this.teaserStage === 1 && this.panTemp >= 0.80) {
          this.teaserStage = 2;
          this._popRandomUnpopped(2, audio);
        } else if (this.teaserStage === 2 && this.panTemp >= 0.91) {
          this.teaserStage = 3;
          this._popRandomUnpopped(3, audio);
        }

        if (this.panTemp >= 1.0) {
          this._startBigEruption(realElapsed, audio);
        }
      } else {
        this.eruptionTime += Math.min(0.45, realDt);
      }

      // 2. Skillet spring shake physics
      const sk = 280;
      const sdamp = 15;
      this.shakeVx += (-sk * this.shakeX - sdamp * this.shakeVx) * dt;
      this.shakeVy += (-sk * this.shakeY - sdamp * this.shakeVy) * dt;
      this.shakeX += this.shakeVx * dt;
      this.shakeY += this.shakeVy * dt;

      // 3. Melting yellow butter pat physics & automatic melting puddle!
      if (this.butter.mass > 0.03) {
        const b = this.butter;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vrot * dt;
        // Slippery butter glides smoothly on hot iron
        b.vx *= Math.exp(-dt * 2.2);
        b.vy *= Math.exp(-dt * 2.2);
        b.vrot *= Math.exp(-dt * 2.8);

        // Keep butter inside skillet rim
        const bdx = b.x - this.cx;
        const bdy = b.y - this.cy;
        const bdist = Math.hypot(bdx, bdy);
        const maxBR = this.panR * 0.82 - 22 * s;
        if (bdist > maxBR && bdist > 0.01) {
          const nx = bdx / bdist;
          const ny = bdy / bdist;
          b.x = this.cx + nx * maxBR;
          b.y = this.cy + ny * maxBR;
          const vn = b.vx * nx + b.vy * ny;
          if (vn > 0) {
            b.vx -= 1.5 * vn * nx;
            b.vy -= 1.5 * vn * ny;
          }
        }

        // Natural thermal melting (faster as pan warms and as butter glides!)
        const speed = Math.hypot(b.vx, b.vy);
        const meltRate = (0.022 + this.panTemp * 0.048 + Math.min(0.08, speed * 0.0002)) * realDt;
        b.mass = Math.max(0, b.mass - meltRate);
        if (Math.random() < 0.45) {
          this._paintOil(
            b.x + (Math.random() - 0.5) * 26 * s,
            b.y + (Math.random() - 0.5) * 26 * s,
            (28 + this.panTemp * 22) * s,
            0.055
          );
        }
      }

      // 4. Live butter sizzle micro-bubbles & sizzle sound bed
      const sizzleIntensity = this.eruptionComplete
        ? Math.max(0.08, 0.4 - (this.eruptionTime - 5.5) * 0.05)
        : Math.min(1, (this.oilCoverage * 0.6 + this.panTemp * 0.65));
      if (audio) audio.setSizzle(sizzleIntensity);

      if (!this.eruptionComplete && Math.random() < sizzleIntensity * 0.65 && this.sizzleBubbles.length < 36) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * this.panR * 0.78;
        this.sizzleBubbles.push({
          x: this.cx + Math.cos(a) * r,
          y: this.cy + Math.sin(a) * r,
          r: (1.5 + Math.random() * 2.4) * s,
          life: 1.0,
          decay: 2.2 + Math.random() * 2.0,
        });
      }

      for (let i = this.sizzleBubbles.length - 1; i >= 0; i--) {
        const sb = this.sizzleBubbles[i];
        sb.life -= dt * sb.decay;
        if (sb.life <= 0) this.sizzleBubbles.splice(i, 1);
      }

      // 5. Update every corn kernel & popped popcorn piece!
      const gravity = 1150 * s;
      const lidZ = 225 * s;
      let remainingUnpopped = 0;

      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];

        // Trigger scheduled eruption pops!
        if (!it.popped) {
          remainingUnpopped++;
          if (this.eruptionStarted && it.popDelay >= 0 && this.eruptionTime >= it.popDelay) {
            this._popKernel(it, audio);
            remainingUnpopped--;
          } else if (it.postPopTimer > 0) {
            it.postPopTimer -= realDt;
            if (it.postPopTimer <= 0) {
              this._popKernel(it, audio);
              remainingUnpopped--;
            }
          } else if (this.panTemp > 0.45 && it.z <= 1) {
            // Realistic pre-pop thermal shivering & tiny rattles on hot cast iron!
            const tremorChance = (this.panTemp - 0.42) * 0.085;
            if (Math.random() < tremorChance) {
              it.vx += (Math.random() - 0.5) * 48 * s;
              it.vy += (Math.random() - 0.5) * 48 * s;
              it.vz = Math.max(it.vz, (30 + Math.random() * 55) * s);
              it.vrot += (Math.random() - 0.5) * 10;
            }
          }
        } else if (it.popScale < 1.0) {
          it.popScale = Math.min(1.0, it.popScale + dt * 9.2);
        }

        // 2.5D vertical gravity & overhead glass-lid bounce
        if (it.z > 0 || it.vz !== 0) {
          it.vz -= gravity * dt;
          it.z += it.vz * dt;

          // Bounce off invisible overhead glass lid!
          if (it.z > lidZ) {
            it.z = lidZ;
            it.vz = -Math.abs(it.vz) * 0.45;
            if (this.lidGlints.length < 10) {
              this.lidGlints.push({ x: it.x, y: it.y, r: 14 * s, life: 1.0 });
            }
            if (audio) audio.playLidBonk((it.x - this.cx) / this.panR);
          }

          // Land back on the cast-iron floor (or pile)
          if (it.z <= 0) {
            it.z = 0;
            if (Math.abs(it.vz) > 90 * s) {
              it.vz = -it.vz * (it.popped ? 0.34 : 0.42);
              if (!it.popped && audio) {
                audio.playKernelClink(Math.min(1, Math.abs(it.vz) / (300 * s)), (it.x - this.cx) / this.panR);
              }
            } else {
              it.vz = 0;
            }
          }
        }

        // Horizontal motion & friction (butter lowers friction on iron!)
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.rot += it.vrot * dt;

        const onFloor = it.z <= 2;
        const drag = onFloor ? (it.popped ? 5.2 : 3.2 - this.oilCoverage * 0.9) : 0.85;
        it.vx *= Math.exp(-dt * Math.max(1.2, drag));
        it.vy *= Math.exp(-dt * Math.max(1.2, drag));
        it.vrot *= Math.exp(-dt * (onFloor ? 4.8 : 1.1));

        // Circular cast-iron wall containment (popped mound slightly crests toward the inner lip!)
        const rad = (it.popped ? 25 * it.sizeVar : 8.5 * it.sizeVar) * s;
        const dx = it.x - this.cx;
        const dy = it.y - this.cy;
        const dist = Math.hypot(dx, dy);
        const allowWall = it.popped ? this.panR * 0.96 - rad * 0.42 : this.panR * 0.91 - rad;
        if (dist > allowWall && dist > 0.01) {
          const nx = dx / dist;
          const ny = dy / dist;
          it.x = this.cx + nx * allowWall;
          it.y = this.cy + ny * allowWall;
          const vn = it.vx * nx + it.vy * ny;
          if (vn > 0) {
            it.vx -= (it.popped ? 1.35 : 1.55) * vn * nx;
            it.vy -= (it.popped ? 1.35 : 1.55) * vn * ny;
            if (!it.popped && vn > 70 * s && audio) {
              audio.playKernelClink(Math.min(1, vn / (250 * s)), nx);
            }
          }
        }
      }

      // 6. Fast collision resolution so kernels & popped mountain jostle and stack organically!
      this._resolveCollisions(dt, audio);

      // Mark eruption complete once practically all kernels have popped & settled (~5.5s after start)
      if (this.eruptionStarted && !this.eruptionComplete && remainingUnpopped === 0 && this.eruptionTime > 5.0) {
        this.eruptionComplete = true;
      }

      // 7. Update translucent steam puffs & subtle lid glints
      for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
        const sp = this.steamPuffs[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.r += 24 * s * dt;
        sp.life -= dt * sp.decay;
        if (sp.life <= 0) this.steamPuffs.splice(i, 1);
      }

      for (let i = this.lidGlints.length - 1; i >= 0; i--) {
        const lg = this.lidGlints[i];
        lg.r += 48 * s * dt;
        lg.life -= dt * 3.4;
        if (lg.life <= 0) this.lidGlints.splice(i, 1);
      }
    }

    _resolveCollisions(dt, audio) {
      const s = this.scale;
      const items = this.items;
      const n = items.length;
      const cellSize = 56 * s;
      const grid = new Map();

      for (let i = 0; i < n; i++) {
        const it = items[i];
        // Airborne high-leaping popcorn passes freely above floor pieces!
        if (it.z > 42 * s) continue;
        const gx = Math.floor(it.x / cellSize);
        const gy = Math.floor(it.y / cellSize);
        const key = `${gx},${gy}`;
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(i);
      }

      for (let i = 0; i < n; i++) {
        const a = items[i];
        if (a.z > 42 * s) continue;
        const gx = Math.floor(a.x / cellSize);
        const gy = Math.floor(a.y / cellSize);
        const ra = (a.popped ? 26 * a.sizeVar : 8.8 * a.sizeVar) * s;

        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const bucket = grid.get(`${gx + ox},${gy + oy}`);
            if (!bucket) continue;
            for (let bi = 0; bi < bucket.length; bi++) {
              const j = bucket[bi];
              if (j <= i) continue;
              const b = items[j];
              const rb = (b.popped ? 26 * b.sizeVar : 8.8 * b.sizeVar) * s;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              // Top-layer mounded popcorn rests gracefully on top of bottom-layer popcorn for a true 3D dome!
              if (a.popped && b.popped && a.pileLayer !== b.pileLayer) continue;
              const minD = (a.popped && b.popped) ? (ra + rb) * 0.82 : (ra + rb);
              const d2 = dx * dx + dy * dy;

              if (d2 < minD * minD && d2 > 0.0001) {
                const d = Math.sqrt(d2);
                const nx = dx / d;
                const ny = dy / d;
                const overlap = (minD - d) * 0.48;
                a.x -= nx * overlap;
                a.y -= ny * overlap;
                b.x += nx * overlap;
                b.y += ny * overlap;

                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const vn = rvx * nx + rvy * ny;
                if (vn < 0) {
                  const restitution = (a.popped || b.popped) ? 0.25 : 0.55;
                  const imp = -(1 + restitution) * vn * 0.5;
                  a.vx -= imp * nx;
                  a.vy -= imp * ny;
                  b.vx += imp * nx;
                  b.vy += imp * ny;
                  if (audio && !a.popped && !b.popped && -vn > 85 * s) {
                    audio.playKernelClink(0.45, (a.x - this.cx) / this.panR);
                  }
                }
              }
            }
          }
        }
      }
    }

    drawSkilletContents(ctx, sprites, time) {
      const s = this.scale;

      // 1. Subtle warm stove heat tint inside the dark cast-iron floor as pan heats up
      if (this.panTemp > 0.15) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.cx, this.cy, this.panR * 0.94, 0, Math.PI * 2);
        const hAlpha = Math.min(0.14, (this.panTemp - 0.15) * 0.16);
        const heatGrad = ctx.createRadialGradient(this.cx, this.cy, 10, this.cx, this.cy, this.panR * 0.86);
        heatGrad.addColorStop(0, `rgba(255, 165, 58, ${hAlpha})`);
        heatGrad.addColorStop(1, 'rgba(255, 120, 30, 0)');
        ctx.fillStyle = heatGrad;
        ctx.fill();
        ctx.restore();
      }

      // 2. Melted liquid golden butter oil film (clipped cleanly to the skillet floor!)
      ctx.save();
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, this.panR * 0.93, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(this.oilCanvas, this.cx - this.panR, this.cy - this.panR, this.panR * 2, this.panR * 2);

      // Shimmering sizzle micro-bubbles dancing in the melted golden butter
      for (let i = 0; i < this.sizzleBubbles.length; i++) {
        const sb = this.sizzleBubbles[i];
        ctx.strokeStyle = `rgba(255, 248, 210, ${sb.life * 0.65})`;
        ctx.lineWidth = 1.1 * s;
        ctx.beginPath();
        ctx.arc(sb.x, sb.y, sb.r * (1.2 - sb.life * 0.4), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Cold melting yellow butter pat
      S.Materials.drawButterPat(ctx, this.butter, s, time, this.panTemp);

      // 4. Sort items by vertical height `z` (and popped status) so high-flying leaps
      //    draw cleanly ABOVE the mounding popcorn mountain with real 3D shadows!
      const drawOrder = this.items.slice().sort((a, b) => {
        if (a.popped !== b.popped) return a.popped ? 1 : -1;
        const az = a.z + (a.popped ? a.pileLayer * 18 * s : 0);
        const bz = b.z + (b.popped ? b.pileLayer * 18 * s : 0);
        if (Math.abs(az - bz) > 1) return az - bz;
        return a.y - b.y;
      });

      const kernelSprites = sprites.kernels;
      const popcornSprites = sprites.popcorn;

      for (let i = 0; i < drawOrder.length; i++) {
        const it = drawOrder[i];
        const heightScale = 1 + (it.z / (225 * s)) * 0.72;
        const shadowShiftX = (3 + it.z * 0.16) * s;
        const shadowShiftY = (4 + it.z * 0.22) * s;
        const shadowAlpha = Math.max(0.09, 0.36 - (it.z / (260 * s)) * 0.25);

        if (!it.popped) {
          const drawW = 28 * it.sizeVar * s * heightScale;
          // Contact / airborne shadow
          ctx.fillStyle = `rgba(8, 6, 4, ${shadowAlpha})`;
          ctx.beginPath();
          ctx.ellipse(it.x + shadowShiftX, it.y + shadowShiftY, drawW * 0.36, drawW * 0.26, it.rot, 0, Math.PI * 2);
          ctx.fill();

          // Glossy hard corn kernel
          ctx.save();
          ctx.translate(it.x, it.y - it.z * 0.12);
          ctx.rotate(it.rot);
          ctx.drawImage(kernelSprites[it.kernelSpriteIdx], -drawW * 0.5, -drawW * 0.5, drawW, drawW);
          ctx.restore();
        } else {
          // Elastic expansion burst right when popping!
          const burst = it.popScale < 1 ? 0.4 + Math.sin(it.popScale * Math.PI * 0.65) * 0.72 : 1.0;
          const pileScale = it.pileLayer ? 1.07 : 1.0;
          const drawSz = 90 * it.sizeVar * s * burst * heightScale * pileScale;

          // Real soft 3D shadow (detaches dynamically as popcorn flies toward the glass lid!)
          ctx.fillStyle = `rgba(28, 18, 8, ${shadowAlpha * 0.85})`;
          ctx.beginPath();
          ctx.arc(it.x + shadowShiftX, it.y + shadowShiftY, drawSz * 0.34, 0, Math.PI * 2);
          ctx.fill();

          // Fluffy 3D-shaded buttered butterfly popcorn!
          ctx.save();
          ctx.translate(it.x, it.y - it.z * 0.14);
          ctx.rotate(it.rot);
          ctx.drawImage(popcornSprites[it.popSpriteIdx], -drawSz * 0.5, -drawSz * 0.5, drawSz, drawSz);
          ctx.restore();
        }
      }

      // 5. Real translucent steam puffs released by popping kernels!
      for (let i = 0; i < this.steamPuffs.length; i++) {
        const sp = this.steamPuffs[i];
        const g = ctx.createRadialGradient(sp.x, sp.y, sp.r * 0.1, sp.x, sp.y, sp.r);
        g.addColorStop(0, `rgba(255, 253, 248, ${sp.life * 0.42})`);
        g.addColorStop(1, 'rgba(255, 253, 248, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 6. Subtle glass-lid touch glints when leaping popcorn bonks the overhead lid!
      for (let i = 0; i < this.lidGlints.length; i++) {
        const lg = this.lidGlints[i];
        ctx.strokeStyle = `rgba(255, 255, 255, ${lg.life * 0.45})`;
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.arc(lg.x, lg.y, lg.r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  S.SkilletPhysics = SkilletPhysics;
})(window.SkilletGame);
