// Physical simulation of the neighborhood park drinking fountain, leaf-clogged drain,
// rising water, giant sky-mirror puddle expansion, floating objects, ripples, clouds, and sparrow.

export function computeLayout(width, height) {
  const basinCx = width * 0.27;
  const basinCy = height * 0.54;
  const basinRx = Math.min(width * 0.145, height * 0.215);
  const basinRy = basinRx * 0.89;

  const drainX = basinCx + basinRx * 0.06;
  const drainY = basinCy + basinRy * 0.04;
  const drainR = basinRx * 0.22;

  const pillarX = basinCx - basinRx * 1.15;
  const pillarY = basinCy - basinRy * 0.14;
  const pillarR = basinRx * 0.42;

  const spoutX = basinCx - basinRx * 0.52;
  const spoutY = basinCy - basinRy * 0.16;

  const impactX = basinCx - basinRx * 0.22;
  const impactY = basinCy - basinRy * 0.03;

  return {
    width,
    height,
    basin: { cx: basinCx, cy: basinCy, rx: basinRx, ry: basinRy, rimWidth: 26 },
    drain: { x: drainX, y: drainY, r: drainR },
    pillar: { x: pillarX, y: pillarY, r: pillarR },
    faucet: {
      x: pillarX + pillarR * 0.45,
      y: pillarY - pillarR * 0.06,
      spoutX,
      spoutY,
      hitX: pillarX + pillarR * 0.65,
      hitY: pillarY - pillarR * 0.08,
      hitR: Math.max(76, pillarR * 1.45),
    },
    impact: { x: impactX, y: impactY },
    // Upper-right dry lawn & curb sanctuary (remains dry even when puddle covers the plaza)
    drySanctuary: {
      xStart: width * 0.74,
      yEnd: height * 0.24,
    },
  };
}

export class ParkSimulation {
  constructor(width, height, audio) {
    this.audio = audio;
    this.width = width;
    this.height = height;
    this.layout = computeLayout(width, height);

    this.reset();
  }

  resize(width, height) {
    const oldW = this.width;
    const oldH = this.height;
    this.width = width;
    this.height = height;
    this.layout = computeLayout(width, height);

    const sx = width / oldW;
    const sy = height / oldH;
    for (const item of this.items) {
      item.x *= sx;
      item.y *= sy;
    }
    for (const r of this.ripples) {
      r.x *= sx;
      r.y *= sy;
    }
    for (const c of this.clouds) {
      c.x *= sx;
      c.y *= sy;
    }
    this.sparrow.x *= sx;
    this.sparrow.y *= sy;
    this.sparrow.targetX *= sx;
    this.sparrow.targetY *= sy;
  }

  reset() {
    const L = this.layout;
    this.elapsed = 0;
    this.overflowTriggerTime = null;
    this.playerInteractions = 0;

    // Faucet & water state
    this.faucetBoost = 0; // 0..1 extra stream when tapped
    this.faucetHandleAnim = 0; // visual twist/press animation
    this.faucetFlow = 0.24; // steady gentle park trickle
    this.dripTimer = 0.4;

    // Drain clog & basin water level
    this.clogAmount = 0; // 0..1
    this.waterLevel = 0.16; // 0..1 (1.0 triggers the Big Overflow!)
    this.overflowState = 'before'; // 'before' | 'expanding' | 'mirror'
    this.overflowProgress = 0; // 0..1 expansion of the giant mirror puddle
    this.puddleRadius = 0;
    this.maxPuddleRadius = Math.hypot(this.width, this.height) * 1.04;

    // Wind & falling breeze-leaf timer (also serves as natural auto-fallback insurance!)
    this.windTime = 0;
    this.windGust = 0;
    this.autoLeafTimer = 2.4; // first breeze leaf arrives early as a natural visual demo
    this.autoLeavesSpawned = 0;

    // Water ripples, splashes, wet spots, breeze puffs
    this.ripples = [];
    this.droplets = [];
    this.breezePuffs = [];
    this.wetSpots = [];

    // Drifting sky clouds (visible in the mirror reflection!)
    this.clouds = [];
    this.spawnInitialClouds();

    // Reflected distant birds occasionally gliding across the reflected sky
    this.skyBirds = [
      { x: this.width * 0.25, y: this.height * 0.34, vx: 19, vy: -5, flap: 0 },
      { x: this.width * 0.31, y: this.height * 0.38, vx: 19, vy: -5, flap: 1.8 },
    ];

    // Natural items on the park stage
    this.items = [];
    this.spawnInitialItems();

    // Active drag pointers (supports multi-touch cleanly!)
    this.drags = new Map();

    // Cute realistic park sparrow (スズメ)
    this.sparrow = {
      x: this.width * 0.78,
      y: this.height * 0.34,
      targetX: this.width * 0.78,
      targetY: this.height * 0.34,
      facing: -1, // -1 left, +1 right
      hopProgress: 1,
      hopFromX: this.width * 0.78,
      hopFromY: this.height * 0.34,
      hopHeight: 0,
      state: 'idle', // 'idle' | 'hopping' | 'pecking' | 'fluttering'
      stateTimer: 1.6,
      headTilt: 0,
      peckPhase: 0,
      wingPhase: 0,
    };

    // Initial tiny drip ripple in the basin so the water immediately looks alive
    this.addRipple(L.impact.x, L.impact.y, 6, 48, 0.55);
  }

  spawnInitialClouds() {
    const W = this.width;
    const H = this.height;
    const specs = [
      { x: W * 0.18, y: H * 0.26, scale: 1.15, speed: 9.5, puffs: 5 },
      { x: W * 0.56, y: H * 0.20, scale: 1.35, speed: 7.5, puffs: 6 },
      { x: W * 0.84, y: H * 0.44, scale: 1.05, speed: 8.5, puffs: 5 },
      { x: W * 0.38, y: H * 0.66, scale: 1.25, speed: 6.8, puffs: 6 },
      { x: W * 0.72, y: H * 0.74, scale: 0.95, speed: 10.2, puffs: 4 },
      { x: W * 0.08, y: H * 0.76, scale: 1.0, speed: 8.0, puffs: 5 },
    ];
    this.clouds = specs.map((s, idx) => {
      const circles = [];
      for (let i = 0; i < s.puffs; i++) {
        const t = i / (s.puffs - 1) - 0.5;
        circles.push({
          ox: t * 135 * s.scale,
          oy: (Math.sin(i * 2.1 + idx) * 18 - (1 - Math.abs(t) * 1.4) * 20) * s.scale,
          r: (42 + (1 - Math.abs(t)) * 34 + (i % 2) * 8) * s.scale,
        });
      }
      return { x: s.x, y: s.y, speed: s.speed, scale: s.scale, variant: idx % 3, circles };
    });
  }

