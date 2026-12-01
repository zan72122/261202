// 3D Fibonacci-Sphere Backlit Dandelion Puffballs, Wind-Reactive Meadow Grass, Clovers & 600+ Flying Seeds
(function (global) {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class DandelionHead {
    constructor(cfg, rand) {
      this.baseX = cfg.baseX;
      this.baseY = cfg.baseY;
      this.stemH = cfg.stemH;
      this.radius = cfg.radius;
      this.depth = cfg.depth; // 0.72 (mid-back) .. 1.08 (hero foreground)
      this.naturalLean = cfg.lean || 0;

      // Elastic stalk bending physics
      this.bend = 0;
      this.bendVel = 0;
      this.headX = this.baseX;
      this.headY = this.baseY - this.stemH;

      // Regrowth rise animation (1 = fully grown upright, 0 = tucked in grass)
      this.rise = 1;
      this.riseDelay = 0;

      // Generate ~82 individual 3D Fibonacci-sphere seeds!
      this.seedCount = cfg.seedCount || 84;
      this.seeds = [];
      this._populateSeeds(rand);
    }

    _populateSeeds(rand) {
      this.seeds.length = 0;
      const N = this.seedCount;
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < N; i++) {
        // Skip bottom narrow cone where stem enters the receptacle (y > 0.86)
        const y = -0.96 + (i / (N - 1)) * 1.76;
        const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = goldenAngle * i + rand() * 0.12;
        const nx = Math.cos(theta) * rAtY;
        const nz = Math.sin(theta) * rAtY;
        const ny = y;

        this.seeds.push({
          nx,
          ny,
          nz,
          attached: true,
          lenScale: 0.90 + rand() * 0.18,
          grip: 0.45 + rand() * 0.55,
          flutterPhase: rand() * Math.PI * 2,
          // Precomputed tiny pappus starburst angles for crisp fast rendering
          rot: rand() * Math.PI * 2,
        });
      }
      // Sort back-to-front by nz so front backlit silk layers cleanly over the green receptacle!
      this.seeds.sort((a, b) => a.nz - b.nz);
      this.attachedCount = N;
    }

    regrow(rand, delaySec) {
      this._populateSeeds(rand);
      this.rise = 0;
      this.riseDelay = delaySec;
      this.bend = (rand() - 0.5) * 0.18;
      this.bendVel = 0;
    }

    update(dt, wind, time, spawnFlyingSeed) {
      if (this.rise < 1) {
        if (this.riseDelay > 0) {
          this.riseDelay -= dt;
        } else {
          this.rise = Math.min(1, this.rise + dt * 0.72);
        }
      }
      const riseEase = smoothstep(0, 1, this.rise);
      const effH = this.stemH * lerp(0.18, 1.0, riseEase);

      // Sample local wind at the puffball head
      const w = wind.sample(this.headX, this.headY);

      // Elastic stalk bending torque from wind
      const targetBend = clamp(this.naturalLean + w.vx * 0.00145, -0.78, 0.92);
      const k = 20.5;
      const damp = 4.6;
      this.bendVel += ((targetBend - this.bend) * k - this.bendVel * damp) * dt;
      this.bend += this.bendVel * dt;

      // Tip position from elastic arc
      this.headX = this.baseX + Math.sin(this.bend) * effH;
      this.headY = this.baseY - Math.cos(this.bend) * effH;

      // During strong winds (like the BIG SPRING GUST!), strip seeds naturally in real time!
      const windSpeed = Math.hypot(w.vx, w.vy);
      if (this.attachedCount > 0 && riseEase > 0.85 && windSpeed > 145) {
        // Strip rate scales dramatically with wind speed so a roaring gust strips the whole sphere cleanly!
        const intensity = clamp((windSpeed - 145) / 220, 0, 2.2);
        let detached = 0;
        const maxPerFrame = Math.ceil(3 + intensity * 10);

        for (let i = 0; i < this.seeds.length && detached < maxPerFrame; i++) {
          const s = this.seeds[i];
          if (!s.attached) continue;
          const windAlign = (s.nx * w.vx + s.ny * w.vy) / (windSpeed || 1);
          const detachProb = (0.08 + intensity * 0.36) * (1.28 - s.grip * 0.45) * (0.85 + windAlign * 0.4);
          if (Math.random() < detachProb * dt * 32) {
            this._releaseSeed(s, w.vx, w.vy, spawnFlyingSeed);
            detached++;
          }
        }
      }
    }

    _releaseSeed(s, wx, wy, spawnFlyingSeed) {
      s.attached = false;
      this.attachedCount--;
      const r = this.radius * s.lenScale;
      const sx = this.headX + s.nx * r;
      const sy = this.headY + s.ny * r;
      const outVx = s.nx * 55 + wx * 0.72 + (Math.random() - 0.5) * 45;
      const outVy = s.ny * 55 + wy * 0.72 - 32 + (Math.random() - 0.5) * 35;
      spawnFlyingSeed(sx, sy, outVx, outVy, this.depth);
    }

    // Direct tactile finger brush or tap detachment — removes ONLY seeds right where the finger touched!
    interact(x, y, vx, vy, radius, maxRelease, spawnFlyingSeed) {
      if (this.rise < 0.75) return 0;
      const distToHead = Math.hypot(x - this.headX, y - this.headY);
      if (distToHead > this.radius + radius) return 0;

      // Elastic stem wobble response to touch!
      this.bendVel += clamp((vx * 0.008) + ((this.headX - x) * 0.014), -3.6, 3.6);

      if (this.attachedCount === 0) return 0;

      let released = 0;
      // Collect candidate seeds closest to the finger point for genuine partial-peel visual accuracy!
      const candidates = [];
      for (let i = 0; i < this.seeds.length; i++) {
        const s = this.seeds[i];
        if (!s.attached) continue;
        const tipX = this.headX + s.nx * this.radius;
        const tipY = this.headY + s.ny * this.radius;
        const d = Math.hypot(tipX - x, tipY - y);
        if (d < radius + 28) {
          candidates.push({ s, d });
        }
      }
      candidates.sort((a, b) => a.d - b.d);

      for (let i = 0; i < candidates.length && released < maxRelease; i++) {
        const { s } = candidates[i];
        const pushVx = vx * 0.55 + s.nx * 75 + (Math.random() - 0.5) * 40;
        const pushVy = vy * 0.55 + s.ny * 75 - 42 + (Math.random() - 0.5) * 35;
        this._releaseSeed(s, pushVx, pushVy, spawnFlyingSeed);
        released++;
      }
      return released;
    }

    draw(ctx, time, wind) {
      const riseEase = smoothstep(0, 1, this.rise);
      if (riseEase <= 0.02) return;

      const hx = this.headX;
      const hy = this.headY;
      const R = this.radius * lerp(0.55, 1.0, riseEase);
      const coreR = R * 0.21;
      const ratio = this.attachedCount / this.seedCount;

      ctx.save();

      // 1) Hollow botanical dandelion stem (pale sunlit green with natural warm purple-reddish tint near top)
      const midX = lerp(this.baseX, hx, 0.5) - Math.sin(this.bend) * this.stemH * 0.14;
      const midY = lerp(this.baseY, hy, 0.5);
      const stemW = 5.4 * this.depth;

      const stemGrad = ctx.createLinearGradient(this.baseX, this.baseY, hx, hy);
      stemGrad.addColorStop(0, '#4d7a31');
      stemGrad.addColorStop(0.55, '#78a54a');
      stemGrad.addColorStop(0.88, '#95ab5d');
      stemGrad.addColorStop(1, '#a59373');
      ctx.strokeStyle = stemGrad;
      ctx.lineWidth = stemW;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.baseX, this.baseY);
      ctx.quadraticCurveTo(midX, midY, hx, hy + coreR * 0.45);
      ctx.stroke();

      // Sunlit left rim highlight on stem
      ctx.strokeStyle = 'rgba(235, 248, 185, 0.42)';
      ctx.lineWidth = stemW * 0.32;
      ctx.beginPath();
      ctx.moveTo(this.baseX - 1.5, this.baseY);
      ctx.quadraticCurveTo(midX - 1.5, midY, hx - 1.2, hy + coreR * 0.45);
      ctx.stroke();

      // 2) Recurved green bracts (総苞片) curving downward just beneath the receptacle!
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(this.bend * 0.55);

      const bractAngles = [-0.72, -0.42, -0.15, 0.15, 0.42, 0.72];
      for (let i = 0; i < bractAngles.length; i++) {
        const a = bractAngles[i];
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = i % 2 === 0 ? '#5c8439' : '#709846';
        ctx.beginPath();
        ctx.moveTo(-3.2 * this.depth, coreR * 0.2);
        ctx.quadraticCurveTo(0, coreR * 1.15, 2.2 * this.depth, coreR * 1.75);
        ctx.quadraticCurveTo(4.2 * this.depth, coreR * 0.9, 3.2 * this.depth, coreR * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 3) Backlit translucent silk sphere aura (real optical scattering of afternoon sun through fluff!)
      if (ratio > 0.05) {
        const aura = ctx.createRadialGradient(-R * 0.2, -R * 0.22, coreR, 0, 0, R * 1.16);
        aura.addColorStop(0, `rgba(255, 253, 245, ${0.34 * ratio})`);
        aura.addColorStop(0.55, `rgba(255, 254, 248, ${0.26 * ratio})`);
        aura.addColorStop(0.84, `rgba(255, 255, 252, ${0.36 * ratio})`);
        aura.addColorStop(1, 'rgba(255, 255, 252, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.16, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle breeze micro-flutter offset
      const wSample = wind.sample(hx, hy);
      const flutterAmp = clamp(Math.hypot(wSample.vx, wSample.vy) * 0.015, 0.4, 3.5);

      // 4) BACK HEMISPHERE SEEDS (nz < 0) — batched paths for ultra-fast silky 60fps rendering!
      this._drawHemisphereBatched(ctx, R, coreR, time, flutterAmp, false);

      // 5) REAL PALE-GREEN PITTED DOME RECEPTACLE (花托) — visibly revealed as seeds fly away!
      const recGrad = ctx.createRadialGradient(-coreR * 0.3, -coreR * 0.35, 1, 0, 0, coreR * 1.15);
      recGrad.addColorStop(0, '#eef1d2');
      recGrad.addColorStop(0.55, '#c9d49e');
      recGrad.addColorStop(1, '#8ca064');
      ctx.fillStyle = recGrad;
      ctx.beginPath();
      ctx.ellipse(0, coreR * 0.08, coreR * 1.05, coreR * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tiny real pitted seed-socket dots on the pale-green dome (adorable polka-dot bare dandelion head!)
      ctx.fillStyle = 'rgba(110, 126, 74, 0.55)';
      ctx.beginPath();
      for (let d = 0; d < 16; d++) {
        const ang = d * 2.39996;
        const rad = Math.sqrt((d + 0.5) / 16) * coreR * 0.84;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad * 0.72 + coreR * 0.06;
        ctx.moveTo(px + 1.35 * this.depth, py);
        ctx.arc(px, py, 1.35 * this.depth, 0, Math.PI * 2);
      }
      ctx.fill();

      // 6) FRONT HEMISPHERE SEEDS (nz >= 0) — crisp backlit gossamer crowns!
      this._drawHemisphereBatched(ctx, R, coreR, time, flutterAmp, true);

      ctx.restore();
      ctx.restore();
    }

    _drawHemisphereBatched(ctx, R, coreR, time, flutterAmp, isFront) {
      const rInner = coreR * 0.92;
      const rMid = R * 0.34;
      const tuftR = (isFront ? 10.5 : 8.8) * this.depth;

      // Pass A: Achene seed bases
      ctx.strokeStyle = isFront ? 'rgba(122, 92, 52, 0.78)' : 'rgba(128, 106, 74, 0.45)';
      ctx.lineWidth = isFront ? 1.8 : 1.3;
      ctx.beginPath();
      for (let i = 0; i < this.seeds.length; i++) {
        const s = this.seeds[i];
        if (!s.attached || (isFront ? s.nz < 0 : s.nz >= 0)) continue;
        ctx.moveTo(s.nx * rInner, s.ny * rInner);
        ctx.lineTo(s.nx * rMid, s.ny * rMid);
      }
      ctx.stroke();

      // Pass B: Translucent white radiating beaks
      ctx.strokeStyle = isFront ? 'rgba(252, 250, 244, 0.72)' : 'rgba(232, 232, 224, 0.36)';
      ctx.lineWidth = isFront ? 1.0 : 0.8;
      ctx.beginPath();
      for (let i = 0; i < this.seeds.length; i++) {
        const s = this.seeds[i];
        if (!s.attached || (isFront ? s.nz < 0 : s.nz >= 0)) continue;
        const fl = Math.sin(time * 5.2 + s.flutterPhase) * flutterAmp;
        const rOuter = R * s.lenScale;
        ctx.moveTo(s.nx * rMid, s.ny * rMid);
        ctx.lineTo(s.nx * rOuter + fl * 0.5, s.ny * rOuter + fl * 0.3);
      }
      ctx.stroke();

      // Pass C: Soft gossamer backlit puff discs
      ctx.fillStyle = isFront ? 'rgba(255, 255, 252, 0.25)' : 'rgba(235, 240, 234, 0.14)';
      ctx.beginPath();
      for (let i = 0; i < this.seeds.length; i++) {
        const s = this.seeds[i];
        if (!s.attached || (isFront ? s.nz < 0 : s.nz >= 0)) continue;
        const fl = Math.sin(time * 5.2 + s.flutterPhase) * flutterAmp;
        const rOuter = R * s.lenScale;
        const ox = s.nx * rOuter + fl * 0.5;
        const oy = s.ny * rOuter + fl * 0.3;
        ctx.moveTo(ox + tuftR * 0.92, oy);
        ctx.arc(ox, oy, tuftR * 0.92, 0, Math.PI * 2);
      }
      ctx.fill();

      // Pass D: Crisp radial silk parachute starburst filaments
      ctx.strokeStyle = isFront ? 'rgba(255, 255, 252, 0.78)' : 'rgba(236, 240, 235, 0.38)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let i = 0; i < this.seeds.length; i++) {
        const s = this.seeds[i];
        if (!s.attached || (isFront ? s.nz < 0 : s.nz >= 0)) continue;
        const fl = Math.sin(time * 5.2 + s.flutterPhase) * flutterAmp;
        const rOuter = R * s.lenScale;
        const ox = s.nx * rOuter + fl * 0.5;
        const oy = s.ny * rOuter + fl * 0.3;
        for (let k = 0; k < 6; k++) {
          const a = s.rot + (k * Math.PI) / 3;
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox + Math.cos(a) * tuftR, oy + Math.sin(a) * tuftR);
        }
      }
      ctx.stroke();
    }
  }

  class MeadowWorld {
    constructor(stageW, stageH, sprites) {
      this.stageW = stageW;
      this.stageH = stageH;
      this.sprites = sprites;
      this.rand = mulberry32(4172026);
      this.time = 0;

      // Drifting afternoon clouds
      this.clouds = [
        { x: 180, y: 120, scale: 1.15, speed: 6 },
        { x: 690, y: 88, scale: 0.92, speed: 4.5 },
        { x: 1120, y: 148, scale: 1.28, speed: 7.2 },
      ];

      // 8 Hero 3D Dandelion Puffballs across the sunlit park lawn (total ~680 real attached seeds!)
      const configs = [
        { baseX: 165,  baseY: 890, stemH: 370, radius: 66, depth: 0.86, lean: -0.05, seedCount: 80 },
        { baseX: 315,  baseY: 905, stemH: 475, radius: 84, depth: 1.04, lean:  0.04, seedCount: 92 },
        { baseX: 470,  baseY: 885, stemH: 330, radius: 62, depth: 0.82, lean: -0.04, seedCount: 78 },
        { baseX: 615,  baseY: 912, stemH: 505, radius: 90, depth: 1.08, lean:  0.02, seedCount: 96 },
        { baseX: 775,  baseY: 892, stemH: 390, radius: 70, depth: 0.90, lean: -0.03, seedCount: 82 },
        { baseX: 925,  baseY: 910, stemH: 465, radius: 82, depth: 1.02, lean:  0.05, seedCount: 90 },
        { baseX: 1085, baseY: 888, stemH: 350, radius: 64, depth: 0.84, lean: -0.06, seedCount: 78 },
        { baseX: 1185, baseY: 908, stemH: 425, radius: 74, depth: 0.94, lean: -0.03, seedCount: 84 },
      ];
      this.dandelions = configs.map((c) => new DandelionHead(c, this.rand));

      // 3 bright real yellow dandelion blossoms tucked lower among the grass for botanical authenticity
      this.yellowFlowers = [
        { baseX: 235, baseY: 885, stemH: 195, r: 24, bend: 0, bendVel: 0 },
        { baseX: 702, baseY: 895, stemH: 175, r: 22, bend: 0, bendVel: 0 },
        { baseX: 1010, baseY: 890, stemH: 205, r: 25, bend: 0, bendVel: 0 },
      ];

      // 155 layered blades of grass (back + front depth planes)
      this.backGrass = this._makeGrass(68, true);
      this.frontGrass = this._makeGrass(88, false);

      // 11 foreground white clover clusters (シロツメクサ)
      this.clovers = [];
      for (let i = 0; i < 11; i++) {
        this.clovers.push({
          x: 65 + i * 114 + (this.rand() - 0.5) * 48,
          y: 785 + this.rand() * 72,
          stemH: 52 + this.rand() * 44,
          scale: 0.78 + this.rand() * 0.45,
          bend: 0,
          bendVel: 0,
          phase: this.rand() * Math.PI * 2,
        });
      }

      // Free-flying aerodynamic dandelion seeds (can comfortably animate 650+ at 60fps!)
      this.flyingSeeds = [];
      // Seed 5 gentle ambient floating fluff seeds right at start so the air feels immediately alive!
      for (let i = 0; i < 5; i++) {
        this.spawnFlyingSeed(
          160 + this.rand() * 960,
          140 + this.rand() * 340,
          18 + this.rand() * 14,
          -4 + this.rand() * 8,
          0.7 + this.rand() * 0.5
        );
      }

      // Subtle translucent wind-stream ribbons visible during fast gusts & strong swipes
      this.windRibbons = [];

      // Subtle sunlit ambient pollen/air motes
      this.motes = [];
      for (let i = 0; i < 28; i++) {
        this.motes.push({
          x: this.rand() * stageW,
          y: this.rand() * stageH * 0.85,
          r: 1.3 + this.rand() * 2.2,
          phase: this.rand() * Math.PI * 2,
        });
      }
    }

    _makeGrass(count, isBack) {
      const list = [];
      for (let i = 0; i < count; i++) {
        const x = -140 + (i / (count - 1)) * (this.stageW + 280) + (this.rand() - 0.5) * 28;
        const h = isBack ? (130 + this.rand() * 145) : (105 + this.rand() * 160);
        const w = isBack ? (5 + this.rand() * 5) : (7 + this.rand() * 7.5);
        const hue = isBack ? (94 + this.rand() * 20) : (84 + this.rand() * 26);
        const sat = isBack ? (34 + this.rand() * 14) : (44 + this.rand() * 18);
        const lit = isBack ? (28 + this.rand() * 12) : (30 + this.rand() * 18);
        list.push({
          x,
          y: this.stageH + 26 + this.rand() * 24,
          h,
          w,
          lean: (this.rand() - 0.5) * 0.38,
          bend: 0,
          bendVel: 0,
          color: `hsl(${hue.toFixed(0)}, ${sat.toFixed(0)}%, ${lit.toFixed(0)}%)`,
          tipColor: `hsl(${(hue - 6).toFixed(0)}, ${(sat + 10).toFixed(0)}%, ${(lit + 18).toFixed(0)}%)`,
          phase: this.rand() * Math.PI * 2,
        });
      }
      return list;
    }

    spawnFlyingSeed(x, y, vx, vy, depth = 1.0) {
      // Vary depth nicely so some seeds soar close to the camera lens with soft foreground bokeh!
      const z = clamp(depth + (this.rand() - 0.45) * 0.45, 0.52, 1.58);
      this.flyingSeeds.push({
        x,
        y,
        vx,
        vy,
        z,
        angle: (this.rand() - 0.5) * 0.5,
        angVel: (this.rand() - 0.5) * 1.4,
        phase: this.rand() * Math.PI * 2,
        flutterFreq: 1.6 + this.rand() * 1.8,
        age: 0,
        maxAge: 20 + this.rand() * 12,
      });
      if (this.flyingSeeds.length > 720) {
        this.flyingSeeds.shift();
      }
    }

    spawnWindRibbon(x, y, vx, vy, alpha = 0.22) {
      this.windRibbons.push({
        pts: [{ x, y }],
        vx,
        vy,
        life: 0,
        maxLife: 0.85 + this.rand() * 0.55,
        alpha,
      });
      if (this.windRibbons.length > 26) this.windRibbons.shift();
    }

    getTotalAttachedSeeds() {
      let sum = 0;
      for (let i = 0; i < this.dandelions.length; i++) sum += this.dandelions[i].attachedCount;
      return sum;
    }

    getMaxSeeds() {
      let sum = 0;
      for (let i = 0; i < this.dandelions.length; i++) sum += this.dandelions[i].seedCount;
      return sum;
    }

    regrowAllDandelions() {
      for (let i = 0; i < this.dandelions.length; i++) {
        this.dandelions[i].regrow(this.rand, i * 0.22);
      }
    }

    // Interact with puffballs directly (swipe or tap)
    brushPuffballs(x, y, vx, vy, radius, maxPerHead) {
      let totalReleased = 0;
      const spawner = (sx, sy, svx, svy, d) => this.spawnFlyingSeed(sx, sy, svx, svy, d);
      for (let i = 0; i < this.dandelions.length; i++) {
        totalReleased += this.dandelions[i].interact(x, y, vx, vy, radius, maxPerHead, spawner);
      }
      // Also bump yellow flowers & clovers gently if touched
      for (let i = 0; i < this.yellowFlowers.length; i++) {
        const f = this.yellowFlowers[i];
        const fx = f.baseX + Math.sin(f.bend) * f.stemH;
        const fy = f.baseY - Math.cos(f.bend) * f.stemH;
        if (Math.hypot(x - fx, y - fy) < radius + 40) {
          f.bendVel += clamp(vx * 0.01, -4, 4);
        }
      }
      return totalReleased;
    }

    update(dt, wind, gustStrength) {
      this.time += dt;
      const spawner = (sx, sy, svx, svy, d) => this.spawnFlyingSeed(sx, sy, svx, svy, d);

      // 1) Drift clouds faster during the big gust!
      const cloudMult = 1 + gustStrength * 5.2;
      for (let i = 0; i < this.clouds.length; i++) {
        const cl = this.clouds[i];
        cl.x += cl.speed * cloudMult * dt;
        if (cl.x > this.stageW + 280) cl.x = -280;
      }

      // 2) Update all 8 3D Dandelion Puffballs
      for (let i = 0; i < this.dandelions.length; i++) {
        this.dandelions[i].update(dt, wind, this.time, spawner);
      }

      // 3) Update yellow dandelion blossoms
      for (let i = 0; i < this.yellowFlowers.length; i++) {
        const f = this.yellowFlowers[i];
        const w = wind.sample(f.baseX, f.baseY - f.stemH);
        const target = clamp(w.vx * 0.0014, -0.7, 0.85);
        f.bendVel += ((target - f.bend) * 24 - f.bendVel * 5) * dt;
        f.bend += f.bendVel * dt;
      }

      // 4) Update grass blades & clovers with local wind samples
      const updateGrassList = (arr) => {
        for (let i = 0; i < arr.length; i++) {
          const g = arr[i];
          const w = wind.sample(clamp(g.x, 0, this.stageW), g.y - g.h * 0.75);
          const target = clamp(g.lean + w.vx * 0.0020 + Math.sin(this.time * 2.1 + g.phase) * 0.035, -0.95, 1.18);
          g.bendVel += ((target - g.bend) * 26 - g.bendVel * 5.2) * dt;
          g.bend += g.bendVel * dt;
        }
      };
      updateGrassList(this.backGrass);
      updateGrassList(this.frontGrass);

      for (let i = 0; i < this.clovers.length; i++) {
        const cl = this.clovers[i];
        const w = wind.sample(cl.x, cl.y - cl.stemH);
        const target = clamp(w.vx * 0.0016 + Math.sin(this.time * 1.8 + cl.phase) * 0.04, -0.75, 0.9);
        cl.bendVel += ((target - cl.bend) * 22 - cl.bendVel * 4.8) * dt;
        cl.bend += cl.bendVel * dt;
      }

      // 5) During the BIG SPRING GUST, sweep in extra sunlit seeds from the off-screen upwind meadow
      //    so the whole sky fills with a glorious, unmistakable sunlit dandelion snowstorm!
      if (gustStrength > 0.22 && this.flyingSeeds.length < 560) {
        const spawnCount = Math.floor(gustStrength * 3.8 + (Math.random() < (gustStrength * 3.8) % 1 ? 1 : 0));
        for (let i = 0; i < spawnCount; i++) {
          this.spawnFlyingSeed(
            -40 - this.rand() * 80,
            70 + this.rand() * 680,
            240 + this.rand() * 210,
            -75 + this.rand() * 140,
            0.55 + this.rand() * 0.95
          );
        }
      }

      // Spawn subtle translucent air-stream ribbons during strong gust!
      if (gustStrength > 0.25 && Math.random() < dt * 8.5 * gustStrength) {
        this.spawnWindRibbon(
          -60 + this.rand() * 320,
          75 + this.rand() * 580,
          360 + gustStrength * 280,
          -35 + this.rand() * 70,
          0.11 + gustStrength * 0.14
        );
      }

      // 6) Update aerodynamic parachute physics for all free-flying seeds!
      for (let i = this.flyingSeeds.length - 1; i >= 0; i--) {
        const s = this.flyingSeeds[i];
        s.age += dt;

        const w = wind.sample(s.x, s.y);
        // Parachute air drag tightly couples lightweight fluff to local wind vortices!
        const flutterX = Math.sin(this.time * s.flutterFreq + s.phase) * 22;
        const flutterY = Math.cos(this.time * (s.flutterFreq * 1.18) + s.phase) * 16;
        // Very slow terminal descent in still air (~14 px/s) so seeds float dreamily!
        const targetVx = (w.vx + flutterX) * (0.72 + s.z * 0.32);
        const targetVy = (w.vy + 14 + flutterY) * (0.72 + s.z * 0.32);

        const drag = 1 - Math.pow(0.08, dt);
        s.vx += (targetVx - s.vx) * drag;
        s.vy += (targetVy - s.vy) * drag;

        s.x += s.vx * dt;
        s.y += s.vy * dt;

        // Aerodynamic pendulum alignment with horizontal air velocity
        const targetAng = clamp(s.vx * 0.0022 + Math.sin(this.time * 2.8 + s.phase) * 0.16, -0.95, 0.95);
        s.angle += (targetAng - s.angle) * Math.min(1, dt * 4.5);

        // Keep gently bouncing off ceiling slightly so seeds stay wondrously visible across the sky
        if (s.y < -90) {
          s.y = -90;
          s.vy = Math.abs(s.vy) * 0.3 + 20;
        }
        // Soft ground grass landing / recycle offscreen
        if (s.y > this.stageH + 110 || s.x > this.stageW + 180 || s.x < -220 || s.age > s.maxAge) {
          // During gust, wrap some offscreen-right seeds smoothly back from upwind left to keep sky lush!
          if (gustStrength > 0.3 && s.x > this.stageW + 140 && s.age < s.maxAge - 3) {
            s.x = -80 - this.rand() * 60;
            s.y = 60 + this.rand() * 680;
          } else {
            this.flyingSeeds.splice(i, 1);
          }
        }
      }

      // 7) Update subtle wind-stream ribbons
      for (let i = this.windRibbons.length - 1; i >= 0; i--) {
        const rb = this.windRibbons[i];
        rb.life += dt;
        if (rb.life >= rb.maxLife) {
          this.windRibbons.splice(i, 1);
          continue;
        }
        const head = rb.pts[rb.pts.length - 1];
        const w = wind.sample(head.x, head.y);
        const nx = head.x + (w.vx * 1.15 + rb.vx * 0.25) * dt;
        const ny = head.y + (w.vy * 1.15 + rb.vy * 0.25) * dt;
        rb.pts.push({ x: nx, y: ny });
        if (rb.pts.length > 18) rb.pts.shift();
      }

      // 8) Drift sunlit air motes
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        const w = wind.sample(m.x, m.y);
        m.x += (w.vx * 0.45 + 6) * dt;
        m.y += (w.vy * 0.45 + Math.sin(this.time + m.phase) * 5) * dt;
        if (m.x > this.stageW + 30) m.x = -30;
        if (m.x < -30) m.x = this.stageW + 30;
        if (m.y < -20) m.y = this.stageH * 0.82;
        if (m.y > this.stageH * 0.88) m.y = 20;
      }
    }

    draw(ctx, wind) {
      // 1) Pre-rendered photographic shallow-DOF sunlit park backdrop (extends generously for zero black bars!)
      if (this.sprites && this.sprites.backdrop) {
        ctx.drawImage(this.sprites.backdrop, -160, -80, 1600, 1020);
      }

      // 2) Drifting sunlit spring clouds
      if (this.sprites && this.sprites.cloud) {
        ctx.save();
        for (let i = 0; i < this.clouds.length; i++) {
          const cl = this.clouds[i];
          const cw = 340 * cl.scale;
          const ch = 140 * cl.scale;
          ctx.drawImage(this.sprites.cloud, cl.x - cw * 0.5, cl.y - ch * 0.5, cw, ch);
        }
        ctx.restore();
      }

      // 3) Distant soft-focus flying dandelion seeds (behind puffballs!)
      this._drawFlyingSeedsLayer(ctx, 0, 0.84);

      // 4) Back grass & golden yellow dandelion flowers
      this._drawGrassLayer(ctx, this.backGrass);
      this._drawYellowFlowers(ctx);

      // 5) Subtle translucent sunlit wind-stream ribbons
      this._drawWindRibbons(ctx);

      // 6) THE 8 HERO 3D BACKLIT DANDELION PUFFBALLS (sorted by depth back-to-front)
      for (let i = 0; i < this.dandelions.length; i++) {
        this.dandelions[i].draw(ctx, this.time, wind);
      }

      // 7) Midground crisp flying dandelion seeds
      this._drawFlyingSeedsLayer(ctx, 0.84, 1.24);

      // 8) Foreground lush sunlit grass & white 3-leaf clovers
      this._drawGrassLayer(ctx, this.frontGrass);
      this._drawClovers(ctx);

      // 9) Close-up foreground bokeh seeds gliding right past the camera lens!
      this._drawFlyingSeedsLayer(ctx, 1.24, 9.99);

      // 10) Warm afternoon upper-left sunlight bloom & floating air motes
      this._drawSunlightVeil(ctx);
    }

    _drawFlyingSeedsLayer(ctx, minZ, maxZ) {
      if (!this.sprites) return;
      ctx.save();
      for (let i = 0; i < this.flyingSeeds.length; i++) {
        const s = this.flyingSeeds[i];
        if (s.z < minZ || s.z >= maxZ) continue;

        let img = this.sprites.seedMid;
        let baseDrawSize = 54;
        if (s.z < 0.84) {
          img = this.sprites.seedFar;
          baseDrawSize = 46;
        } else if (s.z >= 1.24) {
          img = this.sprites.seedNear;
          baseDrawSize = 68;
        }

        const sz = baseDrawSize * s.z;
        const fadeOut = s.age > s.maxAge - 1.5 ? clamp((s.maxAge - s.age) / 1.5, 0, 1) : 1;
        ctx.globalAlpha = fadeOut * (s.z < 0.84 ? 0.78 : 0.96);

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.drawImage(img, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      ctx.restore();
    }

    _drawGrassLayer(ctx, arr) {
      ctx.save();
      for (let i = 0; i < arr.length; i++) {
        const g = arr[i];
        const tipX = g.x + Math.sin(g.bend) * g.h;
        const tipY = g.y - Math.cos(g.bend) * g.h;
        const ctrlX = g.x + Math.sin(g.bend * 0.45) * g.h * 0.52;
        const ctrlY = g.y - Math.cos(g.bend * 0.45) * g.h * 0.55;

        const grad = ctx.createLinearGradient(g.x, g.y, tipX, tipY);
        grad.addColorStop(0, g.color);
        grad.addColorStop(1, g.tipColor);
        ctx.fillStyle = grad;

        ctx.beginPath();
        ctx.moveTo(g.x - g.w * 0.5, g.y);
        ctx.quadraticCurveTo(ctrlX - g.w * 0.22, ctrlY, tipX, tipY);
        ctx.quadraticCurveTo(ctrlX + g.w * 0.22, ctrlY, g.x + g.w * 0.5, g.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _drawYellowFlowers(ctx) {
      ctx.save();
      for (let i = 0; i < this.yellowFlowers.length; i++) {
        const f = this.yellowFlowers[i];
        const fx = f.baseX + Math.sin(f.bend) * f.stemH;
        const fy = f.baseY - Math.cos(f.bend) * f.stemH;
        const mx = lerp(f.baseX, fx, 0.5) - Math.sin(f.bend) * 20;
        const my = lerp(f.baseY, fy, 0.5);

        ctx.strokeStyle = '#65943c';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(f.baseX, f.baseY);
        ctx.quadraticCurveTo(mx, my, fx, fy);
        ctx.stroke();

        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(f.bend * 0.65);

        // Multi-layered serrated golden-yellow dandelion petals
        const petals = 22;
        for (let p = 0; p < petals; p++) {
          const a = (p / petals) * Math.PI * 2;
          ctx.save();
          ctx.rotate(a);
          ctx.fillStyle = p % 2 === 0 ? '#f6c822' : '#ffde4a';
          ctx.beginPath();
          ctx.ellipse(f.r * 0.55, 0, f.r * 0.52, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        // Rich warm amber-gold inner floret center
        const cg = ctx.createRadialGradient(-2, -2, 1, 0, 0, f.r * 0.45);
        cg.addColorStop(0, '#ffe868');
        cg.addColorStop(0.7, '#e6a812');
        cg.addColorStop(1, '#c88208');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, f.r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    _drawClovers(ctx) {
      ctx.save();
      for (let i = 0; i < this.clovers.length; i++) {
        const cl = this.clovers[i];
        const tx = cl.x + Math.sin(cl.bend) * cl.stemH;
        const ty = cl.y - Math.cos(cl.bend) * cl.stemH;

        ctx.strokeStyle = '#4e7d32';
        ctx.lineWidth = 2.6 * cl.scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cl.x, cl.y + 45);
        ctx.quadraticCurveTo(lerp(cl.x, tx, 0.5), lerp(cl.y + 45, ty, 0.5), tx, ty);
        ctx.stroke();

        // 3 natural flat botanical clover leaflets with subtle pale V-chevron marking
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(cl.bend * 0.7);
        const leafAngles = [-Math.PI * 0.86, -Math.PI * 0.14, Math.PI * 0.5];
        for (let l = 0; l < 3; l++) {
          ctx.save();
          ctx.rotate(leafAngles[l]);
          const lr = 16.5 * cl.scale;
          const lg = ctx.createLinearGradient(0, -lr * 0.4, lr * 1.35, lr * 0.4);
          lg.addColorStop(0, '#4f8031');
          lg.addColorStop(0.55, '#689e42');
          lg.addColorStop(1, '#588c36');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(lr * 0.35, -lr * 0.72, lr * 1.25, -lr * 0.62, lr * 1.18, 0);
          ctx.bezierCurveTo(lr * 1.25, lr * 0.62, lr * 0.35, lr * 0.72, 0, 0);
          ctx.closePath();
          ctx.fill();

          // Subtle matte pale V-chevron stripe on real white clover leaves
          ctx.strokeStyle = 'rgba(218, 240, 178, 0.42)';
          ctx.lineWidth = 1.4 * cl.scale;
          ctx.beginPath();
          ctx.arc(lr * 0.28, 0, lr * 0.42, -0.62, 0.62);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    _drawWindRibbons(ctx) {
      if (this.windRibbons.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.windRibbons.length; i++) {
        const rb = this.windRibbons[i];
        if (rb.pts.length < 3) continue;
        const fade = Math.sin((rb.life / rb.maxLife) * Math.PI);
        ctx.strokeStyle = `rgba(255, 254, 246, ${rb.alpha * fade})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(rb.pts[0].x, rb.pts[0].y);
        for (let k = 1; k < rb.pts.length - 1; k++) {
          const p = rb.pts[k];
          const n = rb.pts[k + 1];
          ctx.quadraticCurveTo(p.x, p.y, (p.x + n.x) * 0.5, (p.y + n.y) * 0.5);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawSunlightVeil(ctx) {
      ctx.save();
      // Diagonal warm afternoon sunbeam wash from top-left
      const beam = ctx.createLinearGradient(0, 0, 820, 620);
      beam.addColorStop(0, 'rgba(255, 252, 232, 0.22)');
      beam.addColorStop(0.45, 'rgba(255, 249, 224, 0.07)');
      beam.addColorStop(1, 'rgba(255, 249, 224, 0)');
      ctx.fillStyle = beam;
      ctx.fillRect(-160, -80, 1600, 1020);

      // Gentle sunlit drifting air motes
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        const a = 0.20 + 0.16 * Math.sin(this.time * 1.8 + m.phase);
        ctx.fillStyle = `rgba(255, 253, 238, ${a})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  global.MeadowWorld = MeadowWorld;
})(window);
