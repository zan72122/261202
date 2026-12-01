// Real-world breadcrumb 3D physics + authentic Japanese Tree Sparrow (Passer montanus) AI
// Visible buildup (1 -> 3 -> 7 -> 13) culminating in ONE giant 105-sparrow swooping flock arrival!
(function () {
  const STAGE_W = window.STAGE_W || 1200;
  const STAGE_H = window.STAGE_H || 840;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function depthScale(y) {
    const t = clamp((y - 185) / (STAGE_H - 185), 0, 1);
    return 0.54 + t * 0.52;
  }

  class SparrowFlockWorld {
    constructor(atlas, audio) {
      this.atlas = atlas;
      this.audio = audio;
      this.reset();
    }

    reset() {
      this.time = 0;
      this.startWallMs = performance.now();
      this.elapsedWallSec = 0;

      this.bigFlockTriggered = false;
      this.bigFlockTime = 0;
      this.bigFlockTriggeredAt = null;
      this.bigFlockTriggeredWallSec = null;

      this.crumbsTossed = 0;
      this.crumbsEaten = 0;
      this.flockProgress = 0; // 0 -> 1 triggers the 105-sparrow arrival!
      this.playerHasTouched = false;
      this.lastTouchWallSec = 0;
      this.nextAutoPeckAt = 4.2;

      this.crumbs = [];
      this.sparrows = [];
      this.feathers = []; // 1-2 delicate tiny downy puff bits on big flutter
      this.pendingArrivals = []; // staggered swooping waves during the big flock!

      this.pointer = {
        active: false,
        x: 600,
        y: 450,
        lastCrumbX: 0,
        lastCrumbY: 0
      };

      // Start with a peaceful, quiet afternoon park and JUST ONE shy curious sparrow!
      this.sparrows.push(this._createSparrow({
        x: 495,
        y: 525,
        z: 0,
        facing: -1,
        state: 'idle',
        isScout: true
      }));
    }

    _createSparrow(opts = {}) {
      const x = opts.x ?? (180 + Math.random() * 880);
      const y = opts.y ?? (235 + Math.random() * 475);
      const fromSky = opts.fromSky || false;
      const startX = fromSky ? (x + (Math.random() - 0.5) * 420) : x;
      const startY = fromSky ? (y - 180 - Math.random() * 160) : y;
      const startZ = fromSky ? (280 + Math.random() * 240) : (opts.z || 0);

      return {
        x: startX,
        y: startY,
        z: startZ,
        vx: 0,
        vy: 0,
        vz: 0,
        targetX: x,
        targetY: y,
        facing: opts.facing ?? (Math.random() > 0.5 ? 1 : -1),
        variant: Math.floor(Math.random() * 3),
        sizeJitter: 0.91 + Math.random() * 0.18,
        state: fromSky ? 'swoop' : (opts.state || 'idle'),
        timer: 0.4 + Math.random() * 1.4,
        peckCount: 0,
        puffTimer: 0,
        flapPhase: Math.random() * Math.PI * 2,
        hopCooldown: 0.15 + Math.random() * 0.5,
        pitch: 0.86 + Math.random() * 0.3,
        isScout: !!opts.isScout,
        benchPerch: !!opts.benchPerch,
        curbPerch: !!opts.curbPerch
      };
    }

    // Toss realistic golden breadcrumbs with 3D parabolic arc & bounce
    tossCrumbs(destX, destY, count = 5, fromBag = false) {
      const tx = clamp(destX, 70, STAGE_W - 65);
      const ty = clamp(destY, 198, 745);

      const ox = fromBag ? 235 : clamp(tx - (tx - 240) * 0.28, 120, STAGE_W - 120);
      const oy = fromBag ? 755 : clamp(ty + 90, 260, STAGE_H - 30);

      for (let i = 0; i < count; i++) {
        if (this.crumbs.length >= 160) this.crumbs.shift();
        const spreadX = (Math.random() - 0.5) * (fromBag ? 145 : 75);
        const spreadY = (Math.random() - 0.5) * (fromBag ? 95 : 52);
        const fx = clamp(tx + spreadX, 68, STAGE_W - 62);
        const fy = clamp(ty + spreadY, 200, 748);
        const flightTime = 0.28 + Math.random() * 0.18;

        this.crumbs.push({
          x: ox + (Math.random() - 0.5) * 18,
          y: oy + (Math.random() - 0.5) * 12,
          z: fromBag ? 28 : 48 + Math.random() * 26,
          vx: (fx - ox) / flightTime,
          vy: (fy - oy) / flightTime,
          vz: 145 + Math.random() * 75,
          r: 2.8 + Math.random() * 3.1,
          crust: Math.random() < 0.34, // golden brown crust crumb vs soft cream crumb
          rot: Math.random() * Math.PI * 2,
          bounces: 0,
          claimedBy: null,
          age: 0
        });
      }

      this.crumbsTossed += count;
      this.audio.playCrumbScatter(Math.min(1, 0.4 + count * 0.08));
      this._advanceFlockProgress(count * 0.0155);
    }

    _advanceFlockProgress(amount) {
      if (this.bigFlockTriggered) return;
      this.flockProgress = clamp(this.flockProgress + amount, 0, 1.0);

      // Visible organic buildup BEFORE the big 105-sparrow swoop!
      // (1 -> 3 -> 6 -> 10 -> 15 sparrows so the child sees crumbs directly bringing real birds!)
      const desiredEarly =
        this.flockProgress > 0.72 ? 15 :
        this.flockProgress > 0.48 ? 10 :
        this.flockProgress > 0.26 ? 6 :
        this.flockProgress > 0.09 ? 3 : 1;

      while (this.sparrows.length < desiredEarly) {
        const landX = 160 + Math.random() * 900;
        const landY = 230 + Math.random() * 440;
        this.sparrows.push(this._createSparrow({ x: landX, y: landY, fromSky: true }));
        this.audio.playWingFlutter(0.55, 0.24);
        this.audio.playChirp(0.9 + Math.random() * 0.25, 0.05);
      }

      if (this.flockProgress >= 1.0) {
        this.triggerBigFlock();
      }
    }

    // THE ONE BIG CHANGE: 105+ plump Japanese sparrows swoop down to blanket the entire park!!
    triggerBigFlock() {
      if (this.bigFlockTriggered) return;
      this.bigFlockTriggered = true;
      this.flockProgress = 1.0;
      this.bigFlockTime = 0;
      this.bigFlockTriggeredAt = this.time;
      this.bigFlockTriggeredWallSec = (performance.now() - this.startWallMs) / 1000;

      this.audio.playBigFlockArrival();

      // Target total = 108 sparrows (dramatic, hilarious, unmistakably packed sunlit park!)
      const toAdd = Math.max(0, 108 - this.sparrows.length);
      this.pendingArrivals = [];

      for (let i = 0; i < toAdd; i++) {
        // Staggered swooping waves over 2.6 seconds for breathtaking arrival!
        const delay = (i / toAdd) * 2.55 + Math.random() * 0.25;
        let opts;
        if (i < 6) {
          // 6 adorable sparrows lined up cleanly shoulder-to-shoulder along the wooden park bench edge!
          const bx = 252 + i * 29 + (Math.random() - 0.5) * 5;
          const by = 746 + (bx - 252) * 0.102;
          opts = { x: bx, y: by, fromSky: true, benchPerch: true, facing: Math.random() > 0.35 ? 1 : -1 };
        } else if (i < 20) {
          // 14 sparrows lined along the sunlit stone park curb at the grass edge!
          const cx = 75 + (i - 6) * 81 + (Math.random() - 0.5) * 24;
          const cy = 186 + (Math.random() - 0.5) * 7;
          opts = { x: cx, y: cy, fromSky: true, curbPerch: true };
        } else {
          // ~85 sparrows carpeting the sunlit gravel park path!
          const px = 75 + Math.random() * (STAGE_W - 145);
          const py = 212 + Math.random() * 518;
          // Keep off the bread bag itself so bread remains visible
          const safeX = (py > 690 && px < 260) ? px + 260 : px;
          opts = { x: safeX, y: py, fromSky: true };
        }
        this.pendingArrivals.push({ delay, opts });
      }
      this.pendingArrivals.sort((a, b) => a.delay - b.delay);

      // Scatter a celebratory shower of crumbs from the bread roll so the arriving flock dives straight in!
      this.tossCrumbs(600, 445, 16, true);
    }

    // ==================== POINTER CONTROLS (Tap & Drag only, zero precision) ====================

    onPointerDown(x, y) {
      this.playerHasTouched = true;
      this.lastTouchWallSec = this.elapsedWallSec;
      this.pointer.active = true;
      this.pointer.x = x;
      this.pointer.y = y;
      this.pointer.lastCrumbX = x;
      this.pointer.lastCrumbY = y;

      // 1. Tapped the bread roll / bakery bag on the wooden park bench -> big generous crumb shower!
      if (x < 335 && y > 680) {
        this.audio.playPaperBag();
        const tx = 440 + Math.random() * 380;
        const ty = 340 + Math.random() * 280;
        this.tossCrumbs(tx, ty, 12, true);
        return;
      }

      // 2. Check if tapping near sparrows -> cute joyful hop-flutter wave (NEVER scares them away!)
      let pokedCount = 0;
      for (let i = 0; i < this.sparrows.length; i++) {
        const b = this.sparrows[i];
        if (b.state === 'swoop') continue;
        const d = Math.hypot(b.x - x, b.y - y);
        if (d < 85) {
          pokedCount++;
          const dx = b.x - x;
          const dy = b.y - y;
          const len = Math.hypot(dx, dy) + 1;
          b.state = 'flutter';
          b.vx = (dx / len) * (95 + Math.random() * 85);
          b.vy = (dy / len) * (65 + Math.random() * 65);
          b.vz = 155 + Math.random() * 95;
          b.facing = b.vx >= 0 ? 1 : -1;
          b.puffTimer = 1.6;
        }
      }
      if (pokedCount > 0) {
        this.audio.playWingFlutter(Math.min(1.1, 0.45 + pokedCount * 0.08), 0.26);
        this.audio.playChirp(0.95 + Math.random() * 0.25, 0.06);
      }

      // 3. ALWAYS also toss welcoming breadcrumbs right where she tapped!
      // (So every single tap feels rewarding AND draws the flock right back to her finger!)
      const dropY = clamp(y, 200, 735);
      this.tossCrumbs(x, dropY, this.bigFlockTriggered ? 7 : 5, false);
    }

    onPointerMove(x, y) {
      if (!this.pointer.active) return;
      this.lastTouchWallSec = this.elapsedWallSec;
      this.pointer.x = x;
      this.pointer.y = y;

      const dist = Math.hypot(x - this.pointer.lastCrumbX, y - this.pointer.lastCrumbY);
      if (dist >= 42) {
        this.pointer.lastCrumbX = x;
        this.pointer.lastCrumbY = y;
        const dropY = clamp(y, 200, 738);
        this.tossCrumbs(x, dropY, 2, false);
      }
    }

    onPointerUp() {
      this.pointer.active = false;
    }

    // ==================== MAIN SIMULATION STEP ====================

    update(dt) {
      this.time += dt;
      this.elapsedWallSec = (performance.now() - this.startWallMs) / 1000;

      // 1. AUTO-INSURANCE (ほとんど触らなくても40秒前後で100羽大集合が必ず発動!)
      // Real causality: if player is quiet, the cheeky scout sparrow pecks crumbs off the bread roll
      // onto the ground, naturally attracting more & more sparrows until the whole flock swoops in!
      if (!this.bigFlockTriggered) {
        const wallFloor = clamp(this.elapsedWallSec / 40.0, 0, 1.0);
        if (wallFloor > this.flockProgress) {
          this._advanceFlockProgress(wallFloor - this.flockProgress);
        }

        if (this.elapsedWallSec >= this.nextAutoPeckAt && this.elapsedWallSec - this.lastTouchWallSec > 3.2) {
          this.nextAutoPeckAt = this.elapsedWallSec + 4.8;
          // Scout sparrow knocks real crumbs off the bench bread roll onto the sunlit ground!
          this.tossCrumbs(355 + Math.random() * 240, 480 + Math.random() * 190, 4, true);
          this.audio.playChirp(1.05, 0.045);
        }
      } else {
        this.bigFlockTime += dt;
        // Release staggered swooping waves of the 105-sparrow flock!
        while (this.pendingArrivals.length > 0 && this.bigFlockTime >= this.pendingArrivals[0].delay) {
          const item = this.pendingArrivals.shift();
          this.sparrows.push(this._createSparrow(item.opts));
        }

        // Lively ambient park sparrow chatter once the big flock is here
        if (Math.random() < dt * 2.8) {
          this.audio.playChirp(0.84 + Math.random() * 0.34, 0.032);
        }
      }

      this._updateCrumbs(dt);
      this._updateSparrows(dt);
    }

    _updateCrumbs(dt) {
      for (let i = this.crumbs.length - 1; i >= 0; i--) {
        const c = this.crumbs[i];
        c.age += dt;
        if (c.z > 0 || c.vz > 0) {
          c.vz -= 680 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.z += c.vz * dt;
          c.rot += 5 * dt;
          if (c.z <= 0) {
            c.z = 0;
            if (c.bounces < 1 && Math.abs(c.vz) > 45) {
              c.vz = Math.abs(c.vz) * 0.28;
              c.vx *= 0.35;
              c.vy *= 0.35;
              c.bounces++;
            } else {
              c.vz = 0;
              c.vx = 0;
              c.vy = 0;
            }
          }
        }
        // Clean up very old uneaten crumbs smoothly
        if (c.age > 32) {
          this.crumbs.splice(i, 1);
        }
      }
    }

    _updateSparrows(dt) {
      const birds = this.sparrows;
      const crumbs = this.crumbs;

      for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        b.flapPhase += dt * 26;
        if (b.puffTimer > 0) b.puffTimer -= dt;
        if (b.hopCooldown > 0) b.hopCooldown -= dt;

        if (b.state === 'swoop') {
          // Real descending glide + braking wing-flap onto landing spot!
          const dx = b.targetX - b.x;
          const dy = b.targetY - b.y;
          const dist = Math.hypot(dx, dy);
          const speed = Math.min(480, Math.max(120, dist * 3.1));
          if (dist > 4) {
            b.x += (dx / dist) * speed * dt;
            b.y += (dy / dist) * speed * dt;
            b.facing = dx >= 0 ? 1 : -1;
          }
          b.z = Math.max(0, b.z - (190 + b.z * 1.45) * dt);
          if (b.z <= 1 && dist < 18) {
            b.z = 0;
            b.x = b.targetX;
            b.y = b.targetY;
            b.state = 'idle';
            b.timer = 0.25 + Math.random() * 0.8;
            if (Math.random() < 0.22) {
              this.audio.playChirp(b.pitch, 0.032);
            }
          }
          continue;
        }

        if (b.state === 'flutter') {
          // Playful startled short hop-flutter arc right back onto the park path
          b.vz -= 520 * dt;
          b.x = clamp(b.x + b.vx * dt, 55, STAGE_W - 55);
          b.y = clamp(b.y + b.vy * dt, 195, 765);
          b.z += b.vz * dt;
          b.vx *= Math.pow(0.45, dt);
          b.vy *= Math.pow(0.45, dt);
          if (b.z <= 0) {
            b.z = 0;
            b.vz = 0;
            b.vx = 0;
            b.vy = 0;
            b.state = 'idle';
            b.timer = 0.35 + Math.random() * 0.7;
          }
          continue;
        }

        if (b.state === 'hop') {
          // Authentic two-footed bouncy sparrow hop!
          b.vz -= 560 * dt;
          b.x = clamp(b.x + b.vx * dt, 48, STAGE_W - 48);
          b.y = clamp(b.y + b.vy * dt, 184, 780);
          b.z += b.vz * dt;
          if (b.z <= 0) {
            b.z = 0;
            b.vz = 0;
            b.vx = 0;
            b.vy = 0;
            b.state = 'idle';
            b.hopCooldown = 0.14 + Math.random() * 0.26;
            b.timer = 0.15 + Math.random() * 0.45;
          }
          continue;
        }

        if (b.state === 'peck') {
          b.timer -= dt;
          if (b.timer <= 0) {
            b.peckCount--;
            if (b.peckCount > 0) {
              b.timer = 0.14;
            } else {
              b.state = 'idle';
              b.puffTimer = Math.random() < 0.35 ? 1.4 : 0;
              b.timer = 0.3 + Math.random() * 0.9;
            }
          }
          continue;
        }

        // --- IDLE / SEEKING CRUMBS ---
        // Bench-perched & curb-perched sparrows mostly watch adorably, occasionally hopping down if crumbs are close!
        if (b.benchPerch || b.curbPerch) {
          b.timer -= dt;
          if (b.timer <= 0) {
            b.timer = 0.9 + Math.random() * 2.2;
            // Turn head to watch the active pointer or nearest crumb
            const lookX = this.pointer.active ? this.pointer.x : (crumbs.length ? crumbs[crumbs.length - 1].x : 600);
            b.facing = lookX >= b.x ? 1 : -1;
            if (Math.random() < 0.25) b.puffTimer = 1.6;
          }
          continue;
        }

        // Look for nearest landed breadcrumb!
        let bestCrumb = null;
        let bestCrumbIdx = -1;
        let bestDist = this.bigFlockTriggered ? 520 : 680;
        for (let c = 0; c < crumbs.length; c++) {
          const cr = crumbs[c];
          if (cr.z > 8) continue;
          const d = Math.hypot(cr.x - b.x, cr.y - b.y);
          if (d < bestDist) {
            bestDist = d;
            bestCrumb = cr;
            bestCrumbIdx = c;
          }
        }

        if (bestCrumb) {
          b.facing = bestCrumb.x >= b.x ? 1 : -1;
          if (bestDist < 26) {
            // Eat the crumb with quick realistic pecking!
            crumbs.splice(bestCrumbIdx, 1);
            this.crumbsEaten++;
            b.state = 'peck';
            b.peckCount = 2;
            b.timer = 0.16;
            if (Math.random() < 0.26) {
              this.audio.playChirp(b.pitch, 0.04);
            }
            this._advanceFlockProgress(0.012);
          } else if (b.hopCooldown <= 0) {
            // Bouncy two-footed hop toward the breadcrumb!
            const dx = bestCrumb.x - b.x;
            const dy = bestCrumb.y - b.y;
            const len = Math.hypot(dx, dy) + 1;
            const hopSpd = 125 + Math.random() * 75;
            b.vx = (dx / len) * hopSpd + (Math.random() - 0.5) * 30;
            b.vy = (dy / len) * hopSpd + (Math.random() - 0.5) * 24;
            b.vz = 92 + Math.random() * 34;
            b.state = 'hop';
          }
        } else {
          // Gentle curious wandering / head-turning / puffing when no crumbs nearby
          b.timer -= dt;
          if (b.timer <= 0) {
            b.timer = 0.7 + Math.random() * 2.1;
            const roll = Math.random();
            if (roll < 0.42 && b.hopCooldown <= 0) {
              // Casual little sparrow hop around the sunlit path
              const ang = Math.random() * Math.PI * 2;
              let nx = b.x + Math.cos(ang) * 70;
              let ny = b.y + Math.sin(ang) * 45;
              // Gently stay inside sunlit path bounds & away from bread bag
              if (ny < 215) ny = 240;
              if (ny > 710) ny = 680;
              if (nx < 85) nx = 140;
              if (nx > STAGE_W - 85) nx = STAGE_W - 140;
              const dx = nx - b.x;
              const dy = ny - b.y;
              const len = Math.hypot(dx, dy) + 1;
              b.vx = (dx / len) * 95;
              b.vy = (dy / len) * 75;
              b.vz = 84 + Math.random() * 24;
              b.facing = b.vx >= 0 ? 1 : -1;
              b.state = 'hop';
            } else if (roll < 0.72) {
              // Curious head turn toward bread bag or finger
              const lookX = this.pointer.active ? this.pointer.x : 220;
              b.facing = lookX >= b.x ? 1 : -1;
            } else {
              // Cozy "ふくらすずめ" puff-up!
              b.puffTimer = 1.6 + Math.random() * 1.4;
              if (Math.random() < 0.14) this.audio.playChirp(b.pitch, 0.032);
            }
          }
        }
      }

      // Soft gentle spacing among grounded sparrows so 105 birds form a rich organic crowd (not stacked on 1 pixel!)
      if (birds.length > 2) {
        for (let i = 0; i < birds.length; i++) {
          const a = birds[i];
          if (a.state === 'swoop' || a.benchPerch || a.curbPerch) continue;
          const minSep = 30 * depthScale(a.y);
          for (let j = i + 1; j < birds.length; j++) {
            const b = birds[j];
            if (b.state === 'swoop' || b.benchPerch || b.curbPerch) continue;
            const dx = b.x - a.x;
            const dy = (b.y - a.y) * 1.55; // perspective elliptical footprint
            const d2 = dx * dx + dy * dy;
            if (d2 > 0.1 && d2 < minSep * minSep) {
              const d = Math.sqrt(d2);
              const push = (minSep - d) * 0.18;
              const nx = dx / d;
              const ny = (dy / d) / 1.55;
              a.x = clamp(a.x - nx * push, 48, STAGE_W - 48);
              a.y = clamp(a.y - ny * push, 200, 748);
              b.x = clamp(b.x + nx * push, 48, STAGE_W - 48);
              b.y = clamp(b.y + ny * push, 200, 748);
            }
          }
        }
      }
    }

    // ==================== DEPTH-SORTED RENDERING ====================

    drawCrumbs(ctx) {
      for (let i = 0; i < this.crumbs.length; i++) {
        const c = this.crumbs[i];
        const s = depthScale(c.y);
        const r = c.r * (0.75 + s * 0.4);

        // Soft crumb contact shadow on sunlit gravel
        const shScale = clamp(1 - c.z / 260, 0.35, 1);
        ctx.fillStyle = `rgba(68, 52, 34, ${0.28 * shScale})`;
        ctx.beginPath();
        ctx.ellipse(c.x - 1, c.y + 1.5, r * 1.1 * shScale, r * 0.55 * shScale, 0, 0, Math.PI * 2);
        ctx.fill();

        // Real irregular breadcrumb piece
        ctx.save();
        ctx.translate(c.x, c.y - c.z);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.crust ? '#c9883e' : '#f7ebcf';
        ctx.beginPath();
        ctx.moveTo(-r, -r * 0.4);
        ctx.lineTo(r * 0.4, -r * 0.9);
        ctx.lineTo(r * 1.05, r * 0.25);
        ctx.lineTo(-r * 0.2, r * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Draw all ground & flying sparrows sorted back-to-front by Y!
    // Bench-perched sparrows are returned separately so they draw cleanly ON TOP of the wooden bench.
    drawGroundSparrows(ctx) {
      const groundBirds = [];
      for (let i = 0; i < this.sparrows.length; i++) {
        const b = this.sparrows[i];
        if (!b.benchPerch) groundBirds.push(b);
      }
      groundBirds.sort((a, b) => a.y - b.y);
      this._drawBirdList(ctx, groundBirds);
    }

    drawBenchSparrows(ctx) {
      const benchBirds = [];
      for (let i = 0; i < this.sparrows.length; i++) {
        const b = this.sparrows[i];
        if (b.benchPerch) benchBirds.push(b);
      }
      benchBirds.sort((a, b) => a.y - b.y);
      this._drawBirdList(ctx, benchBirds);
    }

    _drawBirdList(ctx, list) {
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const sc = depthScale(b.y) * b.sizeJitter;

        // 1. Realistic soft ground shadow (shrinks & softens as bird hops or swoops high!)
        const alt = clamp(b.z, 0, 420);
        const shScale = clamp(1 - alt / 520, 0.32, 1.0);
        const shAlpha = clamp(0.3 - alt / 1600, 0.08, 0.3);
        ctx.fillStyle = `rgba(54, 42, 28, ${shAlpha})`;
        ctx.beginPath();
        ctx.ellipse(
          b.x - 3 - alt * 0.08,
          b.y + 2,
          24 * sc * shScale,
          9.5 * sc * shScale,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        // 2. Choose authentic sparrow pose
        let pose = 'idle';
        let tilt = 0;
        if (b.state === 'swoop' || b.state === 'flutter') {
          pose = Math.sin(b.flapPhase) > 0 ? 'fly_up' : 'fly_down';
          tilt = b.state === 'swoop' ? 0.16 : -0.14;
        } else if (b.state === 'hop') {
          pose = 'hop';
        } else if (b.state === 'peck') {
          pose = 'peck';
        } else if (b.puffTimer > 0) {
          pose = 'puff';
        }

        this.atlas.draw(ctx, b.variant, pose, b.x, b.y, b.z, sc, b.facing, tilt);
      }
    }
  }

  window.SparrowFlockWorld = SparrowFlockWorld;
})();