  spawnInitialItems() {
    const L = this.layout;
    const W = this.width;
    const H = this.height;
    const B = L.basin;

    let idCounter = 1;
    const addItem = (type, x, y, opts = {}) => {
      const isLeaf = type === 'ginkgo' || type === 'zelkova' || type === 'petal' || type === 'clover';
      const variants = { ginkgo: 3, zelkova: 3, clover: 1, petal: 2, acorn: 1, pebble: 4, boat: 1 };
      const count = variants[type] || 1;
      this.items.push({
        id: idCounter++,
        type,
        variant: opts.variant !== undefined ? opts.variant : Math.floor(Math.random() * count),
        x,
        y,
        vx: opts.vx || 0,
        vy: opts.vy || 0,
        z: opts.z || 0, // height above surface (for fluttering/hopping/lifting)
        vz: opts.vz || 0,
        angle: opts.angle !== undefined ? opts.angle : Math.random() * Math.PI * 2,
        vAngle: 0,
        scale: opts.scale || (type === 'boat' ? 1.02 : 0.85 + Math.random() * 0.28),
        radius: type === 'boat' ? 40 : type === 'pebble' ? 17 : type === 'acorn' ? 18 : 26,
        canClog: isLeaf,
        buoyant: type !== 'pebble',
        submerged: false,
        pinnedOnDrain: false,
        pinOffsetX: (Math.random() - 0.5) * L.drain.r * 1.25,
        pinOffsetY: (Math.random() - 0.5) * L.drain.r * 1.25,
        draggedBy: null,
        bobPhase: Math.random() * Math.PI * 2,
        inWater: false,
        airTargetX: opts.airTargetX ?? null,
        airTargetY: opts.airTargetY ?? null,
      });
    };

    // 1. One crisp leaf already inside the basin drifting near the rim (subtle visual invitation)
    addItem('ginkgo', B.cx + B.rx * 0.48, B.cy - B.ry * 0.35, { variant: 0, scale: 0.96 });

    // 2. Tempting golden ginkgo & russet zelkova leaves clustered around the fountain rim & park plaza
    const leafSpots = [
      ['ginkgo', B.cx + B.rx * 1.28, B.cy - B.ry * 0.52],
      ['ginkgo', B.cx + B.rx * 1.42, B.cy + B.ry * 0.16],
      ['zelkova', B.cx + B.rx * 1.18, B.cy + B.ry * 0.78],
      ['ginkgo', B.cx - B.rx * 0.12, B.cy - B.ry * 1.32],
      ['zelkova', B.cx + B.rx * 0.58, B.cy - B.ry * 1.28],
      ['ginkgo', B.cx + B.rx * 0.22, B.cy + B.ry * 1.34],
      ['zelkova', B.cx - B.rx * 0.72, B.cy + B.ry * 1.28],
      ['ginkgo', W * 0.56, H * 0.28],
      ['zelkova', W * 0.62, H * 0.48],
      ['ginkgo', W * 0.55, H * 0.72],
      ['ginkgo', W * 0.70, H * 0.62],
      ['zelkova', W * 0.78, H * 0.78],
      ['ginkgo', W * 0.85, H * 0.50],
      ['zelkova', W * 0.48, H * 0.16],
      ['ginkgo', W * 0.67, H * 0.24],
      ['zelkova', W * 0.88, H * 0.68],
      ['ginkgo', W * 0.44, H * 0.86],
    ];
    for (const [type, x, y] of leafSpots) {
      addItem(type, x + (Math.random() - 0.5) * 20, y + (Math.random() - 0.5) * 20);
    }

    // 3. White clover blossoms & delicate petals
    addItem('clover', B.cx + B.rx * 1.55, B.cy - B.ry * 0.92, { scale: 0.95 });
    addItem('clover', W * 0.72, H * 0.34, { scale: 0.92 });
    addItem('clover', W * 0.82, H * 0.26, { scale: 0.88 });
    addItem('clover', W * 0.58, H * 0.83, { scale: 0.92 });
    addItem('petal', B.cx + B.rx * 1.12, B.cy - B.ry * 0.95, { scale: 1.0 });
    addItem('petal', W * 0.52, H * 0.42, { scale: 1.05 });
    addItem('petal', W * 0.66, H * 0.76, { scale: 0.95 });

    // 4. Shiny acorns (float and bob!)
    addItem('acorn', B.cx + B.rx * 1.32, B.cy + B.ry * 0.54, { scale: 1.0 });
    addItem('acorn', W * 0.63, H * 0.36, { scale: 0.95 });
    addItem('acorn', W * 0.75, H * 0.68, { scale: 1.04 });

    // 5. Smooth park pebbles (sink with a satisfying plop and shimmer underwater!)
    addItem('pebble', B.cx + B.rx * 0.96, B.cy + B.ry * 1.18, { variant: 0, scale: 0.95 });
    addItem('pebble', W * 0.50, H * 0.63, { variant: 1, scale: 1.05 });
    addItem('pebble', W * 0.68, H * 0.46, { variant: 2, scale: 0.92 });
    addItem('pebble', W * 0.59, H * 0.22, { variant: 3, scale: 0.98 });
    addItem('pebble', W * 0.80, H * 0.58, { variant: 0, scale: 1.0 });
    addItem('pebble', W * 0.46, H * 0.31, { variant: 1, scale: 0.88 });

    // 6. Hand-folded green bamboo-leaf boat (笹舟) perched right on the concrete apron beside the basin!
    addItem('boat', B.cx + B.rx * 1.22, B.cy - B.ry * 0.14, { angle: -0.22, scale: 1.05 });
  }

