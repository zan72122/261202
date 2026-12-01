// 2.5D multi-body physics for real corn kernels, exploding popcorn puffs,
// melting butter pat + glossy oil sheen trail, skillet rim vaulting/overflow,
// and tiny sizzling bubbles & steam puffs.

(function () {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeOutBack(t) {
    const c1 = 1.65;
    const c3 = c1 + 1;
    const x = clamp(t, 0, 1) - 1;
    return 1 + c3 * x * x * x + c1 * x * x;
  }

  class PopcornPhysics {
    constructor() {
      this.items = [];
      this.puffs = [];      // brief white steam bursts on each pop
      this.sizzles = [];    // tiny glistening butter sizzle micro-bubbles
      this.butter = {
        x: 0, y: 0,
        vx: 0, vy: 0,
        angle: 0.22,
        angVel: 0,
        size: 1.0, // melts smoothly 1.0 -> 0.08
        dragging: false,
        pointerId: null,
      };

      // Offscreen melted-butter glossy oil trail inside skillet
      this.oilCanvas = document.createElement('canvas');
      this.oilCtx = this.oilCanvas.getContext('2d');
      this.oilRadius = 0;

      // Subtle camera micro-shake on rapid mass popping (super gentle & tactile)
      this.shake = 0;
      this.time = 0;
      this.sizzleAccum = 0;
    }

    initOilCanvas(floorR) {
      const r = Math.ceil(floorR);
      if (this.oilRadius === r) return;
      this.oilRadius = r;
      this.oilCanvas.width = r * 2;
      this.oilCanvas.height = r * 2;
      this.oilCtx.clearRect(0, 0, r * 2, r * 2);
    }

    paintButterTrail(worldX, worldY, layout, radiusPx, alpha = 0.14) {
      const lx = worldX - layout.pan.x + this.oilRadius;
      const ly = worldY - layout.pan.y + this.oilRadius;
      const ctx = this.oilCtx;
      const g = ctx.createRadialGradient(lx, ly, radiusPx * 0.1, lx, ly, radiusPx);
      g.addColorStop(0, `rgba(255, 224, 118, ${alpha})`);
      g.addColorStop(0.6, `rgba(245, 198, 72, ${alpha * 0.55})`);
      g.addColorStop(1, 'rgba(245, 198, 72, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, radiusPx, 0, Math.PI * 2);
      ctx.fill();
    }

    initScene(layout) {
      this.items.length = 0;
      this.puffs.length = 0;
      this.sizzles.length = 0;
      this.initOilCanvas(layout.pan.floorR);

      const { pan, unit } = layout;

      // Place real butter pat slightly off-center on the cast-iron floor
      this.butter.x = pan.x - pan.floorR * 0.24;
      this.butter.y = pan.y - pan.floorR * 0.18;
      this.butter.vx = 0;
      this.butter.vy = 0;
      this.butter.size = 1.0;
      this.butter.angle = 0.25;
      this.paintButterTrail(this.butter.x, this.butter.y, layout, 36 * unit, 0.22);

      // Scatter 118 real dried golden corn kernels naturally across the dark skillet floor!
      // At seed radius ~10px, 118 seeds cover only ~15% of the pan — leaving rich dark cast iron visible!
      // When these EXACT 118 seeds expand ~3.4x upon popping, they fill the ENTIRE skillet edge-to-edge AND overflow onto the counter!
      const initialCount = 118;
      for (let i = 0; i < initialCount; i++) {
        // Golden-angle spiral + organic jitter so seeds start well-distributed with zero overlap
        const frac = (i + 0.5) / initialCount;
        const r = Math.sqrt(frac) * (pan.floorR - 20 * unit) * 0.94;
        const a = i * 2.399963 + (Math.random() - 0.5) * 0.25;
        let sx = pan.x + Math.cos(a) * r;
        let sy = pan.y + Math.sin(a) * r;
        // Keep initial seeds cleanly clear of the butter pat
        const bdx = sx - this.butter.x;
        const bdy = sy - this.butter.y;
        const bd = Math.hypot(bdx, bdy);
        if (bd < 44 * unit) {
          const ang = bd > 0.1 ? Math.atan2(bdy, bdx) : a;
          sx = this.butter.x + Math.cos(ang) * 48 * unit;
          sy = this.butter.y + Math.sin(ang) * 48 * unit;
        }
        this.spawnSeed(sx, sy, 0, 0, 0, layout, true);
      }
    }

    spawnSeed(x, y, vx, vy, z, layout, insidePan = true) {
      const unit = layout.unit;
      const item = {
        x, y, z,
        vx, vy, vz: z > 0 ? 40 : 0,
        angle: Math.random() * Math.PI * 2,
        angVel: (Math.random() - 0.5) * 2.5,
        radius: (9.8 + Math.random() * 1.8) * unit,
        targetPopRadius: (31.5 + Math.random() * 9.5) * unit,
        state: 'seed', // 'seed' | 'popped'
        insidePan,
        seedSprite: Math.floor(Math.random() * 6),
        popSprite: Math.floor(Math.random() * 14),
        popAnim: 0,
        pileZ: 0,
        buttered: false,
        shiverPhase: Math.random() * Math.PI * 2,
        popThresholdOffset: (Math.random() - 0.5) * 0.14,
        localHeat: 0,
        popDelay: -1, // >= 0 when queued for rapid cascade or hot-pan pop
      };
      this.items.push(item);
      return item;
    }

    addSteamPuff(x, y, z, radius) {
      if (this.puffs.length > 65) this.puffs.shift();
      this.puffs.push({
        x, y, z,
        vx: (Math.random() - 0.5) * 34,
        vy: -18 - Math.random() * 24,
        r: radius * 0.55,
        maxR: radius * (1.7 + Math.random() * 0.7),
        age: 0,
        maxAge: 0.42 + Math.random() * 0.28,
      });
    }

    addSizzleBubble(x, y, unit) {
      if (this.sizzles.length > 55) this.sizzles.shift();
      this.sizzles.push({
        x, y,
        r: (1.6 + Math.random() * 2.6) * unit,
        age: 0,
        maxAge: 0.24 + Math.random() * 0.3,
      });
    }

    // POP a single corn kernel into a 3D-leaping, fluffy popped corn piece!
    popKernel(item, layout, audio, cascadeEnergy = 1.0) {
      if (item.state === 'popped') return false;
      const unit = layout.unit;

      item.state = 'popped';
      item.popAnim = 0.01;
      item.popDelay = -1;

      // Real explosive steam burst launches the popcorn UP into 3D space!
      // Gentle random horizontal scatter keeps the pan mounded edge-to-edge while outer pops vault over the rim!
      const dxFromCenter = item.x - layout.pan.x;
      const dyFromCenter = item.y - layout.pan.y;
      const distFromCenter = Math.hypot(dxFromCenter, dyFromCenter) || 1;
      const outwardBias = 0.06 + (distFromCenter / layout.pan.floorR) * 0.22;

      const randA = Math.random() * Math.PI * 2;
      const burstSpeed = (75 + Math.random() * 195) * unit * cascadeEnergy;
      item.vx += (Math.cos(randA) * (1 - outwardBias) + (dxFromCenter / distFromCenter) * outwardBias) * burstSpeed;
      item.vy += (Math.sin(randA) * (1 - outwardBias) + (dyFromCenter / distFromCenter) * outwardBias) * burstSpeed;
      item.vz = (285 + Math.random() * 245) * unit * (0.88 + cascadeEnergy * 0.22);
      item.angVel = (Math.random() - 0.5) * 14;

      // Physical chain-reaction shockwave kicks neighboring kernels & popcorn!
      const blastR = 78 * unit;
      for (let i = 0; i < this.items.length; i++) {
        const other = this.items[i];
        if (other === item) continue;
        const dx = other.x - item.x;
        const dy = other.y - item.y;
        const d = Math.hypot(dx, dy);
        if (d > 1 && d < blastR) {
          const f = (1 - d / blastR);
          const kick = f * (other.state === 'popped' ? 115 : 75) * unit;
          other.vx += (dx / d) * kick;
          other.vy += (dy / d) * kick;
          if (other.z < 12 * unit) {
            other.vz = Math.max(other.vz, f * 155 * unit);
          }
          other.angVel += (Math.random() - 0.5) * 6 * f;
        }
      }

      this.addSteamPuff(item.x, item.y, item.z + 10, 26 * unit);
      this.shake = Math.min(4.5 * unit, this.shake + 1.4 * unit);

      if (audio) {
        audio.playPop(0.75 + Math.random() * 0.35);
      }
      return true;
    }

    // Apply tactile finger plow / swipe impulse through kernels, butter, and popcorn!
    applyFingerPush(x, y, vx, vy, layout, audio) {
      const unit = layout.unit;
      const pushR = 68 * unit;
      let hitSeeds = 0;
      let hitPopped = 0;

      // Push butter pat if near finger
      if (!this.butter.dragging && this.butter.size > 0.12) {
        const bdx = this.butter.x - x;
        const bdy = this.butter.y - y;
        const bd = Math.hypot(bdx, bdy);
        if (bd < pushR * 1.1) {
          const w = 1 - bd / (pushR * 1.1);
          this.butter.vx += vx * 0.45 * w + (bdx / (bd || 1)) * 70 * w;
          this.butter.vy += vy * 0.45 * w + (bdy / (bd || 1)) * 70 * w;
          this.butter.angVel += (Math.random() - 0.5) * 3 * w;
        }
      }

      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        const dx = it.x - x;
        const dy = it.y - y;
        const dist = Math.hypot(dx, dy);
        const effR = pushR + it.radius * 0.6;
        if (dist < effR) {
          const w = 1 - dist / effR;
          const nx = dist > 0.5 ? dx / dist : Math.cos(i);
          const ny = dist > 0.5 ? dy / dist : Math.sin(i);
          const speed = Math.hypot(vx, vy);
          const radialKick = (55 + Math.min(240, speed * 0.45)) * w;
          it.vx += vx * 0.38 * w + nx * radialKick;
          it.vy += vy * 0.38 * w + ny * radialKick;
          it.angVel += ((vx * ny - vy * nx) * 0.012 + (Math.random() - 0.5) * 3) * w;
          if (it.state === 'popped') {
            hitPopped++;
            if (speed > 180 && it.z < 12 * unit && Math.random() < 0.35) {
              it.vz = Math.max(it.vz, (75 + Math.random() * 95) * unit * w);
            }
          } else {
            hitSeeds++;
          }
        }
      }

      if (audio) {
        if (hitSeeds > 0 && Math.random() < 0.45) {
          audio.playKernelClink(Math.min(1, hitSeeds * 0.25));
        }
        if (hitPopped > 0) {
          audio.setRustle(Math.min(1, hitPopped * 0.16));
        }
      }

      return { hitSeeds, hitPopped };
    }

    update(dt, layout, heat, cascadeActive, audio) {
      this.time += dt;
      this.shake *= Math.pow(0.015, dt);

      const { pan, unit, W, H } = layout;
      const rimHeight = 26 * unit;
      const gravity = 1120 * unit;

      // 1. Update melting butter pat inside skillet
      if (this.butter.size > 0.08) {
        if (!this.butter.dragging) {
          const friction = Math.pow(0.18, dt);
          this.butter.vx *= friction;
          this.butter.vy *= friction;
          // Gentle random thermal skate on hot iron when pan warms!
          if (heat > 0.35) {
            this.butter.vx += Math.sin(this.time * 3.1) * 18 * heat * dt;
            this.butter.vy += Math.cos(this.time * 2.7) * 18 * heat * dt;
          }
          this.butter.x += this.butter.vx * dt;
          this.butter.y += this.butter.vy * dt;
          this.butter.angle += this.butter.angVel * dt;
          this.butter.angVel *= Math.pow(0.1, dt);
        }

        // Keep butter inside skillet floor
        const bMaxR = pan.floorR - 24 * unit * this.butter.size;
        const bdx = this.butter.x - pan.x;
        const bdy = this.butter.y - pan.y;
        const bDist = Math.hypot(bdx, bdy);
        if (bDist > bMaxR) {
          const nx = bdx / bDist;
          const ny = bdy / bDist;
          this.butter.x = pan.x + nx * bMaxR;
          this.butter.y = pan.y + ny * bMaxR;
          const vn = this.butter.vx * nx + this.butter.vy * ny;
          if (vn > 0) {
            this.butter.vx -= 1.5 * vn * nx;
            this.butter.vy -= 1.5 * vn * ny;
          }
        }

        // Melt butter smoothly as pan warms and glides
        const butterSpeed = Math.hypot(this.butter.vx, this.butter.vy);
        const meltRate = (0.011 + heat * 0.042 + Math.min(0.05, butterSpeed * 0.00018));
        this.butter.size = Math.max(0.08, this.butter.size - meltRate * dt);

        if (butterSpeed > 18 || heat > 0.25) {
          this.paintButterTrail(this.butter.x, this.butter.y, layout, (26 + 18 * this.butter.size) * unit, 0.045 + heat * 0.03);
        }

        // Sizzling micro-bubbles around melting butter
        if (heat > 0.22) {
          this.sizzleAccum += dt * (4 + heat * 26);
          while (this.sizzleAccum >= 1) {
            this.sizzleAccum -= 1;
            const ang = Math.random() * Math.PI * 2;
            const rad = (10 + Math.random() * 24 * this.butter.size) * unit;
            this.addSizzleBubble(this.butter.x + Math.cos(ang) * rad, this.butter.y + Math.sin(ang) * rad, unit);
          }
        }
      }

      // 2. Count popped items inside pan to drive natural vertical piling & rim-spill!
      let poppedInPan = 0;
      for (let i = 0; i < this.items.length; i++) {
        if (this.items[i].state === 'popped' && this.items[i].insidePan) poppedInPan++;
      }
      const panCrowd = clamp((poppedInPan - 24) / 55, 0, 1);

      // 3. Update individual seeds & popped corn pieces
      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];

        // Delayed / queued pop countdown (used by cascade & newly poured seeds on hot pan!)
        if (it.state === 'seed' && it.popDelay >= 0) {
          it.popDelay -= dt;
          if (it.popDelay <= 0) {
            this.popKernel(it, layout, audio, cascadeActive ? 1.15 : 1.0);
          }
        }

        // Smooth pop expansion spring (0 -> 1 over ~0.12s)
        if (it.state === 'popped' && it.popAnim < 1) {
          it.popAnim = Math.min(1, it.popAnim + dt * 8.5);
          const e = easeOutBack(it.popAnim);
          it.radius = lerp(10.5 * unit, it.targetPopRadius, clamp(e, 0, 1.15));
        }

        // Pre-pop thermal shivering & sizzle dance when pan gets hot!
        if (it.state === 'seed' && it.insidePan) {
          // Coat seed with butter & gently nudge it around the butter pat so seeds don't clip through it
          if (this.butter.size > 0.14) {
            const bdx = it.x - this.butter.x;
            const bdy = it.y - this.butter.y;
            const bd = Math.hypot(bdx, bdy);
            const minB = (21 * this.butter.size + it.radius) * unit / Math.max(0.01, unit);
            if (bd < minB + 10 * unit) it.buttered = true;
            if (bd > 0.1 && bd < minB && it.z < 10 * unit) {
              const nx = bdx / bd;
              const ny = bdy / bd;
              it.x = this.butter.x + nx * minB;
              it.y = this.butter.y + ny * minB;
              it.vx += nx * 38 * unit + this.butter.vx * 0.35;
              it.vy += ny * 38 * unit + this.butter.vy * 0.35;
            }
          }
          const shiverStart = 0.62 + it.popThresholdOffset * 0.5;
          if (heat > shiverStart && it.z < 2) {
            const intensity = clamp((heat - shiverStart) / 0.35, 0, 1);
            it.shiverPhase += dt * (26 + intensity * 24);
            // Tiny real steam-pressure hops on the hot cast iron!
            if (Math.random() < dt * (1.2 + intensity * 6.5)) {
              it.vz = (32 + Math.random() * 68) * unit * intensity;
              it.vx += (Math.random() - 0.5) * 45 * unit * intensity;
              it.vy += (Math.random() - 0.5) * 45 * unit * intensity;
              it.angVel += (Math.random() - 0.5) * 7 * intensity;
              if (Math.random() < 0.35) this.addSizzleBubble(it.x, it.y, unit);
              if (audio && Math.random() < 0.25) audio.playKernelClink(0.32);
            }
          }
        }

        // 3D vertical gravity & ground bounce
        const groundZ = it.state === 'popped' && it.insidePan ? it.pileZ : 0;
        if (it.z > groundZ || it.vz > 0) {
          it.vz -= gravity * dt;
          it.z += it.vz * dt;
          if (it.z <= groundZ) {
            it.z = groundZ;
            if (Math.abs(it.vz) > 75 * unit) {
              it.vz = -it.vz * (it.state === 'popped' ? 0.34 : 0.42);
              it.vx *= 0.86;
              it.vy *= 0.86;
              if (audio) {
                if (it.state === 'seed') audio.playKernelClink(clamp(Math.abs(it.vz) / 280, 0.2, 0.9));
                else audio.playPopcornBounce(clamp(Math.abs(it.vz) / 300, 0.15, 0.75));
              }
            } else {
              it.vz = 0;
            }
          }
        } else {
          it.z = lerp(it.z, groundZ, Math.min(1, dt * 8));
        }

        // Subtle natural concave skillet-floor slope keeps popped pile mounded cleanly in the center of the pan
        if (it.insidePan && it.state === 'popped' && it.z < 12 * unit) {
          const cdx = pan.x - it.x;
          const cdy = pan.y - it.y;
          const cdist = Math.hypot(cdx, cdy);
          if (cdist > 18 * unit && cdist < pan.floorR * 0.9) {
            it.vx += (cdx / cdist) * 26 * unit * dt;
            it.vy += (cdy / cdist) * 26 * unit * dt;
          }
        }

        // Horizontal motion & realistic surface friction (oiled cast iron = slicker, oak wood = gentler roll)
        const airFactor = it.z > groundZ + 4 * unit ? 0.88 : (it.insidePan ? (it.state === 'seed' ? 0.26 : 0.08) : 0.06);
        const damp = Math.pow(airFactor, dt);
        it.vx *= damp;
        it.vy *= damp;
        it.x += it.vx * dt;
        it.y += it.vy * dt;

        it.angle += it.angVel * dt;
        it.angVel *= Math.pow(it.z > groundZ + 4 ? 0.72 : 0.08, dt);

        // Skillet wall & rim vaulting / overflow physics!
        const dx = it.x - pan.x;
        const dy = it.y - pan.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const nx = dx / dist;
        const ny = dy / dist;

        if (it.insidePan) {
          const maxInside = pan.floorR - it.radius * (it.state === 'popped' ? 0.55 : 0.92);
          if (dist > maxInside) {
            // Can this popped piece vault/spill OVER the skillet rim onto the oak kitchen counter?
            const canVault = it.state === 'popped' && (it.z > rimHeight * 0.75 || (panCrowd > 0.38 && it.pileZ > 12 * unit));
            if (canVault && dist > pan.innerRimR) {
              // Escaped over the cast-iron lip onto the sunlit oak table!
              it.insidePan = false;
              it.pileZ = 0;
              it.vx += nx * 75 * unit;
              it.vy += ny * 75 * unit;
            } else if (!canVault) {
              it.x = pan.x + nx * maxInside;
              it.y = pan.y + ny * maxInside;
              const vn = it.vx * nx + it.vy * ny;
              if (vn > 0) {
                const rest = it.state === 'seed' ? 0.58 : 0.38;
                it.vx -= (1 + rest) * vn * nx;
                it.vy -= (1 + rest) * vn * ny;
                if (audio && it.state === 'seed' && vn > 55 * unit) {
                  audio.playKernelClink(clamp(vn / 260, 0.2, 0.85));
                }
              }
            }
          }
        } else {
          // Outside pan on the oak kitchen table: bounce off outer skillet rim if rolled into it (unless flying over)
          const outerMin = pan.radius * 1.03 + it.radius * 0.78;
          if (dist < outerMin && it.z < rimHeight) {
            it.x = pan.x + nx * outerMin;
            it.y = pan.y + ny * outerMin;
            const vn = it.vx * nx + it.vy * ny;
            if (vn < 0) {
              it.vx -= 1.35 * vn * nx;
              it.vy -= 1.35 * vn * ny;
            }
          }
          // Soft viewport edges so no popcorn is ever lost off-screen!
          const margin = it.radius * 0.85 + 8;
          if (it.x < margin) { it.x = margin; it.vx = Math.abs(it.vx) * 0.5; }
          if (it.x > W - margin) { it.x = W - margin; it.vx = -Math.abs(it.vx) * 0.5; }
          if (it.y < margin) { it.y = margin; it.vy = Math.abs(it.vy) * 0.5; }
          if (it.y > H - margin) { it.y = H - margin; it.vy = -Math.abs(it.vy) * 0.5; }
        }
      }

      // 4. Pairwise elastic collisions & natural 2.5D popcorn mountain piling!
      const n = this.items.length;
      for (let i = 0; i < n; i++) {
        this.items[i].pileZ *= Math.pow(0.35, dt);
      }

      for (let i = 0; i < n; i++) {
        const a = this.items[i];
        for (let j = i + 1; j < n; j++) {
          const b = this.items[j];
          // Don't collide pieces separated far apart vertically in mid-air
          if (Math.abs(a.z - b.z) > 42 * unit) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          // Popped pieces can nestle slightly overlapping to form a lush realistic 3D mound!
          const overlapScale = (a.state === 'popped' && b.state === 'popped') ? 0.76 : 0.94;
          const minDist = (a.radius + b.radius) * overlapScale;
          const d2 = dx * dx + dy * dy;
          if (d2 >= minDist * minDist || d2 < 0.0001) continue;

          const d = Math.sqrt(d2);
          const nx = dx / d;
          const ny = dy / d;
          const pen = minDist - d;

          // Separate gently
          const push = pen * (a.state === 'popped' && b.state === 'popped' ? 0.28 : 0.5);
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;

          // Natural 2.5D vertical mound piling when popped pieces crowd together inside the skillet!
          if (a.state === 'popped' && b.state === 'popped' && a.insidePan && b.insidePan) {
            const lift = Math.min(26 * unit, pen * 0.55);
            if (i % 2 === 0) a.pileZ = Math.min(34 * unit, a.pileZ + lift * 0.35);
            else b.pileZ = Math.min(34 * unit, b.pileZ + lift * 0.35);
          }

          // Elastic velocity impulse
          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const rest = (a.state === 'seed' && b.state === 'seed') ? 0.62 : 0.28;
            const imp = -(1 + rest) * vn * 0.5;
            a.vx -= imp * nx;
            a.vy -= imp * ny;
            b.vx += imp * nx;
            b.vy += imp * ny;
          }
        }
      }

      // 5. Update steam puffs & tiny butter sizzle bubbles
      for (let i = this.puffs.length - 1; i >= 0; i--) {
        const p = this.puffs[i];
        p.age += dt;
        if (p.age >= p.maxAge) {
          this.puffs.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r = lerp(p.r, p.maxR, dt * 4.5);
      }

      for (let i = this.sizzles.length - 1; i >= 0; i--) {
        const s = this.sizzles[i];
        s.age += dt;
        if (s.age >= s.maxAge) {
          this.sizzles.splice(i, 1);
        }
      }
    }

    drawPanOilAndButter(ctx, layout, heat) {
      const { pan, unit } = layout;

      // 1. Subtle warm glowing induction/stove heat radiance on the seasoned iron floor as pan heats up
      if (heat > 0.15) {
        const glowAlpha = clamp((heat - 0.15) / 0.85, 0, 1) * 0.24;
        const g = ctx.createRadialGradient(pan.x, pan.y, pan.floorR * 0.12, pan.x, pan.y, pan.floorR * 0.92);
        g.addColorStop(0, `rgba(255, 138, 42, ${glowAlpha * 1.15})`);
        g.addColorStop(0.55, `rgba(235, 92, 24, ${glowAlpha * 0.55})`);
        g.addColorStop(1, 'rgba(235, 92, 24, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pan.x, pan.y, pan.floorR, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Melted glossy golden butter sheen masked neatly inside the skillet floor
      ctx.save();
      ctx.beginPath();
      ctx.arc(pan.x, pan.y, pan.floorR - 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(this.oilCanvas, pan.x - this.oilRadius, pan.y - this.oilRadius);

      // Tiny sparkling sizzling butter micro-bubbles
      for (let i = 0; i < this.sizzles.length; i++) {
        const s = this.sizzles[i];
        const t = s.age / s.maxAge;
        const a = Math.sin(t * Math.PI) * 0.72;
        ctx.strokeStyle = `rgba(255, 248, 212, ${a})`;
        ctx.lineWidth = 1.2 * unit;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (0.5 + t * 0.9), 0, Math.PI * 2);
        ctx.stroke();
      }

      // 3. Real creamy-yellow melting butter pat!
      if (this.butter.size > 0.085) {
        const bw = 42 * unit * this.butter.size;
        const bh = 35 * unit * this.butter.size;
        ctx.save();
        ctx.translate(this.butter.x, this.butter.y);
        ctx.rotate(this.butter.angle);

        // Melted puddle halo right around the butter pat
        const puddleG = ctx.createRadialGradient(0, 0, bw * 0.35, 0, 0, bw * 1.15);
        puddleG.addColorStop(0, 'rgba(255, 224, 108, 0.58)');
        puddleG.addColorStop(0.6, 'rgba(246, 200, 66, 0.25)');
        puddleG.addColorStop(1, 'rgba(246, 200, 66, 0)');
        ctx.fillStyle = puddleG;
        ctx.beginPath();
        ctx.ellipse(0, 0, bw * 1.18, bh * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();

        // Soft cast shadow on dark iron
        ctx.fillStyle = 'rgba(15, 10, 4, 0.36)';
        ctx.beginPath();
        ctx.roundRect(-bw * 0.5 + 3, -bh * 0.5 + 4, bw, bh, 9 * unit * this.butter.size);
        ctx.fill();

        // Creamy sunlit butter block
        const btG = ctx.createLinearGradient(-bw * 0.5, -bh * 0.5, bw * 0.5, bh * 0.5);
        btG.addColorStop(0, '#fff7c4');
        btG.addColorStop(0.45, '#fde27c');
        btG.addColorStop(1, '#e4ba48');
        ctx.fillStyle = btG;
        ctx.beginPath();
        ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 8 * unit * this.butter.size);
        ctx.fill();

        // Glossy wet melted sheen on top corner
        ctx.fillStyle = 'rgba(255, 255, 245, 0.62)';
        ctx.beginPath();
        ctx.ellipse(-bw * 0.16, -bh * 0.2, bw * 0.26, bh * 0.14, -0.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
      ctx.restore();
    }

    drawItemsAndPuffs(ctx, layout, sprites, heat) {
      const { unit } = layout;

      // Sort cleanly by vertical height (z) so airborne popped pieces soar over ground pieces & rim!
      const sorted = this.items.slice().sort((a, b) => {
        const za = a.z + (a.state === 'popped' ? 4 : 0);
        const zb = b.z + (b.state === 'popped' ? 4 : 0);
        if (Math.abs(za - zb) > 1.5) return za - zb;
        return a.y - b.y;
      });

      for (let i = 0; i < sorted.length; i++) {
        const it = sorted[i];
        const heightScale = 1 + (it.z / (240 * unit)) * 0.58;
        const shOffsetX = (3.0 + it.z * 0.20) * unit;
        const shOffsetY = (4.0 + it.z * 0.24) * unit;
        const shAlpha = clamp((it.state === 'popped' ? 0.26 : 0.38) - (it.z / (320 * unit)) * 0.14, 0.08, 0.38);

        // 1. Grounded or airborne cast shadow (gives instant unmistakable 3D pop height!)
        ctx.save();
        ctx.fillStyle = `rgba(18, 12, 6, ${shAlpha})`;
        ctx.beginPath();
        const sr = it.radius * (it.state === 'popped' ? 0.96 : 0.92) * (1 + it.z * 0.0012);
        ctx.ellipse(it.x + shOffsetX, it.y + shOffsetY, sr, sr * 0.86, it.angle * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 2. Render kernel or popped popcorn sprite!
        ctx.save();
        let drawX = it.x;
        let drawY = it.y - it.z * 0.32; // slight upward visual lift as it jumps toward camera!

        // Subtle high-frequency thermal shiver right before popping!
        if (it.state === 'seed' && it.insidePan && heat > 0.62) {
          const shiv = clamp((heat - 0.62) / 0.35, 0, 1) * 2.4 * unit;
          drawX += Math.sin(it.shiverPhase) * shiv;
          drawY += Math.cos(it.shiverPhase * 1.3) * shiv;
        }

        ctx.translate(drawX, drawY);
        ctx.rotate(it.angle);

        if (it.state === 'seed') {
          const sp = sprites.kernels[it.seedSprite];
          const drawSize = it.radius * 3.1 * heightScale;
          ctx.drawImage(sp, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
          if (it.buttered) {
            ctx.fillStyle = 'rgba(255, 240, 170, 0.28)';
            ctx.beginPath();
            ctx.ellipse(0, -it.radius * 0.2, it.radius * 0.55, it.radius * 0.25, -0.2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const sp = sprites.popcorn[it.popSprite];
          const drawSize = it.radius * 2.75 * heightScale;
          ctx.drawImage(sp, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
        }

        ctx.restore();
      }

      // 3. Soft fleeting white steam puffs emitted at the moment each kernel pops!
      for (let i = 0; i < this.puffs.length; i++) {
        const p = this.puffs[i];
        const t = p.age / p.maxAge;
        const a = (1 - t) * (1 - t) * 0.48;
        const g = ctx.createRadialGradient(p.x, p.y - p.z * 0.3, 2, p.x, p.y - p.z * 0.3, p.r);
        g.addColorStop(0, `rgba(255, 253, 248, ${a})`);
        g.addColorStop(0.6, `rgba(255, 250, 238, ${a * 0.45})`);
        g.addColorStop(1, 'rgba(255, 250, 238, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y - p.z * 0.3, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  window.PopcornPhysics = PopcornPhysics;
})();
