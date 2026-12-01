// 5,500-grain real Chladni standing-wave acoustic physics simulation on a dark cast-iron tray,
// paired with a sympathetically vibrating crystal water glass and carved wooden kitchen spoon.

export const CHLADNI_MODES = [
  // Mode 0 (First Big Reveal): Iconic blooming 8-petal flower & diamond lotus!
  { name: 'lotus', n: 1, m: 3, sign: -1, scale: 0.94, freq: 261.63 }, // C4
  // Mode 1: Sweeping butterfly wings & cross petals
  { name: 'butterfly', n: 2, m: 3, sign: 1, scale: 0.94, freq: 293.66 }, // D4
  // Mode 2: Radiant starburst blossom
  { name: 'starburst', n: 1, m: 4, sign: -1, scale: 0.94, freq: 329.63 }, // E4
  // Mode 3: Festive chrysanthemum mandala
  { name: 'chrysanthemum', n: 2, m: 4, sign: -1, scale: 0.94, freq: 392.0 }, // G4
  // Mode 4: Sparkling diamond lace
  { name: 'lace', n: 2, m: 5, sign: 1, scale: 0.94, freq: 440.0 }, // A4
  // Mode 5: Delicate floral lattice
  { name: 'mandala', n: 3, m: 5, sign: -1, scale: 0.94, freq: 523.25 }, // C5
];

export function computeLayout(width, height) {
  const marginY = Math.round(height * 0.085);
  const trayH = Math.round(height - marginY * 2);
  const trayW = Math.min(Math.round(width * 0.72), Math.round(trayH * 1.24));
  const trayLeft = Math.round(width - trayW - width * 0.055);
  const trayTop = Math.round((height - trayH) * 0.5);

  const leftAreaCx = Math.round(trayLeft * 0.5);
  const glassR = Math.min(62, Math.round(trayLeft * 0.24));

  return {
    width,
    height,
    tray: {
      left: trayLeft,
      top: trayTop,
      w: trayW,
      h: trayH,
      cx: trayLeft + trayW * 0.5,
      cy: trayTop + trayH * 0.5,
      rim: 24,
      cornerR: 26,
    },
    glass: {
      cx: leftAreaCx,
      cy: Math.round(height * 0.27),
      r: glassR,
      hitR: glassR + 30,
    },
    spoon: {
      cx: leftAreaCx + 6,
      cy: Math.round(height * 0.69),
      angle: -0.14,
      hitR: 92,
    },
  };
}

export class ChladniSimulation {
  constructor(width, height, audio) {
    this.audio = audio;
    this.width = width;
    this.height = height;
    this.layout = computeLayout(width, height);

    this.grainCount = 9500;
    this.gx = new Float32Array(this.grainCount);
    this.gy = new Float32Array(this.grainCount);
    this.gvx = new Float32Array(this.grainCount);
    this.gvy = new Float32Array(this.grainCount);
    this.gz = new Float32Array(this.grainCount);
    this.gvz = new Float32Array(this.grainCount);
    this.gsize = new Uint8Array(this.grainCount);
    this.gshade = new Uint8Array(this.grainCount); // subtle warm/cool crystal brightness variation

    this.reset();
  }

  resize(width, height) {
    const oldT = this.layout.tray;
    this.width = width;
    this.height = height;
    this.layout = computeLayout(width, height);
    const newT = this.layout.tray;

    const sx = newT.w / oldT.w;
    const sy = newT.h / oldT.h;
    for (let i = 0; i < this.grainCount; i++) {
      this.gx[i] *= sx;
      this.gy[i] *= sy;
    }
  }

