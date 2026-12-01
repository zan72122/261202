// Real-time 2D rigid-body physics for the glass pot, dynamic lid, dried corn kernels,
// giant popcorn volume expansion, ceramic bowl, tabletop induction warmer, and steam.

export function computeLayout(width, height) {
  const tableTopY = Math.round(height * 0.67);
  const tableSurfaceY = Math.round(height * 0.855);

  const potCx = Math.round(width * 0.44);
  const warmerW = Math.min(440, Math.round(width * 0.37));
  const warmerH = 54;
  const warmerTopY = tableSurfaceY - warmerH;

  const potW = Math.min(340, Math.round(warmerW * 0.78));
  const potH = Math.min(238, Math.round(height * 0.285));
  const potBottomY = warmerTopY - 2;
  const potTopY = potBottomY - potH;

  const bowlCx = Math.round(width * 0.81);
  const bowlBottomY = tableSurfaceY + 4;
  const bowlH = 112;
  const bowlTopY = bowlBottomY - bowlH;
  const bowlTopHalfW = Math.min(118, Math.round(width * 0.105));
  const bowlBotHalfW = Math.round(bowlTopHalfW * 0.64);

  return {
    width,
    height,
    tableTopY,
    tableSurfaceY,
    warmer: {
      cx: potCx,
      w: warmerW,
      h: warmerH,
      topY: warmerTopY,
      bottomY: tableSurfaceY,
      left: potCx - warmerW * 0.5,
      right: potCx + warmerW * 0.5,
      dialX: potCx + warmerW * 0.34,
      dialY: warmerTopY + warmerH * 0.54,
      dialR: 22,
    },
    pot: {
      cx: potCx,
      w: potW,
      h: potH,
      left: potCx - potW * 0.5,
      right: potCx + potW * 0.5,
      topY: potTopY,
      bottomY: potBottomY,
      wallThickness: 8,
    },
    bowl: {
      cx: bowlCx,
      topY: bowlTopY,
      bottomY: bowlBottomY,
      topHalfW: bowlTopHalfW,
      botHalfW: bowlBotHalfW,
      leftTopX: bowlCx - bowlTopHalfW,
      rightTopX: bowlCx + bowlTopHalfW,
      leftBotX: bowlCx - bowlBotHalfW,
      rightBotX: bowlCx + bowlBotHalfW,
    },
  };
}

// Closest point on segment AB to point P
function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) return { x: ax, y: ay };
  let t = ((px - ax) * abx + (py - ay) * aby) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return { x: ax + abx * t, y: ay + aby * t };
}

export class PopcornSimulation {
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