  // Geometric helper: is point inside the inner concrete water basin?
  isInsideBasin(x, y, margin = 0) {
    const B = this.layout.basin;
    const dx = (x - B.cx) / (B.rx - margin);
    const dy = (y - B.cy) / (B.ry - margin);
    return dx * dx + dy * dy <= 1.0;
  }

  // Geometric helper: is point in the upper-right elevated dry lawn sanctuary?
  isOnDryLawn(x, y) {
    const W = this.width;
    const H = this.height;
    if (x < W * 0.74 || y > H * 0.25) return false;
    const edgeY = ((x - W * 0.75) / (W * 0.25)) * (H * 0.23);
    return y < edgeY + 12;
  }

  // Organic multi-harmonic edge radius for the expanding mirror puddle
  getPuddleEdgeRadiusAtAngle(angle) {
    if (this.puddleRadius <= 0) return 0;
    const wave =
      1 +
      0.065 * Math.sin(angle * 3 + 0.7) +
      0.042 * Math.cos(angle * 5 - 1.1) +
      0.025 * Math.sin(angle * 8 + 2.3);
    // Elongate slightly rightward so it smoothly fills the open park plaza
    const rightBias = 1 + 0.14 * Math.max(0, Math.cos(angle));
    return this.puddleRadius * wave * rightBias;
  }

  // Is point currently covered by water (either inside the basin or inside the expanded puddle)?
  isInWater(x, y) {
    if (this.isInsideBasin(x, y, 4)) return true;
    if (this.overflowState === 'before') return false;
    if (this.isOnDryLawn(x, y)) return false;

    const B = this.layout.basin;
    const dx = x - B.cx;
    const dy = y - B.cy;
    const dist = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    return dist <= this.getPuddleEdgeRadiusAtAngle(ang);
  }

  addRipple(x, y, startR = 6, maxR = 90, strength = 0.8) {
    if (this.ripples.length > 48) {
      this.ripples.shift();
    }
    this.ripples.push({
      x,
      y,
      r: startR,
      maxR,
      speed: 78 + strength * 72,
      alpha: 0.78 * strength,
      strength,
      age: 0,
    });
  }

