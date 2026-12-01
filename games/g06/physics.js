(function () {
  'use strict';

  const { Textures } = window.EngawaGame;

  class EngawaPhysics {
    constructor(scene, audio) {
      this.scene = scene;
      this.audio = audio;

      this.elapsed = 0; // Wall-clock seconds since page start (strictly real-time!)
      this.simTime = 0; // Smooth animation clock
      this.charge = 0; // 0.0 -> 1.0
      this.transformed = false;
      this.transformCount = 0;
      this.transformAtSec = null;
      this.timeInTransformed = 0;
      this.transformFlash = 0;
      this.lastUserInteraction = -10;
      this.hasUserInteracted = false;

      // Ambient dry breeze (doubles as natural automatic failsafe!)
      this.windStrength = 0.08;
      this.sweaterImpulse = 0;
      this.sweaterVel = 0;

      // Cat state
      this.catPuff = 0;
      this.catHappyTimer = 0;
      this.catPawTimer = 0;
      this.lookTargetX = 480;
      this.lookTargetY = 640;

      // Red rubber balloon (2.5D: x, y on floor plane, z altitude above floor)
      this.balloon = {
        x: 472,
        y: 724,
        z: 54,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 52,
        ry: 62,
        tilt: 0.14,
        squash: 0,
        squashVel: 0,
        grabbed: false,
        pointerId: null
      };

      // Verlet cotton string attached to bottom knot of balloon
      this.stringNodes = [];
      for (let i = 0; i < 12; i++) {
        this.stringNodes.push({
          x: this.balloon.x - i * 8,
          y: this.balloon.y + 38 + i * 7,
          oldX: this.balloon.x - i * 8,
          oldY: this.balloon.y + 38 + i * 7
        });
      }

      // Active pointers (supports multi-touch on iPad Pro)
      this.pointers = new Map();

      // Static micro-sparks & subtle electric glints
      this.sparks = [];
      this.ripples = [];

      // 86 real lightweight everyday objects lying flat on the wooden engawa
      this.items = [];
      this._spawnInitialItems();

      // Demo nudge flag (gentle natural breeze cue at ~3.5s if untouched)
      this._didAutoCue = false;
    }

    _spawnInitialItems() {
      const rand = Textures.mulberry32(20261202);
      const items = [];

      // Soft natural origami & tissue paper colors
      const paperColors = [
        '#f7b2a6', // warm peach-coral
        '#fae39c', // buttercup yellow
        '#b8dcf0', // pale sky blue
        '#f8d4e0', // sakura pink
        '#fff9ee', // cream tissue
        '#cde3c4', // pale sage
        '#f5c79e'  // apricot
      ];

      // Realistic autumn maple leaf palettes
      const mapleColors = [
        ['#cc3c26', '#8f1f14'],
        ['#db5c28', '#a13314'],
        ['#e6882e', '#b55418'],
        ['#eab13a', '#be781e'],
        ['#bf3324', '#7e1a12']
      ];

      const yarnColors = ['#d9896c', '#e8d7bc', '#c9a25a', '#b87664', '#9aa884'];

      // Helper to pick natural floor coordinates avoiding overlapping right on top of cat head
      const pickFloorPos = () => {
        for (let tries = 0; tries < 10; tries++) {
          const x = 115 + rand() * 1120;
          const y = 574 + rand() * 328;
          // Keep slightly clear of the center of the sleeping cat body & water bowl
          const dCat = Math.hypot(x - this.scene.catPos.x, (y - this.scene.catPos.y) * 1.35);
          const dWater = Math.hypot(x - this.scene.waterBowlPos.x, y - this.scene.waterBowlPos.y);
          if (dCat > 118 && dWater > 78) {
            return { x, y };
          }
        }
        return { x: 260 + rand() * 580, y: 610 + rand() * 260 };
      };

      // Helper to build organic hand-torn paper polygon
      const makePaperShape = (size) => {
        const verts = [];
        const n = 5 + Math.floor(rand() * 3);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.42;
          const r = size * (0.68 + rand() * 0.48);
          verts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
        }
        return verts;
      };

      // 32 torn origami & tissue paper scraps (a few right near the blanket/balloon for instant discovery!)
      for (let i = 0; i < 32; i++) {
        const nearBalloon = i < 9;
        const pos = nearBalloon
          ? { x: 350 + rand() * 290, y: 635 + rand() * 225 }
          : pickFloorPos();
        const size = 12 + rand() * 12;
        items.push({
          kind: 'paper',
          x: pos.x,
          y: pos.y,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          rot: rand() * Math.PI * 2,
          vrot: 0,
          tilt: 0, // 0 = flat on wood floor
          vtilt: 0,
          size,
          color: paperColors[Math.floor(rand() * paperColors.length)],
          verts: makePaperShape(size),
          phase: rand() * Math.PI * 2,
          hoverHeight: 165 + rand() * 365,
          orbitAng: rand() * Math.PI * 2,
          clinging: false,
          clingOffX: 0,
          clingOffY: 0,
          weight: 0.72 + rand() * 0.35
        });
      }

      // 22 dry Japanese maple leaves blown onto the engawa
      for (let i = 0; i < 22; i++) {
        const pos = pickFloorPos();
        const pal = mapleColors[Math.floor(rand() * mapleColors.length)];
        items.push({
          kind: 'maple',
          x: pos.x,
          y: pos.y,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          rot: rand() * Math.PI * 2,
          vrot: 0,
          tilt: 0,
          vtilt: 0,
          size: 16 + rand() * 11,
          c1: pal[0],
          c2: pal[1],
          phase: rand() * Math.PI * 2,
          hoverHeight: 145 + rand() * 380,
          orbitAng: rand() * Math.PI * 2,
          clinging: false,
          clingOffX: 0,
          clingOffY: 0,
          weight: 0.92 + rand() * 0.32
        });
      }

      // 18 dandelion seeds (たんぽぽの綿毛)
      for (let i = 0; i < 18; i++) {
        const nearBasket = i < 6;
        const pos = nearBasket
          ? { x: 165 + rand() * 240, y: 585 + rand() * 165 }
          : pickFloorPos();
        items.push({
          kind: 'dandelion',
          x: pos.x,
          y: pos.y,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          rot: (rand() - 0.5) * 1.4,
          vrot: 0,
          tilt: 0,
          vtilt: 0,
          size: 14 + rand() * 8,
          phase: rand() * Math.PI * 2,
          hoverHeight: 205 + rand() * 365,
          orbitAng: rand() * Math.PI * 2,
          clinging: false,
          clingOffX: 0,
          clingOffY: 0,
          weight: 0.52 + rand() * 0.25
        });
      }

      // 14 curved knitting yarn wisps
      for (let i = 0; i < 14; i++) {
        const pos = pickFloorPos();
        items.push({
          kind: 'yarn',
          x: pos.x,
          y: pos.y,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          rot: rand() * Math.PI * 2,
          vrot: 0,
          tilt: 0,
          vtilt: 0,
          size: 18 + rand() * 14,
          color: yarnColors[Math.floor(rand() * yarnColors.length)],
          curve: (rand() - 0.5) * 18,
          phase: rand() * Math.PI * 2,
          hoverHeight: 150 + rand() * 330,
          orbitAng: rand() * Math.PI * 2,
          clinging: false,
          clingOffX: 0,
          clingOffY: 0,
          weight: 0.65 + rand() * 0.3
        });
      }

      this.items = items;
    }

    _spawnBonusGardenLeaves() {
      const mapleColors = [
        ['#d43f26', '#942114'],
        ['#e36429', '#a63814'],
        ['#eb9632', '#be5e19'],
        ['#f0ba40', '#c4801e']
      ];
      // Add up to 18 extra sunlit autumn maple leaves sweeping in from the garden tree!
      if (this.items.length >= 106) return;
      for (let i = 0; i < 18; i++) {
        const pal = mapleColors[i % mapleColors.length];
        this.items.push({
          kind: 'maple',
          x: 1120 + Math.random() * 240,
          y: 590 + Math.random() * 240,
          z: 220 + Math.random() * 260,
          vx: -120 - Math.random() * 160,
          vy: (Math.random() - 0.5) * 50,
          vz: 30 + Math.random() * 75,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 4,
          tilt: Math.random() * Math.PI,
          vtilt: (Math.random() - 0.5) * 3,
          size: 17 + Math.random() * 11,
          c1: pal[0],
          c2: pal[1],
          phase: Math.random() * Math.PI * 2,
          hoverHeight: 170 + Math.random() * 370,
          orbitAng: Math.random() * Math.PI * 2,
          clinging: false,
          clingOffX: 0,
          clingOffY: 0,
          weight: 0.85 + Math.random() * 0.3
        });
      }
    }

    _addSpark(x, y, intensity) {
      if (this.sparks.length > 65) return;
      const branches = [];
      const segs = 2 + Math.floor(Math.random() * 2);
      let cx = x;
      let cy = y;
      const baseAng = Math.random() * Math.PI * 2;
      for (let i = 0; i < segs; i++) {
        const ang = baseAng + (Math.random() - 0.5) * 1.1;
        const len = (7 + Math.random() * 14) * (0.65 + intensity * 0.6);
        const nx = cx + Math.cos(ang) * len;
        const ny = cy + Math.sin(ang) * len;
        branches.push({ x0: cx, y0: cy, x1: nx, y1: ny });
        cx = nx;
        cy = ny;
      }
      this.sparks.push({
        x,
        y,
        branches,
        life: 0.14 + Math.random() * 0.14,
        maxLife: 0.28,
        intensity
      });
    }

    _addRipple(x, y, color) {
      if (this.ripples.length > 18) return;
      this.ripples.push({
        x,
        y,
        r: 12,
        maxR: 95,
        life: 0.48,
        maxLife: 0.48,
        color: color || 'rgba(255, 245, 214, 0.55)'
      });
    }

    addCharge(amount, sparkX, sparkY) {
      if (this.transformed) {
        // Already in the Big Transformation! Extra play adds gentle sparkle & boost
        if (sparkX !== undefined && Math.random() < 0.45) {
          this._addSpark(sparkX, sparkY, 0.85);
        }
        return;
      }
      this.charge = Math.min(1, this.charge + amount);
      if (sparkX !== undefined && (Math.random() < 0.35 + this.charge * 0.5)) {
        this._addSpark(sparkX, sparkY, 0.4 + this.charge * 0.6);
      }
      if (this.charge >= 1.0 && !this.transformed) {
        this.triggerBigTransformation();
      }
    }

    triggerBigTransformation() {
      if (this.transformed) return;
      this.transformed = true;
      this.transformCount += 1;
      this.transformAtSec = Number(this.elapsed.toFixed(2));
      this.timeInTransformed = 0;
      this.transformFlash = 1.0;
      this.catHappyTimer = 3.2;
      this.catPawTimer = 4.0;

      this.audio.playBigLevitation();

      // Burst of sunlit electrostatic micro-sparks across the engawa
      for (let i = 0; i < 24; i++) {
        this._addSpark(
          160 + Math.random() * 1020,
          520 + Math.random() * 340,
          1.0
        );
      }
      this._addRipple(this.balloon.x, this.balloon.y - this.balloon.z, 'rgba(255, 246, 205, 0.85)');

      // Release clinging pieces gracefully or let a joyful crown orbit the balloon,
      // and launch EVERY SINGLE grounded piece off the floorboards into the sunlit air!
      let clingingBudget = 7;
      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        if (it.clinging && clingingBudget > 0) {
          clingingBudget--;
          continue;
        }
        it.clinging = false;
        const speedUp = (195 + Math.random() * 210) / it.weight;
        it.vz = Math.max(it.vz, speedUp);
        it.vx += (Math.random() - 0.5) * 140;
        it.vy += (Math.random() - 0.5) * 65;
        it.vrot = (Math.random() - 0.5) * 6.5;
        it.vtilt = (Math.random() - 0.5) * 5.0;
      }

      // Launch balloon buoyantly up into high sunlit mid-air if not held
      if (!this.balloon.grabbed) {
        this.balloon.vz = 275;
        this.balloon.vx += (620 - this.balloon.x) * 0.45;
        this.balloon.squashVel = -4.5;
      }

      // Draw in an extra wave of sunlit autumn maple leaves from the garden tree
      this._spawnBonusGardenLeaves();
    }

    groundToWater() {
      if (!this.transformed || this.timeInTransformed < 10) return;
      this.transformed = false;
      this.charge = 0;
      this.timeInTransformed = 0;
      this.audio.playWaterGround();
      this._addRipple(this.scene.waterBowlPos.x, this.scene.waterBowlPos.y - 4, 'rgba(180, 232, 248, 0.85)');

      // Everything flutters softly back down like autumn snow
      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        it.clinging = false;
        it.vz = Math.min(it.vz, 15);
      }
    }

    isPointInWool(x, y) {
      const r = this.scene.woolRect;
      return x >= r.x - 28 && x <= r.x + r.w + 32 && y >= r.y - 28 && y <= r.y + r.h + 28;
    }

    isPointOnCat(x, y) {
      const c = this.scene.catPos;
      return Math.hypot(x - c.x, y - (c.y - this.catPuff * 25)) < 135 + this.catPuff * 30;
    }

    isPointOnBalloon(x, y) {
      const b = this.balloon;
      const bx = b.x;
      const by = b.y - b.z;
      return Math.hypot(x - bx, y - by) < 128; // Huge kid-friendly grab radius!
    }

    isPointOnBasket(x, y) {
      const b = this.scene.basketPos;
      return Math.hypot(x - b.x, y - b.y) < 105;
    }

    isPointOnSweater(x, y) {
      const s = this.scene.sweaterAnchor;
      return Math.hypot(x - s.x, y - (s.y + 100)) < 115;
    }

    isPointOnWaterBowl(x, y) {
      const w = this.scene.waterBowlPos;
      return Math.hypot(x - w.x, y - w.y) < 72;
    }

    // Unified Pointer/Touch handlers (design coordinates 1366 x 960)
    onPointerDown(id, x, y) {
      this.audio.unlock();
      this.lastUserInteraction = this.elapsed;
      this.hasUserInteracted = true;
      this.lookTargetX = x;
      this.lookTargetY = y;

      const grabbedBalloon = this.isPointOnBalloon(x, y);
      this.pointers.set(id, {
        x,
        y,
        startX: x,
        startY: y,
        prevX: x,
        prevY: y,
        moved: 0,
        grabbedBalloon
      });

      if (grabbedBalloon && !this.balloon.grabbed) {
        this.balloon.grabbed = true;
        this.balloon.pointerId = id;
        this.balloon.squashVel = -3.8;
        this.audio.playBalloonBoing(1.0);
        this.addCharge(0.045, x, y);
      }

      // Immediate gratifying tap response anywhere!
      this._handleTapPulse(x, y);
    }

    onPointerMove(id, x, y) {
      const p = this.pointers.get(id);
      if (!p) return;

      const dx = x - p.x;
      const dy = y - p.y;
      const dist = Math.hypot(dx, dy);
      p.prevX = p.x;
      p.prevY = p.y;
      p.x = x;
      p.y = y;
      p.moved += dist;

      this.lastUserInteraction = this.elapsed;
      this.hasUserInteracted = true;
      this.lookTargetX = x;
      this.lookTargetY = y;

      if (dist < 0.5) return;
      const speedNorm = Math.min(1, dist / 28);

      // Dragging the balloon
      if (this.balloon.grabbed && this.balloon.pointerId === id) {
        const targetX = Math.max(85, Math.min(this.scene.W - 85, x));
        const desiredScreenY = Math.max(125, Math.min(this.scene.H - 65, y));
        // Map screenY cleanly into floor y and altitude z
        if (desiredScreenY >= 615) {
          this.balloon.y += (desiredScreenY + 42 - this.balloon.y) * 0.45;
          this.balloon.z += (46 - this.balloon.z) * 0.4;
        } else {
          this.balloon.y += (670 - this.balloon.y) * 0.25;
          this.balloon.z += (this.balloon.y - desiredScreenY - this.balloon.z) * 0.45;
        }
        this.balloon.x += (targetX - this.balloon.x) * 0.52;
        this.balloon.vx = dx * 8;
        this.balloon.vy = dy * 4;

        // Rubbing balloon on wool blanket, sweater, cat, or dry wood builds static!
        const onWool = this.isPointInWool(x, y);
        const onCat = this.isPointOnCat(x, y);
        const onSweater = this.isPointOnSweater(x, y);

        if (onWool || onCat || onSweater) {
          // Tuned so 4-6 joyful rubs back & forth (~10-20s of play) build up cleanly to 100%!
          const gain = (onWool ? 0.0017 : 0.0015) * Math.min(24, dist);
          this.addCharge(gain, x, y);
          this.audio.playWoolRub(speedNorm);
          if (Math.random() < 0.25 + this.charge * 0.35) {
            this.audio.playCrackle(0.4 + this.charge * 0.6);
          }
          if (onCat) {
            this.catHappyTimer = 1.6;
            this.audio.playCatPurr();
          }
          if (onSweater) {
            this.sweaterVel += dx * 0.0022;
          }
        } else {
          this.addCharge(0.00055 * Math.min(18, dist), x, y);
        }

        // Optional real-world grounding if dragged deliberately to water bowl after 10s
        if (this.transformed && this.timeInTransformed > 10 && this.isPointOnWaterBowl(x, y)) {
          this.groundToWater();
        }
      } else {
        // Dragging directly with finger (no need to grab the balloon!)
        const onWool = this.isPointInWool(x, y);
        const onCat = this.isPointOnCat(x, y);
        const onSweater = this.isPointOnSweater(x, y);

        if (onWool) {
          this.addCharge(0.0014 * Math.min(22, dist), x, y);
          this.audio.playWoolRub(speedNorm);
          if (Math.random() < 0.2 + this.charge * 0.3) {
            this.audio.playCrackle(0.35 + this.charge * 0.55);
          }
          // Gently pull balloon along toward wool strokes so child sees balloon + wool synergy!
          if (!this.balloon.grabbed && !this.transformed) {
            this.balloon.vx += (x - this.balloon.x) * 0.45;
            this.balloon.vy += (y - this.balloon.y) * 0.45;
          }
        } else if (onCat) {
          this.addCharge(0.0014 * Math.min(22, dist), x, y);
          this.catHappyTimer = 1.8;
          this.catPawTimer = 1.4;
          this.audio.playCatPurr();
        } else if (onSweater) {
          this.sweaterVel += dx * 0.0026;
          this.addCharge(0.0012 * Math.min(22, dist), x, y);
          this.audio.playWoolRub(speedNorm);
        } else {
          this.addCharge(0.00045 * Math.min(18, dist));
        }

        // Finger acts as a gentle breeze / electrostatic wand on nearby paper & leaves!
        const reach = this.transformed ? 225 : 135;
        for (let i = 0; i < this.items.length; i++) {
          const it = this.items[i];
          const sx = it.x;
          const sy = it.y - it.z;
          const d = Math.hypot(sx - x, sy - y);
          if (d < reach) {
            const f = (1 - d / reach);
            it.vx += dx * (this.transformed ? 6.5 : 3.2) * f;
            it.vz += Math.max(15, Math.abs(dy) * 4 + dist * 2.2) * f / it.weight;
            it.vrot += (dx * 0.06) * f;
            it.vtilt += (Math.random() - 0.5) * 3 * f;
          }
        }
        if (dist > 8 && Math.random() < 0.22) {
          this.audio.playPaperRustle(speedNorm);
        }
      }
    }

    onPointerUp(id) {
      const p = this.pointers.get(id);
      if (p) {
        if (this.balloon.grabbed && this.balloon.pointerId === id) {
          this.balloon.grabbed = false;
          this.balloon.pointerId = null;
        }
        this.pointers.delete(id);
      }
    }

    _handleTapPulse(x, y) {
      this._addRipple(x, y);

      if (this.transformed && this.timeInTransformed > 10 && this.isPointOnWaterBowl(x, y)) {
        this.groundToWater();
        return;
      }

      if (this.isPointOnCat(x, y)) {
        this.catHappyTimer = 2.2;
        this.catPawTimer = 2.0;
        this.audio.playCatPurr();
        if (Math.random() < 0.45) this.audio.playCatChirp();
        this.addCharge(0.075, x, y);
      } else if (this.isPointOnSweater(x, y)) {
        this.sweaterVel += (Math.random() > 0.5 ? 1 : -1) * 0.16;
        this.audio.playWoolRub(0.75);
        this.audio.playCrackle(0.55);
        this.addCharge(0.075, x, y);
      } else if (this.isPointOnBasket(x, y)) {
        this.audio.playPaperRustle(0.8);
        this.addCharge(0.07, x, y);
        // Puff nearby dandelion seeds upward from the basket!
        for (let i = 0; i < this.items.length; i++) {
          const it = this.items[i];
          if (Math.hypot(it.x - x, it.y - y) < 220) {
            it.vz += 110 + Math.random() * 90;
            it.vx += 35 + Math.random() * 80;
            it.vrot += (Math.random() - 0.5) * 5;
          }
        }
      } else if (this.isPointInWool(x, y)) {
        this.audio.playWoolRub(0.7);
        this.audio.playCrackle(0.5);
        this.addCharge(0.085, x, y);
        // Hop balloon slightly on the wool!
        if (!this.balloon.grabbed) {
          this.balloon.vz = Math.max(this.balloon.vz, 120);
          this.balloon.vx += (x - this.balloon.x) * 0.9;
          this.balloon.squashVel = -3.2;
        }
      } else if (this.isPointOnBalloon(x, y)) {
        if (!this.balloon.grabbed) {
          this.balloon.vz = 155;
          this.balloon.squashVel = -4.2;
        }
        this.audio.playBalloonBoing(1.05);
        this.audio.playCrackle(0.55);
        this.addCharge(0.08, x, y);
      } else {
        // Tapping anywhere on the engawa puffs nearby leaves/paper scraps up!
        this.audio.playPaperRustle(0.6);
        this.audio.playCrackle(0.35 + this.charge * 0.45);
        this.addCharge(0.065, x, y);
      }

      // Puff nearby scraps/leaves/dandelion fluff gently into the air
      const radius = this.transformed ? 280 : 185;
      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        const sx = it.x;
        const sy = it.y - it.z;
        const d = Math.hypot(sx - x, sy - y);
        if (d < radius) {
          const strength = 1 - d / radius;
          const ang = Math.atan2(sy - y, sx - x);
          it.vx += Math.cos(ang) * (75 + strength * 120);
          it.vz += (85 + strength * 140) / it.weight;
          it.vrot += (Math.random() - 0.5) * 6;
          it.vtilt += (Math.random() - 0.5) * 5;
        }
      }
    }

    update(dt, wallDt) {
      const realDt = wallDt !== undefined ? wallDt : dt;
      this.elapsed += realDt;
      this.simTime += dt;
      if (this.transformed) {
        this.timeInTransformed += realDt;
      }

      // Decay brief timers
      if (this.transformFlash > 0) this.transformFlash = Math.max(0, this.transformFlash - realDt * 1.15);
      if (this.catHappyTimer > 0) this.catHappyTimer = Math.max(0, this.catHappyTimer - realDt);
      if (this.catPawTimer > 0) this.catPawTimer = Math.max(0, this.catPawTimer - realDt);

      // Smoothly animate cat puffiness (0 at calm rest -> subtle bristle -> 1.0 giant puffball!)
      const targetPuff = this.transformed
        ? 1.0
        : Math.max(0, (this.charge - 0.35) * 0.42);
      this.catPuff += (targetPuff - this.catPuff) * Math.min(1, realDt * 3.4);

      // Sweater spring physics
      this.sweaterVel += -this.sweaterImpulse * 14 * dt;
      this.sweaterVel *= Math.pow(0.2, dt);
      this.sweaterImpulse += this.sweaterVel * dt * 60 * 0.016;

      // Natural dry autumn breeze + Automatic Failsafe (strictly wall-clock accurate!)
      this._updateAutumnBreezeFailsafe(dt, realDt);

      // Update ambient soundscape
      this.audio.updateAmbience(this.windStrength, this.charge, this.transformed);

      // Update balloon + Verlet cotton string
      this._updateBalloon(dt);

      // Update all 86-104 lightweight real objects
      this._updateItems(dt);

      // Update micro-sparks & tap ripples
      this._updateEffects(dt);
    }

    _updateAutumnBreezeFailsafe(dt, realDt) {
      const idleFor = this.elapsed - this.lastUserInteraction;

      // Gentle zero-text visual invitation at ~3.5s if untouched: a tiny draft nudges balloon onto wool
      if (!this._didAutoCue && !this.hasUserInteracted && this.elapsed > 3.5) {
        this._didAutoCue = true;
        this.balloon.vx = -65;
        this.balloon.vz = 45;
        this.audio.playPaperRustle(0.35);
      }

      // Dry autumn breeze gently swells over 4s..42s wall-clock time if not yet transformed
      if (!this.transformed) {
        const breezeRamp = Math.max(0, Math.min(1, (this.elapsed - 4) / 36));
        const gustWave = 0.5 + 0.5 * Math.sin(this.elapsed * 0.95);
        this.windStrength = 0.1 + breezeRamp * (0.45 + gustWave * 0.35);

        // Passive dry-wind static accumulation (wall-clock based: 0 touches -> hits 1.0 at ~40-44s!)
        if (this.elapsed >= 4.0) {
          const passiveRate = (0.02 + breezeRamp * 0.018) * (idleFor > 5 ? 1.05 : 0.62);
          this.charge = Math.min(1.0, this.charge + passiveRate * realDt);

          // Physically rub the balloon gently across the wool blanket in the breeze when untouched!
          if (!this.balloon.grabbed && idleFor > 3.0) {
            const woolCenterX = this.scene.woolRect.x + this.scene.woolRect.w * 0.58;
            const woolCenterY = this.scene.woolRect.y + this.scene.woolRect.h * 0.48;
            const oscX = woolCenterX + Math.sin(this.elapsed * 2.1) * 76;
            const oscY = woolCenterY + Math.cos(this.elapsed * 1.5) * 28;
            this.balloon.vx += (oscX - this.balloon.x) * 2.2 * dt;
            this.balloon.vy += (oscY - this.balloon.y) * 2.2 * dt;

            if (Math.random() < (0.6 + breezeRamp * 2.2) * realDt) {
              this._addSpark(
                this.balloon.x + (Math.random() - 0.5) * 44,
                this.balloon.y - this.balloon.z + 24,
                0.35 + this.charge * 0.55
              );
              this.audio.playCrackle(0.3 + this.charge * 0.45);
            }
          }

          if (this.charge >= 1.0) {
            this.triggerBigTransformation();
          }
        }
      } else {
        this.windStrength = 0.22 + Math.sin(this.elapsed * 0.7) * 0.08;
        if (Math.random() < 2.2 * realDt) {
          this._addSpark(
            180 + Math.random() * 1020,
            180 + Math.random() * 520,
            0.7
          );
        }
      }
    }

    _updateBalloon(dt) {
      const b = this.balloon;

      // Elastic squash & stretch spring
      b.squashVel += -b.squash * 120 * dt;
      b.squashVel *= Math.pow(0.04, dt);
      b.squash += b.squashVel * dt;

      if (!b.grabbed) {
        if (this.transformed) {
          // Buoyant mid-air electrostatic float!
          const targetZ = 295 + Math.sin(this.elapsed * 1.35) * 34;
          const targetX = 635 + Math.sin(this.elapsed * 0.55) * 145;
          const targetY = 675 + Math.cos(this.elapsed * 0.7) * 35;
          b.vx += (targetX - b.x) * 1.3 * dt;
          b.vy += (targetY - b.y) * 1.3 * dt;
          b.vz += (targetZ - b.z) * 3.4 * dt;
          b.vx *= Math.pow(0.28, dt);
          b.vy *= Math.pow(0.28, dt);
          b.vz *= Math.pow(0.22, dt);
        } else {
          // Realistic light air-filled balloon settling on the wooden engawa
          const gravity = 320;
          b.vz -= gravity * dt;
          b.vx *= Math.pow(0.25, dt);
          b.vy *= Math.pow(0.25, dt);
          b.vz *= Math.pow(0.65, dt);
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;

        // Soft floor bounce
        const minZ = 48;
        if (b.z < minZ) {
          b.z = minZ;
          if (b.vz < -50) {
            b.vz = -b.vz * 0.42;
            b.squashVel = 3.2;
          } else {
            b.vz = 0;
          }
        }
        // Keep balloon comfortably inside the visible engawa
        b.x = Math.max(95, Math.min(this.scene.W - 95, b.x));
        b.y = Math.max(585, Math.min(this.scene.H - 65, b.y));
        b.z = Math.min(480, b.z);
      }

      // Gentle tilt responding to velocity
      const targetTilt = Math.max(-0.42, Math.min(0.42, b.vx * 0.0018));
      b.tilt += (targetTilt - b.tilt) * Math.min(1, dt * 8);

      // Update Verlet cotton string from balloon knot downward
      const knotX = b.x - Math.sin(b.tilt) * (b.ry + 6);
      const knotY = b.y - b.z + Math.cos(b.tilt) * (b.ry + 6);
      const segLen = 17;
      const nodes = this.stringNodes;
      nodes[0].x = knotX;
      nodes[0].y = knotY;

      for (let i = 1; i < nodes.length; i++) {
        const n = nodes[i];
        const vx = (n.x - n.oldX) * 0.92;
        const vy = (n.y - n.oldY) * 0.92;
        n.oldX = n.x;
        n.oldY = n.y;
        // Under high static, string floats playfully & curves slightly; at rest, rests on planks
        const stringGrav = this.transformed ? 0.16 : 0.42;
        const breezeX = Math.sin(this.elapsed * 2.2 + i * 0.5) * (0.18 + this.windStrength * 0.45);
        n.x += vx + breezeX;
        n.y += vy + stringGrav;
        // Rest softly on the wooden engawa surface
        const floorCapY = Math.min(this.scene.H - 28, b.y + 42 + i * 3);
        if (n.y > floorCapY) {
          n.y = floorCapY;
        }
      }

      // Distance constraints
      for (let iter = 0; iter < 5; iter++) {
        nodes[0].x = knotX;
        nodes[0].y = knotY;
        for (let i = 1; i < nodes.length; i++) {
          const prev = nodes[i - 1];
          const cur = nodes[i];
          const dx = cur.x - prev.x;
          const dy = cur.y - prev.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const diff = (d - segLen) / d;
          if (i === 1) {
            cur.x -= dx * diff;
            cur.y -= dy * diff;
          } else {
            prev.x += dx * diff * 0.45;
            prev.y += dy * diff * 0.45;
            cur.x -= dx * diff * 0.55;
            cur.y -= dy * diff * 0.55;
          }
        }
      }
    }

    _updateItems(dt) {
      const b = this.balloon;
      const bx = b.x;
      const by = b.y - b.z;
      const charge = this.charge;
      const transformed = this.transformed;

      // Count currently clinging pieces so balloon looks naturally adorned, not clumped
      let clingingCount = 0;
      for (let i = 0; i < this.items.length; i++) {
        if (this.items[i].clinging) clingingCount++;
      }
      const maxCling = transformed ? 9 : Math.floor(charge * 12);

      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];

        if (it.clinging) {
          // Orbit gently on the surface of the statically charged red balloon!
          const ang = it.orbitAng + this.elapsed * (transformed ? 0.55 : 0.15);
          const rx = b.rx * 0.88;
          const ry = b.ry * 0.88;
          const tx = bx + Math.cos(ang) * rx;
          const tyScreen = by + Math.sin(ang) * ry;
          it.x += (tx - it.x) * Math.min(1, dt * 14);
          it.y += (b.y - it.y) * Math.min(1, dt * 10);
          it.z += (it.y - tyScreen - it.z) * Math.min(1, dt * 14);
          it.rot += dt * 0.5;
          it.tilt = 0.35;
          // Detach if balloon is shaken hard or charge is zero
          if (charge < 0.05 && !transformed) {
            it.clinging = false;
          }
          continue;
        }

        const sx = it.x;
        const sy = it.y - it.z;

        if (transformed) {
          // BIG TRANSFORMATION PHYSICS: Buoyant, shimmering full-engawa electrostatic levitation!
          const targetZ =
            it.hoverHeight +
            Math.sin(this.elapsed * (1.25 + (i % 5) * 0.18) + it.phase) * 58;
          const liftForce = (targetZ - it.z) * 2.2;
          it.vz += liftForce * dt;

          // Gentle sunlit swirling convection across the entire engawa
          const swirlX = Math.sin(this.elapsed * 0.65 + it.phase + it.y * 0.005) * 44;
          const swirlY = Math.cos(this.elapsed * 0.55 + it.phase * 1.3) * 18;
          it.vx += swirlX * dt;
          it.vy += swirlY * dt;

          // Active finger attraction/swirl!
          this.pointers.forEach((p) => {
            const dx = p.x - sx;
            const dy = p.y - sy;
            const d = Math.hypot(dx, dy);
            if (d < 290 && d > 18) {
              const pull = (1 - d / 290) * 240;
              it.vx += (dx / d) * pull * dt;
              it.vz -= (dy / d) * pull * dt;
            }
          });

          // Soft air damping
          it.vx *= Math.pow(0.32, dt);
          it.vy *= Math.pow(0.32, dt);
          it.vz *= Math.pow(0.28, dt);

          it.x += it.vx * dt;
          it.y += it.vy * dt;
          it.z += it.vz * dt;

          // Keep floating cloud beautifully framed inside the sunlit engawa airspace
          if (it.x < 65) { it.x = 65; it.vx = Math.abs(it.vx) * 0.6 + 20; }
          if (it.x > this.scene.W - 65) { it.x = this.scene.W - 65; it.vx = -Math.abs(it.vx) * 0.6 - 20; }
          if (it.y < 575) { it.y = 575; it.vy = Math.abs(it.vy) * 0.5; }
          if (it.y > 905) { it.y = 905; it.vy = -Math.abs(it.vy) * 0.5; }
          if (it.z < 55) { it.z = 55; it.vz = Math.abs(it.vz) * 0.5 + 35; }
          if (it.z > 580) { it.z = 580; it.vz = -Math.abs(it.vz) * 0.5; }

          // Realistic 3D gentle paper/leaf tumbling in sunlight
          it.vrot += (Math.sin(this.elapsed * 1.4 + it.phase) * 0.8 - it.vrot) * dt * 1.5;
          it.vtilt += (Math.cos(this.elapsed * 1.8 + it.phase) * 1.2 - it.vtilt) * dt * 1.5;
          it.rot += it.vrot * dt;
          it.tilt += it.vtilt * dt;
        } else {
          // BEFORE STATE: Grounded on the cedar engawa floorboards!
          // Electrostatic attraction ONLY right near the charged balloon,
          // plus exciting edge-quiver anticipation when charge > 0.6!
          const dBalloon = Math.hypot(sx - bx, sy - by);
          const attractRadius = 95 + charge * 155;

          if (charge > 0.08 && dBalloon < attractRadius) {
            const norm = 1 - dBalloon / attractRadius;
            const pull = (160 + charge * 460) * norm * norm / it.weight;
            const dx = bx - sx;
            const dy = by - sy;
            const len = Math.max(12, dBalloon);
            it.vx += (dx / len) * pull * dt;
            it.vz += Math.max(45, (-dy / len) * pull + 140 * norm) * dt;
            it.vrot += (Math.random() - 0.5) * 4 * norm * dt;
            it.vtilt += 2.2 * norm * dt;

            // Stick onto the charged balloon when pulled close!
            if (dBalloon < 64 && clingingCount < maxCling && Math.random() < 0.16) {
              it.clinging = true;
              it.orbitAng = Math.atan2(sy - by, sx - bx);
              clingingCount++;
              this.audio.playPaperRustle(0.35);
              continue;
            }
          }

          // Anticipation quiver when charge approaches 100% (real static standing scraps on edge!)
          if (charge > 0.58 && it.z < 12) {
            const eagerness = (charge - 0.58) / 0.42;
            const quiver = Math.sin(this.elapsed * 16 + it.phase * 5) * eagerness;
            it.tilt = eagerness * 0.9 + quiver * 0.25;
            if (Math.random() < eagerness * 0.9 * dt) {
              it.vz += (38 + eagerness * 68) / it.weight;
              it.vrot += (Math.random() - 0.5) * 3;
            }
          }

          // Realistic light paper gravity & air drag back to the wooden engawa
          const grav = (210 * it.weight);
          it.vz -= grav * dt;

          // Fluttering horizontal sway while falling through air
          if (it.z > 2) {
            it.vx += Math.sin(this.elapsed * 4.5 + it.phase) * 32 * dt;
            it.rot += it.vrot * dt;
            it.tilt += it.vtilt * dt;
          } else {
            // Flat & still on wooden floorboards!
            it.vx *= Math.pow(0.03, dt);
            it.vy *= Math.pow(0.03, dt);
            it.vrot *= Math.pow(0.04, dt);
            if (charge <= 0.58) {
              it.tilt *= Math.pow(0.06, dt);
            }
          }

          it.vx *= Math.pow(0.28, dt);
          it.vy *= Math.pow(0.28, dt);
          it.vz *= Math.pow(0.45, dt);

          it.x += it.vx * dt;
          it.y += it.vy * dt;
          it.z += it.vz * dt;

          if (it.z < 0) {
            it.z = 0;
            it.vz = 0;
          }
          it.x = Math.max(75, Math.min(this.scene.W - 75, it.x));
          it.y = Math.max(568, Math.min(912, it.y));
        }
      }
    }

    _updateEffects(dt) {
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        this.sparks[i].life -= dt;
        if (this.sparks[i].life <= 0) this.sparks.splice(i, 1);
      }
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.life -= dt;
        const progress = 1 - r.life / r.maxLife;
        r.r = 12 + progress * (r.maxR - 12);
        if (r.life <= 0) this.ripples.splice(i, 1);
      }
    }

    // Layer 2: Soft airborne floor shadows (drawn BEFORE cat/props so high shadows fall cleanly on wood floor!)
    drawFloorShadows(ctx) {
      ctx.save();
      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        const h = it.z;
        if (h <= 10) continue; // Grounded items draw crisp contact shadows right beneath themselves in Layer 4
        const shX = it.x - h * 0.16 + 3;
        const shY = Math.min(this.scene.H - 12, it.y + 4 + h * 0.03);
        // High-altitude shadows diffuse softly & stay subtle
        const alpha = Math.max(0.035, 0.15 - h * 0.00026);
        const rx = it.size * (0.78 + h * 0.0005);
        const ry = it.size * (0.36 + h * 0.00025);

        ctx.fillStyle = `rgba(56, 33, 14, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(shX, shY, rx, ry, it.rot * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Layer 4: Balloon shadow, grounded contact shadows, all items, cotton string, balloon & sparks
    drawInteractiveLayer(ctx) {
      // 1. Crisp grounded contact shadows (for items resting on wood OR wool blanket)
      ctx.save();
      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        if (it.z > 10) continue;
        const h = it.z;
        const alpha = 0.22 - h * 0.01;
        ctx.fillStyle = `rgba(54, 31, 14, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(it.x + 2, it.y + 3, it.size * 0.78, it.size * 0.36, it.rot * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 2. Soft shadow of balloon on floor/blanket
      this._drawBalloonShadow(ctx);

      // 3. Draw items sorted cleanly around the balloon
      const sorted = this.items.slice().sort((a, b) => (a.y - a.z * 0.1) - (b.y - b.z * 0.1));
      const balloonScreenY = this.balloon.y - this.balloon.z;

      for (let i = 0; i < sorted.length; i++) {
        const it = sorted[i];
        if (it.y - it.z <= balloonScreenY && !it.clinging) {
          this._drawItem(ctx, it);
        }
      }

      // 4. Balloon cotton string & translucent red rubber balloon
      this._drawBalloonAndString(ctx);

      // 5. Foreground items & items clinging to the front of the balloon
      for (let i = 0; i < sorted.length; i++) {
        const it = sorted[i];
        if (it.y - it.z > balloonScreenY || it.clinging) {
          this._drawItem(ctx, it);
        }
      }

      // 6. Subtle tap ripples & realistic delicate static micro-sparks
      this._drawEffects(ctx);
    }

    _drawBalloonShadow(ctx) {
      const b = this.balloon;
      const shX = b.x - b.z * 0.18 + 8;
      const shY = Math.min(this.scene.H - 16, b.y + 12);
      const alpha = Math.max(0.055, 0.26 - b.z * 0.00055);
      const rx = b.rx * (0.92 + b.z * 0.0007);
      const ry = b.rx * (0.42 + b.z * 0.00035);

      ctx.save();
      ctx.fillStyle = `rgba(52, 28, 12, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(shX, shY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawItem(ctx, it) {
      const sx = it.x;
      const sy = it.y - it.z;
      const cosTilt = Math.cos(it.tilt);
      const scaleY = Math.max(0.24, Math.abs(cosTilt));
      const inSun = sx > 380 && sy > 120;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(it.rot);
      ctx.scale(1, scaleY);

      if (it.kind === 'paper') {
        Textures.drawPaperScrap(ctx, it.verts, it.color, inSun && it.z > 20 ? 0.85 : 0.25);
      } else if (it.kind === 'maple') {
        Textures.drawMapleLeaf(ctx, it.size, it.c1, it.c2, 'rgba(84, 28, 12, 0.36)');
      } else if (it.kind === 'dandelion') {
        Textures.drawDandelionSeed(ctx, it.size, inSun || it.z > 30);
      } else if (it.kind === 'yarn') {
        ctx.strokeStyle = it.color;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-it.size * 0.7, 0);
        ctx.quadraticCurveTo(0, it.curve, it.size * 0.7, 0);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 248, 236, 0.32)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawBalloonAndString(ctx) {
      const b = this.balloon;
      const bx = b.x;
      const by = b.y - b.z;

      // 1. Soft cotton string (Verlet nodes)
      ctx.save();
      ctx.strokeStyle = '#efe5d4';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < this.stringNodes.length; i++) {
        const n = this.stringNodes[i];
        if (i === 0) ctx.moveTo(n.x, n.y);
        else ctx.lineTo(n.x, n.y);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(110, 82, 54, 0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // 2. Translucent glossy cherry-red rubber balloon
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(b.tilt);
      const sx = 1 + b.squash * 0.14;
      const sy = 1 - b.squash * 0.14;
      ctx.scale(sx, sy);

      const rx = b.rx;
      const ry = b.ry;

      // Subtle electrostatic shimmer halo when charged!
      if (this.charge > 0.2 || this.transformed) {
        const aura = this.transformed ? 0.42 : (this.charge - 0.2) * 0.45;
        const halo = ctx.createRadialGradient(0, 0, rx * 0.75, 0, 0, rx * 1.55);
        halo.addColorStop(0, `rgba(255, 244, 214, ${aura})`);
        halo.addColorStop(0.6, `rgba(204, 232, 255, ${aura * 0.45})`);
        halo.addColorStop(1, 'rgba(255, 244, 214, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, rx * 1.55, 0, Math.PI * 2);
        ctx.fill();
      }

      // Realistic pear-shaped latex balloon body
      ctx.beginPath();
      ctx.moveTo(0, -ry);
      ctx.bezierCurveTo(rx * 1.06, -ry, rx * 1.12, ry * 0.18, rx * 0.16, ry * 0.96);
      ctx.lineTo(0, ry * 1.02);
      ctx.lineTo(-rx * 0.16, ry * 0.96);
      ctx.bezierCurveTo(-rx * 1.12, ry * 0.18, -rx * 1.06, -ry, 0, -ry);
      ctx.closePath();

      // Translucent sunlit cherry-red rubber shading (subsurface glow on sunlit side)
      const grad = ctx.createRadialGradient(rx * 0.28, -ry * 0.28, 6, -rx * 0.1, ry * 0.1, ry * 1.32);
      grad.addColorStop(0, 'rgba(255, 138, 114, 0.94)');
      grad.addColorStop(0.32, 'rgba(232, 68, 56, 0.92)');
      grad.addColorStop(0.76, 'rgba(186, 36, 34, 0.94)');
      grad.addColorStop(1, 'rgba(136, 22, 24, 0.95)');
      ctx.fillStyle = grad;
      ctx.fill();

      // Warm backlit bottom-right rim glow (sun passing through real rubber)
      ctx.strokeStyle = 'rgba(255, 188, 152, 0.48)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Crisp curved window-reflection specular highlight
      ctx.fillStyle = 'rgba(255, 252, 246, 0.62)';
      ctx.beginPath();
      ctx.ellipse(rx * 0.34, -ry * 0.36, rx * 0.16, ry * 0.28, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 252, 246, 0.42)';
      ctx.beginPath();
      ctx.arc(rx * 0.44, -ry * 0.04, rx * 0.06, 0, Math.PI * 2);
      ctx.fill();

      // Tied rubber neck knot at bottom
      ctx.fillStyle = '#b42524';
      ctx.beginPath();
      ctx.moveTo(-5, ry * 0.98);
      ctx.lineTo(5, ry * 0.98);
      ctx.lineTo(9, ry * 1.13);
      ctx.lineTo(-9, ry * 1.13);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    _drawEffects(ctx) {
      ctx.save();
      // Gentle tap air ripples
      for (let i = 0; i < this.ripples.length; i++) {
        const r = this.ripples[i];
        const a = Math.max(0, r.life / r.maxLife);
        ctx.strokeStyle = r.color.replace(/[\d.]+\)$/, `${(a * 0.45).toFixed(3)})`);
        ctx.lineWidth = 2.2 * a;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Crisp delicate real-life dry static micro-sparks (brief blue-white & pale gold)
      for (let i = 0; i < this.sparks.length; i++) {
        const sp = this.sparks[i];
        const a = Math.max(0, sp.life / sp.maxLife);
        ctx.strokeStyle = `rgba(220, 244, 255, ${a * 0.92})`;
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        for (let j = 0; j < sp.branches.length; j++) {
          const br = sp.branches[j];
          ctx.beginPath();
          ctx.moveTo(br.x0, br.y0);
          ctx.lineTo(br.x1, br.y1);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(255, 252, 232, ${a * 0.95})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.6 * a + 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    getSnapshot() {
      let airborneCount = 0;
      let avgHeight = 0;
      for (let i = 0; i < this.items.length; i++) {
        if (this.items[i].z > 40) airborneCount++;
        avgHeight += this.items[i].z;
      }
      avgHeight = this.items.length ? avgHeight / this.items.length : 0;
      return {
        elapsed: Number(this.elapsed.toFixed(2)),
        charge: Number(this.charge.toFixed(3)),
        transformed: this.transformed,
        transformCount: this.transformCount,
        transformAtSec: this.transformAtSec,
        timeInTransformed: Number(this.timeInTransformed.toFixed(2)),
        catPuff: Number(this.catPuff.toFixed(3)),
        totalItems: this.items.length,
        airborneCount,
        avgHeight: Number(avgHeight.toFixed(1)),
        balloonZ: Number(this.balloon.z.toFixed(1))
      };
    }
  }

  window.EngawaGame = window.EngawaGame || {};
  window.EngawaGame.EngawaPhysics = EngawaPhysics;
})();