  reset() {
    this.elapsed = 0;
    this.playerInteractions = 0;

    // Acoustic state
    // 'scattered' -> 'blooming' (THE ONE BIG CHANGE!) -> 'resonant'
    this.phase = 'scattered';
    this.bloomTriggerTime = null;
    this.bloomTimer = 0;
    this.resonance = 0.08; // 0..1 (reaches 0.80 -> triggers giant Chladni bloom!)
    this.activeDrive = 0; // actual standing-wave drive acting on salt grains
    this.modeIndex = 0;
    this.modeMorphBurst = 0;
    this.plateGlow = 0;

    // Companion object animations (sympathetic glass water ripples & wooden spoon knock)
    this.glassRipplePhase = 0;
    this.glassPulse = 0;
    this.spoonKnockAnim = 0;

    // Visual acoustic wave rings on tray when tapped
    this.waveRings = [];

    // Active pointer states
    this.pointers = new Map();

    // Scatter 5,600 real white kitchen salt crystals organically across the dark cast-iron tray!
    this.scatterGrains();
  }

  scatterGrains() {
    const T = this.layout.tray;
    const pad = 22;
    const usableW = T.w - pad * 2;
    const usableH = T.h - pad * 2;

    for (let i = 0; i < this.grainCount; i++) {
      // Natural slightly softer density near very edges, completely random organic snowfield
      let rx = Math.random();
      let ry = Math.random();
      // Slight central-weighted organic sprinkle (like shaking a salt cellar over a tray!)
      rx = rx * 0.86 + (Math.random() + Math.random()) * 0.07;
      ry = ry * 0.86 + (Math.random() + Math.random()) * 0.07;

      this.gx[i] = pad + rx * usableW;
      this.gy[i] = pad + ry * usableH;
      this.gvx[i] = 0;
      this.gvy[i] = 0;
      this.gz[i] = 0;
      this.gvz[i] = 0;
      // Mix of fine salt crystals (1), medium kosher salt flakes (2), and occasional coarse crystals (3)
      const r = Math.random();
      this.gsize[i] = r < 0.56 ? 1 : r < 0.9 ? 2 : 3;
      this.gshade[i] = Math.floor(215 + Math.random() * 40);
    }
  }

  getCurrentMode() {
    return CHLADNI_MODES[this.modeIndex % CHLADNI_MODES.length];
  }

  // Evaluate exact Chladni nodal amplitude A(u,v) for diagnostics & physics
  evalChladni(u, v, mode) {
    const s = mode.scale;
    const a = mode.n * Math.PI * u * s;
    const b = mode.m * Math.PI * v * s;
    const c = mode.m * Math.PI * u * s;
    const d = mode.n * Math.PI * v * s;
    return Math.cos(a) * Math.cos(b) + mode.sign * Math.cos(c) * Math.cos(d);
  }

  // Fraction of grains currently settled near nodal lines (|A| < 0.16)
  computeOrderScore() {
    const T = this.layout.tray;
    const mode = this.getCurrentMode();
    const invW = 2 / T.w;
    const invH = 2 / T.h;
    let onNode = 0;
    const stride = 4;
    let sampled = 0;
    for (let i = 0; i < this.grainCount; i += stride) {
      const u = this.gx[i] * invW - 1;
      const v = this.gy[i] * invH - 1;
      if (Math.abs(this.evalChladni(u, v, mode)) < 0.16) onNode++;
      sampled++;
    }
    return sampled > 0 ? onNode / sampled : 0;
  }

  addWaveRing(x, y, maxR = 260, alpha = 0.55) {
    if (this.waveRings.length > 18) this.waveRings.shift();
    this.waveRings.push({ x, y, r: 10, maxR, alpha, speed: 340 });
  }

  // Trigger THE ONE BIG CHANGE: Full-Plate Harmonic Resonance Bloom!
  triggerResonanceBloom() {
    if (this.phase !== 'scattered') return;
    this.phase = 'blooming';
    this.bloomTriggerTime = this.elapsed;
    this.bloomTimer = 0;
    this.resonance = 1.0;
    this.modeMorphBurst = 1.0;
    this.glassPulse = 1.0;
    this.plateGlow = 1.0;

    const T = this.layout.tray;
    const mode = this.getCurrentMode();
    this.audio.playResonanceBloom(mode.freq);
    this.addWaveRing(T.cx, T.cy, Math.max(T.w, T.h) * 0.72, 0.75);

    // Give all grains a crisp celebratory initial upward acoustic leap!
    for (let i = 0; i < this.grainCount; i++) {
      this.gvz[i] += 26 + Math.random() * 44;
    }
  }