    for (const b of this.bodies) {
      b.x *= sx;
      b.y *= sy;
    }
    this.lid.x *= sx;
    this.lid.y *= sy;
  }

  reset() {
    const L = this.layout;
    this.elapsed = 0;
    this.playerInteractions = 0;

    // Heat & phase progression
    // 'warming' -> 'avalanche' (THE ONE BIG CHANGE!) -> 'mountain'
    this.phase = 'warming';
    this.avalancheTriggerTime = null;
    this.heat = 0.16; // 0..1.0 (0.82 triggers the big chain-pop avalanche!)
    this.dialAngle = -0.75; // visual knob rotation (-1.1 .. +1.2 rad)
    this.heatPulse = 0;
    this.avalancheTimer = 0;
    this.popQueueCooldown = 0;

    // Dynamic glass lid with wooden knob
    this.lid = {
      x: L.pot.cx,
      y: L.pot.topY - 4,
      vx: 0,
      vy: 0,
      angle: 0,
      vAngle: 0,
      halfW: L.pot.w * 0.5 + 14,
      detached: false,
      liftedPeak: 0,
      draggedBy: null,
    };

    // Rigid bodies: 138 dried corn kernels resting cleanly at the bottom of the glass pot
    this.bodies = [];
    this.spawnInitialKernels();

    // Visual effects: pop burst puffs, rising warm steam, sunlit floating dust motes
    this.puffs = [];
    this.steams = [];
    this.steamTimer = 0.3;
    this.dustMotes = [];
    for (let i = 0; i < 18; i++) {
      this.dustMotes.push({
        x: Math.random() * this.width,
        y: Math.random() * L.tableTopY,
        r: 1.5 + Math.random() * 2.5,
        phase: Math.random() * Math.PI * 2,
        speed: 6 + Math.random() * 10,
      });
    }

    // Active touch/mouse pointers
    this.pointers = new Map();
  }

  spawnInitialKernels() {
    const P = this.layout.pot;
    const total = 132;
    const cols = 22;
    const usableW = P.w - 28;

    for (let i = 0; i < total; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const jitterX = (Math.random() - 0.5) * 7;
      const jitterY = (Math.random() - 0.5) * 3;
      const x = P.left + 14 + (col / (cols - 1)) * usableW + jitterX;
      const y = P.bottomY - 10 - row * 8.6 + jitterY;

      // Distribute popping thresholds organically:
      // A few eager early kernels pop around heat 0.34..0.76, while the huge majority erupt together in the avalanche!
      const isEarlyTeaser = i < 14;
      const popThreshold = isEarlyTeaser
        ? 0.32 + (i / 14) * 0.44 + Math.random() * 0.04
        : 0.80 + Math.random() * 0.24;

      this.bodies.push({
        id: i + 1,
        kind: 'kernel', // 'kernel' | 'swelling' | 'popcorn'
        x,
        y,
        vx: (Math.random() - 0.5) * 14,
        vy: 0,
        r: 7.4,
        targetR: 7.4,
        angle: (Math.random() - 0.5) * 2.2,
        vAngle: 0,
        kernelVariant: i % 3,
        popVariant: Math.floor(Math.random() * 8),
        popThreshold,
        swellTimer: 0,
        popScaleAnim: 0,
        tremblePhase: Math.random() * Math.PI * 2,
        scale: 0.94 + Math.random() * 0.22,
        escapedPot: false,
      });
    }
  }

  countPopped() {
    let n = 0;
    for (const b of this.bodies) {
      if (b.kind === 'popcorn') n++;
    }
    return n;
  }

  isInsidePotRegion(x, y, pad = 0) {
    const P = this.layout.pot;
    return x >= P.left - pad && x <= P.right + pad && y >= P.topY - pad && y <= P.bottomY + pad;
  }

  // Trigger a single kernel to swell briefly and EXPLODE into fluffy popcorn!
  startKernelPop(body, instant = false) {
    if (body.kind !== 'kernel') return;
    if (instant) {
      this.explodeKernel(body);
    } else {
      body.kind = 'swelling';
      body.swellTimer = 0.07 + Math.random() * 0.08;
    }
  }

  explodeKernel(body) {
    if (body.kind === 'popcorn') return;
    const P = this.layout.pot;
    body.kind = 'popcorn';
    // Real geometric volume expansion! Tiny 8.6px kernel -> plump 25..31px fluffy popcorn!
    const popR = (25.5 + Math.random() * 5.2) * body.scale;
    body.r = popR * 0.65;
    body.targetR = popR;
    body.popScaleAnim = 1.0;

    // Energetic real upward pop launch!
    const inAvalanche = this.phase === 'avalanche';
    const launchUp = inAvalanche ? 560 + Math.random() * 440 : 480 + Math.random() * 290;
    // During avalanche, add slight outward horizontal spread so pieces fountain gracefully over BOTH rims & into the bowl!
    const centerBias = (body.x - P.cx) / (P.w * 0.5);
    const spreadX = inAvalanche
      ? centerBias * (120 + Math.random() * 190) + (Math.random() - 0.42) * 260
      : (Math.random() - 0.5) * 210;

    body.vx += spreadX;
    body.vy = -launchUp;
    body.vAngle = (Math.random() - 0.5) * 14;

    // Crisp pop sound + tiny warm white starch burst puff!
    this.audio.playPop(inAvalanche ? 0.85 : 1.0);
    this.addPopPuff(body.x, body.y, popR * 0.9);

    // Subtle knock to immediate neighbors so adjacent kernels jump realistically
    for (const other of this.bodies) {
      if (other === body) continue;
      const dx = other.x - body.x;
      const dy = other.y - body.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < 3200 && dSq > 1) {
        const d = Math.sqrt(dSq);
        const kick = (1 - d / 56) * 185;
        other.vx += (dx / d) * kick;
        other.vy += (dy / d) * kick - 75;
      }
    }
  }

  addPopPuff(x, y, maxR = 26) {
    if (this.puffs.length > 36) this.puffs.shift();
    this.puffs.push({ x, y, r: 6, maxR, alpha: 0.72 });
  }

  addSteam(x, y, vx = 0) {
    if (this.steams.length > 26) this.steams.shift();
    this.steams.push({
      x,
      y,
      vx: vx + (Math.random() - 0.5) * 18,
      vy: -36 - Math.random() * 34,
      r: 12 + Math.random() * 14,
      alpha: 0.34,
      age: 0,
    });
  }

  // Trigger THE ONE BIG CHANGE: Rapid-fire Chain-Pop Popcorn Avalanche that lifts the glass lid!
  triggerAvalanche() {
    if (this.phase !== 'warming') return;
    this.phase = 'avalanche';
    this.avalancheTriggerTime = this.elapsed;
    this.avalancheTimer = 0;
    this.heat = 1.0;
    this.heatPulse = 1.0;
    this.popQueueCooldown = 0;

    // Immediate celebratory opening volley of 5 pops!
    const kernels = this.bodies.filter((b) => b.kind === 'kernel');
    for (let i = 0; i < Math.min(5, kernels.length); i++) {
      this.explodeKernel(kernels[Math.floor(Math.random() * kernels.length)]);
    }
  }

  // === POINTER INTERACTIONS (TAP & DRAG ONLY, SUPER FORGIVING FOR 5-YEAR-OLDS) ===

  onPointerDown(pointerId, x, y) {
    this.audio.unlock();
    this.playerInteractions++;

    const L = this.layout;
    const W = L.warmer;

    // 1. Check tactile rotary heat dial on the tabletop warmer
    if (Math.hypot(x - W.dialX, y - W.dialY) <= 58) {
      this.turnHeatDial(0.11);
      this.pointers.set(pointerId, { type: 'dial', lastX: x, lastY: y });
      return;
    }

    // 2. Check glass lid tap/drag (generous area around lid dome & wooden knob!)
    const lidDistX = Math.abs(x - this.lid.x);
    const lidDistY = Math.abs(y - (this.lid.y - 16));
    if (lidDistX < this.lid.halfW * 0.92 && lidDistY < 46) {
      this.lid.vy = -210;
      this.lid.vAngle += (x < this.lid.x ? 1 : -1) * 1.6;
      this.audio.playGlassBonk(0.85);
      this.addSteam(this.lid.x + (Math.random() - 0.5) * 90, this.lid.y - 6, 0);
      this.heat = Math.min(1.0, this.heat + 0.04);
      this.pointers.set(pointerId, { type: 'lid', lastX: x, lastY: y });
      return;
    }

    // 3. Tapping inside or near the glass pot / popcorn pile!
    this.impulseAtPoint(x, y, true);
    this.pointers.set(pointerId, { type: 'hand', lastX: x, lastY: y, moveAccum: 0 });
  }

  onPointerMove(pointerId, x, y) {
    const p = this.pointers.get(pointerId);
    if (!p) return;

    const dx = x - p.lastX;
    const dy = y - p.lastY;
    const step = Math.hypot(dx, dy);
    p.lastX = x;
    p.lastY = y;

    if (p.type === 'dial') {
      if (step > 6) {
        this.turnHeatDial(Math.min(0.06, step * 0.002));
      }
      return;
    }

    if (p.type === 'lid') {
      this.lid.vy += dy * 6;
      this.lid.vAngle += dx * 0.015;
      if (this.lid.detached) {
        this.lid.vx += dx * 8;
      }
      return;
    }

    // Hand sweeping / stirring through kernels or giant popcorn mountain!
    p.moveAccum = (p.moveAccum || 0) + step;
    let touchedPopcorn = false;
    let touchedKernel = false;

    for (const b of this.bodies) {
      const rx = b.x - x;
      const ry = b.y - y;
      const d = Math.hypot(rx, ry);
      const reach = b.kind === 'popcorn' ? 115 : 85;
      if (d < reach) {
        const w = 1 - d / reach;
        const speedMult = b.kind === 'popcorn' ? 13 : 10;
        b.vx += dx * speedMult * w + (rx / (d + 1)) * 28 * w;
        b.vy += dy * speedMult * w - 45 * w;
        b.vAngle += (dx * 0.09 - dy * 0.05) * w;
        if (b.kind === 'popcorn') touchedPopcorn = true;
        else touchedKernel = true;
      }
    }

    if (p.moveAccum > 26) {
      p.moveAccum = 0;
      if (touchedKernel) {
        this.audio.playKernelClink(0.65);
        this.heat = Math.min(1.0, this.heat + 0.032);
        // Occasionally pop a stirred kernel immediately for tactile joy!
        if (this.phase === 'warming' && Math.random() < 0.42) {
          this.popNearestKernel(x, y, 120);
        }
      }
      if (touchedPopcorn) {
        this.audio.playPopcornRustle(0.75);
      }
    }
  }

  onPointerUp(pointerId) {
    this.pointers.delete(pointerId);
  }

  turnHeatDial(amount) {
    this.heat = Math.min(1.0, this.heat + amount);
    this.heatPulse = 1.0;
    this.audio.playDialClick(this.heat);

    // Turning up the heat gives the kernels an eager sizzle-hop!
    for (const b of this.bodies) {
      if (b.kind === 'kernel') {
        b.vy -= 70 + Math.random() * 90;
        b.vx += (Math.random() - 0.5) * 70;
      }
    }
    this.audio.playKernelClink(0.5);

    if (this.phase === 'warming' && this.heat >= 0.82) {
      this.triggerAvalanche();
    }
  }

  popNearestKernel(x, y, maxDist = 220) {
    let best = null;
    let bestD = maxDist;
    for (const b of this.bodies) {
      if (b.kind !== 'kernel') continue;
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    if (best) {
      this.startKernelPop(best, false);
      return true;
    }
    return false;
  }

  impulseAtPoint(x, y, isTap) {
    let hitAnyPopcorn = false;
    let hitAnyKernel = false;

    for (const b of this.bodies) {
      const dx = b.x - x;
      const dy = b.y - y;
      const d = Math.hypot(dx, dy);
      const radius = b.kind === 'popcorn' ? 145 : 135;
      if (d < radius) {
        const f = 1 - d / radius;
        const nx = d > 1 ? dx / d : Math.random() - 0.5;
        const ny = d > 1 ? dy / d : -1;
        const kick = (b.kind === 'popcorn' ? 380 : 280) * f;
        b.vx += nx * kick + (Math.random() - 0.5) * 90;
        b.vy += ny * kick - 220 * f;
        b.vAngle += (Math.random() - 0.5) * 10 * f;
        if (b.kind === 'popcorn') hitAnyPopcorn = true;
        else hitAnyKernel = true;
      }
    }

    // Even if a 5-year-old taps slightly outside the pot during 'warming', still give a joyful pop & heat boost!
    if (this.phase === 'warming') {
      this.heat = Math.min(1.0, this.heat + 0.052);
      this.heatPulse = 0.8;
      // Pop 1-2 kernels right away so EVERY SINGLE TAP feels immediately hilarious and rewarding!
      const popped = this.popNearestKernel(x, y, 420);
      if (popped && this.heat > 0.45 && Math.random() < 0.5) {
        this.popNearestKernel(x + (Math.random() - 0.5) * 80, y, 420);
      }
      if (!popped && hitAnyKernel) {
        this.audio.playKernelClink(0.7);
      }
      if (this.heat >= 0.82) {
        this.triggerAvalanche();
      }
    } else {
      // After avalanche: tapping pops any leftover stray kernel OR bounces the popcorn mountain!
      if (isTap && Math.random() < 0.7) {
        this.popNearestKernel(x, y, 160);
      }
      if (hitAnyPopcorn) {
        this.audio.playPopcornRustle(0.85);
      } else if (this.isInsidePotRegion(x, y, 30)) {
        this.audio.playGlassBonk(0.5);
      }
    }
  }

  // === MAIN PHYSICS STEP ===

  update(dt) {
    // Sub-step up to 0.25s in <= 0.025s increments for crisp real-time pacing & rock-solid stacking!
    const clamped = Math.min(Math.max(dt, 0), 0.25);
    let remaining = clamped;
    while (remaining > 0.0001) {
      const step = Math.min(remaining, 0.022);
      remaining -= step;
      this.stepPhysics(step);
    }
  }

  stepPhysics(step) {
    this.elapsed += step;
    const L = this.layout;
    const P = L.pot;
    const B = L.bowl;

    // 1. Heat progression (smooth auto-warming insurance ensures avalanche triggers ~34-40s even with ZERO touches!)
    if (this.phase === 'warming') {
      // Auto warming: starts gentle, steadily climbs from 0.16 to 0.82 in ~35 seconds
      const autoRate = this.elapsed < 12 ? 0.016 : 0.0205;
      this.heat = Math.min(1.0, this.heat + autoRate * step);

      // Teaser anticipatory pops as heat climbs through 0.34..0.80
      for (const b of this.bodies) {
        if (b.kind === 'kernel' && this.heat >= b.popThreshold) {
          this.startKernelPop(b, false);
        }
      }

      if (this.heat >= 0.82 || this.elapsed >= 40) {
        this.triggerAvalanche();
      }
    } else if (this.phase === 'avalanche') {
      this.avalancheTimer += step;
      this.popQueueCooldown -= step;

      // Rapid-fire Chain-Pop Symphony! (~22-30 pops/second at peak!)
      if (this.popQueueCooldown <= 0) {
        const unpopped = [];
        for (const b of this.bodies) {
          if (b.kind === 'kernel') unpopped.push(b);
        }

        if (unpopped.length > 6) {
          // Burst 1 to 3 kernels per beat for authentic rapid-fire POP-POP-POPOPON!
          const burst = this.avalancheTimer < 3.6 ? (Math.random() < 0.55 ? 2 : 1) : 1;
          for (let k = 0; k < Math.min(burst, unpopped.length - 4); k++) {
            const pick = unpopped.splice(Math.floor(Math.random() * unpopped.length), 1)[0];
            this.explodeKernel(pick);
          }
          const cadence = this.avalancheTimer < 2.8 ? 0.055 : 0.095;
          this.popQueueCooldown = cadence * (0.65 + Math.random() * 0.7);
        } else {
          // Avalanche complete! Transition to the giant tactile popcorn mountain!
          this.phase = 'mountain';
        }
      }
    } else {
      // Gentle cool-down shimmer after mountain settles
      this.heat = Math.max(0.42, this.heat - step * 0.035);
    }

    // Smooth rotary dial visual angle tracks heat
    const targetDial = -1.05 + this.heat * 2.25;
    this.dialAngle += (targetDial - this.dialAngle) * Math.min(1, step * 7);
    if (this.heatPulse > 0) this.heatPulse = Math.max(0, this.heatPulse - step * 2.4);

    // 2. Warm rising steam wisps from the hot pot
    this.steamTimer -= step * (0.6 + this.heat * 2.0);
    if (this.steamTimer <= 0) {
      this.steamTimer = this.phase === 'avalanche' ? 0.14 : 0.42;
      const sx = P.cx + (Math.random() - 0.5) * (P.w * 0.72);
      const sy = this.lid.detached ? P.topY - 24 : this.lid.y - 6;
      this.addSteam(sx, sy, (Math.random() - 0.5) * 18);
    }

    // 3. Integrate kernels & popcorn bodies
    const gravity = 940;
    let remainingKernels = 0;

    for (const b of this.bodies) {
      if (b.kind === 'kernel') remainingKernels++;

      // Handle swelling kernel right before POP!
      if (b.kind === 'swelling') {
        b.swellTimer -= step;
        b.r = 8.6 + (1 - Math.max(0, b.swellTimer / 0.12)) * 4.5;
        b.x += (Math.random() - 0.5) * 2.6;
        if (b.swellTimer <= 0) {
          this.explodeKernel(b);
        }
      }

      // Smooth spring-in size expansion on freshly popped popcorn
      if (b.kind === 'popcorn' && b.r < b.targetR) {
        b.r = Math.min(b.targetR, b.r + (b.targetR - b.r) * Math.min(1, step * 22) + 0.8);
      }
      if (b.popScaleAnim > 0) {
        b.popScaleAnim = Math.max(0, b.popScaleAnim - step * 5.2);
      }

      // Subtle heat-tremble dance for hot kernels sitting on the pot bottom!
      if (b.kind === 'kernel' && this.heat > 0.28 && b.y > P.bottomY - 38) {
        b.tremblePhase += step * (14 + this.heat * 26);
        if (Math.random() < step * this.heat * 3.8) {
          b.vy -= 45 + this.heat * 105;
          b.vx += (Math.random() - 0.5) * 65;
          if (Math.random() < 0.14) this.audio.playKernelClink(0.35);
        }
      }

      b.vy += gravity * step;
      // Air drag (fluffy popcorn has slightly gentler terminal velocity than dense corn kernels!)
      const airDrag = b.kind === 'popcorn' ? 0.992 : 0.997;
      b.vx *= airDrag;
      b.vy *= airDrag;
      b.vAngle *= 0.96;

      b.x += b.vx * step;
      b.y += b.vy * step;
      b.angle += b.vAngle * step;

      if (!b.escapedPot && (b.y < P.topY - 12 || b.x < P.left - 16 || b.x > P.right + 16)) {
        b.escapedPot = true;
      }
    }

    // 4. Integrate dynamic glass lid
    this.updateLid(step);

    // 5. Multi-iteration rigid-body collision solver (stacking + pot walls + lid + warmer + bowl + table)
    const iterations = 4;
    for (let iter = 0; iter < iterations; iter++) {
      this.resolveCircleCollisions();
      this.resolveEnvironmentCollisions(iter === 0);
    }

    // 6. Update puffs, steam, and sunlit dust motes
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.r += (p.maxR - p.r) * Math.min(1, step * 11) + step * 35;
      p.alpha -= step * 2.6;
      if (p.alpha <= 0) this.puffs.splice(i, 1);
    }

    for (let i = this.steams.length - 1; i >= 0; i--) {
      const s = this.steams[i];
      s.age += step;
      s.x += s.vx * step + Math.sin(s.age * 2.6) * 14 * step;
      s.y += s.vy * step;
      s.r += step * 16;
      s.alpha -= step * 0.18;
      if (s.alpha <= 0) this.steams.splice(i, 1);
    }

    for (const m of this.dustMotes) {
      m.phase += step * 0.7;
      m.x += Math.sin(m.phase) * m.speed * step;
      m.y += Math.cos(m.phase * 0.7) * (m.speed * 0.5) * step;
      if (m.x < 0) m.x += this.width;
      if (m.x > this.width) m.x -= this.width;
    }

    // 7. Update continuous butter sizzle audio
    this.audio.updateSizzle(this.heat, remainingKernels / this.bodies.length);
  }

  updateLid(step) {
    const lid = this.lid;
    const L = this.layout;
    const P = L.pot;
    const restY = P.topY - 4;

    // Gravity pulls the glass lid downward
    const lidGravity = lid.detached ? 920 : 1080;
    lid.vy += lidGravity * step;
    lid.vx *= lid.detached ? 0.985 : 0.9;
    lid.vAngle *= lid.detached ? 0.96 : 0.9;

    lid.x += lid.vx * step;
    lid.y += lid.vy * step;
    lid.angle += lid.vAngle * step;

    if (!lid.detached) {
      // Gently self-center on the rim while seated
      lid.x += (P.cx - lid.x) * Math.min(1, step * 9);
      lid.angle += (0 - lid.angle) * Math.min(1, step * 7);

      // Rest solidly on the glass pot rim
      if (lid.y > restY) {
        if (lid.vy > 110) {
          this.audio.playGlassBonk(Math.min(0.9, lid.vy / 420));
        }
        lid.y = restY;
        lid.vy = -lid.vy * 0.16;
        if (Math.abs(lid.vy) < 18) lid.vy = 0;
      }

      // Track how high the popcorn avalanche pushes the lid!
      const lift = restY - lid.y;
      if (lift > lid.liftedPeak) lid.liftedPeak = lift;

      // Once the rising popcorn mountain pushes the lid high above the rim, it tips dramatically off to the left!
      if (lift > 64 || (this.phase === 'avalanche' && this.countPopped() > 42 && lift > 28)) {
        lid.detached = true;
        lid.vx = -215 - Math.random() * 55;
        lid.vy = -245;
        lid.vAngle = -1.65;
        this.audio.playLidLift();
      }
    } else {
      // Detached glass lid tumbles gracefully and rests squarely ON the oak kitchen table (never clipping below edge!)
      const halfDrop = Math.abs(Math.sin(lid.angle)) * lid.halfW;
      const floorY = L.tableSurfaceY + 2 - halfDrop;
      if (lid.y > floorY) {
        if (lid.vy > 90) this.audio.playGlassBonk(0.6);
        lid.y = floorY;
        lid.vy = -lid.vy * 0.2;
        lid.vx *= 0.72;
        lid.vAngle *= 0.65;
        // Settle gently onto the flat oak table with a tiny realistic resting lean against the warmer
        const restTilt = -0.09;
        lid.angle += (restTilt - lid.angle) * Math.min(1, step * 5);
      }
      // Keep lid cleanly inside the screen & outside the pot body
      const minX = lid.halfW * 0.92 + 12;
      const maxX = this.width - lid.halfW * 0.92 - 12;
      if (lid.x < minX) {
        lid.x = minX;
        lid.vx = Math.abs(lid.vx) * 0.35;
      } else if (lid.x > maxX) {
        lid.x = maxX;
        lid.vx = -Math.abs(lid.vx) * 0.35;
      }
      // Don't clip through left pot wall once slid off to the left
      if (lid.y > P.topY + 12 && lid.x + lid.halfW * 0.84 > P.left - 10 && lid.x < P.cx) {
        lid.x = P.left - 10 - lid.halfW * 0.84;
        lid.vx = -Math.abs(lid.vx) * 0.3;
      }
      // Clamp gentle ceiling
      if (lid.y < 52) {
        lid.y = 52;
        lid.vy = Math.abs(lid.vy) * 0.25;
      }
    }
  }

  // Fast O(N) spatial-grid circle-circle collision solver so 140+ popcorn pieces stack into a real towering mountain!
  resolveCircleCollisions() {
    const cellSize = 66;
    const grid = new Map();
    const bodies = this.bodies;

    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const cx = Math.floor(b.x / cellSize);
      const cy = Math.floor(b.y / cellSize);
      const key = (cx << 16) ^ cy;
      let cell = grid.get(key);
      if (!cell) {
        cell = [];
        grid.set(key, cell);
      }
      cell.push(b);
    }

    const neighborOffsets = [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
      [-1, 1],
    ];

    for (const [key, cellA] of grid.entries()) {
      // Recover cell coordinates from first body in cell
      const cx = Math.floor(cellA[0].x / cellSize);
      const cy = Math.floor(cellA[0].y / cellSize);

      for (const [ox, oy] of neighborOffsets) {
        const cellB = ox === 0 && oy === 0 ? cellA : grid.get(((cx + ox) << 16) ^ (cy + oy));
        if (!cellB) continue;

        const same = cellA === cellB;
        for (let i = 0; i < cellA.length; i++) {
          const a = cellA[i];
          const jStart = same ? i + 1 : 0;
          for (let j = jStart; j < cellB.length; j++) {
            const b = cellB[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            // Slightly tighter collision radius (~0.84x visual) so fluffy popcorn puffs interlock naturally!
            const minDist = (a.r + b.r) * 0.84;
            const dSq = dx * dx + dy * dy;
            if (dSq >= minDist * minDist || dSq < 1e-6) continue;

            const d = Math.sqrt(dSq);
            const nx = dx / d;
            const ny = dy / d;
            const overlap = minDist - d;

            // Lighter popcorn vs denser kernel mass ratio
            const mA = a.kind === 'popcorn' ? 1.0 : 0.7;
            const mB = b.kind === 'popcorn' ? 1.0 : 0.7;
            const invSum = 1 / (mA + mB);

            const sep = overlap * 0.78;
            a.x -= nx * sep * mB * invSum;
            a.y -= ny * sep * mB * invSum;
            b.x += nx * sep * mA * invSum;
            b.y += ny * sep * mA * invSum;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal < 0) {
              const restitution = a.kind === 'popcorn' && b.kind === 'popcorn' ? 0.22 : 0.34;
              const jImp = (-(1 + restitution) * velAlongNormal) * invSum;
              a.vx -= jImp * mB * nx;
              a.vy -= jImp * mB * ny;
              b.vx += jImp * mA * nx;
              b.vy += jImp * mA * ny;

              // Gentle tangential friction lets popcorn build tall natural pyramid slopes!
              const tx = -ny;
              const ty = nx;
              const vt = rvx * tx + rvy * ty;
              const fric = vt * 0.16 * invSum;
              a.vx += fric * mB * tx;
              a.vy += fric * mB * ty;
              b.vx -= fric * mA * tx;
              b.vy -= fric * mA * ty;
            }
          }
        }
      }
    }
  }

  resolveEnvironmentCollisions(emitAudio) {
    const L = this.layout;
    const P = L.pot;
    const W = L.warmer;
    const B = L.bowl;
    const lid = this.lid;
    const wallR = P.wallThickness * 0.5;

    // Lid rotated underside segment endpoints
    const cosL = Math.cos(lid.angle);
    const sinL = Math.sin(lid.angle);
    const lidAx = lid.x - cosL * lid.halfW;
    const lidAy = lid.y - sinL * lid.halfW;
    const lidBx = lid.x + cosL * lid.halfW;
    const lidBy = lid.y + sinL * lid.halfW;

    for (const b of this.bodies) {
      const br = b.r * 0.88;

      // 1. Glass Pot Left Wall Capsule (contains inside AND deflects outside cleanly!)
      {
        const cp = closestPointOnSegment(b.x, b.y, P.left, P.topY + 4, P.left, P.bottomY);
        const dx = b.x - cp.x;
        const dy = b.y - cp.y;
        const d = Math.hypot(dx, dy);
        const minD = br + wallR;
        if (d < minD && d > 1e-5) {
          const nx = dx / d;
          const ny = dy / d;
          b.x = cp.x + nx * minD;
          b.y = cp.y + ny * minD;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= 1.32 * vn * nx;
            b.vy -= 1.32 * vn * ny;
            b.vAngle += ny * 0.4;
          }
        }
      }

      // 2. Glass Pot Right Wall Capsule
      {
        const cp = closestPointOnSegment(b.x, b.y, P.right, P.topY + 4, P.right, P.bottomY);
        const dx = b.x - cp.x;
        const dy = b.y - cp.y;
        const d = Math.hypot(dx, dy);
        const minD = br + wallR;
        if (d < minD && d > 1e-5) {
          const nx = dx / d;
          const ny = dy / d;
          b.x = cp.x + nx * minD;
          b.y = cp.y + ny * minD;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= 1.32 * vn * nx;
            b.vy -= 1.32 * vn * ny;
          }
        }
      }

      // 3. Glass Pot Floor (inside pot width)
      if (b.x > P.left - 2 && b.x < P.right + 2 && b.y < P.bottomY + 14) {
        if (b.y + br > P.bottomY) {
          b.y = P.bottomY - br;
          if (b.vy > 0) {
            b.vy = -b.vy * (b.kind === 'popcorn' ? 0.28 : 0.42);
            b.vx *= 0.84;
            b.vAngle *= 0.8;
          }
        }
      }

      // 4. Tabletop Induction Warmer solid housing (below pot on the oak table)
      if (b.y + br > W.topY && b.y - br < W.bottomY && b.x + br > W.left && b.x - br < W.right) {
        // Only push bodies that are outside the pot interior
        if (b.x < P.left || b.x > P.right || b.y > P.bottomY) {
          const penTop = b.y + br - W.topY;
          const penLeft = b.x + br - W.left;
          const penRight = W.right - (b.x - br);
          if (penTop <= penLeft && penTop <= penRight) {
            b.y = W.topY - br;
            if (b.vy > 0) {
              b.vy = -b.vy * 0.25;
              b.vx *= 0.85;
            }
          } else if (penLeft < penRight) {
            b.x = W.left - br;
            if (b.vx > 0) b.vx = -b.vx * 0.3;
          } else {
            b.x = W.right + br;
            if (b.vx < 0) b.vx = -b.vx * 0.3;
          }
        }
      }

      // 5. White Ceramic Bowl (left slanted wall, right slanted wall, bottom)
      const bowlSegs = [
        [B.leftTopX, B.topY, B.leftBotX, B.bottomY - 6],
        [B.rightTopX, B.topY, B.rightBotX, B.bottomY - 6],
        [B.leftBotX, B.bottomY - 6, B.rightBotX, B.bottomY - 6],
      ];
      for (const [ax, ay, bx, by] of bowlSegs) {
        const cp = closestPointOnSegment(b.x, b.y, ax, ay, bx, by);
        const dx = b.x - cp.x;
        const dy = b.y - cp.y;
        const d = Math.hypot(dx, dy);
        const minD = br + 6;
        if (d < minD && d > 1e-5) {
          const nx = dx / d;
          const ny = dy / d;
          b.x = cp.x + nx * minD;
          b.y = cp.y + ny * minD;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= 1.28 * vn * nx;
            b.vy -= 1.28 * vn * ny;
            b.vx *= 0.92;
          }
        }
      }

      // 6. Dynamic Glass Lid Collision! (Popcorn physically bonks and LIFTS the lid!)
      if (!lid.detached) {
        const cp = closestPointOnSegment(b.x, b.y, lidAx, lidAy, lidBx, lidBy);
        const dx = b.x - cp.x;
        const dy = b.y - cp.y;
        const d = Math.hypot(dx, dy);
        const minD = br + 8;
        if (d < minD && d > 1e-5) {
          const nx = dx / d;
          const ny = dy / d;
          const pen = minD - d;

          // Push popcorn down slightly, AND push the glass lid UP!
          b.x += nx * pen * 0.72;
          b.y += ny * pen * 0.72;

          if (ny > 0.25) {
            // Popcorn hit the underside of the lid!
            const relVy = b.vy - lid.vy;
            if (relVy < 0) {
              const upwardForce = Math.min(260, -relVy * 0.42 + (this.phase === 'avalanche' ? 46 : 18));
              lid.vy -= upwardForce * 0.34;
              // Torque tilt depending on where the popcorn struck!
              const lever = (b.x - lid.x) / lid.halfW;
              lid.vAngle += lever * upwardForce * 0.0042;
              b.vy = Math.abs(b.vy) * 0.36;
              if (emitAudio && -relVy > 130) {
                this.audio.playGlassBonk(Math.min(0.85, -relVy / 520));
              }
            }
            // Sustained rising popcorn mountain pressure pushes lid steadily upward!
            if (pen > 1.5) {
              lid.y -= pen * (this.phase === 'avalanche' ? 0.48 : 0.22);
              lid.vy = Math.min(lid.vy, -32);
            }
          }
        }
      }

      // 7. Oak Wooden Kitchen Table Surface & Screen Walls
      const tableY = L.tableSurfaceY + 6;
      if (b.y + br > tableY) {
        b.y = tableY - br;
        if (b.vy > 0) {
          b.vy = -b.vy * 0.24;
          b.vx *= 0.8;
          b.vAngle *= 0.78;
        }
      }
      if (b.y - br < 14) {
        b.y = 14 + br;
        if (b.vy < 0) b.vy = -b.vy * 0.3;
      }
      if (b.x - br < 12) {
        b.x = 12 + br;
        if (b.vx < 0) b.vx = -b.vx * 0.4;
      } else if (b.x + br > L.width - 12) {
        b.x = L.width - 12 - br;
        if (b.vx > 0) b.vx = -b.vx * 0.4;
      }
    }
  }
}
