// Real-time 2D wave PDE, pixel-level water/ice optics compositor,
// supercooled dendritic flash-freeze simulation, leaves, skating pebbles & ice cracks
(function () {
  const STAGE_W = window.STAGE_W || 1200;
  const STAGE_H = window.STAGE_H || 840;
  const GRID_W = window.GRID_W || 300;
  const GRID_H = window.GRID_H || 210;
  const SCALE_X = GRID_W / STAGE_W;
  const SCALE_Y = GRID_H / STAGE_H;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  class PuddleSimulation {
    constructor(textures, audio) {
      this.tex = textures;
      this.audio = audio;

      // Offscreen 300x210 pixel-optics canvas
      this.optCanvas = document.createElement('canvas');
      this.optCanvas.width = GRID_W;
      this.optCanvas.height = GRID_H;
      this.optCtx = this.optCanvas.getContext('2d');
      this.optImg = this.optCtx.createImageData(GRID_W, GRID_H);
      this.optData = this.optImg.data;

      // Wave PDE buffers & dendritic ice field
      const N = GRID_W * GRID_H;
      this.hPrev = new Float32Array(N);
      this.hCurr = new Float32Array(N);
      this.hNext = new Float32Array(N);
      this.iceField = new Float32Array(N);

      this.reset();
    }

    reset() {
      this.time = 0;
      this.startWallMs = performance.now();
      this.elapsedWallSec = 0;

      // Phase: 'liquid' -> 'freezing' -> 'frozen'
      this.phase = 'liquid';
      this.chillProgress = 0;      // 0.0 -> 1.0 triggers flash-freeze!
      this.freezeTime = 0;         // seconds since flash-freeze started
      this.freezeTriggeredAt = null;
      this.freezeTriggeredWallSec = null;
      this.frozenFraction = 0;
      this.playerHasTouched = false;
      this.lastTouchX = 600;
      this.lastTouchY = 425;

      this.hPrev.fill(0);
      this.hCurr.fill(0);
      this.hNext.fill(0);
      this.iceField.fill(0);

      // Wavefront nucleation centers for flash-freeze
      this.freezeFronts = [];
      // Crisp Retina hexagonal dendritic crystal branches sprouting during freeze
      this.crystalBranches = [];
      // Early floating sparkling ice needles created when player disturbs supercooled water
      this.iceNeedles = [];
      // Post-freeze radial brittle ice cracks
      this.cracks = [];
      // Tiny glittering frost chips / water droplets
      this.particles = [];
      // Subtle warm-finger melt sheen trails on frozen ice
      this.meltTrails = [];

      this.pointer = {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        grabbedPebble: null
      };

      this._initLeaves();
      this._initPebbles();

      // Gentle initial morning breeze ripple so water immediately looks alive!
      this.addRipple(480, 390, 26, 0.35);
      this.addRipple(720, 455, 22, 0.28);
    }

    _initLeaves() {
      // Real autumn/winter botanical pieces floating on the morning puddle
      this.leaves = [
        { type: 'maple', x: 420, y: 360, vx: 4, vy: 2, rot: 0.4, vRot: 0.05, size: 32, hue: '#c94332', vein: '#8c261b' },
        { type: 'maple', x: 760, y: 495, vx: -3, vy: -2, rot: 2.1, vRot: -0.04, size: 28, hue: '#d65d38', vein: '#94351c' },
        { type: 'maple', x: 560, y: 575, vx: 2, vy: -3, rot: -1.1, vRot: 0.03, size: 25, hue: '#b8372e', vein: '#7a1f19' },
        { type: 'ginkgo', x: 675, y: 315, vx: -4, vy: 3, rot: 0.9, vRot: 0.04, size: 29, hue: '#e6b83e', vein: '#b5871d' },
        { type: 'ginkgo', x: 345, y: 505, vx: 3, vy: -2, rot: 3.4, vRot: -0.03, size: 26, hue: '#edc44d', vein: '#ba8e22' },
        { type: 'petal', x: 520, y: 410, vx: 2, vy: 1, rot: 0.3, vRot: 0.06, size: 17, hue: '#f4bcc4', vein: '#e095a2' },
        { type: 'petal', x: 625, y: 465, vx: -2, vy: 2, rot: 1.8, vRot: -0.05, size: 16, hue: '#f7cad0', vein: '#e29da8' },
        { type: 'petal', x: 825, y: 390, vx: -3, vy: -1, rot: 2.7, vRot: 0.04, size: 15, hue: '#f2b1bc', vein: '#d98a98' },
        { type: 'petal', x: 455, y: 270, vx: 2, vy: 2, rot: -0.7, vRot: 0.05, size: 16, hue: '#f8d2d7', vein: '#e3a5af' }
      ];
    }

    _initPebbles() {
      // Smooth river pebbles & shiny winter acorns resting around the courtyard stone edge
      // (After freeze, these glide effortlessly across the solid ice!)
      this.pebbles = [
        { kind: 'acorn', x: 196, y: 222, vx: 0, vy: 0, r: 17, rot: 0.5, vRot: 0, colorA: '#9f6538', colorB: '#663a1a' },
        { kind: 'acorn', x: 1036, y: 636, vx: 0, vy: 0, r: 16, rot: 2.3, vRot: 0, colorA: '#a86e3e', colorB: '#6e401d' },
        { kind: 'pebble', x: 122, y: 625, vx: 0, vy: 0, r: 18, rot: 0.8, vRot: 0, colorA: '#b8b2a6', colorB: '#7a756c' },
        { kind: 'pebble', x: 1068, y: 276, vx: 0, vy: 0, r: 17, rot: 1.7, vRot: 0, colorA: '#8b959a', colorB: '#535c61' },
        { kind: 'pebble', x: 300, y: 748, vx: 0, vy: 0, r: 16, rot: 0.2, vRot: 0, colorA: '#c9b79e', colorB: '#8a7a64' },
        { kind: 'pebble', x: 915, y: 118, vx: 0, vy: 0, r: 15, rot: 2.6, vRot: 0, colorA: '#a69484', colorB: '#6b5c4f' }
      ];
    }

    // Stamp a smooth circular wave disturbance into the liquid water heightfield
    addRipple(stageX, stageY, radiusPx = 22, strength = 0.85) {
      const gx0 = Math.round(stageX * SCALE_X);
      const gy0 = Math.round(stageY * SCALE_Y);
      const gr = Math.max(2, Math.round(radiusPx * SCALE_X));
      const gr2 = gr * gr;
      const mask = this.tex.insideMask;

      for (let dy = -gr; dy <= gr; dy++) {
        const gy = gy0 + dy;
        if (gy <= 1 || gy >= GRID_H - 2) continue;
        for (let dx = -gr; dx <= gr; dx++) {
          const gx = gx0 + dx;
          if (gx <= 1 || gx >= GRID_W - 2) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 > gr2) continue;
          const idx = gy * GRID_W + gx;
          if (!mask[idx] || this.iceField[idx] > 0.35) continue;
          const falloff = Math.cos((Math.sqrt(d2) / gr) * Math.PI * 0.5);
          this.hCurr[idx] = clamp(this.hCurr[idx] + falloff * falloff * strength, -2.6, 2.6);
        }
      }
    }

    // Spawn a tiny floating sparkling ice crystal needle in supercooled water
    spawnIceNeedle(x, y) {
      if (window.puddleSDF(x, y) > -14) return;
      if (this.iceNeedles.length > 28) this.iceNeedles.shift();
      this.iceNeedles.push({
        x,
        y,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.35,
        size: 11 + Math.random() * 14,
        grow: 0.05,
        maxGrow: 0.85 + Math.random() * 0.35
      });
    }

    // Spawn a crisp radial brittle ice crack when tapping solid ice!
    addIceCrack(x, y, intensity = 1.0) {
      if (window.puddleSDF(x, y) > -8) return;
      if (this.cracks.length > 22) this.cracks.shift();

      const rays = [];
      const rayCount = 5 + Math.floor(Math.random() * 4);
      const baseAngle = Math.random() * Math.PI * 2;
      for (let r = 0; r < rayCount; r++) {
        const a0 = baseAngle + (r / rayCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.42;
        const maxLen = (42 + Math.random() * 68) * intensity;
        const pts = [{ x, y }];
        let cx = x;
        let cy = y;
        let ang = a0;
        const segs = 4 + Math.floor(Math.random() * 4);
        const step = maxLen / segs;
        for (let s = 0; s < segs; s++) {
          ang += (Math.random() - 0.5) * 0.38;
          const nx = cx + Math.cos(ang) * step;
          const ny = cy + Math.sin(ang) * step;
          if (window.puddleSDF(nx, ny) > -4) break;
          cx = nx;
          cy = ny;
          pts.push({ x: cx, y: cy });
        }
        rays.push(pts);
      }

      // Optional tiny concentric stress ring near impact center
      const ringR = 11 + Math.random() * 12;
      this.cracks.push({ x, y, rays, ringR, grow: 0, alpha: 0.92 });

      // Glittering tiny frost chips skittering out from tap
      for (let k = 0; k < 10; k++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 115;
        this.particles.push({
          kind: 'frost',
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 1.5 + Math.random() * 2.5,
          life: 0.55 + Math.random() * 0.45,
          maxLife: 1.0
        });
      }
    }

    // THE ONE BIG CHANGE: Supercooled puddle flash-freezes into solid crystalline ice!
    triggerFlashFreeze(originX = null, originY = null) {
      if (this.phase !== 'liquid') return;
      this.phase = 'freezing';
      this.chillProgress = 1.0;
      this.freezeTime = 0;
      this.freezeTriggeredAt = this.time;
      this.freezeTriggeredWallSec = (performance.now() - this.startWallMs) / 1000;

      this.audio.playFlashFreeze();

      // Primary nucleation center where player last touched (or center-left if untouched)
      let ox = originX !== null ? originX : this.lastTouchX;
      let oy = originY !== null ? originY : this.lastTouchY;
      if (window.puddleSDF(ox, oy) > -20) {
        ox = 580;
        oy = 420;
      }

      // Multiple staggered nucleation fronts so the whole puddle freezes organically in ~3.0 seconds
      this.freezeFronts = [
        { x: ox * SCALE_X, y: oy * SCALE_Y, radius: 2, speed: 62, delay: 0 },
        { x: 250 * SCALE_X, y: 420 * SCALE_Y, radius: 1, speed: 52, delay: 0.42 },
        { x: 930 * SCALE_X, y: 390 * SCALE_Y, radius: 1, speed: 54, delay: 0.58 },
        { x: 610 * SCALE_X, y: 175 * SCALE_Y, radius: 1, speed: 48, delay: 0.78 },
        { x: 590 * SCALE_X, y: 690 * SCALE_Y, radius: 1, speed: 50, delay: 0.85 }
      ];

      // Generate crisp Retina hexagonal dendritic frost fern branches radiating across the puddle!
      this.crystalBranches = [];
      const sprout = (x, y, angle, len, depth, delay) => {
        if (depth <= 0 || len < 14 || this.crystalBranches.length > 165) return;
        const x2 = x + Math.cos(angle) * len;
        const y2 = y + Math.sin(angle) * len;
        if (window.puddleSDF(x2, y2) > -6) return;

        this.crystalBranches.push({
          x1: x,
          y1: y,
          x2,
          y2,
          width: 0.7 + depth * 0.52,
          delay,
          progress: 0
        });

        const nextDelay = delay + 0.14;
        // Real hexagonal ice crystal branching angle = 60 degrees (Math.PI / 3)!
        sprout(x2, y2, angle + (Math.random() - 0.5) * 0.12, len * 0.78, depth - 1, nextDelay);
        sprout(x2, y2, angle + Math.PI / 3, len * 0.62, depth - 1, nextDelay + 0.05);
        sprout(x2, y2, angle - Math.PI / 3, len * 0.62, depth - 1, nextDelay + 0.05);
      };

      // Primary crystal star radiating from origin
      for (let i = 0; i < 6; i++) {
        sprout(ox, oy, i * (Math.PI / 3) + 0.2, 86 + Math.random() * 34, 4, 0.02 + i * 0.03);
      }
      // Secondary frost ferns sprouting from cold shoreline inward
      const rimSeeds = [
        [240, 415, 0.15, 0.45],
        [950, 395, Math.PI - 0.15, 0.6],
        [610, 170, Math.PI * 0.5, 0.78],
        [585, 690, -Math.PI * 0.5, 0.85]
      ];
      rimSeeds.forEach(([sx, sy, ang, dly]) => {
        sprout(sx, sy, ang, 76, 3, dly);
        sprout(sx, sy, ang + Math.PI / 3, 62, 3, dly + 0.08);
        sprout(sx, sy, ang - Math.PI / 3, 62, 3, dly + 0.08);
      });

      // Gently nudge two shiny edge pebbles/acorns onto the newly frozen ice so skating is immediately inviting!
      this.pebbles[0].vx = 130;
      this.pebbles[0].vy = 95;
      this.pebbles[1].vx = -125;
      this.pebbles[1].vy = -85;
    }

    // ==================== POINTER INTERACTION (Tap & Drag only, generous & forgiving) ====================

    onPointerDown(x, y) {
      this.playerHasTouched = true;
      this.pointer.active = true;
      this.pointer.x = x;
      this.pointer.y = y;
      this.pointer.vx = 0;
      this.pointer.vy = 0;
      this.pointer.grabbedPebble = null;

      const d = window.puddleSDF(x, y);

      // 1. Check pebbles / acorns first (generous 2.4x hit radius for 5yo fingers!)
      let bestP = null;
      let bestD = Infinity;
      for (let i = 0; i < this.pebbles.length; i++) {
        const p = this.pebbles[i];
        const dist = Math.hypot(x - p.x, y - p.y);
        if (dist < p.r * 2.6 && dist < bestD) {
          bestD = dist;
          bestP = p;
        }
      }
      if (bestP) {
        this.pointer.grabbedPebble = bestP;
        this.audio.playStoneClack(0.5);
        return;
      }

      if (this.phase === 'liquid') {
        if (d < 16) {
          // Splash into the clear liquid puddle!
          const sx = clamp(x, 120, STAGE_W - 120);
          const sy = clamp(y, 100, STAGE_H - 100);
          this.lastTouchX = sx;
          this.lastTouchY = sy;
          this.addRipple(sx, sy, 28, 1.35);
          this.audio.playWaterPlop(0.95);
          this._spawnSplashDrops(sx, sy, 7);

          // Supercooled disturbance seeds a tiny sparkling ice needle!
          this.spawnIceNeedle(sx, sy);
          this.audio.playCrystalSeed();
          this._addChill(0.068, sx, sy);
        } else {
          // Tapped dry stone edge -> gently nudges nearest pebble toward the puddle!
          const p = this._nearestPebble(x, y);
          if (p) {
            const dx = 600 - p.x;
            const dy = 425 - p.y;
            const len = Math.hypot(dx, dy) + 1;
            p.vx += (dx / len) * 185;
            p.vy += (dy / len) * 185;
            this.audio.playStoneClack(0.65);
          }
        }
      } else {
        // FROZEN OR FREEZING SOLID ICE!
        if (d < 8) {
          // Crisp radial brittle ice crack right beneath her finger!
          this.addIceCrack(x, y, 0.95 + Math.random() * 0.25);
          this.audio.playIceCrack(0.95);
          // Also gently kick any nearby pebbles so the ice vibrates physically!
          this.pebbles.forEach((p) => {
            const dx = p.x - x;
            const dy = p.y - y;
            const dist = Math.hypot(dx, dy) + 1;
            if (dist < 220) {
              const kick = (1 - dist / 220) * 140;
              p.vx += (dx / dist) * kick;
              p.vy += (dy / dist) * kick;
            }
          });
        } else {
          // Tapped stone border after freeze -> flick nearest pebble onto the slick ice!
          const p = this._nearestPebble(x, y);
          if (p) {
            const dx = 600 - p.x;
            const dy = 425 - p.y;
            const len = Math.hypot(dx, dy) + 1;
            p.vx += (dx / len) * 260;
            p.vy += (dy / len) * 260;
            this.audio.playStoneClack(0.7);
          }
        }
      }
    }

    onPointerMove(x, y) {
      if (!this.pointer.active) return;
      const dx = x - this.pointer.x;
      const dy = y - this.pointer.y;
      const dist = Math.hypot(dx, dy);
      this.pointer.vx = dx * 26;
      this.pointer.vy = dy * 26;
      this.pointer.x = x;
      this.pointer.y = y;

      if (dist < 1.5) return;

      if (this.pointer.grabbedPebble) {
        const p = this.pointer.grabbedPebble;
        const wasDry = window.puddleSDF(p.x, p.y) >= 0;
        p.x = clamp(x, 42, STAGE_W - 42);
        p.y = clamp(y, 42, STAGE_H - 42);
        p.vx = clamp(this.pointer.vx * 0.65, -480, 480);
        p.vy = clamp(this.pointer.vy * 0.65, -480, 480);
        p.vRot = clamp((dx - dy) * 0.14, -8, 8);

        const nowInWater = window.puddleSDF(p.x, p.y) < 0;
        if (this.phase === 'liquid' && nowInWater) {
          if (wasDry) {
            this.addRipple(p.x, p.y, 32, 1.5);
            this.audio.playWaterPlop(1.1);
            this._spawnSplashDrops(p.x, p.y, 9);
          } else {
            this.addRipple(p.x, p.y, 18, 0.55);
            this.audio.playWaterSwirl(clamp(dist / 24, 0.2, 1));
          }
          this._addChill(dist * 0.00045, p.x, p.y);
        } else if (this.phase !== 'liquid' && nowInWater) {
          this.audio.playIceSlide(clamp(dist / 25, 0.2, 1));
        }
        return;
      }

      const d = window.puddleSDF(x, y);
      if (this.phase === 'liquid') {
        if (d < 8) {
          // Real Kelvin wake trail as her finger swirls through the puddle!
          this.lastTouchX = x;
          this.lastTouchY = y;
          this.addRipple(x, y, 20, clamp(dist * 0.045, 0.28, 1.05));
          this.audio.playWaterSwirl(clamp(dist / 26, 0.2, 1.0));

          // Gently push nearby floating leaves along her finger wake
          for (let i = 0; i < this.leaves.length; i++) {
            const lf = this.leaves[i];
            const ldist = Math.hypot(lf.x - x, lf.y - y);
            if (ldist < 110) {
              const w = (1 - ldist / 110) * 0.45;
              lf.vx += dx * w * 6;
              lf.vy += dy * w * 6;
              lf.vRot += (Math.random() - 0.5) * 0.5;
            }
          }

          if (Math.random() < 0.12) {
            this.spawnIceNeedle(x + (Math.random() - 0.5) * 28, y + (Math.random() - 0.5) * 28);
            this.audio.playCrystalSeed();
          }
          this._addChill(dist * 0.00042, x, y);
        }
      } else {
        // FROZEN ICE: Dragging leaves glistening finger-warmth trails & smoothly skates nearest pebble!
        if (d < 0) {
          if (this.meltTrails.length < 70) {
            this.meltTrails.push({ x, y, r: 10 + Math.random() * 5, life: 2.2, maxLife: 2.2 });
          }
          this.audio.playIceSlide(clamp(dist / 26, 0.2, 0.9));

          // Gently skate any nearby pebble along her sweeping hand!
          const p = this._nearestPebble(x, y);
          if (p && Math.hypot(p.x - x, p.y - y) < 160) {
            p.vx += dx * 8.5;
            p.vy += dy * 8.5;
          }
        }
      }
    }

    onPointerUp() {
      this.pointer.active = false;
      this.pointer.grabbedPebble = null;
    }

    _nearestPebble(x, y) {
      let best = null;
      let bestD = Infinity;
      for (let i = 0; i < this.pebbles.length; i++) {
        const p = this.pebbles[i];
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      return best;
    }

    _addChill(amount, ox, oy) {
      if (this.phase !== 'liquid') return;
      this.chillProgress = clamp(this.chillProgress + amount, 0, 1.0);
      if (this.chillProgress >= 1.0) {
        this.triggerFlashFreeze(ox, oy);
      }
    }

    _spawnSplashDrops(x, y, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 95;
        this.particles.push({
          kind: 'drop',
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 2 + Math.random() * 2.8,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6
        });
      }
    }

    // ==================== MAIN SIMULATION STEP ====================

    update(dt) {
      this.time += dt;
      this.elapsedWallSec = (performance.now() - this.startWallMs) / 1000;

      // 1. AUTO-INSURANCE (ほとんど触らなくても40秒前後で必ず瞬間凍結が発動!)
      // Real winter morning chill steadily cools the supercooled puddle; wall-clock floor guarantees < 60s!
      if (this.phase === 'liquid') {
        const wallFloor = clamp(this.elapsedWallSec / 40.0, 0, 1.0);
        this.chillProgress = clamp(Math.max(this.chillProgress + 0.025 * dt, wallFloor), 0, 1.0);

        // Occasional gentle natural morning breeze ripple or falling frost speck
        if (Math.random() < dt * 0.55) {
          const rx = 250 + Math.random() * 700;
          const ry = 200 + Math.random() * 440;
          if (window.puddleSDF(rx, ry) < -24) {
            this.addRipple(rx, ry, 18, 0.32);
            if (this.chillProgress > 0.35 && Math.random() < 0.5) {
              this.spawnIceNeedle(rx, ry);
            }
          }
        }

        // Subtle creeping frost along the very cold stone rim during buildup (stays tiny until flash-freeze!)
        const rimWidth = this.chillProgress * 11;
        if (rimWidth > 1.5) {
          const sdf = this.tex.sdfGrid;
          const grain = this.tex.frostGrain;
          const ice = this.iceField;
          const N = GRID_W * GRID_H;
          for (let i = 0; i < N; i++) {
            const d = sdf[i];
            if (d < 0 && d > -rimWidth * (0.55 + grain[i] * 0.85)) {
              const target = clamp((1 + d / (rimWidth * 1.15)) * 0.85, 0, 0.85);
              if (target > ice[i]) ice[i] += (target - ice[i]) * Math.min(1, dt * 3);
            }
          }
        }

        if (this.chillProgress >= 1.0) {
          this.triggerFlashFreeze(this.lastTouchX, this.lastTouchY);
        }
      } else if (this.phase === 'freezing') {
        this.freezeTime += dt;
        this._stepFlashFreeze(dt);
      } else {
        this.freezeTime += dt;
      }

      this._stepWavePDE();
      this._stepLeaves(dt);
      this._stepPebbles(dt);
      this._stepNeedlesAndBranches(dt);
      this._stepCracksAndParticles(dt);

      // Render real-time pixel optics buffer (water refraction/reflection + crystalline ice!)
      this._renderOpticsBuffer();
    }

    _stepFlashFreeze(dt) {
      // Advance multiple jagged hexagonal dendritic freezing wavefronts across the puddle!
      const mask = this.tex.insideMask;
      const grain = this.tex.frostGrain;
      const ice = this.iceField;

      for (let f = 0; f < this.freezeFronts.length; f++) {
        const fr = this.freezeFronts[f];
        if (this.freezeTime >= fr.delay) {
          fr.radius += fr.speed * dt;
        }
      }

      let totalInside = 0;
      let totalFrozen = 0;

      for (let gy = 0; gy < GRID_H; gy++) {
        const row = gy * GRID_W;
        for (let gx = 0; gx < GRID_W; gx++) {
          const idx = row + gx;
          if (!mask[idx]) continue;
          totalInside++;

          let target = ice[idx];
          const gMod = 0.72 + grain[idx] * 0.56; // makes the freezing edge jagged & feathery like real ice!

          for (let f = 0; f < this.freezeFronts.length; f++) {
            const fr = this.freezeFronts[f];
            if (this.freezeTime < fr.delay) continue;
            const dist = Math.hypot(gx - fr.x, gy - fr.y);
            const effR = fr.radius * gMod;
            if (dist < effR) {
              const depth = clamp((effR - dist) * 0.14, 0, 1);
              if (depth > target) target = depth;
            }
          }

          if (target > ice[idx]) {
            ice[idx] = Math.min(1, ice[idx] + (target - ice[idx]) * Math.min(1, dt * 8.5) + dt * 0.45);
          }
          if (ice[idx] > 0.82) totalFrozen++;
        }
      }

      this.frozenFraction = totalInside > 0 ? totalFrozen / totalInside : 0;
      if (this.frozenFraction >= 0.992 || this.freezeTime > 4.2) {
        // Snap remaining tiny pockets solid
        for (let i = 0; i < ice.length; i++) {
          if (mask[i]) ice[i] = 1.0;
        }
        this.frozenFraction = 1.0;
        this.phase = 'frozen';
      }
    }

    _stepWavePDE() {
      const prev = this.hPrev;
      const curr = this.hCurr;
      const next = this.hNext;
      const mask = this.tex.insideMask;
      const ice = this.iceField;
      const W = GRID_W;
      const H = GRID_H;

      for (let gy = 1; gy < H - 1; gy++) {
        const row = gy * W;
        for (let gx = 1; gx < W - 1; gx++) {
          const idx = row + gx;
          if (!mask[idx]) {
            next[idx] = 0;
            continue;
          }
          if (ice[idx] > 0.35) {
            // Freeze existing ripples gently in place underneath the solid ice!
            next[idx] = curr[idx] * 0.992;
            continue;
          }
          const lap = curr[idx - 1] + curr[idx + 1] + curr[idx - W] + curr[idx + W] - 4 * curr[idx];
          const val = (2 * curr[idx] - prev[idx] + 0.215 * lap) * 0.986;
          next[idx] = val > 2.8 ? 2.8 : val < -2.8 ? -2.8 : val;
        }
      }

      // Rotate buffers without allocation
      this.hPrev = curr;
      this.hCurr = next;
      this.hNext = prev;
    }

    _stepLeaves(dt) {
      const W = GRID_W;
      for (let i = 0; i < this.leaves.length; i++) {
        const lf = this.leaves[i];
        const gx = clamp(Math.round(lf.x * SCALE_X), 1, GRID_W - 2);
        const gy = clamp(Math.round(lf.y * SCALE_Y), 1, GRID_H - 2);
        const idx = gy * W + gx;
        const iceHere = this.iceField[idx];

        if (iceHere > 0.45) {
          // Leaf is physically sealed inside the frozen ice!
          lf.vx *= 0.7;
          lf.vy *= 0.7;
          lf.vRot *= 0.7;
          continue;
        }

        // Real wave slope pushes floating leaves naturally!
        const nx = this.hCurr[idx + 1] - this.hCurr[idx - 1];
        const ny = this.hCurr[idx + W] - this.hCurr[idx - W];
        lf.vx += -nx * 145 * dt + Math.sin(this.time * 0.6 + i) * 4 * dt;
        lf.vy += -ny * 145 * dt + Math.cos(this.time * 0.5 + i) * 3 * dt;

        // Soft boundary repulsion so leaves stay gracefully afloat inside the puddle
        const d = window.puddleSDF(lf.x, lf.y);
        if (d > -34) {
          const dx = 600 - lf.x;
          const dy = 425 - lf.y;
          const len = Math.hypot(dx, dy) + 1;
          lf.vx += (dx / len) * 65 * dt;
          lf.vy += (dy / len) * 65 * dt;
        }

        lf.vx *= Math.pow(0.28, dt);
        lf.vy *= Math.pow(0.28, dt);
        lf.vRot *= Math.pow(0.45, dt);

        lf.x += lf.vx * dt;
        lf.y += lf.vy * dt;
        lf.rot += (lf.vRot + (lf.vx - lf.vy) * 0.004) * dt;
      }
    }

    _stepPebbles(dt) {
      const isIce = this.phase !== 'liquid';
      for (let i = 0; i < this.pebbles.length; i++) {
        const p = this.pebbles[i];
        if (this.pointer.grabbedPebble === p) continue;

        const d = window.puddleSDF(p.x, p.y);
        const inPuddle = d < -4;

        // Super-low friction gliding on solid ice vs higher friction on dry rough stone / shallow water!
        const drag = (isIce && inPuddle) ? 0.62 : (inPuddle ? 0.08 : 0.04);
        p.vx *= Math.pow(drag, dt);
        p.vy *= Math.pow(drag, dt);
        p.vRot *= Math.pow(isIce && inPuddle ? 0.55 : 0.1, dt);

        const prevX = p.x;
        const prevY = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;

        // Keep comfortably inside frame
        if (p.x < 38) { p.x = 38; p.vx = Math.abs(p.vx) * 0.7; }
        if (p.x > STAGE_W - 38) { p.x = STAGE_W - 38; p.vx = -Math.abs(p.vx) * 0.7; }
        if (p.y < 38) { p.y = 38; p.vy = Math.abs(p.vy) * 0.7; }
        if (p.y > STAGE_H - 38) { p.y = STAGE_H - 38; p.vy = -Math.abs(p.vy) * 0.7; }

        // Softly bounce skating pebbles off the raised stone rim when sliding fast on ice!
        if (isIce && window.puddleSDF(prevX, prevY) < -16 && window.puddleSDF(p.x, p.y) >= -10) {
          const dx = 600 - p.x;
          const dy = 425 - p.y;
          const len = Math.hypot(dx, dy) + 1;
          const spd = Math.hypot(p.vx, p.vy);
          if (spd > 35) {
            p.vx = (dx / len) * spd * 0.62;
            p.vy = (dy / len) * spd * 0.62;
            p.x = prevX;
            p.y = prevY;
            this.audio.playStoneClack(clamp(spd / 250, 0.2, 0.8));
          }
        }

        // Sliding sound on solid ice
        const spd = Math.hypot(p.vx, p.vy);
        if (isIce && inPuddle && spd > 55 && Math.random() < dt * 4) {
          this.audio.playIceSlide(clamp(spd / 280, 0.2, 1));
        }

        // If moving in liquid water, leave a gentle splash ripple
        if (!isIce && inPuddle && spd > 28) {
          this.addRipple(p.x, p.y, 16, clamp(spd * 0.004, 0.2, 0.85));
        }
      }

      // Elastic pebble-pebble collisions (super fun when skating acorns & pebbles across ice!)
      for (let i = 0; i < this.pebbles.length; i++) {
        for (let j = i + 1; j < this.pebbles.length; j++) {
          const a = this.pebbles[i];
          const b = this.pebbles[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minD = a.r + b.r + 2;
          if (dist > 0.01 && dist < minD) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = (minD - dist) * 0.5;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const imp = -vn * 0.88;
              a.vx -= nx * imp;
              a.vy -= ny * imp;
              b.vx += nx * imp;
              b.vy += ny * imp;
              this.audio.playStoneClack(clamp(Math.abs(vn) / 220, 0.25, 1.0));
            }
          }
        }
      }
    }

    _stepNeedlesAndBranches(dt) {
      for (let i = 0; i < this.iceNeedles.length; i++) {
        const n = this.iceNeedles[i];
        n.grow += (n.maxGrow - n.grow) * Math.min(1, dt * 3.5);
        if (this.phase === 'liquid') {
          n.rot += n.vRot * dt;
        }
      }
      if (this.phase !== 'liquid') {
        for (let i = 0; i < this.crystalBranches.length; i++) {
          const br = this.crystalBranches[i];
          if (this.freezeTime >= br.delay && br.progress < 1) {
            br.progress = Math.min(1, br.progress + dt * 3.2);
          }
        }
      }
    }

    _stepCracksAndParticles(dt) {
      for (let i = 0; i < this.cracks.length; i++) {
        const c = this.cracks[i];
        c.grow = Math.min(1, c.grow + dt * 9.5);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.18, dt);
        p.vy *= Math.pow(0.18, dt);
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.meltTrails.length - 1; i >= 0; i--) {
        this.meltTrails[i].life -= dt;
        if (this.meltTrails[i].life <= 0) this.meltTrails.splice(i, 1);
      }
    }

    // ==================== REAL-TIME PIXEL OPTICS COMPOSITOR ====================
    // Computes Snell refraction, Fresnel sky reflection, morning sun specular glints,
    // and frosted translucent dendritic crystalline ice per pixel!
    _renderOpticsBuffer() {
      const W = GRID_W;
      const H = GRID_H;
      const uw = this.tex.underwaterRGB;
      const sky = this.tex.skyRGB;
      const mask = this.tex.insideMask;
      const grain = this.tex.frostGrain;
      const bubbles = this.tex.bubbleMap;
      const hCurr = this.hCurr;
      const iceField = this.iceField;
      const out = this.optData;

      for (let gy = 0; gy < H; gy++) {
        const row = gy * W;
        const gyPrev = gy > 0 ? gy - 1 : 0;
        const gyNext = gy < H - 1 ? gy + 1 : H - 1;

        for (let gx = 0; gx < W; gx++) {
          const idx = row + gx;
          const p4 = idx << 2;

          if (!mask[idx]) {
            // Outside puddle: fully transparent (high-res stone border canvas sits on top)
            out[p4 + 3] = 0;
            continue;
          }

          const gxPrev = gx > 0 ? gx - 1 : 0;
          const gxNext = gx < W - 1 ? gx + 1 : W - 1;

          // Surface normal from wave heightfield
          const nx = hCurr[row + gxNext] - hCurr[row + gxPrev];
          const ny = hCurr[gyNext * W + gx] - hCurr[gyPrev * W + gx];
          const slope2 = nx * nx + ny * ny;

          // Refracted underwater pebble bed sample
          let ux = (gx + nx * 14) | 0;
          let uy = (gy + ny * 14) | 0;
          if (ux < 0) ux = 0; else if (ux >= W) ux = W - 1;
          if (uy < 0) uy = 0; else if (uy >= H) uy = H - 1;
          const u4 = (uy * W + ux) << 2;

          // Reflected winter morning sky & tree branches sample
          let sx = (gx + nx * 26) | 0;
          let sy = (gy + ny * 26) | 0;
          if (sx < 0) sx = 0; else if (sx >= W) sx = W - 1;
          if (sy < 0) sy = 0; else if (sy >= H) sy = H - 1;
          const s4 = (sy * W + sx) << 2;

          // Fresnel reflectance + caustic sunlight shimmer
          const fresnel = 0.44 + (slope2 > 0.35 ? 0.34 : slope2 * 0.96);
          const invF = 1 - fresnel;
          const caustic = (nx * 0.55 - ny * 0.55) * 42;

          // Crisp sunlit specular sparkle where wave faces upper-right morning sun
          const sunDot = nx * 0.72 - ny * 0.65;
          const spec = sunDot > 0.24 ? Math.min(185, (sunDot - 0.24) * 340) : 0;

          let r = uw[u4] * invF + sky[s4] * fresnel + caustic * 0.7 + spec;
          let g = uw[u4 + 1] * invF + sky[s4 + 1] * fresnel + caustic * 0.8 + spec * 0.97;
          let b = uw[u4 + 2] * invF + sky[s4 + 2] * fresnel + caustic * 0.9 + spec * 0.9;

          const ice = iceField[idx];
          if (ice > 0.005) {
            // Translucent glassy frozen puddle ice! Preserves faint dark stones/pebbles underneath
            // while layering bright crystalline frost ridges & trapped white micro-bubbles on top!
            const fg = grain[idx];
            const bub = bubbles[idx];
            const frostRidge = fg * fg;
            const iceR = uw[u4] * 0.40 + sky[s4] * 0.22 + 76 + frostRidge * 88 + bub * 88;
            const iceG = uw[u4 + 1] * 0.42 + sky[s4 + 1] * 0.25 + 92 + frostRidge * 84 + bub * 86;
            const iceB = uw[u4 + 2] * 0.46 + sky[s4 + 2] * 0.30 + 108 + frostRidge * 78 + bub * 82;

            // Gleaming translucent white crystallization ridge right at the advancing freezing front!
            const frontGlow = (ice > 0.04 && ice < 0.88) ? Math.sin(ice * Math.PI) * 82 : 0;

            const t = ice;
            const it = 1 - t;
            r = r * it + iceR * t + frontGlow;
            g = g * it + iceG * t + frontGlow * 1.03;
            b = b * it + iceB * t + frontGlow * 1.08;
          }

          out[p4] = r > 255 ? 255 : r < 0 ? 0 : r;
          out[p4 + 1] = g > 255 ? 255 : g < 0 ? 0 : g;
          out[p4 + 2] = b > 255 ? 255 : b < 0 ? 0 : b;
          out[p4 + 3] = 255;
        }
      }

      this.optCtx.putImageData(this.optImg, 0, 0);
    }

    // ==================== HIGH-DPI RETINA RENDERING ====================

    drawWaterAndIceLayer(ctx) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.optCanvas, 0, 0, STAGE_W, STAGE_H);
      ctx.restore();
    }

    drawLeaves(ctx) {
      const W = GRID_W;
      for (let i = 0; i < this.leaves.length; i++) {
        const lf = this.leaves[i];
        const gx = clamp(Math.round(lf.x * SCALE_X), 0, GRID_W - 1);
        const gy = clamp(Math.round(lf.y * SCALE_Y), 0, GRID_H - 1);
        const frozenAmt = this.iceField[gy * W + gx];

        ctx.save();
        ctx.translate(lf.x, lf.y);
        ctx.rotate(lf.rot);

        // Soft depth-offset shadow on puddle floor below floating leaf
        ctx.save();
        ctx.translate(-5, 7);
        ctx.fillStyle = 'rgba(14, 22, 28, 0.28)';
        this._traceLeafPath(ctx, lf.type, lf.size);
        ctx.fill();
        ctx.restore();

        // Real botanical leaf silhouette + rich natural shading
        ctx.fillStyle = lf.hue;
        this._traceLeafPath(ctx, lf.type, lf.size);
        ctx.fill();

        // Delicate leaf veins
        ctx.strokeStyle = lf.vein;
        ctx.lineWidth = lf.type === 'petal' ? 0.9 : 1.3;
        ctx.lineCap = 'round';
        this._drawLeafVeins(ctx, lf.type, lf.size);

        // Subtle wet gloss highlight when liquid, OR translucent frosted crystal glaze once sealed in ice!
        if (frozenAmt > 0.1) {
          ctx.fillStyle = `rgba(226, 242, 255, ${frozenAmt * 0.44})`;
          this._traceLeafPath(ctx, lf.type, lf.size);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255, 252, 242, 0.16)';
          ctx.beginPath();
          ctx.ellipse(lf.size * 0.15, -lf.size * 0.15, lf.size * 0.35, lf.size * 0.16, -0.4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    }

    _traceLeafPath(ctx, type, s) {
      ctx.beginPath();
      if (type === 'maple') {
        // Real 5-lobed Japanese momiji maple leaf
        ctx.moveTo(0, s * 0.65);
        ctx.lineTo(-s * 0.18, s * 0.32);
        ctx.lineTo(-s * 0.78, s * 0.35);
        ctx.lineTo(-s * 0.42, s * 0.02);
        ctx.lineTo(-s * 0.88, -s * 0.28);
        ctx.lineTo(-s * 0.28, -s * 0.24);
        ctx.lineTo(0, -s * 0.95);
        ctx.lineTo(s * 0.28, -s * 0.24);
        ctx.lineTo(s * 0.88, -s * 0.28);
        ctx.lineTo(s * 0.42, s * 0.02);
        ctx.lineTo(s * 0.78, s * 0.35);
        ctx.lineTo(s * 0.18, s * 0.32);
        ctx.closePath();
      } else if (type === 'ginkgo') {
        // Real notched fan-shaped golden ginkgo leaf
        ctx.moveTo(0, s * 0.7);
        ctx.bezierCurveTo(-s * 0.78, s * 0.22, -s * 0.96, -s * 0.52, -s * 0.22, -s * 0.78);
        ctx.lineTo(0, -s * 0.46);
        ctx.lineTo(s * 0.22, -s * 0.78);
        ctx.bezierCurveTo(s * 0.96, -s * 0.52, s * 0.78, s * 0.22, 0, s * 0.7);
        ctx.closePath();
      } else {
        // Delicate curved winter camellia petal
        ctx.moveTo(0, s * 0.65);
        ctx.bezierCurveTo(-s * 0.85, s * 0.25, -s * 0.78, -s * 0.78, -s * 0.08, -s * 0.72);
        ctx.quadraticCurveTo(0, -s * 0.52, s * 0.08, -s * 0.72);
        ctx.bezierCurveTo(s * 0.78, -s * 0.78, s * 0.85, s * 0.25, 0, s * 0.65);
        ctx.closePath();
      }
    }

    _drawLeafVeins(ctx, type, s) {
      if (type === 'maple') {
        const tips = [
          [0, -s * 0.76],
          [-s * 0.65, -s * 0.18],
          [s * 0.65, -s * 0.18],
          [-s * 0.56, s * 0.24],
          [s * 0.56, s * 0.24]
        ];
        tips.forEach(([tx, ty]) => {
          ctx.beginPath();
          ctx.moveTo(0, s * 0.32);
          ctx.lineTo(tx, ty);
          ctx.stroke();
        });
        // Stem
        ctx.beginPath();
        ctx.moveTo(0, s * 0.32);
        ctx.lineTo(0, s * 0.96);
        ctx.stroke();
      } else if (type === 'ginkgo') {
        for (let k = -3; k <= 3; k++) {
          ctx.beginPath();
          ctx.moveTo(0, s * 0.55);
          ctx.lineTo(k * s * 0.2, -s * 0.52);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(0, s * 0.55);
        ctx.lineTo(0, s * 0.98);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, s * 0.52);
        ctx.quadraticCurveTo(-s * 0.1, 0, 0, -s * 0.45);
        ctx.stroke();
      }
    }

    drawIceCrystalsAndCracks(ctx) {
      // 1. Early floating thin asymmetric ice splinters / needle crystals in supercooled water
      ctx.save();
      for (let i = 0; i < this.iceNeedles.length; i++) {
        const n = this.iceNeedles[i];
        const sz = n.size * n.grow;
        ctx.save();
        ctx.translate(n.x, n.y);
        ctx.rotate(n.rot);
        ctx.strokeStyle = 'rgba(232, 248, 255, 0.78)';
        ctx.lineWidth = 1.1;
        ctx.lineCap = 'round';
        // Organic asymmetric crossed ice needles (real frazil ice splinters, not cartoon snowflakes!)
        const arms = [
          [0, 1.35],
          [Math.PI, 1.15],
          [Math.PI / 3, 0.72],
          [-Math.PI / 3, 0.65],
          [(2 * Math.PI) / 3, 0.58],
          [-(2 * Math.PI) / 3, 0.8]
        ];
        for (let k = 0; k < arms.length; k++) {
          const [a, mult] = arms[k];
          const len = sz * mult;
          const x2 = Math.cos(a) * len;
          const y2 = Math.sin(a) * len;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(x2, y2);
          if (k < 2) {
            // Subtle feather barb on main long ice needle
            const mx = x2 * 0.52;
            const my = y2 * 0.52;
            ctx.moveTo(mx, my);
            ctx.lineTo(mx + Math.cos(a + Math.PI / 3) * len * 0.28, my + Math.sin(a + Math.PI / 3) * len * 0.28);
            ctx.moveTo(mx, my);
            ctx.lineTo(mx + Math.cos(a - Math.PI / 3) * len * 0.24, my + Math.sin(a - Math.PI / 3) * len * 0.24);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();

      // 2. Crisp Retina hexagonal dendritic frost fern branches during & after flash-freeze!
      if (this.crystalBranches.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < this.crystalBranches.length; i++) {
          const br = this.crystalBranches[i];
          if (br.progress <= 0.01) continue;
          const cx = br.x1 + (br.x2 - br.x1) * br.progress;
          const cy = br.y1 + (br.y2 - br.y1) * br.progress;

          // Subtle refracted ice-blue depth halo
          ctx.strokeStyle = 'rgba(182, 224, 248, 0.34)';
          ctx.lineWidth = br.width + 2.4;
          ctx.beginPath();
          ctx.moveTo(br.x1, br.y1);
          ctx.lineTo(cx, cy);
          ctx.stroke();

          // Razor-crisp bright crystalline white fern rib
          ctx.strokeStyle = 'rgba(250, 254, 255, 0.78)';
          ctx.lineWidth = br.width;
          ctx.beginPath();
          ctx.moveTo(br.x1, br.y1);
          ctx.lineTo(cx, cy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Subtle warm-finger melt shimmer trails on solid ice
      for (let i = 0; i < this.meltTrails.length; i++) {
        const m = this.meltTrails[i];
        const a = (m.life / m.maxLife) * 0.22;
        ctx.fillStyle = `rgba(110, 175, 225, ${a})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Sparkling brittle radial ice cracks (tapped on solid ice!)
      if (this.cracks.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < this.cracks.length; i++) {
          const c = this.cracks[i];
          const g = c.grow;

          // Subtle 3D thickness shadow offset 1.6px down-left
          ctx.strokeStyle = 'rgba(46, 86, 118, 0.35)';
          ctx.lineWidth = 2.0;
          c.rays.forEach((pts) => this._strokeCrackRay(ctx, pts, g, -1.5, 1.8));

          // Bright crystalline white internal fracture highlight!
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
          ctx.lineWidth = 1.5;
          c.rays.forEach((pts) => this._strokeCrackRay(ctx, pts, g, 0, 0));

          // Tiny impact star core & stress ring
          ctx.strokeStyle = 'rgba(248, 253, 255, 0.72)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.ringR * g, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. Crisp morning sun glints twinkling gently across solid frozen ice
      if (this.phase !== 'liquid') {
        ctx.save();
        const vis = this.phase === 'frozen' ? 1 : Math.min(1, this.freezeTime / 2.2);
        const glints = [
          [440, 310], [670, 260], [785, 365], [530, 470],
          [340, 445], [715, 530], [585, 355], [845, 455], [485, 580]
        ];
        glints.forEach(([gx, gy], idx) => {
          const twinkle = Math.max(0, Math.sin(this.time * 2.6 + idx * 1.9));
          if (twinkle < 0.25) return;
          const s = (3.5 + twinkle * 6) * vis;
          ctx.strokeStyle = `rgba(255, 255, 255, ${twinkle * 0.85 * vis})`;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(gx - s, gy);
          ctx.lineTo(gx + s, gy);
          ctx.moveTo(gx, gy - s);
          ctx.lineTo(gx, gy + s);
          ctx.stroke();
        });
        ctx.restore();
      }
    }

    _strokeCrackRay(ctx, pts, progress, ox, oy) {
      if (pts.length < 2) return;
      const totalSegs = pts.length - 1;
      const drawSegs = progress * totalSegs;
      ctx.beginPath();
      ctx.moveTo(pts[0].x + ox, pts[0].y + oy);
      for (let s = 0; s < totalSegs; s++) {
        if (s + 1 <= drawSegs) {
          ctx.lineTo(pts[s + 1].x + ox, pts[s + 1].y + oy);
        } else if (s < drawSegs) {
          const t = drawSegs - s;
          ctx.lineTo(
            pts[s].x + (pts[s + 1].x - pts[s].x) * t + ox,
            pts[s].y + (pts[s + 1].y - pts[s].y) * t + oy
          );
        }
      }
      ctx.stroke();
    }

    drawPebbles(ctx) {
      for (let i = 0; i < this.pebbles.length; i++) {
        const p = this.pebbles[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);

        // Ground / ice contact shadow
        ctx.fillStyle = 'rgba(20, 26, 30, 0.32)';
        ctx.beginPath();
        ctx.ellipse(-2.5, 4.5, p.r * 1.04, p.r * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();

        if (p.kind === 'acorn') {
          // Real glossy brown autumn acorn with textured cap!
          const nutG = ctx.createRadialGradient(p.r * 0.22, -p.r * 0.25, 2, 0, 0, p.r * 1.15);
          nutG.addColorStop(0, '#c98a52');
          nutG.addColorStop(0.55, p.colorA);
          nutG.addColorStop(1, p.colorB);
          ctx.fillStyle = nutG;
          ctx.beginPath();
          ctx.ellipse(2, 0, p.r * 1.05, p.r * 0.76, 0, 0, Math.PI * 2);
          ctx.fill();

          // Textured knitted acorn cap (cupule)
          ctx.fillStyle = '#5c4128';
          ctx.beginPath();
          ctx.ellipse(-p.r * 0.56, 0, p.r * 0.48, p.r * 0.82, 0, Math.PI * 0.48, Math.PI * 1.52);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(138, 104, 68, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          // Tiny woody stem
          ctx.strokeStyle = '#4e3722';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(-p.r * 1.02, 0);
          ctx.lineTo(-p.r * 1.32, -2);
          ctx.stroke();

          // Crisp glossy chestnut highlight
          ctx.fillStyle = 'rgba(255, 246, 232, 0.46)';
          ctx.beginPath();
          ctx.ellipse(p.r * 0.28, -p.r * 0.28, p.r * 0.36, p.r * 0.14, -0.15, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Smooth river pebble with sunlit mineral sheen
          const g = ctx.createRadialGradient(p.r * 0.28, -p.r * 0.28, 2, 0, 0, p.r * 1.15);
          g.addColorStop(0, p.colorA);
          g.addColorStop(1, p.colorB);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 1.08, p.r * 0.82, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = 'rgba(255, 252, 245, 0.32)';
          ctx.beginPath();
          ctx.ellipse(p.r * 0.28, -p.r * 0.24, p.r * 0.34, p.r * 0.16, -0.25, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawParticles(ctx) {
      ctx.save();
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const a = clamp(p.life / p.maxLife, 0, 1);
        if (p.kind === 'frost') {
          ctx.fillStyle = `rgba(246, 252, 255, ${a * 0.92})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(225, 244, 255, ${a * 0.72})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  window.PuddleSimulation = PuddleSimulation;
})();
