// Realistic electrostatic physics simulation and living-room entities
(function () {
  const STAGE_W = 1200;
  const STAGE_H = 840;

  const ORIGAMI_COLORS = [
    { front: '#f29b9b', back: '#fbf7f2' }, // coral pink
    { front: '#f7d97e', back: '#fcf9f0' }, // butter yellow
    { front: '#9ed4b8', back: '#f7fbf8' }, // soft mint
    { front: '#9bc7ec', back: '#f6fafe' }, // sky blue
    { front: '#d7b5e8', back: '#faf7fc' }, // soft lavender
    { front: '#f5b88a', back: '#fdf8f3' }  // warm peach
  ];

  // Regions with wool fabric where rubbing builds strong static electricity
  function isWoolSurface(x, y) {
    // Plush wool rug
    if (x >= 145 && x <= 1055 && y >= 556 && y <= 822) return 1.0;
    // Knitted wool throw blanket on sofa
    if (x >= 270 && x <= 472 && y >= 335 && y <= 532) return 1.25;
    // Linen sofa cushions
    if (x >= 258 && x <= 730 && y >= 310 && y <= 520) return 0.72;
    return 0;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  class StaticLivingWorld {
    constructor(sound) {
      this.sound = sound;
      this.reset();
    }

    reset() {
      this.time = 0;
      this.startWallMs = performance.now();
      this.elapsedWallSec = 0;
      this.roomCharge = 0;       // 0.0 -> 1.0 triggers the ONE big change
      this.superStatic = false;
      this.climaxTime = 0;       // seconds elapsed since climax triggered
      this.climaxTriggeredAt = null;
      this.climaxTriggeredWallSec = null;
      this.playerHasTouched = false;
      this.interactionCount = 0;
      this.nextClimaxTissueAt = 0;
      this.climaxTissuesSpawned = 0;

      // Active pointer drag/rub state
      this.pointer = {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        grabbedBalloon: null,
        rubbingWool: false,
        charge: 0
      };

      this._initBalloons();
      this._initCurtains();
      this._initCat();
      this._initCan();
      this._initOrigami();
      this._initTissues();
      this._initDandelions();
      this._initWoolFibers();
      this._initWoolTufts();
      this.sparks = [];
      this.rubRipples = [];
    }

    _initBalloons() {
      const specs = [
        {
          id: 'red',
          x: 382,
          y: 668,
          rx: 43,
          ry: 51,
          floorY: 706,
          base: '#e55c54',
          light: '#ff9c92',
          deep: '#b2322d',
          glow: 'rgba(255, 160, 145, 0.35)',
          pitch: 1.0,
          autoRock: true // gently rocked by afternoon draft on wool rug (auto-insurance!)
        },
        {
          id: 'yellow',
          x: 246,
          y: 626,
          rx: 39,
          ry: 47,
          floorY: 666,
          base: '#efc048',
          light: '#ffea9d',
          deep: '#bd8a1e',
          glow: 'rgba(255, 224, 128, 0.35)',
          pitch: 1.14,
          autoRock: false
        },
        {
          id: 'blue',
          x: 492,
          y: 726,
          rx: 41,
          ry: 49,
          floorY: 758,
          base: '#68b0e2',
          light: '#b8e2ff',
          deep: '#387bb0',
          glow: 'rgba(150, 212, 255, 0.35)',
          pitch: 0.92,
          autoRock: false
        }
      ];

      this.balloons = specs.map((s, idx) => {
        const nodes = [];
        for (let i = 0; i < 8; i++) {
          nodes.push({ x: s.x - i * 4, y: s.y + s.ry + i * 11, ox: s.x - i * 4, oy: s.y + s.ry + i * 11 });
        }
        return {
          ...s,
          vx: 0,
          vy: 0,
          angle: (idx - 1) * 0.12,
          vAngle: 0,
          charge: 0,
          squash: 0,
          squashVel: 0,
          hoverTargetX: 310 + idx * 285,
          hoverTargetY: 225 + (idx % 2) * 85,
          hoverPhase: idx * 2.1,
          stringNodes: nodes
        };
      });
    }

    _initCurtains() {
      const makeCurtain = (side, topX, innerX) => {
        const pts = [];
        const segs = 11;
        const topY = 46;
        const botY = 472;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          pts.push({
            x: innerX,
            y: topY + t * (botY - topY),
            restX: innerX,
            vx: 0
          });
        }
        return { side, topX, innerX, topY, botY, pts };
      };
      this.curtains = [
        makeCurtain('left', 742, 838),
        makeCurtain('right', 1148, 1054)
      ];
    }

    _initCat() {
      this.cat = {
        x: 594,
        y: 432,
        puff: 0,          // 0 = sleek sleeping fur, 1 = hilarious dandelion fluffball!
        targetPuff: 0,
        blinkTimer: 2.5,
        eyesOpen: 0,      // 0 = peacefully sleeping, 1 = wide curious eyes
        purrGlow: 0,
        earTwitch: 0,
        pawLift: 0,
        tailPhase: 0,
        lookX: 450,
        lookY: 500
      };
    }

    _initCan() {
      this.can = {
        x: 896,
        y: 592,
        vx: 0,
        rot: 0,
        minX: 744,
        maxX: 930,
        radius: 17,
        width: 46
      };
    }

    _initOrigami() {
      this.origami = [];
      // 52 colorful paper scraps neatly clustered on the coffee table + 14 on the rug
      for (let i = 0; i < 66; i++) {
        const onTable = i < 52;
        const col = ORIGAMI_COLORS[i % ORIGAMI_COLORS.length];
        const shape = i % 3; // 0: square, 1: triangle, 2: strip
        const homeX = onTable
          ? 734 + Math.random() * 116
          : 280 + Math.random() * 520;
        const homeY = onTable
          ? 584 + Math.random() * 42
          : 616 + Math.random() * 155;
        this.origami.push({
          x: homeX,
          y: homeY,
          homeX,
          homeY,
          restY: homeY,
          vx: 0,
          vy: 0,
          size: 8 + Math.random() * 9,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 1.4,
          flip: Math.random() * Math.PI * 2,
          vFlip: 1.5 + Math.random() * 2.5,
          phase: Math.random() * Math.PI * 2,
          color: col,
          shape,
          onTable,
          lifted: false
        });
      }
    }

    _initTissues() {
      // Top tissue peeking out of the tissue box slot (x=676, y=568)
      this.boxTissueLift = 0;
      this.tissues = [];
    }

    spawnTissue(fromClimax = false) {
      if (this.tissues.length >= 18) return;
      const startX = 676 + (Math.random() - 0.5) * 14;
      const startY = 564;
      this.tissues.push({
        x: startX,
        y: startY,
        vx: (Math.random() - 0.5) * 75 - (fromClimax ? 35 : 10),
        vy: fromClimax ? (-135 - Math.random() * 85) : (-85 - Math.random() * 45),
        w: 44 + Math.random() * 14,
        h: 34 + Math.random() * 10,
        angle: (Math.random() - 0.5) * 0.5,
        phase: Math.random() * Math.PI * 2,
        flutterSpeed: 2.3 + Math.random() * 1.4,
        age: 0
      });
      this.sound.playPaperRustle(fromClimax ? 0.75 : 0.45);
    }

    _initDandelions() {
      // 5 real dandelion heads perched on top of the 5 green stems in the glass vase
      const headCoords = [
        [951, 500, 17],
        [967, 480, 19],
        [987, 486, 18],
        [1001, 506, 16],
        [977, 512, 16]
      ];
      this.dandelionHeads = headCoords.map(([x, y, r]) => ({
        x,
        y,
        r,
        fullness: 1.0, // 1.0 = full round white puff, reduces as seeds detach
        swayPhase: Math.random() * Math.PI * 2
      }));
      this.dandelionSeeds = [];
    }

    releaseDandelionSeeds(count = 4, fromClimax = false) {
      if (this.dandelionSeeds.length >= 52) return;
      for (let i = 0; i < count; i++) {
        if (this.dandelionSeeds.length >= 52) break;
        const head = this.dandelionHeads[Math.floor(Math.random() * this.dandelionHeads.length)];
        head.fullness = Math.max(0.22, head.fullness - 0.045);
        const a = Math.random() * Math.PI * 2;
        const dist = Math.random() * head.r * 0.7;
        this.dandelionSeeds.push({
          x: head.x + Math.cos(a) * dist,
          y: head.y + Math.sin(a) * dist,
          vx: -40 - Math.random() * 90 + (Math.random() - 0.5) * 40,
          vy: -45 - Math.random() * (fromClimax ? 115 : 55),
          angle: (Math.random() - 0.5) * 0.6,
          phase: Math.random() * Math.PI * 2,
          scale: 0.8 + Math.random() * 0.4
        });
      }
      if (!fromClimax) this.sound.playPuff();
    }

    _initWoolFibers() {
      // Responsive wool strands along the rug & knitted blanket that physically stand up toward charge!
      this.woolFibers = [];
      for (let i = 0; i < 115; i++) {
        const x = 165 + Math.random() * 870;
        const y = 576 + Math.random() * 224;
        this.woolFibers.push({
          x,
          y,
          len: 7 + Math.random() * 6,
          baseAngle: -Math.PI * 0.5 + (Math.random() - 0.5) * 0.65,
          angle: -Math.PI * 0.5,
          stand: 0,
          color: Math.random() > 0.35 ? 'rgba(248, 240, 226, 0.78)' : 'rgba(208, 174, 152, 0.58)'
        });
      }
      // Blanket fibers on sofa
      for (let i = 0; i < 36; i++) {
        const x = 286 + Math.random() * 165;
        const y = 352 + Math.random() * 158;
        this.woolFibers.push({
          x,
          y,
          len: 7 + Math.random() * 5,
          baseAngle: -Math.PI * 0.5 + (Math.random() - 0.5) * 0.8,
          angle: -Math.PI * 0.5,
          stand: 0,
          color: 'rgba(252, 244, 228, 0.82)'
        });
      }
    }

    _initWoolTufts() {
      // Soft cream/blush wool fluffs resting on the rug & blanket that lift up during the big change
      this.woolTufts = [];
      for (let i = 0; i < 24; i++) {
        const onBlanket = i < 7;
        const homeX = onBlanket ? (300 + Math.random() * 145) : (185 + Math.random() * 780);
        const homeY = onBlanket ? (380 + Math.random() * 120) : (600 + Math.random() * 190);
        this.woolTufts.push({
          x: homeX,
          y: homeY,
          homeX,
          homeY,
          vx: 0,
          vy: 0,
          r: 4.5 + Math.random() * 4.5,
          phase: Math.random() * Math.PI * 2,
          tint: i % 3 === 0 ? 'rgba(240, 214, 198, 0.88)' : 'rgba(252, 246, 236, 0.9)'
        });
      }
    }

    addSpark(x, y, size = 14) {
      if (this.sparks.length > 36) return;
      const pts = [{ x, y }];
      let cx = x;
      let cy = y;
      const angle = Math.random() * Math.PI * 2;
      const steps = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < steps; i++) {
        const a = angle + (Math.random() - 0.5) * 1.2;
        const d = size * (0.35 + Math.random() * 0.55);
        cx += Math.cos(a) * d;
        cy += Math.sin(a) * d;
        pts.push({ x: cx, y: cy });
      }
      this.sparks.push({ pts, life: 0.12 + Math.random() * 0.1, maxLife: 0.22 });
    }

    addRubRipple(x, y, strength = 0.6) {
      if (this.rubRipples.length > 16) return;
      this.rubRipples.push({ x, y, r: 8, maxR: 48 + strength * 42, life: 0.45, maxLife: 0.45 });
    }

    addCharge(amount, sourceBalloon = null, sparkX = null, sparkY = null) {
      if (sourceBalloon) {
        sourceBalloon.charge = clamp(sourceBalloon.charge + amount * 1.45, 0, 1.25);
      }
      if (!this.superStatic) {
        this.roomCharge = clamp(this.roomCharge + amount, 0, 1.0);
        if (this.roomCharge >= 1.0) {
          this.triggerSuperStatic();
        }
      }
      if (sparkX !== null && Math.random() < 0.48) {
        this.addSpark(sparkX, sparkY, 12 + this.roomCharge * 12);
      }
    }

    triggerSuperStatic() {
      if (this.superStatic) return;
      this.superStatic = true;
      this.roomCharge = 1.0;
      this.climaxTime = 0;
      this.climaxTriggeredAt = this.time;
      this.climaxTriggeredWallSec = (performance.now() - this.startWallMs) / 1000;
      this.nextClimaxTissueAt = 0.08;
      this.climaxTissuesSpawned = 0;

      this.sound.playClimaxCascade();

      // Give all balloons strong charge + buoyant lift impulse
      this.balloons.forEach((b, i) => {
        b.charge = 1.25;
        b.vy -= 145 + i * 22;
        b.vx += (i - 1) * 45;
        b.squash = -0.14;
        for (let k = 0; k < 4; k++) {
          this.addSpark(b.x + (Math.random() - 0.5) * 70, b.y + (Math.random() - 0.5) * 70, 22);
        }
      });

      // Ripple crisp static sparks along the wool rug
      for (let s = 0; s < 10; s++) {
        this.addSpark(220 + s * 80 + (Math.random() - 0.5) * 40, 620 + Math.random() * 140, 20);
      }

      // Immediate lift-off impulse for all origami scraps!
      this.origami.forEach((p) => {
        p.lifted = true;
        p.vy = -120 - Math.random() * 190;
        p.vx = (Math.random() - 0.5) * 140 - 30;
        p.vRot = (Math.random() - 0.5) * 5.5;
      });

      // Immediate lift-off for soft wool tufts!
      this.woolTufts.forEach((t) => {
        t.vy = -85 - Math.random() * 120;
        t.vx = (Math.random() - 0.5) * 70;
      });

      // Burst dandelion heads gently into dozens of floating parachute seeds!
      this.releaseDandelionSeeds(34, true);

      // Push the aluminum can into a brisk roll toward the floating balloons!
      this.can.vx = -220;
      this.sound.playCanRoll(0.9);
    }

    // --- Pointer interaction handlers (generous hitboxes, zero precision required!) ---

    onPointerDown(x, y) {
      this.playerHasTouched = true;
      this.interactionCount++;
      this.pointer.active = true;
      this.pointer.x = x;
      this.pointer.y = y;
      this.pointer.vx = 0;
      this.pointer.vy = 0;
      this.pointer.grabbedBalloon = null;
      this.pointer.rubbingWool = false;
      this.pointer.charge = 0.55;

      // 1. Check balloons first with super-generous hit radius (1.6x visual size)
      let bestBalloon = null;
      let bestDist = Infinity;
      for (let i = 0; i < this.balloons.length; i++) {
        const b = this.balloons[i];
        const dx = x - b.x;
        const dy = y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < Math.max(b.rx, b.ry) * 1.65 && d < bestDist) {
          bestDist = d;
          bestBalloon = b;
        }
      }
      if (bestBalloon) {
        this.pointer.grabbedBalloon = bestBalloon;
        bestBalloon.squash = 0.14;
        this.sound.playBalloonTap(bestBalloon.pitch);
        this.addCharge(0.045, bestBalloon, bestBalloon.x, bestBalloon.y + bestBalloon.ry * 0.6);
        this.addRubRipple(x, y, 0.7);
        return;
      }

      // 2. Tap tissue box -> pull out a fluttering white tissue!
      if (x >= 612 && x <= 736 && y >= 522 && y <= 624) {
        this.spawnTissue(false);
        this.addCharge(0.03, null, 676, 562);
        return;
      }

      // 3. Tap dandelion vase / flower heads -> puff out floating dandelion seeds!
      if (x >= 926 && x <= 1034 && y >= 452 && y <= 618) {
        this.releaseDandelionSeeds(5, false);
        this.addCharge(0.03, null, 976, 496);
        return;
      }

      // 4. Tap aluminum can -> roll it playfully across the table!
      if (Math.hypot(x - this.can.x, y - this.can.y) < 48) {
        this.can.vx += (x < this.can.x ? 165 : -165);
        this.sound.playCanRoll(0.8);
        this.addCharge(0.025, null, this.can.x, this.can.y);
        return;
      }

      // 5. Tap/pet the tabby cat -> purr, ear twitch, fur fluffs up!
      if (Math.hypot(x - this.cat.x, y - this.cat.y) < 92) {
        this.cat.purrGlow = 1.0;
        this.cat.earTwitch = 1.0;
        this.cat.eyesOpen = Math.min(1, this.cat.eyesOpen + 0.6);
        this.sound.playCatPurr();
        this.addCharge(0.05, null, x, y);
        this.addRubRipple(x, y, 0.6);
        this.pointer.rubbingWool = true;
        return;
      }

      // 6. Tap origami pile on table -> joyful paper flutter!
      if (x >= 716 && x <= 930 && y >= 570 && y <= 645) {
        this.origami.forEach((p) => {
          if (Math.hypot(p.x - x, p.y - y) < 95) {
            p.vy -= 70 + Math.random() * 80;
            p.vx += (Math.random() - 0.5) * 90;
            p.lifted = true;
          }
        });
        this.sound.playPaperRustle(0.65);
        this.addCharge(0.03, null, x, y);
        return;
      }

      // 7. Tap sheer curtains -> gentle ripple!
      if (x >= 735 && x <= 1155 && y >= 45 && y <= 480) {
        this.curtains.forEach((c) => {
          c.pts.forEach((pt, idx) => {
            if (idx > 0) pt.vx += (x < pt.x ? 55 : -55) * (idx / c.pts.length);
          });
        });
        this.sound.playPaperRustle(0.35);
        this.addCharge(0.025, null, x, y);
        return;
      }

      // 8. Tap/press on wool rug or knitted blanket -> rub wool + invite nearest balloon!
      if (isWoolSurface(x, y) > 0) {
        this.pointer.rubbingWool = true;
        this.addRubRipple(x, y, 0.65);
        this.sound.playRub(0.5);
        this.addCharge(0.038, null, x, y);
      }

      // Gently bounce/nudge the nearest balloon toward wherever she tapped!
      const nearest = this._nearestBalloon(x, y);
      if (nearest) {
        const dx = x - nearest.x;
        const dy = y - nearest.y;
        const d = Math.hypot(dx, dy) + 1;
        nearest.vx += (dx / d) * 140;
        nearest.vy += (dy / d) * 110 - 95;
        nearest.squash = -0.12;
        this.sound.playBalloonTap(nearest.pitch);
        this.addCharge(0.035, nearest, nearest.x, nearest.y);
      }
    }

    onPointerMove(x, y) {
      if (!this.pointer.active) return;
      const dx = x - this.pointer.x;
      const dy = y - this.pointer.y;
      const dist = Math.hypot(dx, dy);
      this.pointer.vx = dx * 28;
      this.pointer.vy = dy * 28;
      this.pointer.x = x;
      this.pointer.y = y;

      if (dist < 1.5) return;

      const wool = isWoolSurface(x, y);
      const nearCat = Math.hypot(x - this.cat.x, y - this.cat.y) < 88;

      if (this.pointer.grabbedBalloon) {
        const b = this.pointer.grabbedBalloon;
        const bWool = Math.max(wool, isWoolSurface(b.x, b.y + b.ry * 0.7));
        if (bWool > 0 || nearCat) {
          // Rubbing balloon on wool rug, knitted blanket, sofa, or cat!
          const chargeGain = dist * 0.00032 * (nearCat ? 1.35 : bWool);
          this.addCharge(chargeGain, b, b.x + (Math.random() - 0.5) * 32, b.y + b.ry * 0.65);
          this.sound.playRub(clamp(dist / 24, 0.25, 1.0));
          if (Math.random() < 0.24) {
            this.sound.playCrackle(clamp(b.charge, 0.2, 1.0));
          }
          if (Math.random() < 0.22) {
            this.addRubRipple(b.x, b.y + b.ry * 0.5, clamp(dist / 22, 0.3, 1));
          }
          if (nearCat) {
            this.cat.purrGlow = 1.0;
            this.sound.playCatPurr();
          }
        } else {
          // Moving balloon through dry air still adds a tiny bit of gentle charge
          this.addCharge(dist * 0.00009, b);
        }
      } else if (wool > 0 || nearCat) {
        // Direct finger rubbing on wool rug, blanket, or petting the cat!
        this.pointer.rubbingWool = true;
        this.pointer.charge = clamp(this.pointer.charge + dist * 0.004, 0.5, 1.2);
        const nearest = this._nearestBalloon(x, y);
        const chargeGain = dist * 0.00028 * (nearCat ? 1.3 : wool);
        this.addCharge(chargeGain, nearest, x, y);
        this.sound.playRub(clamp(dist / 24, 0.2, 0.9));
        if (Math.random() < 0.16) {
          this.sound.playCrackle(0.45 + this.roomCharge * 0.4);
          this.addRubRipple(x, y, 0.55);
        }
        if (nearCat) {
          this.cat.purrGlow = 1.0;
          this.sound.playCatPurr();
        }
        // Pull nearest balloon softly over toward the rubbing hand
        if (nearest) {
          nearest.vx += (x - nearest.x) * 0.45;
          nearest.vy += (y - nearest.y) * 0.25;
        }
      }
    }

    onPointerUp() {
      if (this.pointer.grabbedBalloon) {
        const b = this.pointer.grabbedBalloon;
        b.vx = clamp(this.pointer.vx * 0.35, -360, 360);
        b.vy = clamp(this.pointer.vy * 0.35, -340, 260);
      }
      this.pointer.active = false;
      this.pointer.grabbedBalloon = null;
      this.pointer.rubbingWool = false;
    }

    _nearestBalloon(x, y) {
      let best = null;
      let bestD = Infinity;
      for (let i = 0; i < this.balloons.length; i++) {
        const b = this.balloons[i];
        const d = Math.hypot(x - b.x, y - b.y);
        if (d < bestD) {
          bestD = d;
          best = b;
        }
      }
      return best;
    }

    getFieldSources() {
      const sources = this.balloons.map((b) => ({
        x: b.x,
        y: b.y,
        charge: this.superStatic ? Math.max(1.15, b.charge) : b.charge
      }));
      if (this.pointer.active && this.pointer.rubbingWool) {
        sources.push({ x: this.pointer.x, y: this.pointer.y, charge: this.pointer.charge });
      }
      return sources;
    }

    // --- Main Physics Step ---
    update(dt) {
      this.time += dt;
      this.elapsedWallSec = (performance.now() - this.startWallMs) / 1000;
      if (this.superStatic) {
        this.climaxTime += dt;
      }

      // 1. AUTO-INSURANCE (ほとんど触らなくても60秒以内に必ず大変化が起きる保険!)
      // Realistic physical cause: dry winter breeze from the sunny window gently rocks
      // the coral-red balloon back and forth on the plush wool rug, building static charge!
      // Wall-clock floor guarantees climax triggers by ~42 seconds even on low-FPS devices.
      if (!this.superStatic) {
        const red = this.balloons[0];
        if (this.pointer.grabbedBalloon !== red) {
          const rockForce = Math.sin(this.time * 2.35) * 42;
          red.vx += rockForce * dt;
          red.angle += Math.cos(this.time * 2.35) * 0.14 * dt;
        }
        const baseRate = 0.0238; // ~42 seconds sim-time
        const wallFloor = clamp(this.elapsedWallSec / 42.0, 0, 1.0);
        this.roomCharge = clamp(Math.max(this.roomCharge + baseRate * dt, wallFloor), 0, 1.0);
        red.charge = Math.max(red.charge, this.roomCharge * 0.92);
        this.balloons[1].charge = Math.max(this.balloons[1].charge, this.roomCharge * 0.65);
        this.balloons[2].charge = Math.max(this.balloons[2].charge, this.roomCharge * 0.72);

        // Occasional tiny micro-spark under the auto-rocking red balloon once charge > 0.35
        if (this.roomCharge > 0.35 && Math.random() < dt * (0.6 + this.roomCharge * 2.2)) {
          this.addSpark(red.x + (Math.random() - 0.5) * 40, red.y + red.ry * 0.8, 10 + this.roomCharge * 10);
        }

        if (this.roomCharge >= 1.0) {
          this.triggerSuperStatic();
        }
      } else {
        // Staggered tissue fountain eruption during the first 3.2s of the big change!
        if (this.climaxTissuesSpawned < 13 && this.climaxTime >= this.nextClimaxTissueAt) {
          this.spawnTissue(true);
          this.climaxTissuesSpawned++;
          this.nextClimaxTissueAt = this.climaxTime + 0.18 + Math.random() * 0.1;
        }
        // Gentle ambient micro-sparks in super-static mode
        if (Math.random() < dt * 2.2) {
          const b = this.balloons[Math.floor(Math.random() * this.balloons.length)];
          this.addSpark(b.x + (Math.random() - 0.5) * 85, b.y + (Math.random() - 0.5) * 85, 16);
        }
      }

      const fieldSources = this.getFieldSources();

      this._updateBalloons(dt);
      this._updateCurtains(dt, fieldSources);
      this._updateCat(dt, fieldSources);
      this._updateCan(dt, fieldSources);
      this._updateOrigami(dt, fieldSources);
      this._updateTissues(dt, fieldSources);
      this._updateDandelions(dt, fieldSources);
      this._updateWoolFibers(dt, fieldSources);
      this._updateWoolTufts(dt, fieldSources);
      this._updateSparksAndRipples(dt);
    }

    _updateBalloons(dt) {
      for (let i = 0; i < this.balloons.length; i++) {
        const b = this.balloons[i];
        const isGrabbed = this.pointer.active && this.pointer.grabbedBalloon === b;

        if (isGrabbed) {
          // Smooth responsive spring-follow to finger/pointer
          const tx = clamp(this.pointer.x, 70, STAGE_W - 70);
          const ty = clamp(this.pointer.y, 70, STAGE_H - 65);
          b.vx = (tx - b.x) * 16;
          b.vy = (ty - b.y) * 16;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.angle += (clamp(b.vx * 0.0012, -0.45, 0.45) - b.angle) * Math.min(1, dt * 10);
        } else {
          if (this.superStatic) {
            // In super-static mode, charged balloons float gracefully in mid/upper room air!
            const targetX = b.hoverTargetX + Math.sin(this.time * 0.65 + b.hoverPhase) * 85;
            const targetY = b.hoverTargetY + Math.cos(this.time * 0.85 + b.hoverPhase * 1.3) * 52;
            b.vx += (targetX - b.x) * 1.1 * dt;
            b.vy += (targetY - b.y) * 1.35 * dt;
            // Gentle balloon-balloon mutual spacing
            for (let j = 0; j < this.balloons.length; j++) {
              if (i === j) continue;
              const o = this.balloons[j];
              const dx = b.x - o.x;
              const dy = b.y - o.y;
              const d = Math.hypot(dx, dy) + 0.1;
              if (d < 155) {
                const push = (155 - d) * 3.5;
                b.vx += (dx / d) * push * dt;
                b.vy += (dy / d) * push * dt;
              }
            }
            b.vx *= Math.pow(0.24, dt);
            b.vy *= Math.pow(0.24, dt);
          } else {
            // Calm room: real air-filled latex balloon physics (slow gentle fall with high air drag)
            const gravity = 220 * (1 - b.charge * 0.38);
            b.vy += gravity * dt;
            b.vx *= Math.pow(0.28, dt);
            b.vy *= Math.pow(0.45, dt);
          }

          b.x += b.vx * dt;
          b.y += b.vy * dt;

          // Keep softly inside living room bounds
          if (b.x < 76) { b.x = 76; b.vx = Math.abs(b.vx) * 0.5; }
          if (b.x > STAGE_W - 76) { b.x = STAGE_W - 76; b.vx = -Math.abs(b.vx) * 0.5; }
          if (b.y < 76) { b.y = 76; b.vy = Math.abs(b.vy) * 0.4; }
          if (b.y > b.floorY && !this.superStatic) {
            if (b.vy > 40) {
              b.squash = clamp(b.vy * 0.0008, 0.05, 0.18);
            }
            b.y = b.floorY;
            b.vy = -Math.abs(b.vy) * 0.36;
          } else if (b.y > STAGE_H - 72) {
            b.y = STAGE_H - 72;
            b.vy = -Math.abs(b.vy) * 0.3;
          }

          // Natural gentle tilt
          const targetAngle = clamp(b.vx * 0.0014, -0.35, 0.35) + Math.sin(this.time * 1.4 + b.hoverPhase) * 0.05;
          b.angle += (targetAngle - b.angle) * Math.min(1, dt * 4);
        }

        // Elastic squash-and-stretch recovery
        b.squashVel += (-b.squash * 120 - b.squashVel * 11) * dt;
        b.squash += b.squashVel * dt;

        // Update trailing cotton string (Verlet chain)
        const knotX = b.x - Math.sin(b.angle) * (b.ry + 4);
        const knotY = b.y + Math.cos(b.angle) * (b.ry + 4);
        const nodes = b.stringNodes;
        nodes[0].x = knotX;
        nodes[0].y = knotY;
        const segLen = 11.5;
        for (let k = 1; k < nodes.length; k++) {
          const n = nodes[k];
          const vx = (n.x - n.ox) * 0.92;
          const vy = (n.y - n.oy) * 0.92;
          n.ox = n.x;
          n.oy = n.y;
          const floatLift = this.superStatic ? -35 * Math.sin(this.time * 2 + k * 0.6 + b.hoverPhase) : 0;
          n.x += vx + Math.sin(this.time * 1.8 + k * 0.7) * 6 * dt;
          n.y += vy + (this.superStatic ? 40 : 220) * dt + floatLift * dt;
          if (n.y > 798) n.y = 798;
        }
        for (let iter = 0; iter < 4; iter++) {
          nodes[0].x = knotX;
          nodes[0].y = knotY;
          for (let k = 1; k < nodes.length; k++) {
            const p0 = nodes[k - 1];
            const p1 = nodes[k];
            const dx = p1.x - p0.x;
            const dy = p1.y - p0.y;
            const d = Math.hypot(dx, dy) || 0.001;
            const diff = (d - segLen) / d;
            p1.x -= dx * diff;
            p1.y -= dy * diff;
          }
        }
      }
    }

    _updateCurtains(dt, fieldSources) {
      for (let c = 0; c < this.curtains.length; c++) {
        const cur = this.curtains[c];
        for (let i = 1; i < cur.pts.length; i++) {
          const pt = cur.pts[i];
          const weight = i / (cur.pts.length - 1);
          // Subtle afternoon window breeze
          let forceX = Math.sin(this.time * 1.7 + i * 0.45 + c) * 14 * weight - 10 * weight;

          // Electrostatic pull toward nearby charged balloons
          for (let s = 0; s < fieldSources.length; s++) {
            const src = fieldSources[s];
            if (src.charge < 0.06) continue;
            const dx = src.x - pt.x;
            const dy = src.y - pt.y;
            const d = Math.hypot(dx, dy) + 60;
            const pull = (src.charge * 18000) / (d * d);
            forceX += (dx / d) * pull * weight * 12;
          }

          // Dramatic inward billowing during superStatic!
          if (this.superStatic) {
            const ramp = Math.min(1, this.climaxTime / 1.4);
            const inwardTarget = cur.side === 'left' ? -95 : -135;
            forceX += (inwardTarget * Math.sin(weight * Math.PI * 0.82) + Math.sin(this.time * 2.8 + i * 0.5) * 26) * ramp * 5.2;
          }

          // Spring back to resting hang
          forceX += (pt.restX - pt.x) * 4.8;
          pt.vx += forceX * dt;
          pt.vx *= Math.pow(0.08, dt);
          pt.x += pt.vx * dt;
          pt.x = clamp(pt.x, pt.restX - 185, pt.restX + 90);
        }
      }
    }

    _updateCat(dt, fieldSources) {
      const cat = this.cat;
      cat.tailPhase += dt * (this.superStatic ? 2.6 : 1.15);
      cat.purrGlow = Math.max(0, cat.purrGlow - dt * 1.4);
      cat.earTwitch = Math.max(0, cat.earTwitch - dt * 3.5);

      // Compute local electrostatic field near the cat
      let nearCharge = this.roomCharge * 0.32;
      let nearestX = 450;
      let nearestY = 460;
      let minDist = Infinity;
      for (let i = 0; i < fieldSources.length; i++) {
        const s = fieldSources[i];
        const d = Math.hypot(s.x - cat.x, s.y - cat.y);
        if (d < minDist) {
          minDist = d;
          nearestX = s.x;
          nearestY = s.y;
        }
        if (d < 260) {
          nearCharge += s.charge * (1 - d / 260) * 0.45;
        }
      }

      cat.lookX += (nearestX - cat.lookX) * Math.min(1, dt * 4);
      cat.lookY += (nearestY - cat.lookY) * Math.min(1, dt * 4);

      if (this.superStatic) {
        const ramp = Math.min(1, this.climaxTime / 0.85);
        cat.targetPuff = 0.25 + ramp * 0.78;
        cat.eyesOpen += (1.0 - cat.eyesOpen) * Math.min(1, dt * 5);
        // Playful little paw swatting at floating tissues/fluff!
        cat.pawLift = 0.5 + 0.5 * Math.sin(this.time * 3.2);
      } else {
        cat.targetPuff = clamp(nearCharge, 0, 0.36);
        cat.pawLift *= Math.pow(0.05, dt);
        // Occasional sleepy slow eye peek
        cat.blinkTimer -= dt;
        if (cat.blinkTimer <= 0) {
          cat.blinkTimer = 3.5 + Math.random() * 4.5;
        }
        const wantOpen = (cat.purrGlow > 0.2 || nearCharge > 0.28 || cat.blinkTimer < 0.45) ? 0.55 : 0.0;
        cat.eyesOpen += (wantOpen - cat.eyesOpen) * Math.min(1, dt * 3.5);
      }

      cat.puff += (cat.targetPuff - cat.puff) * Math.min(1, dt * 4.2);
    }

    _updateCan(dt, fieldSources) {
      const can = this.can;
      let fx = 0;

      // Real electrostatic induction pulls the lightweight aluminum can toward charged balloons!
      for (let i = 0; i < fieldSources.length; i++) {
        const s = fieldSources[i];
        if (s.charge < 0.08) continue;
        const dx = s.x - can.x;
        const dy = s.y - can.y;
        const d = Math.hypot(dx, dy) + 35;
        if (d < (this.superStatic ? 620 : 280)) {
          const pull = (s.charge * (this.superStatic ? 36000 : 18000)) / (d * d);
          fx += (dx / d) * pull * 14;
        }
      }

      can.vx += fx * dt;
      can.vx *= Math.pow(0.18, dt);
      can.x += can.vx * dt;
      can.rot += (can.vx * dt) / can.radius;

      if (Math.abs(can.vx) > 26 && Math.random() < dt * 4) {
        this.sound.playCanRoll(clamp(Math.abs(can.vx) / 220, 0.2, 1));
      }

      if (can.x < can.minX) {
        can.x = can.minX;
        can.vx = Math.abs(can.vx) * 0.32;
      } else if (can.x > can.maxX) {
        can.x = can.maxX;
        can.vx = -Math.abs(can.vx) * 0.32;
      }
    }

    _updateOrigami(dt, fieldSources) {
      for (let i = 0; i < this.origami.length; i++) {
        const p = this.origami[i];
        let ax = 0;
        let ay = this.superStatic ? -22 : 165; // Real gravity in calm mode; electrostatic buoyancy in superStatic!

        // Pull & gentle swirl around charged balloons!
        for (let j = 0; j < fieldSources.length; j++) {
          const s = fieldSources[j];
          if (s.charge < 0.08) continue;
          const dx = s.x - p.x;
          const dy = s.y - p.y;
          const d = Math.hypot(dx, dy) + 28;
          const reach = this.superStatic ? 580 : 195;
          if (d < reach) {
            const strength = this.superStatic ? 24000 : 19500;
            const pull = (s.charge * strength) / (d * d + 900);
            ax += (dx / d) * pull * 22;
            ay += (dy / d) * pull * 22;
            // Gentle tangential swirl so papers orbit beautifully instead of collapsing to 1 pixel
            if (d < 145) {
              const swirl = (i % 2 === 0 ? 1 : -1) * (this.superStatic ? 105 : 42);
              ax += (-dy / d) * swirl;
              ay += (dx / d) * swirl;
            }
            if (d < 130 && s.charge > 0.2) p.lifted = true;
          }
        }

        if (this.superStatic) {
          // Room-wide floating air currents keeping the entire living room alive with paper!
          const targetY = 120 + ((i * 67) % 440);
          const targetX = 110 + ((i * 151) % 980);
          ax += (targetX - p.x) * 0.28 + Math.sin(this.time * 1.5 + p.phase) * 58;
          ay += (targetY - p.y) * 0.36 + Math.cos(this.time * 1.9 + p.phase) * 44;
          p.vx += ax * dt;
          p.vy += ay * dt;
          p.vx *= Math.pow(0.18, dt);
          p.vy *= Math.pow(0.18, dt);
        } else {
          // Real paper flutter when airborne
          if (p.y < p.restY - 2) {
            ax += Math.sin(this.time * 5.2 + p.phase) * 65;
            p.vx += ax * dt;
            p.vy += ay * dt;
            p.vx *= Math.pow(0.24, dt);
            p.vy *= Math.pow(0.32, dt);
          } else {
            p.vx += ax * dt;
            p.vy += ay * dt;
            p.vx *= Math.pow(0.05, dt);
            p.vy *= Math.pow(0.1, dt);
          }
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Keep inside room bounds
        p.x = clamp(p.x, 42, STAGE_W - 42);
        p.y = clamp(p.y, 38, STAGE_H - 36);

        if (!this.superStatic && p.y >= p.restY) {
          p.y = p.restY;
          p.vy = 0;
          p.lifted = false;
        } else {
          p.rot += (p.vRot + p.vx * 0.015) * dt;
          p.flip += p.vFlip * dt;
        }
      }
    }

    _updateTissues(dt, fieldSources) {
      // Top tissue peeking out of box lifts higher as static charge builds!
      const wantLift = this.superStatic ? 1.0 : clamp(this.roomCharge * 0.82, 0, 0.82);
      this.boxTissueLift += (wantLift - this.boxTissueLift) * Math.min(1, dt * 4);

      for (let i = 0; i < this.tissues.length; i++) {
        const t = this.tissues[i];
        t.age += dt;
        let ax = Math.sin(this.time * t.flutterSpeed + t.phase) * 62;
        let ay = this.superStatic ? (-18 + Math.cos(this.time * 1.4 + t.phase) * 32) : 52;

        for (let j = 0; j < fieldSources.length; j++) {
          const s = fieldSources[j];
          if (s.charge < 0.08) continue;
          const dx = s.x - t.x;
          const dy = s.y - t.y;
          const d = Math.hypot(dx, dy) + 45;
          if (d < 520) {
            const pull = (s.charge * 26000) / (d * d + 1200);
            ax += (dx / d) * pull * 16;
            ay += (dy / d) * pull * 16;
            if (d < 160) {
              ax += (-dy / d) * 65 * (i % 2 === 0 ? 1 : -1);
              ay += (dx / d) * 45 * (i % 2 === 0 ? 1 : -1);
            }
          }
        }

        if (this.superStatic) {
          // Spread floating tissues across the upper/middle living room gracefully
          const aimX = 140 + ((i * 193) % 920);
          const aimY = 95 + ((i * 89) % 340);
          ax += (aimX - t.x) * 0.32;
          ay += (aimY - t.y) * 0.42;
        }

        t.vx += ax * dt;
        t.vy += ay * dt;
        t.vx *= Math.pow(0.22, dt);
        t.vy *= Math.pow(0.24, dt);

        t.x += t.vx * dt;
        t.y += t.vy * dt;
        t.x = clamp(t.x, 55, STAGE_W - 55);
        t.y = clamp(t.y, 48, this.superStatic ? 540 : 760);

        if (!this.superStatic && t.y >= 758) {
          t.vx *= 0.6;
        }
        t.angle += (clamp(t.vx * 0.005, -0.55, 0.55) - t.angle) * Math.min(1, dt * 4);
      }
    }

    _updateDandelions(dt, fieldSources) {
      // In calm mode, a charged balloon brought very close gently detaches a single dandelion seed
      if (!this.superStatic && this.roomCharge > 0.25) {
        for (let i = 0; i < fieldSources.length; i++) {
          const s = fieldSources[i];
          if (s.charge > 0.25 && Math.hypot(s.x - 976, s.y - 495) < 190 && Math.random() < dt * 2.2) {
            this.releaseDandelionSeeds(1, false);
          }
        }
      }

      for (let i = 0; i < this.dandelionSeeds.length; i++) {
        const d = this.dandelionSeeds[i];
        let ax = Math.sin(this.time * 1.8 + d.phase) * 42 - (this.superStatic ? 8 : 6);
        let ay = this.superStatic ? Math.cos(this.time * 1.4 + d.phase) * 30 - 8 : 14;

        for (let j = 0; j < fieldSources.length; j++) {
          const s = fieldSources[j];
          if (s.charge < 0.08) continue;
          const dx = s.x - d.x;
          const dy = s.y - d.y;
          const dist = Math.hypot(dx, dy) + 38;
          if (dist < 480) {
            const pull = (s.charge * 21000) / (dist * dist + 1000);
            ax += (dx / dist) * pull * 15;
            ay += (dy / dist) * pull * 15;
            if (dist < 130) {
              ax += (-dy / dist) * 55;
              ay += (dx / dist) * 55;
            }
          }
        }

        if (this.superStatic) {
          const aimX = 120 + ((i * 137) % 980);
          const aimY = 85 + ((i * 79) % 410);
          ax += (aimX - d.x) * 0.25;
          ay += (aimY - d.y) * 0.28;
        }

        d.vx += ax * dt;
        d.vy += ay * dt;
        d.vx *= Math.pow(0.25, dt);
        d.vy *= Math.pow(0.25, dt);
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.x = clamp(d.x, 32, STAGE_W - 32);
        d.y = clamp(d.y, 32, STAGE_H - 42);
        d.angle += (clamp(d.vx * 0.008, -0.7, 0.7) - d.angle) * Math.min(1, dt * 5);
      }
    }

    _updateWoolFibers(dt, fieldSources) {
      for (let i = 0; i < this.woolFibers.length; i++) {
        const f = this.woolFibers[i];
        let targetAngle = f.baseAngle;
        let stand = this.superStatic ? 1.0 : this.roomCharge * 0.28;

        for (let j = 0; j < fieldSources.length; j++) {
          const s = fieldSources[j];
          if (s.charge < 0.08) continue;
          const dx = s.x - f.x;
          const dy = s.y - f.y;
          const d = Math.hypot(dx, dy);
          if (d < 210) {
            const influence = (1 - d / 210) * s.charge;
            stand = Math.max(stand, influence);
            if (influence > 0.15) {
              targetAngle = Math.atan2(dy, dx);
            }
          }
        }

        if (this.superStatic) {
          targetAngle = -Math.PI * 0.5 + Math.sin(this.time * 4 + f.x * 0.05) * 0.22;
        }
        f.stand += (clamp(stand, 0, 1) - f.stand) * Math.min(1, dt * 8);
        f.angle += (targetAngle - f.angle) * Math.min(1, dt * 8);
      }
    }

    _updateWoolTufts(dt, fieldSources) {
      for (let i = 0; i < this.woolTufts.length; i++) {
        const w = this.woolTufts[i];
        if (!this.superStatic) {
          // Mostly resting on rug/blanket; twitches subtly when balloon is super close
          let lift = 0;
          for (let j = 0; j < fieldSources.length; j++) {
            const s = fieldSources[j];
            const d = Math.hypot(s.x - w.x, s.y - w.y);
            if (d < 115 && s.charge > 0.25) {
              lift = (1 - d / 115) * s.charge * 28;
            }
          }
          w.y += ((w.homeY - lift) - w.y) * Math.min(1, dt * 6);
          w.x += (w.homeX - w.x) * Math.min(1, dt * 5);
        } else {
          // Floating gently throughout the living room air!
          const aimX = 130 + ((i * 179) % 940);
          const aimY = 140 + ((i * 113) % 460);
          let ax = (aimX - w.x) * 0.35 + Math.sin(this.time * 1.4 + w.phase) * 45;
          let ay = (aimY - w.y) * 0.38 + Math.cos(this.time * 1.6 + w.phase) * 35;

          for (let j = 0; j < fieldSources.length; j++) {
            const s = fieldSources[j];
            const dx = s.x - w.x;
            const dy = s.y - w.y;
            const d = Math.hypot(dx, dy) + 45;
            if (d < 360) {
              const pull = (s.charge * 16000) / (d * d + 800);
              ax += (dx / d) * pull * 12;
              ay += (dy / d) * pull * 12;
            }
          }
          w.vx += ax * dt;
          w.vy += ay * dt;
          w.vx *= Math.pow(0.22, dt);
          w.vy *= Math.pow(0.22, dt);
          w.x = clamp(w.x + w.vx * dt, 45, STAGE_W - 45);
          w.y = clamp(w.y + w.vy * dt, 45, STAGE_H - 45);
        }
      }
    }

    _updateSparksAndRipples(dt) {
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        this.sparks[i].life -= dt;
        if (this.sparks[i].life <= 0) this.sparks.splice(i, 1);
      }
      for (let i = this.rubRipples.length - 1; i >= 0; i--) {
        const r = this.rubRipples[i];
        r.life -= dt;
        r.r += (r.maxR - r.r) * Math.min(1, dt * 7);
        if (r.life <= 0) this.rubRipples.splice(i, 1);
      }
    }

    // ==================== RENDERING ====================

    drawCurtains(ctx) {
      this.curtains.forEach((cur) => {
        ctx.save();
        const isLeft = cur.side === 'left';
        const outerX = cur.topX;

        ctx.beginPath();
        ctx.moveTo(outerX, cur.topY);
        ctx.lineTo(cur.pts[0].x, cur.pts[0].y);
        for (let i = 1; i < cur.pts.length; i++) {
          const prev = cur.pts[i - 1];
          const curr = cur.pts[i];
          ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + curr.x) * 0.5, (prev.y + curr.y) * 0.5);
        }
        const last = cur.pts[cur.pts.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.lineTo(outerX, cur.botY);
        ctx.closePath();

        // Translucent sheer sunlit white lace fabric
        const g = ctx.createLinearGradient(outerX, 0, last.x, 0);
        g.addColorStop(0, 'rgba(255, 252, 245, 0.78)');
        g.addColorStop(0.65, 'rgba(255, 251, 242, 0.52)');
        g.addColorStop(1, 'rgba(255, 250, 240, 0.34)');
        ctx.fillStyle = g;
        ctx.fill();

        // Delicate vertical fabric pleat shadows
        ctx.clip();
        for (let f = 1; f <= 4; f++) {
          const t = f / 5;
          ctx.beginPath();
          for (let i = 0; i < cur.pts.length; i++) {
            const px = outerX + (cur.pts[i].x - outerX) * t;
            const py = cur.pts[i].y;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.strokeStyle = f % 2 === 0 ? 'rgba(214, 198, 178, 0.28)' : 'rgba(255, 255, 255, 0.42)';
          ctx.lineWidth = isLeft ? 7 : 8;
          ctx.stroke();
        }
        ctx.restore();

        // Soft lace hem edge highlight
        ctx.strokeStyle = 'rgba(255, 252, 246, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cur.pts[0].x, cur.pts[0].y);
        for (let i = 1; i < cur.pts.length; i++) {
          ctx.lineTo(cur.pts[i].x, cur.pts[i].y);
        }
        ctx.stroke();
      });
    }

    drawCat(ctx) {
      const cat = this.cat;
      const puff = cat.puff;
      const breath = Math.sin(this.time * 2.1) * 2.2;

      ctx.save();
      ctx.translate(cat.x, cat.y);

      // Soft contact shadow on sofa seat
      ctx.fillStyle = 'rgba(65, 58, 46, 0.22)';
      ctx.beginPath();
      ctx.ellipse(2, 34, 68 + puff * 10, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fluffy curling ginger tail behind/around body
      ctx.save();
      const tailWag = Math.sin(cat.tailPhase) * (6 + puff * 8);
      ctx.strokeStyle = '#d89155';
      ctx.lineWidth = 15 + puff * 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(46, 18);
      ctx.bezierCurveTo(78, 12 + tailWag, 86, -18 + tailWag, 64, -26 + tailWag * 0.7);
      ctx.stroke();
      // White tail tip
      ctx.strokeStyle = '#f8f2e8';
      ctx.lineWidth = 11 + puff * 10;
      ctx.beginPath();
      ctx.moveTo(72, -16 + tailWag * 0.8);
      ctx.lineTo(64, -26 + tailWag * 0.7);
      ctx.stroke();
      ctx.restore();

      // Radiating static-charged outer fur tufts! (Sleek at puff=0 -> hilarious round dandelion-cat at puff=1!)
      const bodyRx = 58 + puff * 16;
      const bodyRy = 35 + breath * 0.5 + puff * 14;
      if (puff > 0.03) {
        ctx.save();
        const tuftCount = 38;
        for (let i = 0; i < tuftCount; i++) {
          const a = (i / tuftCount) * Math.PI * 2;
          // Slightly fuller on back/sides, less directly underneath sofa contact
          if (Math.sin(a) > 0.72) continue;
          const bx = Math.cos(a) * (bodyRx - 4);
          const by = Math.sin(a) * (bodyRy - 4) + 2;
          const tuftLen = (6 + (i % 3) * 3.5) * puff + Math.sin(this.time * 5 + i) * 1.4 * puff;
          const tipX = bx + Math.cos(a) * tuftLen * 1.65;
          const tipY = by + Math.sin(a) * tuftLen * 1.65;
          const perpX = -Math.sin(a) * (4.5 + puff * 2.5);
          const perpY = Math.cos(a) * (4.5 + puff * 2.5);

          ctx.fillStyle = (Math.sin(a) > 0.25 && Math.cos(a) < 0.2) ? '#f6efe4' : (i % 4 === 0 ? '#cc7e42' : '#e19c5e');
          ctx.beginPath();
          ctx.moveTo(bx + perpX, by + perpY);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(bx - perpX, by - perpY);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Main curled cat body (warm sunlit ginger-apricot coat)
      const bodyGrad = ctx.createRadialGradient(14, -14, 10, 0, 4, bodyRx + 14);
      bodyGrad.addColorStop(0, '#f1b87d');
      bodyGrad.addColorStop(0.55, '#dc9456');
      bodyGrad.addColorStop(1, '#b9713b');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(2, 4 + breath * 0.3, bodyRx, bodyRy, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Soft tabby back stripes
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(2, 4 + breath * 0.3, bodyRx, bodyRy, -0.05, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(154, 86, 38, 0.36)';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      [-12, 8, 26, 42].forEach((sx) => {
        ctx.beginPath();
        ctx.moveTo(sx, -34);
        ctx.quadraticCurveTo(sx + 6, -10, sx - 2, 10);
        ctx.stroke();
      });
      // Cream tummy & front chest bib
      ctx.fillStyle = '#faf3e8';
      ctx.beginPath();
      ctx.ellipse(-26, 22, 34, 18, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Sunlit golden rim along back (matches cat's elliptical body seamlessly)
      ctx.strokeStyle = 'rgba(255, 245, 214, 0.52)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(2, 4 + breath * 0.3, bodyRx - 2, bodyRy - 2, -0.05, -Math.PI * 0.82, -Math.PI * 0.14);
      ctx.stroke();

      // Cat Head (left-front)
      const hx = -38;
      const hy = -6 - puff * 6 + breath * 0.4;
      const hr = 28 + puff * 5.5;

      // Head static fur spikes!
      if (puff > 0.05) {
        for (let i = 0; i < 16; i++) {
          const a = -Math.PI * 1.1 + (i / 15) * Math.PI * 1.5;
          const bx = hx + Math.cos(a) * (hr - 3);
          const by = hy + Math.sin(a) * (hr - 4);
          const len = (7 + (i % 2) * 4) * puff;
          ctx.fillStyle = (Math.sin(a) > 0.25) ? '#faf3e8' : '#e4a162';
          ctx.beginPath();
          ctx.moveTo(bx - Math.sin(a) * 4, by + Math.cos(a) * 4);
          ctx.lineTo(bx + Math.cos(a) * len * 1.5, by + Math.sin(a) * len * 1.5);
          ctx.lineTo(bx + Math.sin(a) * 4, by - Math.cos(a) * 4);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Ears (twitching!)
      const twitch = Math.sin(this.time * 28) * 0.14 * cat.earTwitch;
      const drawEar = (ex, ey, rot) => {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(rot);
        ctx.fillStyle = '#d98f52';
        ctx.beginPath();
        ctx.moveTo(-11, 6);
        ctx.lineTo(0, -18);
        ctx.lineTo(11, 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f2c2b2';
        ctx.beginPath();
        ctx.moveTo(-6, 4);
        ctx.lineTo(0, -11);
        ctx.lineTo(6, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      drawEar(hx - 15, hy - 18, -0.35 + twitch);
      drawEar(hx + 15, hy - 18, 0.35 - twitch * 0.5);

      // Head sphere
      const headG = ctx.createRadialGradient(hx + 6, hy - 8, 4, hx, hy, hr + 4);
      headG.addColorStop(0, '#f3bd84');
      headG.addColorStop(0.65, '#de9658');
      headG.addColorStop(1, '#c37b42');
      ctx.fillStyle = headG;
      ctx.beginPath();
      ctx.ellipse(hx, hy, hr, hr * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();

      // White muzzle & cheeks
      ctx.fillStyle = '#fbf5ec';
      ctx.beginPath();
      ctx.ellipse(hx, hy + 9, hr * 0.54, hr * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tabby forehead "M" stripes
      ctx.strokeStyle = 'rgba(154, 86, 38, 0.45)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      [-6, 0, 6].forEach((ox) => {
        ctx.beginPath();
        ctx.moveTo(hx + ox, hy - hr * 0.72);
        ctx.lineTo(hx + ox * 0.7, hy - hr * 0.36);
        ctx.stroke();
      });

      // Eyes (sleeping peaceful curves -> wide curious glowing amber-green eyes!)
      const eyeY = hy - 1;
      const lookDx = clamp((cat.lookX - (cat.x + hx)) * 0.008, -2.5, 2.5);
      const lookDy = clamp((cat.lookY - (cat.y + hy)) * 0.008, -2.5, 2.5);

      [-10.5, 10.5].forEach((ex) => {
        if (cat.eyesOpen < 0.25) {
          // Peaceful sleeping curved eye line
          ctx.strokeStyle = '#5c3c24';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(hx + ex, eyeY - 1, 5.5, 0.18 * Math.PI, 0.82 * Math.PI);
          ctx.stroke();
        } else {
          // Wide expressive realistic cat eye
          const openH = 2 + cat.eyesOpen * 5.2;
          ctx.fillStyle = '#8fb369';
          ctx.beginPath();
          ctx.ellipse(hx + ex, eyeY, 6.2, openH, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#2d2219';
          ctx.beginPath();
          ctx.ellipse(hx + ex + lookDx * 0.6, eyeY + lookDy * 0.5, 3.2, openH * 0.78, 0, 0, Math.PI * 2);
          ctx.fill();
          // Crisp eye catchlight
          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.beginPath();
          ctx.arc(hx + ex + lookDx * 0.4 + 1.8, eyeY - 1.8, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Little pink nose & gentle mouth
      ctx.fillStyle = '#e59a94';
      ctx.beginPath();
      ctx.moveTo(hx - 3.6, hy + 5.5);
      ctx.lineTo(hx + 3.6, hy + 5.5);
      ctx.lineTo(hx, hy + 9.2);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#6f4c36';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx - 3.5, hy + 10.5, 3.4, 0, Math.PI * 0.78);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hx + 3.5, hy + 10.5, 3.4, Math.PI * 0.22, Math.PI);
      ctx.stroke();

      // Delicate white whiskers (lifting slightly with static!)
      ctx.strokeStyle = 'rgba(255, 252, 246, 0.82)';
      ctx.lineWidth = 1.2;
      [-1, 1].forEach((dir) => {
        for (let w = -1; w <= 1; w++) {
          ctx.beginPath();
          ctx.moveTo(hx + dir * 13, hy + 8 + w * 3);
          ctx.quadraticCurveTo(hx + dir * 24, hy + 6 + w * 4 - puff * 6, hx + dir * 34, hy + 8 + w * 5 - puff * 10);
          ctx.stroke();
        }
      });

      // Cozy tucked white front paws (one lifts playfully in superStatic!)
      ctx.fillStyle = '#faf3e8';
      ctx.beginPath();
      ctx.ellipse(-44, 28, 13, 8, -0.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(-18, 28 - cat.pawLift * 20);
      ctx.rotate(-cat.pawLift * 0.45);
      ctx.fillStyle = '#faf3e8';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 8, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    drawWoolFibers(ctx) {
      ctx.save();
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      for (let i = 0; i < this.woolFibers.length; i++) {
        const f = this.woolFibers[i];
        const curLen = f.len * (0.45 + f.stand * 1.15);
        ctx.strokeStyle = f.color;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x + Math.cos(f.angle) * curLen, f.y + Math.sin(f.angle) * curLen);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawBoxPeekingTissue(ctx) {
      // Soft white tissue emerging from top slot of tissue box (x=676, y=568)
      const lift = this.boxTissueLift;
      const sway = Math.sin(this.time * (2.2 + lift * 3.5)) * (3 + lift * 10);
      const h = 22 + lift * 36;

      ctx.save();
      ctx.translate(676, 568);
      const g = ctx.createLinearGradient(-18, -h, 22, 0);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
      g.addColorStop(0.55, 'rgba(246, 244, 240, 0.85)');
      g.addColorStop(1, 'rgba(224, 218, 210, 0.72)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.quadraticCurveTo(-24 + sway * 0.5, -h * 0.6, -12 + sway, -h);
      ctx.quadraticCurveTo(4 + sway, -h - 8, 20 + sway * 0.9, -h * 0.82);
      ctx.quadraticCurveTo(22 + sway * 0.4, -h * 0.35, 13, 0);
      ctx.closePath();
      ctx.fill();

      // Soft fold shadow line
      ctx.strokeStyle = 'rgba(180, 174, 166, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.quadraticCurveTo(3 + sway * 0.5, -h * 0.5, 4 + sway * 0.9, -h * 0.92);
      ctx.stroke();
      ctx.restore();
    }

    drawCan(ctx) {
      const can = this.can;
      ctx.save();
      ctx.translate(can.x, can.y);

      // Contact shadow on oak tabletop
      ctx.fillStyle = 'rgba(72, 48, 28, 0.25)';
      ctx.beginPath();
      ctx.ellipse(2, can.radius + 2, can.width * 0.52, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Brushed aluminum cylindrical body (lying horizontally so it rolls left-right!)
      const hw = can.width * 0.5;
      const r = can.radius;
      const bandShift = ((can.rot * 0.5 / Math.PI) % 1 + 1) % 1;

      const bodyG = ctx.createLinearGradient(0, -r, 0, r);
      bodyG.addColorStop(0, '#cfd6dc');
      bodyG.addColorStop(0.24, '#f8fbfe');
      bodyG.addColorStop(0.45, '#b6c4cf');
      bodyG.addColorStop(0.72, '#8fa3b4');
      bodyG.addColorStop(1, '#bcc5cc');
      ctx.fillStyle = bodyG;

      ctx.beginPath();
      ctx.roundRect(-hw, -r, can.width, r * 2, 5);
      ctx.fill();

      // Subtle sky-blue decorative stripe (zero text!) that visibly rolls with can.rot!
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-hw + 4, -r, can.width - 8, r * 2, 3);
      ctx.clip();
      const stripeY = -r + bandShift * r * 2;
      ctx.fillStyle = 'rgba(104, 164, 210, 0.58)';
      ctx.fillRect(-hw + 5, stripeY - 5, can.width - 10, 9);
      ctx.fillRect(-hw + 5, stripeY - 5 - r * 2, can.width - 10, 9);
      ctx.fillRect(-hw + 5, stripeY - 5 + r * 2, can.width - 10, 9);

      // Specular metallic highlight streak across top
      ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.fillRect(-hw, -r + 3, can.width, 4.5);
      ctx.restore();

      // Right circular aluminum lid end (shows slight 3D depth)
      ctx.fillStyle = '#dde3e8';
      ctx.beginPath();
      ctx.ellipse(hw - 1, 0, 5.5, r - 1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9aa5ae';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Rotating pull-tab hint on the lid end
      ctx.fillStyle = '#7e8a94';
      const tabY = Math.sin(can.rot) * 5;
      ctx.beginPath();
      ctx.ellipse(hw, tabY, 2.2, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawDandelionHeads(ctx) {
      ctx.save();
      this.dandelionHeads.forEach((h) => {
        const sway = Math.sin(this.time * 1.9 + h.swayPhase) * (1.8 + this.roomCharge * 2.5);
        const cx = h.x + sway;
        const cy = h.y;

        // Small green receptacle cup at top of stem
        ctx.fillStyle = '#6f8e52';
        ctx.beginPath();
        ctx.arc(cx, cy + h.r * 0.55, 3.8, 0, Math.PI * 2);
        ctx.fill();

        // Subtle warm-shadow core so white dandelion puffs stand out crisply against cream wall
        ctx.fillStyle = `rgba(176, 162, 142, ${0.24 * h.fullness})`;
        ctx.beginPath();
        ctx.arc(cx, cy + 1, h.r * 0.48 * h.fullness + 2, 0, Math.PI * 2);
        ctx.fill();

        // Translucent glowing puff halo
        const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, h.r * (0.78 + h.fullness * 0.48));
        glow.addColorStop(0, `rgba(255, 254, 250, ${0.86 * h.fullness})`);
        glow.addColorStop(0.68, `rgba(252, 248, 240, ${0.46 * h.fullness})`);
        glow.addColorStop(1, 'rgba(252, 248, 240, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, h.r * (0.78 + h.fullness * 0.48), 0, Math.PI * 2);
        ctx.fill();

        // Delicate radial seed spokes + tiny brown seed tips
        const spokes = Math.round(20 * h.fullness);
        ctx.strokeStyle = 'rgba(255, 254, 250, 0.92)';
        ctx.lineWidth = 1.05;
        for (let i = 0; i < spokes; i++) {
          const a = (i / Math.max(1, spokes)) * Math.PI * 2 + h.swayPhase;
          const rr = h.r * (0.86 + 0.16 * Math.sin(i * 3));
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(130, 108, 78, ${0.55 * h.fullness})`;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.8, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    drawOrigami(ctx) {
      for (let i = 0; i < this.origami.length; i++) {
        const p = this.origami[i];
        const alt = Math.max(0, p.restY - p.y);

        // Soft ground/table shadow when close to surface
        if (alt < 120) {
          ctx.fillStyle = `rgba(74, 52, 32, ${(1 - alt / 120) * 0.16})`;
          ctx.beginPath();
          ctx.ellipse(p.x + alt * 0.08, p.restY + 2, p.size * 0.55, p.size * 0.24, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);

        // 3D tumbling perspective squash
        const cosFlip = p.lifted || this.superStatic ? Math.cos(p.flip) : 0.85;
        const scaleY = Math.max(0.18, Math.abs(cosFlip));
        ctx.scale(1, scaleY);

        ctx.fillStyle = cosFlip >= 0 ? p.color.front : p.color.back;
        const s = p.size;
        if (p.shape === 0) {
          // Square origami scrap
          ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
        } else if (p.shape === 1) {
          // Folded triangle scrap
          ctx.beginPath();
          ctx.moveTo(0, -s * 0.65);
          ctx.lineTo(s * 0.65, s * 0.5);
          ctx.lineTo(-s * 0.65, s * 0.5);
          ctx.closePath();
          ctx.fill();
        } else {
          // Paper strip
          ctx.fillRect(-s * 0.85, -s * 0.26, s * 1.7, s * 0.52);
        }

        // Subtle sunlit paper edge highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(-s * 0.45, -s * 0.45, s * 0.9, s * 0.9);
        ctx.restore();
      }
    }

    drawTissues(ctx) {
      for (let i = 0; i < this.tissues.length; i++) {
        const t = this.tissues[i];
        const wave = Math.sin(this.time * t.flutterSpeed + t.phase);

        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.angle);

        const hw = t.w * 0.5;
        const hh = t.h * 0.5;

        // Soft translucent curved white tissue sheet
        const g = ctx.createLinearGradient(-hw, -hh, hw, hh);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        g.addColorStop(0.5, 'rgba(248, 246, 242, 0.82)');
        g.addColorStop(1, 'rgba(232, 226, 218, 0.72)');
        ctx.fillStyle = g;

        ctx.beginPath();
        ctx.moveTo(-hw, -hh + wave * 4);
        ctx.quadraticCurveTo(0, -hh - 8 - wave * 5, hw, -hh - wave * 3);
        ctx.quadraticCurveTo(hw + 5, 0, hw - 3, hh + wave * 4);
        ctx.quadraticCurveTo(0, hh - 6 - wave * 4, -hw + 2, hh - wave * 3);
        ctx.quadraticCurveTo(-hw - 5, 0, -hw, -hh + wave * 4);
        ctx.closePath();
        ctx.fill();

        // Delicate tissue crease highlight
        ctx.strokeStyle = 'rgba(195, 188, 180, 0.34)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-hw * 0.65, -hh * 0.2);
        ctx.quadraticCurveTo(0, -hh * 0.4 - wave * 3, hw * 0.65, hh * 0.25);
        ctx.stroke();

        ctx.restore();
      }
    }

    drawDandelionSeeds(ctx) {
      ctx.save();
      for (let i = 0; i < this.dandelionSeeds.length; i++) {
        const d = this.dandelionSeeds[i];
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.angle);
        ctx.scale(d.scale, d.scale);

        // Tiny brown seed achene at bottom
        ctx.fillStyle = '#8b6d4b';
        ctx.beginPath();
        ctx.ellipse(0, 7, 1.3, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Hair-thin stem
        ctx.strokeStyle = 'rgba(245, 240, 232, 0.82)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(0, 5);
        ctx.lineTo(0, -4);
        ctx.stroke();

        // Feathery white parachute umbrella (pappus)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.lineWidth = 0.85;
        for (let k = -3; k <= 3; k++) {
          const a = -Math.PI * 0.5 + k * 0.32;
          ctx.beginPath();
          ctx.moveTo(0, -4);
          ctx.lineTo(Math.cos(a) * 9.5, -4 + Math.sin(a) * 7.5);
          ctx.stroke();
        }
        // Soft airy halo
        ctx.fillStyle = 'rgba(255, 254, 250, 0.26)';
        ctx.beginPath();
        ctx.arc(0, -7, 7.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
      ctx.restore();
    }

    drawWoolTufts(ctx) {
      // Keep calm room pristine: tufts appear gently only as static lifts them off the wool!
      if (!this.superStatic && this.roomCharge < 0.45) return;
      ctx.save();
      const vis = this.superStatic ? Math.min(1, this.climaxTime / 0.5) : clamp((this.roomCharge - 0.45) / 0.55, 0, 0.55);
      ctx.globalAlpha = vis;
      for (let i = 0; i < this.woolTufts.length; i++) {
        const w = this.woolTufts[i];
        ctx.fillStyle = w.tint;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.arc(w.x + w.r * 0.6, w.y - w.r * 0.2, w.r * 0.72, 0, Math.PI * 2);
        ctx.arc(w.x - w.r * 0.5, w.y + w.r * 0.25, w.r * 0.68, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawBalloons(ctx) {
      // Draw balloons sorted by Y so foreground overlaps naturally
      const sorted = [...this.balloons].sort((a, b) => a.y - b.y);
      sorted.forEach((b) => {
        // 1. Dynamic soft shadow projected onto floor/rug below
        const alt = clamp(b.floorY - b.y, 0, 520);
        const shadowScale = clamp(1 - alt / 680, 0.38, 1);
        const shadowAlpha = clamp(0.24 - alt / 2600, 0.06, 0.24);
        ctx.fillStyle = `rgba(74, 52, 34, ${shadowAlpha})`;
        ctx.beginPath();
        ctx.ellipse(b.x + alt * 0.06, b.floorY + b.ry * 0.78, b.rx * 0.88 * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();

        // 2. Trailing thin cotton string
        ctx.save();
        ctx.strokeStyle = 'rgba(246, 240, 232, 0.85)';
        ctx.lineWidth = 1.7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const ns = b.stringNodes;
        ctx.moveTo(ns[0].x, ns[0].y);
        for (let k = 1; k < ns.length; k++) {
          ctx.lineTo(ns[k].x, ns[k].y);
        }
        ctx.stroke();
        ctx.restore();

        // 3. Glossy translucent real latex balloon body
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        const sx = 1 + b.squash;
        const sy = 1 - b.squash * 0.85;
        ctx.scale(sx, sy);

        // Subtle electrostatic shimmer halo when charged (very delicate & physical)
        const chargeGlow = this.superStatic ? 0.34 : clamp(b.charge * 0.22, 0, 0.26);
        if (chargeGlow > 0.04) {
          const hg = ctx.createRadialGradient(0, 0, b.rx * 0.7, 0, 0, b.ry * 1.48);
          hg.addColorStop(0, `rgba(204, 236, 255, ${chargeGlow})`);
          hg.addColorStop(1, 'rgba(204, 236, 255, 0)');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(0, 0, b.ry * 1.48, 0, Math.PI * 2);
          ctx.fill();
        }

        // Rubber knot at bottom
        ctx.fillStyle = b.deep;
        ctx.beginPath();
        ctx.moveTo(-4.5, b.ry - 2);
        ctx.lineTo(4.5, b.ry - 2);
        ctx.lineTo(7, b.ry + 6);
        ctx.lineTo(-7, b.ry + 6);
        ctx.closePath();
        ctx.fill();

        // Slightly pear-shaped real latex silhouette
        const drawBalloonShape = () => {
          ctx.beginPath();
          ctx.moveTo(0, -b.ry);
          ctx.bezierCurveTo(b.rx * 1.15, -b.ry, b.rx * 1.12, b.ry * 0.35, 0, b.ry);
          ctx.bezierCurveTo(-b.rx * 1.12, b.ry * 0.35, -b.rx * 1.15, -b.ry, 0, -b.ry);
          ctx.closePath();
        };

        // Main glossy gradient (lit from right window + translucent warm bounce below)
        const grad = ctx.createRadialGradient(b.rx * 0.34, -b.ry * 0.34, 4, 0, 4, b.ry * 1.18);
        grad.addColorStop(0, b.light);
        grad.addColorStop(0.42, b.base);
        grad.addColorStop(0.86, b.deep);
        grad.addColorStop(1, b.base); // translucent latex rim bounce!
        ctx.fillStyle = grad;
        drawBalloonShape();
        ctx.fill();

        // Soft subsurface bounce light on lower-left belly
        ctx.fillStyle = b.glow;
        ctx.beginPath();
        ctx.ellipse(-b.rx * 0.25, b.ry * 0.34, b.rx * 0.42, b.ry * 0.25, 0.35, 0, Math.PI * 2);
        ctx.fill();

        // Crisp curved window specular reflection on upper-right
        ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
        ctx.beginPath();
        ctx.ellipse(b.rx * 0.38, -b.ry * 0.34, b.rx * 0.16, b.ry * 0.29, -0.36, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.ellipse(b.rx * 0.47, -b.ry * 0.04, b.rx * 0.06, b.ry * 0.09, -0.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      });
    }

    drawSparksAndRipples(ctx) {
      // Soft translucent rub ripples (subtle tactile feedback where finger/balloon rubs wool)
      for (let i = 0; i < this.rubRipples.length; i++) {
        const r = this.rubRipples[i];
        const a = (r.life / r.maxLife) * 0.34;
        ctx.strokeStyle = `rgba(255, 250, 238, ${a})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.r, r.r * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Delicate pale-blue real electrostatic micro-sparks!
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < this.sparks.length; i++) {
        const s = this.sparks[i];
        const a = clamp(s.life / s.maxLife, 0, 1);
        // Outer soft glow
        ctx.strokeStyle = `rgba(148, 218, 255, ${a * 0.65})`;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        s.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        // Crisp bright white-blue filament core
        ctx.strokeStyle = `rgba(244, 252, 255, ${a * 0.95})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  window.StaticLivingWorld = StaticLivingWorld;
})();