  // Switch to the next harmonic Chladni flower pattern (after bloom!)
  cycleNextMode() {
    this.modeIndex = (this.modeIndex + 1) % CHLADNI_MODES.length;
    this.modeMorphBurst = 1.0;
    this.glassPulse = 0.9;
    this.plateGlow = 0.85;
    const mode = this.getCurrentMode();
    const T = this.layout.tray;
    this.audio.playResonanceBloom(mode.freq);
    this.addWaveRing(T.cx, T.cy, Math.max(T.w, T.h) * 0.65, 0.6);

    // Excite settled grains upward so they leap cleanly into the brand-new crystalline flower!
    for (let i = 0; i < this.grainCount; i++) {
      this.gvz[i] += 32 + Math.random() * 52;
      this.gvx[i] += (Math.random() - 0.5) * 95;
      this.gvy[i] += (Math.random() - 0.5) * 95;
    }
  }

  // Local physical tap shockwave in the salt grains
  strikeTrayAt(localX, localY, radius = 145, strength = 1.0) {
    const rSq = radius * radius;
    for (let i = 0; i < this.grainCount; i++) {
      const dx = this.gx[i] - localX;
      const dy = this.gy[i] - localY;
      const dSq = dx * dx + dy * dy;
      if (dSq < rSq) {
        const d = Math.sqrt(dSq) + 0.001;
        const f = 1 - d / radius;
        const kick = (135 + Math.random() * 90) * f * strength;
        this.gvx[i] += (dx / d) * kick + (Math.random() - 0.5) * 45 * f;
        this.gvy[i] += (dy / d) * kick + (Math.random() - 0.5) * 45 * f;
        this.gvz[i] += (48 + Math.random() * 55) * f * strength;
      }
    }
  }

  // Physical finger sweeping / parting through the kitchen salt!
  sweepSalt(localX, localY, dx, dy) {
    const reach = 58;
    const rSq = reach * reach;
    const spd = Math.hypot(dx, dy);
    if (spd < 0.5) return;

    for (let i = 0; i < this.grainCount; i++) {
      const rx = this.gx[i] - localX;
      const ry = this.gy[i] - localY;
      const dSq = rx * rx + ry * ry;
      if (dSq < rSq) {
        const d = Math.sqrt(dSq) + 0.001;
        const w = 1 - d / reach;
        // Part salt radially outward from finger path + slight forward drag (creates crisp tactile ridges!)
        this.gvx[i] += (rx / d) * 185 * w + dx * 6.5 * w;
        this.gvy[i] += (ry / d) * 185 * w + dy * 6.5 * w;
        this.gvz[i] += (16 + Math.min(35, spd * 0.9)) * w;
      }
    }
  }

  // === POINTER INTERACTIONS (TAP & DRAG ONLY — ZERO TEXT, ZERO PRECISION NEEDED) ===