  addSplashDroplets(x, y, count = 6, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      if (this.droplets.length > 90) this.droplets.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = (30 + Math.random() * 75) * speedScale;
      this.droplets.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        z: 4 + Math.random() * 8,
        vz: (75 + Math.random() * 85) * speedScale,
        r: 2.0 + Math.random() * 2.8,
        alpha: 0.85,
      });
    }
  }

  addWetSpot(x, y, r = 18) {
    if (this.overflowState !== 'before') return;
    if (this.isInsideBasin(x, y, 0) || this.isOnDryLawn(x, y)) return;
    if (this.wetSpots.length > 40) this.wetSpots.shift();
    this.wetSpots.push({ x, y, r, alpha: 0.55 });
  }

  spawnBreezeLeaf() {
    const L = this.layout;
    const B = L.basin;
    const type = Math.random() < 0.62 ? 'ginkgo' : 'zelkova';
    const variants = 3;

    // Start from the sunlit upper-left/top tree canopy and flutter smoothly into the basin!
    const fromTop = Math.random() < 0.6;
    const startX = fromTop ? B.cx - 120 + Math.random() * 260 : -35;
    const startY = fromTop ? -35 : B.cy - 180 + Math.random() * 220;

    // Aim gently into the basin water so the real current carries it onto the drain grate
    const aimAngle = Math.random() * Math.PI * 2;
    const aimDist = Math.random() * B.rx * 0.55;
    const targetX = L.drain.x + Math.cos(aimAngle) * aimDist;
    const targetY = L.drain.y + Math.sin(aimAngle) * aimDist * 0.85;

    this.items.push({
      id: Date.now() + Math.random(),
      type,
      variant: Math.floor(Math.random() * variants),
      x: startX,
      y: startY,
      vx: (targetX - startX) * 0.55,
      vy: (targetY - startY) * 0.55,
      z: 95 + Math.random() * 35,
      vz: -24,
      angle: Math.random() * Math.PI * 2,
      vAngle: (Math.random() - 0.5) * 3.2,
      scale: 0.86 + Math.random() * 0.24,
      radius: 26,
      canClog: true,
      buoyant: true,
      submerged: false,
      pinnedOnDrain: false,
      pinOffsetX: (Math.random() - 0.5) * L.drain.r * 1.3,
      pinOffsetY: (Math.random() - 0.5) * L.drain.r * 1.3,
      draggedBy: null,
      bobPhase: Math.random() * Math.PI * 2,
      inWater: false,
      airTargetX: targetX,
      airTargetY: targetY,
    });
    this.autoLeavesSpawned++;
  }

  // Triggered when the child taps the brass faucet
  pressFaucet() {
    const L = this.layout;
    this.playerInteractions++;
    this.faucetBoost = 1.0;
    this.faucetHandleAnim = 1.0;
    this.audio.playFaucetPress();

    this.addRipple(L.impact.x, L.impact.y, 8, 120, 1.0);
    this.addSplashDroplets(L.impact.x, L.impact.y, 12, 1.25);

    // A strong faucet gush splashes & nudges leaves perched right on the basin rim inward!
    const B = L.basin;
    for (const item of this.items) {
      if (item.draggedBy !== null || item.pinnedOnDrain) continue;
      const dx = item.x - B.cx;
      const dy = item.y - B.cy;
      const dist = Math.hypot(dx, dy);
      if (dist > B.rx * 0.85 && dist < B.rx * 1.55 && item.canClog && this.overflowState === 'before') {
        item.vx += (-dx / dist) * 55;
        item.vy += (-dy / dist) * 55;
        item.z = Math.max(item.z, 10);
        item.vz = Math.max(item.vz, 40);
      } else if (this.isInsideBasin(item.x, item.y, 0)) {
        // Swirl basin items toward the drain
        const ddx = L.drain.x - item.x;
        const ddy = L.drain.y - item.y;
        const dd = Math.hypot(ddx, ddy) || 1;
        item.vx += (ddx / dd) * 48;
        item.vy += (ddy / dd) * 48;
      }
    }

    // In mirror mode, faucet surges send wide sparkling waves across the sky mirror!
    if (this.overflowState !== 'before') {
      this.addRipple(L.basin.cx + L.basin.rx * 0.4, L.basin.cy, 24, 340, 0.95);
    }
  }

  // Pointer interaction: start
  onPointerDown(pointerId, x, y) {
    this.audio.unlock();
    const L = this.layout;

    // 1. Check brass faucet tap (generous hit area!)
    if (Math.hypot(x - L.faucet.hitX, y - L.faucet.hitY) <= L.faucet.hitR) {
      this.pressFaucet();
      this.drags.set(pointerId, { type: 'faucet', startX: x, startY: y, lastX: x, lastY: y, moved: 0 });
      return;
    }

    // 2. Check sparrow tap (gentle playful hop & chirp!)
    if (Math.hypot(x - this.sparrow.x, y - this.sparrow.y) <= 56) {
      this.playerInteractions++;
      this.sparrowPlayfulHop();
      this.drags.set(pointerId, { type: 'sparrow', startX: x, startY: y, lastX: x, lastY: y, moved: 0 });
      return;
    }

    // 3. Check pickable items (leaves, clover, petals, acorns, pebbles, bamboo boat)
    // Prefer top-most unpinned item, but allow picking up pinned leaves too (no failure!)
    let bestItem = null;
    let bestDist = 56; // forgiving 5-year-old touch hitbox
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if (item.draggedBy !== null) continue;
      // Don't accidentally grab submerged pebbles deep under the mirror unless tapped closely
      const maxHit = item.submerged ? 34 : item.type === 'boat' ? 62 : 54;
      const d = Math.hypot(x - item.x, y - item.y);
      if (d < Math.min(bestDist, maxHit)) {
        bestDist = d;
        bestItem = item;
      }
    }

    if (bestItem) {
      this.playerInteractions++;
      bestItem.draggedBy = pointerId;
      bestItem.pinnedOnDrain = false;
      bestItem.submerged = false;
      bestItem.airTargetX = null;
      bestItem.airTargetY = null;
      bestItem.vx = 0;
      bestItem.vy = 0;
      bestItem.z = 26;
      bestItem.vz = 0;

      // Move to top of render order
      const idx = this.items.indexOf(bestItem);
      if (idx >= 0) {
        this.items.splice(idx, 1);
        this.items.push(bestItem);
      }

      if (bestItem.type === 'pebble') {
        this.audio.playPebblePlop(false);
      } else {
        this.audio.playLeafRustle(false);
      }

      this.drags.set(pointerId, {
        type: 'item',
        item: bestItem,
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        moved: 0,
        startTime: this.elapsed,
      });
      return;
    }

    // 4. Water or ground tap/swish
    this.playerInteractions++;
    if (this.isInWater(x, y)) {
      this.splashAt(x, y, 0.9);
      this.drags.set(pointerId, { type: 'water', startX: x, startY: y, lastX: x, lastY: y, moved: 0, wakeTimer: 0 });
    } else {
      // Gentle breeze puff on dry park ground that nudges nearby leaves toward the basin!
      this.createBreezePuff(x, y);
      this.drags.set(pointerId, { type: 'ground', startX: x, startY: y, lastX: x, lastY: y, moved: 0 });
    }
  }

  onPointerMove(pointerId, x, y) {
    const drag = this.drags.get(pointerId);
    if (!drag) return;

    const dx = x - drag.lastX;
    const dy = y - drag.lastY;
    const step = Math.hypot(dx, dy);
    drag.moved += step;
    drag.lastX = x;
    drag.lastY = y;

    if (drag.type === 'item' && drag.item) {
      const item = drag.item;
      item.x = x;
      item.y = y;
      item.vx = dx * 12;
      item.vy = dy * 12;
      item.z = 28;
      if (step > 1.5) {
        item.angle += dx * 0.008;
      }
      return;
    }

    if (drag.type === 'water' || this.isInWater(x, y)) {
      drag.wakeTimer = (drag.wakeTimer || 0) + step;
      if (drag.wakeTimer > 22) {
        drag.wakeTimer = 0;
        const maxR = this.overflowState === 'before' ? 70 : 195;
        this.addRipple(x, y, 8, maxR, 0.72);
        this.audio.playWaterTap(0.45);
      }
      // Swirl nearby floating items smoothly along finger wake!
      for (const item of this.items) {
        if (item.draggedBy !== null || item.submerged) continue;
        const ix = item.x - x;
        const iy = item.y - y;
        const d = Math.hypot(ix, iy);
        if (d < 95 && d > 1) {
          const push = (1 - d / 95) * 1.15;
          item.vx += dx * 5.2 * push + (ix / d) * 18 * push;
          item.vy += dy * 5.2 * push + (iy / d) * 18 * push;
          item.vAngle += (dx * iy - dy * ix) * 0.0005;
        }
      }
    } else if (drag.type === 'ground' && step > 10) {
      // Sweeping across dry park ground gently sweeps nearby leaves!
      for (const item of this.items) {
        if (item.draggedBy !== null) continue;
        const d = Math.hypot(item.x - x, item.y - y);
        if (d < 86) {
          const push = 1 - d / 86;
          item.vx += dx * 6.5 * push;
          item.vy += dy * 6.5 * push;
          item.z = Math.max(item.z, 5 * push);
        }
      }
    }
  }

  onPointerUp(pointerId, x, y) {
    const drag = this.drags.get(pointerId);
    if (!drag) return;
    this.drags.delete(pointerId);

    if (drag.type === 'item' && drag.item) {
      const item = drag.item;
      item.draggedBy = null;
      const wasQuickTap = drag.moved < 24 && this.elapsed - drag.startTime < 0.35;

      if (wasQuickTap) {
        if (this.overflowState === 'before' && !this.isInsideBasin(item.x, item.y, 12)) {
          // Cheerful breeze-hop arc toward the basin! (Super forgiving for tap-only 5yo play!)
          const L = this.layout;
          const aimX = L.drain.x + (Math.random() - 0.5) * L.basin.rx * 0.72;
          const aimY = L.drain.y + (Math.random() - 0.5) * L.basin.ry * 0.65;
          const dist = Math.hypot(aimX - item.x, aimY - item.y);
          const flightTime = Math.min(0.85, Math.max(0.42, dist / 460));
          item.vx = (aimX - item.x) / flightTime;
          item.vy = (aimY - item.y) / flightTime;
          item.z = 20;
          item.vz = 155;
          item.vAngle = (Math.random() - 0.5) * 4.5;
          item.airTargetX = aimX;
          item.airTargetY = aimY;
          this.audio.playLeafRustle(false);
        } else if (this.isInWater(item.x, item.y)) {
          // Playful spin & ripple in water!
          item.vAngle = (Math.random() > 0.5 ? 1 : -1) * 3.8;
          item.vx += (Math.random() - 0.5) * 90;
          item.vy += (Math.random() - 0.5) * 90;
          this.splashAt(item.x, item.y, 0.7);
        }
      } else {
        // Gentle release drop with clamped throw speed
        const spd = Math.hypot(item.vx, item.vy);
        if (spd > 420) {
          item.vx = (item.vx / spd) * 420;
          item.vy = (item.vy / spd) * 420;
        }
        item.vz = 28;
      }
    }
  }

  splashAt(x, y, strength = 0.85) {
    const maxR = this.overflowState === 'before' ? 95 : 320;
    this.addRipple(x, y, 8, maxR, strength);
    if (this.overflowState !== 'before') {
      // Secondary concentric harmonic ring for authentic mirror puddle feel
      this.addRipple(x, y, 2, maxR * 0.7, strength * 0.75);
    }
    this.addSplashDroplets(x, y, Math.round(5 + strength * 6), strength);
    this.audio.playWaterTap(strength);

    // Push nearby floating items gently outward from the splash
    for (const item of this.items) {
      if (item.draggedBy !== null || item.submerged) continue;
      const dx = item.x - x;
      const dy = item.y - y;
      const d = Math.hypot(dx, dy);
      if (d < 130 && d > 2) {
        const force = (1 - d / 130) * 95 * strength;
        item.vx += (dx / d) * force;
        item.vy += (dy / d) * force;
        item.vAngle += (Math.random() - 0.5) * 2.4;
      }
    }
  }

  createBreezePuff(x, y) {
    this.breezePuffs.push({ x, y, r: 10, maxR: 88, alpha: 0.45 });
    this.audio.playLeafRustle(true);

    // Gently nudge nearby dry leaves toward the basin!
    const B = this.layout.basin;
    for (const item of this.items) {
      if (item.draggedBy !== null) continue;
      const d = Math.hypot(item.x - x, item.y - y);
      if (d < 170) {
        const toBx = B.cx - item.x;
        const toBy = B.cy - item.y;
        const bd = Math.hypot(toBx, toBy) || 1;
        const factor = (1 - d / 170) * (item.type === 'pebble' ? 28 : 130);
        item.vx += (toBx / bd) * factor;
        item.vy += (toBy / bd) * factor;
        if (item.canClog) {
          item.z = Math.max(item.z, 12);
          item.vz = Math.max(item.vz, 65);
          item.vAngle += (Math.random() - 0.5) * 4;
        }
      }
    }
  }

  sparrowPlayfulHop() {
    const s = this.sparrow;
    this.audio.playSparrowChirp();
    const W = this.width;
    const H = this.height;

    let nx, ny;
    if (this.overflowState === 'before') {
      // Hop to another dry sunlit spot on the right side
      nx = W * (0.64 + Math.random() * 0.28);
      ny = H * (0.14 + Math.random() * 0.62);
    } else {
      // Hop happily along the dry sunny upper-right grass curb watching the mirror puddle!
      const t = 0.15 + Math.random() * 0.72;
      nx = W * (0.77 + t * 0.19);
      ny = H * (0.04 + t * 0.14);
    }
    s.hopFromX = s.x;
    s.hopFromY = s.y;
    s.targetX = nx;
    s.targetY = ny;
    s.facing = nx >= s.x ? 1 : -1;
    s.hopProgress = 0;
    s.state = 'fluttering';
    s.stateTimer = 2.4 + Math.random() * 2.0;
  }

  // Trigger THE ONE BIG CHANGE: Basin overflows into the giant sky-mirror puddle!
  triggerBigOverflow() {
    if (this.overflowState !== 'before') return;
    this.overflowState = 'expanding';
    this.overflowProgress = 0;
    this.overflowTriggerTime = this.elapsed;
    this.puddleRadius = Math.max(this.layout.basin.rx, this.layout.basin.ry) * 0.98;

    this.audio.playOverflowWave();

    const B = this.layout.basin;
    // Dramatic concentric breach ripples radiating from the fountain rim!
    this.addRipple(B.cx, B.cy, B.rx * 0.9, B.rx * 2.6, 1.0);
    this.addRipple(B.cx, B.cy, B.rx * 0.65, B.rx * 2.1, 0.85);
    this.addSplashDroplets(B.cx + B.rx * 0.8, B.cy, 16, 1.35);
    this.addSplashDroplets(B.cx, B.cy - B.ry * 0.8, 10, 1.1);
    this.addSplashDroplets(B.cx, B.cy + B.ry * 0.8, 10, 1.1);

    // Move sparrow smoothly to the dry sunny grass curb so it stays dry & watches the mirror!
    if (!this.isOnDryLawn(this.sparrow.x, this.sparrow.y)) {
      this.sparrowPlayfulHop();
    }
  }

  update(dt) {
    // Sub-step large frame gaps (up to 0.25s) so real-time pacing stays accurate and physics stays stable
    const clamped = Math.min(Math.max(dt, 0), 0.25);
    let remaining = clamped;
    while (remaining > 0.0001) {
      const step = Math.min(remaining, 0.033);
      remaining -= step;
      this.stepSimulation(step);
    }
  }

  stepSimulation(step) {
    this.elapsed += step;
    this.windTime += step;

    const L = this.layout;
    const B = L.basin;

    // 1. Gentle afternoon park breeze modulation
    const windStrength = 0.5 + 0.5 * Math.sin(this.windTime * 0.42) * Math.cos(this.windTime * 0.19);
    this.windGust = windStrength;

    // 2. Faucet flow & drips
    if (this.faucetBoost > 0) {
      this.faucetBoost = Math.max(0, this.faucetBoost - step * 0.2);
    }
    if (this.faucetHandleAnim > 0) {
      this.faucetHandleAnim = Math.max(0, this.faucetHandleAnim - step * 3.5);
    }
    // Gentle park trickle always runs; tapping boosts it strongly
    this.faucetFlow = 0.24 + this.faucetBoost * 0.76;

    this.dripTimer -= step * (1 + this.faucetBoost * 3.4);
    if (this.dripTimer <= 0) {
      this.dripTimer = this.faucetBoost > 0.15 ? 0.14 + Math.random() * 0.12 : 0.75 + Math.random() * 0.45;
      const rMax = this.faucetBoost > 0.15 ? 78 : 42;
      this.addRipple(
        L.impact.x + (Math.random() - 0.5) * 10,
        L.impact.y + (Math.random() - 0.5) * 10,
        4,
        rMax,
        0.35 + this.faucetBoost * 0.45
      );
      if (this.faucetBoost < 0.15) {
        this.audio.playDrip(this.waterLevel);
      } else if (Math.random() < 0.55) {
        this.addSplashDroplets(L.impact.x, L.impact.y, 2, 0.75);
      }
    }

    // 3. Natural breeze leaves (adds living park charm AND serves as guaranteed <60s auto-fallback!)
    this.autoLeafTimer -= step;
    if (this.autoLeafTimer <= 0) {
      if (this.overflowState === 'before') {
        if (this.items.length < 44) {
          this.spawnBreezeLeaf();
        }
        // Spawn leaves steadily (~3.6s apart) so even with zero touches the drain clogs naturally by ~24-28s
        this.autoLeafTimer = this.elapsed < 32 ? 3.5 : 2.8;
      } else {
        // After mirror puddle opens, occasional leisurely drifting leaf for ambiance
        if (this.items.length < 40) {
          this.spawnBreezeLeaf();
        }
        this.autoLeafTimer = 9.0 + Math.random() * 5.0;
      }
    }

    // 4. Update natural items (air flutter, basin suction, drain clogging, floating, wave push)
    let pinnedCount = 0;
    const prevPuddleR = this.puddleRadius;

    // Update big overflow wave expansion FIRST so items react smoothly to the advancing water front
    if (this.overflowState === 'expanding') {
      // Smooth 4.4-second dramatic flood across the entire sunlit park plaza!
      this.overflowProgress = Math.min(1, this.overflowProgress + step / 4.4);
      // Smooth ease-out curve so it bursts over the rim vividly then glides cleanly to the edges
      const ease = 1 - Math.pow(1 - this.overflowProgress, 2.35);
      const startR = Math.max(B.rx, B.ry) * 0.96;
      this.puddleRadius = startR + (this.maxPuddleRadius - startR) * ease;

      // Occasional shimmering wave-front ripples as the mirror sheet spreads
      if (Math.random() < step * 5.5) {
        const a = (Math.random() - 0.5) * Math.PI * 1.45;
        const er = this.getPuddleEdgeRadiusAtAngle(a);
        const rx = B.cx + Math.cos(a) * er * 0.92;
        const ry = B.cy + Math.sin(a) * er * 0.92;
        if (rx > 20 && rx < this.width - 20 && ry > 20 && ry < this.height - 20) {
          this.addRipple(rx, ry, 8, 120, 0.55);
        }
      }

      if (this.overflowProgress >= 1) {
        this.overflowState = 'mirror';
      }
    }

    for (const item of this.items) {
      item.bobPhase += step * (item.type === 'boat' ? 2.1 : 2.6);

      if (item.draggedBy !== null) {
        continue;
      }

      // Airborne flutter/arc physics
      if (item.z > 0.1 || item.vz > 0) {
        const gravity = item.canClog ? 160 : 420; // leaves flutter lightly; acorns/pebbles drop briskly
        item.vz -= gravity * step;
        if (item.canClog && item.vz < -42) {
          item.vz = -42; // realistic terminal flutter speed for dry leaves
        }
        item.z += item.vz * step;

        // Gentle fluttering wobble while descending
        if (item.canClog && item.z > 6) {
          item.x += Math.sin(item.bobPhase * 2.2) * 28 * step;
          item.angle += Math.cos(item.bobPhase * 1.8) * 1.6 * step;
        }
        if (item.airTargetX !== null && item.z > 4) {
          item.vx += (item.airTargetX - item.x) * 1.2 * step;
          item.vy += (item.airTargetY - item.y) * 1.2 * step;
        }

        item.x += item.vx * step;
        item.y += item.vy * step;
        item.vx *= Math.pow(0.42, step);
        item.vy *= Math.pow(0.42, step);
        item.angle += item.vAngle * step;

        if (item.z <= 0) {
          item.z = 0;
          item.vz = 0;
          item.airTargetX = null;
          item.airTargetY = null;
          const landedWater = this.isInWater(item.x, item.y);
          item.inWater = landedWater;
          if (landedWater) {
            if (item.type === 'pebble') {
              item.submerged = true;
              this.addRipple(item.x, item.y, 4, this.overflowState === 'before' ? 68 : 165, 0.85);
              this.addSplashDroplets(item.x, item.y, 7, 0.9);
              this.audio.playPebblePlop(true);
            } else {
              this.addRipple(item.x, item.y, 4, this.overflowState === 'before' ? 52 : 120, 0.55);
              this.audio.playWaterTap(0.45);
            }
          } else if (item.type === 'pebble') {
            this.audio.playPebblePlop(false);
          }
        }
        continue;
      }

      const nowInWater = this.isInWater(item.x, item.y);
      const justHitByOverflowWave =
        this.overflowState === 'expanding' && !item.inWater && nowInWater && prevPuddleR < this.puddleRadius;

      if (justHitByOverflowWave) {
        const dx = item.x - B.cx;
        const dy = item.y - B.cy;
        const d = Math.hypot(dx, dy) || 1;
        if (item.buoyant) {
          // Advancing mirror water smoothly lifts & carries leaves, acorns, and the bamboo-leaf boat outward!
          const boost = item.type === 'boat' ? 145 : 85 + Math.random() * 45;
          item.vx += (dx / d) * boost;
          item.vy += (dy / d) * boost;
          item.vAngle += (Math.random() - 0.5) * 2.2;
          this.addRipple(item.x, item.y, 4, 85, 0.45);
        } else {
          item.submerged = true;
        }
      }
      item.inWater = nowInWater;

      if (item.submerged) {
        // Sunken pebbles rest steadily on the basin floor or submerged park gravel
        item.vx *= Math.pow(0.05, step);
        item.vy *= Math.pow(0.05, step);
        item.x += item.vx * step;
        item.y += item.vy * step;
        continue;
      }

      if (nowInWater) {
        if (this.overflowState === 'before') {
          // Inside the concrete basin: water current pulls floating leaves toward the iron drain grate!
          const ddx = L.drain.x + item.pinOffsetX - item.x;
          const ddy = L.drain.y + item.pinOffsetY - item.y;
          const distToDrain = Math.hypot(L.drain.x - item.x, L.drain.y - item.y);

          if (item.canClog) {
            const suction = 48 + this.faucetFlow * 72;
            const d = Math.hypot(ddx, ddy) || 1;
            item.vx += (ddx / d) * suction * step;
            item.vy += (ddy / d) * suction * step;

            // Slight natural vortex swirl as water drains
            item.vx += (-ddy / d) * 14 * step;
            item.vy += (ddx / d) * 14 * step;

            if (distToDrain < L.drain.r + 22) {
              item.pinnedOnDrain = true;
              item.vx *= Math.pow(0.06, step);
              item.vy *= Math.pow(0.06, step);
            } else {
              item.pinnedOnDrain = false;
            }
          } else {
            // Buoyant acorns & bamboo-leaf boat bob gently around the basin water!
            item.vx += Math.sin(item.bobPhase) * 10 * step;
            item.vy += Math.cos(item.bobPhase * 0.9) * 10 * step;
          }

          // Keep items smoothly inside the concrete basin rim before overflow
          const nx = (item.x - B.cx) / (B.rx - 18);
          const ny = (item.y - B.cy) / (B.ry - 18);
          const nr = Math.hypot(nx, ny);
          if (nr > 1) {
            item.x = B.cx + (nx / nr) * (B.rx - 18);
            item.y = B.cy + (ny / nr) * (B.ry - 18);
            item.vx *= -0.25;
            item.vy *= -0.25;
          }
        } else {
          // AFTER OVERFLOW (Giant Sky-Mirror Puddle!):
          // Leaves pinned on the drain gradually loosen slightly or float softly while free items glide across the reflected sky!
          if (item.pinnedOnDrain && Math.random() < step * 0.12) {
            item.pinnedOnDrain = false;
            const a = Math.random() * Math.PI * 2;
            item.vx += Math.cos(a) * 45;
            item.vy += Math.sin(a) * 45;
          }

          if (!item.pinnedOnDrain) {
            // Gentle outward current near the fountain rim + serene breeze drift across the mirror
            const dx = item.x - B.cx;
            const dy = item.y - B.cy;
            const dist = Math.hypot(dx, dy) || 1;
            if (dist < B.rx * 1.45) {
              const outPush = 24 + this.faucetFlow * 48;
              item.vx += (dx / dist) * outPush * step;
              item.vy += (dy / dist) * outPush * step;
            }
            // Serene breeze drift across the sky mirror
            item.vx += (6 + windStrength * 8) * Math.sin(this.windTime * 0.3 + item.bobPhase) * step;
            item.vy += (5 + windStrength * 6) * Math.cos(this.windTime * 0.25 + item.bobPhase) * step;
            if (item.type === 'boat') {
              // Bamboo boat turns gracefully along its velocity vector
              const spd = Math.hypot(item.vx, item.vy);
              if (spd > 12) {
                const targetAng = Math.atan2(item.vy, item.vx);
                let diff = targetAng - item.angle;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                item.angle += diff * step * 2.5;
              }
            }
          }
        }

        // Realistic water viscous drag
        const waterDrag = item.type === 'boat' ? 0.38 : 0.22;
        item.vx *= Math.pow(waterDrag, step);
        item.vy *= Math.pow(waterDrag, step);
        item.vAngle *= Math.pow(0.2, step);
      } else {
        // Resting on dry sunlit concrete/gravel
        item.pinnedOnDrain = false;
        item.vx *= Math.pow(0.015, step);
        item.vy *= Math.pow(0.015, step);
        item.vAngle *= Math.pow(0.05, step);
      }

      if (item.pinnedOnDrain) pinnedCount++;

      item.x += item.vx * step;
      item.y += item.vy * step;
      item.angle += item.vAngle * step;

      // Keep items gracefully within the playable screen
      const pad = 26;
      if (item.x < pad) {
        item.x = pad;
        item.vx = Math.abs(item.vx) * 0.4;
      } else if (item.x > this.width - pad) {
        item.x = this.width - pad;
        item.vx = -Math.abs(item.vx) * 0.4;
      }
      if (item.y < pad) {
        item.y = pad;
        item.vy = Math.abs(item.vy) * 0.4;
      } else if (item.y > this.height - pad) {
        item.y = this.height - pad;
        item.vy = -Math.abs(item.vy) * 0.4;
      }

      // Prevent floating items from overlapping the solid concrete fountain pillar or dry lawn curb
      const pdx = item.x - L.pillar.x;
      const pdy = item.y - L.pillar.y;
      const pDist = Math.hypot(pdx, pdy);
      const minP = L.pillar.r + 14;
      if (pDist < minP && pDist > 0.01) {
        item.x = L.pillar.x + (pdx / pDist) * minP;
        item.y = L.pillar.y + (pdy / pDist) * minP;
      }
      if (this.overflowState !== 'before' && this.isOnDryLawn(item.x, item.y)) {
        item.x -= 40 * step;
        item.y += 40 * step;
      }
    }

    // 5. Real-world drain clog & basin water level physics
    const targetClog = Math.min(1.0, pinnedCount * 0.175);
    this.clogAmount += (targetClog - this.clogAmount) * Math.min(1, step * 2.4);

    if (this.overflowState === 'before') {
      // Water entering from faucet vs draining through the partially clogged iron grate
      const inflow = 0.025 + this.faucetFlow * 0.085;
      const openFactor = Math.max(0.05, 1.0 - this.clogAmount * 0.94);
      const outflow = openFactor * (0.045 + this.waterLevel * 0.072);

      let deltaLevel = (inflow - outflow) * step;

      // Gentle auto-insurance: if past 42s and still haven't overflowed, breeze has piled leaves
      // and steady trickle smoothly finishes topping the basin before ~50s (guaranteed < 60s!)
      if (this.elapsed > 40 && this.clogAmount < 0.78) {
        this.clogAmount = Math.min(1.0, this.clogAmount + step * 0.14);
      }
      if (this.elapsed > 44 && deltaLevel < 0.045 * step) {
        deltaLevel = 0.055 * step;
      }

      this.waterLevel = Math.max(0.12, Math.min(1.02, this.waterLevel + deltaLevel));

      if (this.waterLevel >= 1.0) {
        this.waterLevel = 1.0;
        this.triggerBigOverflow();
      }
    } else {
      this.waterLevel = 1.0;
    }

    // 6. Update ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.age += step;
      r.r += r.speed * step;
      r.speed *= Math.pow(0.76, step);
      const progress = r.r / r.maxR;
      r.alpha = Math.max(0, (1 - progress) * (1 - progress) * 0.78 * r.strength);
      if (r.r >= r.maxR || r.alpha <= 0.01) {
        this.ripples.splice(i, 1);
      }
    }

    // 7. Update splash droplets
    for (let i = this.droplets.length - 1; i >= 0; i--) {
      const d = this.droplets[i];
      d.vz -= 460 * step;
      d.x += d.vx * step;
      d.y += d.vy * step;
      d.z += d.vz * step;
      if (d.z <= 0) {
        if (this.overflowState === 'before' && !this.isInsideBasin(d.x, d.y, 0)) {
          this.addWetSpot(d.x, d.y, 10 + Math.random() * 14);
        }
        this.droplets.splice(i, 1);
      }
    }

    // 8. Update breeze puffs
    for (let i = this.breezePuffs.length - 1; i >= 0; i--) {
      const p = this.breezePuffs[i];
      p.r += 160 * step;
      p.alpha -= step * 1.1;
      if (p.alpha <= 0) this.breezePuffs.splice(i, 1);
    }

    // 9. Update drifting reflected sky clouds & distant reflected birds
    for (const c of this.clouds) {
      c.x += c.speed * step;
      if (c.x > this.width + 240) {
        c.x = -240;
      }
    }
    for (const b of this.skyBirds) {
      b.x += b.vx * step;
      b.y += b.vy * step;
      b.flap += step * 7.5;
      if (b.x > this.width + 120 || b.y < -80) {
        b.x = -90 - Math.random() * 120;
        b.y = this.height * (0.25 + Math.random() * 0.55);
      }
    }

    // 10. Update park sparrow (スズメ)
    this.updateSparrow(step);

    // 11. Update continuous procedural audio
    this.audio.updateContinuous(this.faucetFlow, this.waterLevel, this.overflowProgress, windStrength);
  }

  updateSparrow(step) {
    const s = this.sparrow;
    s.stateTimer -= step;

    if (s.state === 'hopping' || s.state === 'fluttering') {
      const speed = s.state === 'fluttering' ? 1.85 : 2.9;
      s.hopProgress = Math.min(1, s.hopProgress + step * speed);
      const t = s.hopProgress;
      s.x = s.hopFromX + (s.targetX - s.hopFromX) * t;
      s.y = s.hopFromY + (s.targetY - s.hopFromY) * t;
      const peak = s.state === 'fluttering' ? 48 : 16;
      s.hopHeight = Math.sin(t * Math.PI) * peak;
      s.wingPhase += step * (s.state === 'fluttering' ? 28 : 12);

      if (s.hopProgress >= 1) {
        s.hopHeight = 0;
        s.state = 'idle';
        s.stateTimer = 1.4 + Math.random() * 2.4;
      }
      return;
    }

    if (s.state === 'pecking') {
      s.peckPhase += step * 9;
      if (s.stateTimer <= 0) {
        s.state = 'idle';
        s.peckPhase = 0;
        s.stateTimer = 1.5 + Math.random() * 2.2;
      }
      return;
    }

    // Idle curious head-tilt
    if (s.stateTimer <= 0) {
      const r = Math.random();
      if (r < 0.42) {
        s.headTilt = (Math.random() - 0.5) * 0.45;
        s.stateTimer = 1.2 + Math.random() * 1.5;
      } else if (r < 0.72) {
        s.state = 'pecking';
        s.peckPhase = 0;
        s.stateTimer = 0.75 + Math.random() * 0.5;
      } else {
        // Short cute hop within safe dry zone
        s.hopFromX = s.x;
        s.hopFromY = s.y;
        if (this.overflowState === 'before') {
          const nx = Math.max(this.width * 0.58, Math.min(this.width * 0.92, s.x + (Math.random() - 0.5) * 140));
          const ny = Math.max(this.height * 0.12, Math.min(this.height * 0.76, s.y + (Math.random() - 0.5) * 120));
          s.targetX = nx;
          s.targetY = ny;
        } else {
          const t = 0.16 + Math.random() * 0.68;
          s.targetX = this.width * (0.78 + t * 0.17);
          s.targetY = this.height * (0.04 + t * 0.13);
        }
        s.facing = s.targetX >= s.x ? 1 : -1;
        s.hopProgress = 0;
        s.state = 'hopping';
        s.stateTimer = 2.0;
      }
    }
  }
}