  onPointerDown(pointerId, x, y) {
    this.audio.unlock();
    this.playerInteractions++;

    const L = this.layout;
    const T = L.tray;

    // 1. Tap on clear crystal water glass (upper-left) -> pure bell ring + huge sympathetic resonance boost!
    if (Math.hypot(x - L.glass.cx, y - L.glass.cy) <= L.glass.hitR) {
      this.glassPulse = 1.0;
      const mode = this.getCurrentMode();
      this.audio.playGlassRing(mode.freq);
      this.addWaveRing(T.cx, T.cy, Math.max(T.w, T.h) * 0.55, 0.55);

      if (this.phase === 'scattered') {
        this.resonance = Math.min(1.0, this.resonance + 0.12);
        // Gentle shimmer across all grains
        for (let i = 0; i < this.grainCount; i++) {
          if (Math.random() < 0.35) this.gvz[i] += 14 + Math.random() * 20;
        }
        if (this.resonance >= 0.8) this.triggerResonanceBloom();
      } else if (this.phase === 'resonant') {
        this.cycleNextMode();
      }
      this.pointers.set(pointerId, { type: 'glass', lastX: x, lastY: y, moved: 0, startTime: this.elapsed });
      return;
    }

    // 2. Tap on carved wooden kitchen spoon (lower-left) -> knocks tray rim with deep booming harmonic!
    if (Math.hypot(x - L.spoon.cx, y - L.spoon.cy) <= L.spoon.hitR) {
      this.spoonKnockAnim = 1.0;
      this.audio.playWoodTap();
      const mode = this.getCurrentMode();
      this.audio.playPlateStrike(mode.freq, 1.0);
      this.addWaveRing(T.left + 20, T.cy + 40, Math.max(T.w, T.h) * 0.7, 0.65);
      this.strikeTrayAt(24, T.h * 0.56, 260, 1.15);

      if (this.phase === 'scattered') {
        this.resonance = Math.min(1.0, this.resonance + 0.14);
        if (this.resonance >= 0.8) this.triggerResonanceBloom();
      } else if (this.phase === 'resonant') {
        this.cycleNextMode();
      }
      this.pointers.set(pointerId, { type: 'spoon', lastX: x, lastY: y, moved: 0, startTime: this.elapsed });
      return;
    }

    // 3. Tap or drag anywhere on the dark cast-iron tray (or rim!)
    const lx = Math.max(8, Math.min(T.w - 8, x - T.left));
    const ly = Math.max(8, Math.min(T.h - 8, y - T.top));
    const mode = this.getCurrentMode();

    // Pitch responds warmly to where on the tray you tap!
    const pitchScale = 0.88 + (lx / T.w) * 0.28;
    this.audio.playPlateStrike(mode.freq * pitchScale, 0.88);
    this.addWaveRing(T.left + lx, T.top + ly, 240, 0.58);
    this.strikeTrayAt(lx, ly, 155, 1.0);
    this.glassPulse = Math.max(this.glassPulse, 0.45);

    if (this.phase === 'scattered') {
      this.resonance = Math.min(1.0, this.resonance + 0.085);
      if (this.resonance >= 0.8) {
        this.triggerResonanceBloom();
      }
    }

    this.pointers.set(pointerId, {
      type: 'tray',
      lastX: x,
      lastY: y,
      moved: 0,
      sweepAccum: 0,
      startTime: this.elapsed,
    });
  }

  onPointerMove(pointerId, x, y) {
    const p = this.pointers.get(pointerId);
    if (!p) return;

    const dx = x - p.lastX;
    const dy = y - p.lastY;
    const step = Math.hypot(dx, dy);
    p.moved += step;
    p.lastX = x;
    p.lastY = y;

    if (p.type !== 'tray') return;

    const T = this.layout.tray;
    if (x >= T.left - 18 && x <= T.left + T.w + 18 && y >= T.top - 18 && y <= T.top + T.h + 18) {
      const lx = Math.max(6, Math.min(T.w - 6, x - T.left));
      const ly = Math.max(6, Math.min(T.h - 6, y - T.top));
      this.sweepSalt(lx, ly, dx, dy);

      p.sweepAccum = (p.sweepAccum || 0) + step;
      if (p.sweepAccum > 20) {
        p.sweepAccum = 0;
        this.audio.playSaltSweep(Math.min(1, step / 26));
        if (this.phase === 'scattered') {
          this.resonance = Math.min(1.0, this.resonance + 0.022);
          if (this.resonance >= 0.8) {
            this.triggerResonanceBloom();
          }
        }
      }
    }
  }

  onPointerUp(pointerId, x, y) {
    const p = this.pointers.get(pointerId);
    if (!p) return;
    this.pointers.delete(pointerId);

    // After the giant resonance bloom: a quick tap anywhere on the tray morphs the whole 5,600-grain flower into a NEW Chladni pattern!
    if (p.type === 'tray' && this.phase === 'resonant' && p.moved < 24 && this.elapsed - p.startTime < 0.35) {
      this.cycleNextMode();
    }
  }

  // === MAIN PHYSICS STEP ===

  update(dt) {
    const clamped = Math.min(Math.max(dt, 0), 0.25);
    let remaining = clamped;
    while (remaining > 0.0001) {
      const step = Math.min(remaining, 0.025);
      remaining -= step;
      this.stepPhysics(step);
    }
  }

  stepPhysics(step) {
    this.elapsed += step;
    const T = this.layout.tray;

    // 1. Acoustic resonance buildup & guaranteed <60s auto-fallback insurance!
    if (this.phase === 'scattered') {
      // Sympathetic hum from the water glass steadily transfers gentle vibration into the plate
      // Reaches 0.80 automatically around ~33-36 seconds even with ZERO touches!
      const autoRate = this.elapsed < 10 ? 0.017 : 0.023;
      this.resonance = Math.min(1.0, this.resonance + autoRate * step);

      // Keep grains genuinely scattered before bloom (only faint micro-shivers past resonance 0.55)
      this.activeDrive = this.resonance > 0.58 ? (this.resonance - 0.58) * 0.22 : 0;

      if (this.resonance >= 0.8 || this.elapsed >= 38) {
        this.triggerResonanceBloom();
      }
    } else if (this.phase === 'blooming') {
      this.bloomTimer += step;
      // Smooth dramatic surge of standing-wave power!
      this.activeDrive = Math.min(1.0, this.activeDrive + step * 1.45);
      if (this.bloomTimer >= 3.2) {
        this.phase = 'resonant';
      }
    } else {
      // Maintain lively, crisp resonant standing-wave lock-in (heals finger trails back into crystal ridges!)
      const targetDrive = 0.72 + this.modeMorphBurst * 0.45;
      this.activeDrive += (targetDrive - this.activeDrive) * Math.min(1, step * 4);
    }

    if (this.modeMorphBurst > 0) this.modeMorphBurst = Math.max(0, this.modeMorphBurst - step * 0.55);
    if (this.glassPulse > 0) this.glassPulse = Math.max(0, this.glassPulse - step * 1.2);
    if (this.plateGlow > 0) this.plateGlow = Math.max(0, this.plateGlow - step * 0.9);
    if (this.spoonKnockAnim > 0) this.spoonKnockAnim = Math.max(0, this.spoonKnockAnim - step * 3.8);

    this.glassRipplePhase += step * (5 + this.resonance * 14);

    // 2. Step all 5,600 individual salt grains with real Chladni wave equation physics!
    const mode = this.getCurrentMode();
    const nPi = mode.n * Math.PI * mode.scale;
    const mPi = mode.m * Math.PI * mode.scale;
    const sign = mode.sign;
    const invW = 2 / T.w;
    const invH = 2 / T.h;
    const drive = this.activeDrive;
    const minX = 10;
    const maxX = T.w - 10;
    const minY = 10;
    const maxY = T.h - 10;

    let airborneEnergy = 0;

    const gx = this.gx;
    const gy = this.gy;
    const gvx = this.gvx;
    const gvy = this.gvy;
    const gz = this.gz;
    const gvz = this.gvz;
    const count = this.grainCount;

    for (let i = 0; i < count; i++) {
      let x = gx[i];
      let y = gy[i];
      let vx = gvx[i];
      let vy = gvy[i];
      let z = gz[i];
      let vz = gvz[i];

      if (drive > 0.02) {
        const u = x * invW - 1;
        const v = y * invH - 1;

        const cosNU = Math.cos(nPi * u);
        const sinNU = Math.sin(nPi * u);
        const cosMV = Math.cos(mPi * v);
        const sinMV = Math.sin(mPi * v);

        const cosMU = Math.cos(mPi * u);
        const sinMU = Math.sin(mPi * u);
        const cosNV = Math.cos(nPi * v);
        const sinNV = Math.sin(nPi * v);

        const A = cosNU * cosMV + sign * cosMU * cosNV;
        const absA = A < 0 ? -A : A;

        // Real Chladni threshold: grains on antinodes (|A| > 0.068) get vibrated upward & drift into lush snowy nodal ridges!
        if (absA > 0.068) {
          const dAdu = -nPi * sinNU * cosMV - sign * mPi * sinMU * cosNV;
          const dAdv = -mPi * cosNU * sinMV - sign * nPi * cosMU * sinNV;

          // Downhill acoustic-slope push toward quiet nodal valleys (A = 0)
          const slopeForce = drive * 340 * step;
          // Normalize gradient magnitude gently so motion stays smooth and natural
          const gradMag = Math.hypot(dAdu, dAdv) + 0.4;
          vx -= ((A * dAdu) / gradMag) * slopeForce;
          vy -= ((A * dAdv) / gradMag) * slopeForce;

          // Authentic stochastic acoustic micro-bounce off the vibrating iron surface!
          const jitter = absA * drive * 290 * step;
          vx += (Math.random() - 0.5) * jitter;
          vy += (Math.random() - 0.5) * jitter;

          // Vertical hop off the vibrating iron plate!
          if (z <= 0.2 && Math.random() < absA * drive * 0.65) {
            vz += (14 + absA * 38) * drive * (0.6 + Math.random() * 0.7);
          }
        } else if (z <= 0.2) {
          // Quiet nodal ridge! Plate is still here -> friction settles grains into lush snow-white ridges!
          vx *= 0.64;
          vy *= 0.64;
        }
      }

      // Vertical airborne gravity & landing bounce
      if (z > 0 || vz > 0) {
        vz -= 420 * step;
        z += vz * step;
        if (z <= 0) {
          z = 0;
          vz = -vz * 0.22;
          if (vz < 4) vz = 0;
        }
        airborneEnergy += z;
      }

      // Surface friction on dry iron plate
      const drag = z > 0.4 ? 0.94 : 0.82;
      vx *= drag;
      vy *= drag;

      x += vx * step;
      y += vy * step;

      // Keep crisp grains neatly inside the bevelled iron tray walls
      if (x < minX) {
        x = minX;
        vx = Math.abs(vx) * 0.35;
      } else if (x > maxX) {
        x = maxX;
        vx = -Math.abs(vx) * 0.35;
      }
      if (y < minY) {
        y = minY;
        vy = Math.abs(vy) * 0.35;
      } else if (y > maxY) {
        y = maxY;
        vy = -Math.abs(vy) * 0.35;
      }

      gx[i] = x;
      gy[i] = y;
      gvx[i] = vx;
      gvy[i] = vy;
      gz[i] = z;
      gvz[i] = vz;
    }

    // 3. Update expanding acoustic wave rings
    for (let i = this.waveRings.length - 1; i >= 0; i--) {
      const r = this.waveRings[i];
      r.r += r.speed * step;
      r.alpha = Math.max(0, (1 - r.r / r.maxR) * 0.55);
      if (r.r >= r.maxR || r.alpha <= 0.01) {
        this.waveRings.splice(i, 1);
      }
    }

    // 4. Update continuous singing harmonic & crystalline salt-dance shimmer audio
    const normalizedActivity = Math.min(1, airborneEnergy / (count * 3.8));
    this.audio.updateContinuous(this.resonance, mode.freq, normalizedActivity);
  }
}
