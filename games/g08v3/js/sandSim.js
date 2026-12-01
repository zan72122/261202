(function () {
  window.SandboxRiver = window.SandboxRiver || {};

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

  // Real-time 2D Heightfield Sand + Fast Direct-Relaxation Shallow-Water Hydrodynamics + Normal-Mapped Pixel Renderer
  class SandWaterSim {
    constructor(gridW = 160, gridH = 112) {
      this.gw = gridW;
      this.gh = gridH;
      const N = gridW * gridH;

      this.sand = new Float32Array(N);
      this.water = new Float32Array(N);
      this.wet = new Float32Array(N);
      this.grain = new Float32Array(N);

      // Outflow buffers for symmetric mass-conserving direct-relaxation fluid solver
      this.fL = new Float32Array(N);
      this.fR = new Float32Array(N);
      this.fT = new Float32Array(N);
      this.fB = new Float32Array(N);

      // Horizontal water flow velocity (drives floating bamboo leaf-boats & acorns!)
      this.velX = new Float32Array(N);
      this.velY = new Float32Array(N);

      // Offscreen heightfield pixel rendering buffer
      this.simCanvas = document.createElement('canvas');
      this.simCanvas.width = gridW;
      this.simCanvas.height = gridH;
      this.simCtx = this.simCanvas.getContext('2d');
      this.imgData = this.simCtx.createImageData(gridW, gridH);
      this.pixels32 = new Uint32Array(this.imgData.data.buffer);

      // High-res tiled quartz sand micro-grain overlay (eliminates any grid softness at Retina DPR 2!)
      this.grainTile = this._buildQuartzGrainTile();

      // Pre-compute deterministic micro-grain per sim cell
      const rand = mulberry32(84211);
      for (let i = 0; i < N; i++) {
        this.grain[i] = (rand() - 0.5) * 18;
      }

      // Metrics for telemetry & breach detection
      this.damX = 0.255;          // Normalized X of curved sand dam crest
      this.reservoirLevel = 0;
      this.damIntegrity = 1;
      this.mainWetFraction = 0;   // Fraction of right-side sandbox covered with flowing water!
      this.totalDugVolume = 0;
      this.lastBreachY = 0.48;

      this.reset();
    }

    _buildQuartzGrainTile() {
      const s = 192;
      const c = document.createElement('canvas');
      c.width = s;
      c.height = s;
      const ctx = c.getContext('2d');
      const rand = mulberry32(55109);

      for (let i = 0; i < 4800; i++) {
        const x = rand() * s;
        const y = rand() * s;
        const v = rand();
        if (v < 0.44) {
          ctx.fillStyle = 'rgba(110, 82, 52, 0.11)';
        } else if (v < 0.86) {
          ctx.fillStyle = 'rgba(255, 248, 232, 0.13)';
        } else {
          // Occasional tiny bright quartz sparkle speck!
          ctx.fillStyle = 'rgba(255, 255, 250, 0.24)';
        }
        const sz = 0.8 + rand() * 1.1;
        ctx.fillRect(x, y, sz, sz);
      }
      return c;
    }

    reset() {
      const gw = this.gw, gh = this.gh;
      this.fL.fill(0);
      this.fR.fill(0);
      this.fT.fill(0);
      this.fB.fill(0);
      this.velX.fill(0);
      this.velY.fill(0);
      this.totalDugVolume = 0;
      this.lastBreachY = 0.48;

      // Sculpt an authentic sunlit park sandbox:
      // - Left semicircular upper reservoir (x < ~0.23) filled with clear shimmering water
      // - Sturdy curved sand dam ridge around x ≈ 0.24..0.28 holding the water back
      // - Wide warm dry sunlit golden sandbox expanse (x: 0.29..0.97) sloping gently left-to-right
      //   so once the dam breaks, water naturally rushes all the way across the entire sandbox!
      for (let y = 0; y < gh; y++) {
        const ny = y / (gh - 1);
        for (let x = 0; x < gw; x++) {
          const nx = x / (gw - 1);
          const i = y * gw + x;

          // Subtle organic wind-ripple undulation in dry sand
          const ripple = Math.sin(nx * 28 + Math.sin(ny * 10) * 1.4) * 0.012
                       + Math.sin(ny * 17 + nx * 9) * 0.009;

          // Distance from left reservoir center (0.09, 0.48) — elliptical bowl
          const rx = (nx - 0.085) / 0.165;
          const ry = (ny - 0.48) / 0.36;
          const rDist = Math.hypot(rx, ry);

          // Natural left-to-right downhill grade across the main dry sandbox (1.02 -> 0.68)
          // so once the dam breaches, gravity rushes water swiftly all the way across the entire sandbox!
          let h = 1.04 - nx * 0.34 + ripple;

          // Subtle raised perimeter sand bevel hugging the cedar sandbox wooden walls
          const edgeDist = Math.min(nx, 1 - nx, ny, 1 - ny);
          if (edgeDist < 0.045) {
            h += (0.045 - edgeDist) * 3.8;
          }

          // Carve the upper-left sand reservoir bowl & raise its curved sand dam wall!
          if (rDist < 0.88) {
            // Elevated upper-terrace reservoir basin floor (water surface sits high above main sandbox!)
            const bowl = Math.max(0, 1 - (rDist / 0.88) * (rDist / 0.88));
            h = 1.04 - bowl * 0.44;
          } else if (rDist < 1.24) {
            // Curved sunlit sand dam wall separating elevated reservoir from lower dry sandbox!
            const t = (rDist - 0.88) / 0.36; // 0..1
            const ridge = Math.sin(t * Math.PI);
            const saddle = 1 - 0.10 * Math.exp(-Math.pow((ny - 0.48) / 0.14, 2));
            h = Math.max(h, 1.02 + ridge * 0.25 * saddle);
          }

          // Gentle natural sandy lagoon hollows on the right inviting kids to dig rivers into them!
          const pond1 = Math.hypot((nx - 0.72) / 0.13, (ny - 0.34) / 0.14);
          if (pond1 < 1) h -= (1 - pond1 * pond1) * 0.18;
          const pond2 = Math.hypot((nx - 0.78) / 0.15, (ny - 0.68) / 0.15);
          if (pond2 < 1) h -= (1 - pond2 * pond2) * 0.20;

          this.sand[i] = Math.max(0.16, h);

          // Fill the elevated upper-left reservoir basin to ~78% full at t=0
          const initialWaterSurface = 1.055;
          if (rDist < 0.94 && this.sand[i] < initialWaterSurface) {
            this.water[i] = initialWaterSurface - this.sand[i];
            this.wet[i] = 1.0;
          } else {
            this.water[i] = 0;
            this.wet[i] = rDist < 1.04 ? Math.max(0, (1.04 - rDist) * 5.0) : 0;
          }
        }
      }
      this._measureMetrics();
    }

    // Add real water from the park faucet into the upper-left reservoir (or splash pulse!)
    addWaterSource(nx, ny, radiusNorm, amount) {
      const gw = this.gw, gh = this.gh;
      const cx = nx * (gw - 1);
      const cy = ny * (gh - 1);
      const r = radiusNorm * gw;
      const r2 = r * r;
      const x0 = Math.max(1, Math.floor(cx - r));
      const x1 = Math.min(gw - 2, Math.ceil(cx + r));
      const y0 = Math.max(1, Math.floor(cy - r));
      const y1 = Math.min(gh - 2, Math.ceil(cy + r));

      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
          if (d2 < r2) {
            const w = 1 - Math.sqrt(d2) / r;
            const i = y * gw + x;
            this.water[i] += amount * w;
            this.wet[i] = Math.min(1, this.wet[i] + 0.35);
          }
        }
      }
    }

    // Real physical finger-digging in sand!
    // Carves a deep smooth river channel AND pushes displaced sand up into sunlit berms on both sides!
    digStroke(nx0, ny0, nx1, ny1, radiusNorm, depthStrength, canCutDam) {
      const gw = this.gw, gh = this.gh;
      const dist = Math.hypot((nx1 - nx0) * gw, (ny1 - ny0) * gh);
      const steps = Math.max(1, Math.ceil(dist / 2.2));
      const r = radiusNorm * gw;
      const outerR = r * 1.95;
      let dugHere = 0;
      let hitWet = false;
      let cutDamY = null;

      for (let s = 0; s <= steps; s++) {
        const t = steps === 0 ? 1 : s / steps;
        const cx = (nx0 + (nx1 - nx0) * t) * (gw - 1);
        const cy = (ny0 + (ny1 - ny0) * t) * (gh - 1);

        const x0 = Math.max(2, Math.floor(cx - outerR));
        const x1 = Math.min(gw - 3, Math.ceil(cx + outerR));
        const y0 = Math.max(2, Math.floor(cy - outerR));
        const y1 = Math.min(gh - 3, Math.ceil(cy + outerR));

        for (let y = y0; y <= y1; y++) {
          const ny = y / (gh - 1);
          for (let x = x0; x <= x1; x++) {
            const nx = x / (gw - 1);
            const d = Math.hypot(x - cx, y - cy);
            if (d >= outerR) continue;
            const i = y * gw + x;

            // Check if this cell lies on the sand dam ridge
            const rx = (nx - 0.085) / 0.165;
            const ry = (ny - 0.48) / 0.36;
            const rDist = Math.hypot(rx, ry);
            const onDam = rDist >= 0.85 && rDist <= 1.25 && nx > 0.16;

            if (d < r) {
              // Inside fingertip: carve sand smoothly down to a downhill-sloping riverbed!
              const falloff = Math.cos((d / r) * Math.PI * 0.5);
              const downhillFloor = Math.max(0.24, 0.62 - nx * 0.34);
              const floorMin = (onDam && !canCutDam) ? 1.06 : downhillFloor;
              const target = Math.max(floorMin, this.sand[i] - depthStrength * falloff);
              const removed = this.sand[i] - target;
              if (removed > 0) {
                this.sand[i] = target;
                dugHere += removed;
                if (onDam && canCutDam && target < 0.90) {
                  cutDamY = ny;
                }
              }
              if (this.wet[i] > 0.45 || this.water[i] > 0.03) hitWet = true;

              // Gently push water along finger swipe if dragging through water!
              if (this.water[i] > 0.03 && dist > 0.5) {
                const vx = (nx1 - nx0) * 26;
                const vy = (ny1 - ny0) * 26;
                if (vx > 0) this.fR[i] += vx * falloff * 0.22;
                else this.fL[i] += -vx * falloff * 0.22;
                if (vy > 0) this.fB[i] += vy * falloff * 0.22;
                else this.fT[i] += -vy * falloff * 0.22;
              }
            } else {
              // Outside fingertip ring: push displaced sand up into realistic soft sunlit riverbanks
              // (only on undisturbed higher sand so we never accidentally build dams across dug channels!)
              const u = (d - r) / (outerR - r);
              const berm = Math.sin(u * Math.PI) * 0.20 * depthStrength;
              const naturalFloor = 1.02 - nx * 0.34;
              if (!onDam && this.sand[i] > naturalFloor - 0.08 && this.sand[i] < 1.32 && this.water[i] < 0.03) {
                this.sand[i] += berm;
              }
            }
          }
        }
      }

      this.totalDugVolume += dugHere;
      if (cutDamY !== null) this.lastBreachY = cutDamY;
      return { dugHere, hitWet, cutDamY };
    }

    // Create a smooth organic hydraulic dam breach spillway (no square artifacts!)
    openDamBreach(breachY = 0.48, widthNorm = 0.13) {
      const gw = this.gw, gh = this.gh;
      this.lastBreachY = Math.max(0.24, Math.min(0.74, breachY));

      for (let y = 1; y < gh - 1; y++) {
        const ny = y / (gh - 1);
        for (let x = 1; x < gw - 1; x++) {
          const nx = x / (gw - 1);
          // Smooth elliptical breach mouth cleanly connecting reservoir (x=0.16) to main sandbox (x=0.38)
          const ex = (nx - 0.26) / 0.115;
          const ey = (ny - this.lastBreachY) / widthNorm;
          const ed = Math.hypot(ex, ey);
          if (ed >= 1.0) continue;

          const blend = Math.cos(ed * Math.PI * 0.5);
          const i = y * gw + x;
          const downhill = 0.62 - nx * 0.34;
          const targetH = downhill + (1 - blend) * 0.42;
          if (this.sand[i] > targetH) {
            this.sand[i] += (targetH - this.sand[i]) * (0.55 + blend * 0.42);
          }
        }
      }
    }

    // Gently erode breach lip & active fast currents
    erodeActiveFlow(dt) {
      const gw = this.gw, gh = this.gh;
      for (let y = 2; y < gh - 2; y++) {
        const row = y * gw;
        for (let x = 2; x < gw - 2; x++) {
          const i = row + x;
          const w = this.water[i];
          if (w < 0.025) continue;
          const spd = Math.hypot(this.velX[i], this.velY[i]);
          if (spd > 0.18 && this.sand[i] > 0.32) {
            this.sand[i] -= Math.min(0.012, spd * 0.014 * dt);
          }
        }
      }
    }

    // Fast, unconditionally stable Direct-Relaxation Shallow-Water solver!
    // Moves water smoothly & swiftly down every carved river channel across the entire sandbox in ~4s!
    stepFluid(dt, isFlooding) {
      const gw = this.gw, gh = this.gh;
      const sand = this.sand;
      const water = this.water;
      const wet = this.wet;
      const fL = this.fL, fR = this.fR, fT = this.fT, fB = this.fB;
      const velX = this.velX, velY = this.velY;

      // Relaxation stiffness strictly < 0.25 per neighbor -> mathematically guaranteed non-negative & ripple-clean!
      const relax = isFlooding ? 0.238 : 0.215;

      // 1. Compute instantaneous gravity-driven outflows from each wet cell to lower neighbors
      for (let y = 1; y < gh - 1; y++) {
        const row = y * gw;
        for (let x = 1; x < gw - 1; x++) {
          const i = row + x;
          const wi = water[i];
          if (wi <= 0.0005) {
            fL[i] = fR[i] = fT[i] = fB[i] = 0;
            continue;
          }
          const hi = sand[i] + wi;

          const dL = x > 1      ? Math.max(0, hi - (sand[i - 1]  + water[i - 1]))  : 0;
          const dR = x < gw - 2 ? Math.max(0, hi - (sand[i + 1]  + water[i + 1]))  : 0;
          const dT = y > 1      ? Math.max(0, hi - (sand[i - gw] + water[i - gw])) : 0;
          const dB = y < gh - 2 ? Math.max(0, hi - (sand[i + gw] + water[i + gw])) : 0;

          const sumD = dL + dR + dT + dB;
          if (sumD <= 0.00001) {
            fL[i] = fR[i] = fT[i] = fB[i] = 0;
            continue;
          }

          // Transfer up to min(92% of local water, relax * sumD) split proportionally to height drops
          const totalOut = Math.min(wi * 0.92, sumD * relax);
          const scale = totalOut / sumD;
          fL[i] = dL * scale;
          fR[i] = dR * scale;
          fT[i] = dT * scale;
          fB[i] = dB * scale;
        }
      }

      // 2. Apply mass-conserving inflows/outflows, update velocity field & capillary sand darkening!
      const invDt = 1 / Math.max(0.005, dt);
      for (let y = 1; y < gh - 1; y++) {
        const row = y * gw;
        for (let x = 1; x < gw - 1; x++) {
          const i = row + x;
          const inFlow = fR[i - 1] + fL[i + 1] + fB[i - gw] + fT[i + gw];
          const outFlow = fL[i] + fR[i] + fT[i] + fB[i];
          let nextW = water[i] + inFlow - outFlow;
          if (nextW < 0.0002) nextW = 0;
          // Gentle natural sand percolation at far right rim if very deep
          if (x > gw - 4 && nextW > 0.32) {
            nextW -= 0.003;
          }
          water[i] = nextW;

          // Smooth physical current velocity for leaf-boat sailing & rapid foam rendering!
          const avgD = Math.max(0.04, nextW);
          const vx = ((fR[i - 1] - fL[i] + fR[i] - fL[i + 1]) * 0.5 * invDt) / (avgD * 4.5);
          const vy = ((fB[i - gw] - fT[i] + fB[i] - fT[i + gw]) * 0.5 * invDt) / (avgD * 4.5);
          velX[i] = velX[i] * 0.80 + Math.max(-3.0, Math.min(3.0, vx)) * 0.20;
          velY[i] = velY[i] * 0.80 + Math.max(-3.0, Math.min(3.0, vy)) * 0.20;

          if (nextW > 0.005) {
            wet[i] = Math.min(1, wet[i] + 0.18);
          } else {
            const maxNbrWet = Math.max(wet[i - 1], wet[i + 1], wet[i - gw], wet[i + gw]);
            if (maxNbrWet > wet[i] + 0.14) {
              wet[i] = Math.min(0.85, wet[i] + 0.015);
            }
          }
        }
      }
    }

    _measureMetrics() {
      const gw = this.gw, gh = this.gh;
      // Measure reservoir surface level & water coverage across the main right-side sandbox (x > 0.29)
      let resSum = 0, resCnt = 0;
      let mainWaterCells = 0, mainTotal = 0;

      for (let y = 4; y < gh - 4; y += 2) {
        const row = y * gw;
        for (let x = 4; x < gw - 4; x += 2) {
          const nx = x / (gw - 1);
          const i = row + x;
          if (nx < 0.19 && y > gh * 0.28 && y < gh * 0.68) {
            resSum += this.sand[i] + this.water[i];
            resCnt++;
          } else if (nx > 0.29) {
            mainTotal++;
            if (this.water[i] > 0.015) mainWaterCells++;
          }
        }
      }
      this.reservoirLevel = resCnt > 0 ? (resSum / resCnt) : 0;
      this.mainWetFraction = mainTotal > 0 ? (mainWaterCells / mainTotal) : 0;
    }

    // Sample water depth, sand height, and velocity smoothly at normalized (nx, ny) for floating boats & acorns
    sampleAt(nx, ny) {
      const x = Math.max(1, Math.min(this.gw - 2, Math.round(nx * (this.gw - 1))));
      const y = Math.max(1, Math.min(this.gh - 2, Math.round(ny * (this.gh - 1))));
      const i = y * this.gw + x;
      return {
        sand: this.sand[i],
        water: this.water[i],
        wet: this.wet[i],
        vx: this.velX[i],
        vy: this.velY[i]
      };
    }

    // Per-pixel real directional-sunlight normal-mapped sand & optical reflective water rendering!
    renderPixels(time) {
      const gw = this.gw, gh = this.gh;
      const sand = this.sand;
      const water = this.water;
      const wet = this.wet;
      const grain = this.grain;
      const velX = this.velX;
      const velY = this.velY;
      const px = this.pixels32;

      // Warm sunlit afternoon sun direction from upper-left (-0.62, -0.52, 0.59)
      const lx = -0.62, ly = -0.52, lz = 0.59;
      const tAnim = time * 2.8;

      for (let y = 0; y < gh; y++) {
        const ym = y > 0 ? y - 1 : 0;
        const yp = y < gh - 1 ? y + 1 : gh - 1;
        const row = y * gw;
        const rowM = ym * gw;
        const rowP = yp * gw;

        for (let x = 0; x < gw; x++) {
          const xm = x > 0 ? x - 1 : 0;
          const xp = x < gw - 1 ? x + 1 : gw - 1;
          const i = row + x;

          // 1. Real sand surface normal from finite height differences!
          const dzdx = (sand[row + xp] - sand[row + xm]) * 6.8;
          const dzdy = (sand[rowP + x] - sand[rowM + x]) * 6.8;
          const invLen = 1 / Math.sqrt(dzdx * dzdx + dzdy * dzdy + 1);
          const nx = -dzdx * invLen;
          const ny = -dzdy * invLen;
          const nz = invLen;

          // Lambertian sunlight diffuse + soft ambient sky fill + subtle ambient occlusion inside deep trenches!
          const ndl = Math.max(0, nx * lx + ny * ly + nz * lz);
          const ao = Math.min(1.06, 0.72 + sand[i] * 0.30);
          const light = (0.48 + ndl * 0.68) * ao;

          // Real dry sunlit golden sand vs. dark rich wet quartz sand!
          const wWet = wet[i];
          const dryR = 234, dryG = 205, dryB = 160;
          const wetR = 148, wetG = 116, wetB = 79;
          const gr = grain[i] * (1 - wWet * 0.35);

          let r = (dryR + (wetR - dryR) * wWet + gr) * light;
          let g = (dryG + (wetG - dryG) * wWet + gr * 0.88) * light;
          let b = (dryB + (wetB - dryB) * wWet + gr * 0.72) * light;

          // 2. Optical crystal-clear sunlit water layer (depth absorption, caustics, sky reflection, foam!)
          const depth = water[i];
          if (depth > 0.008) {
            // Water surface normal (ripples from flow + live height gradient!)
            const hL = sand[row + xm] + water[row + xm];
            const hR = sand[row + xp] + water[row + xp];
            const hT = sand[rowM + x] + water[rowM + x];
            const hB = sand[rowP + x] + water[rowP + x];
            const spd = Math.hypot(velX[i], velY[i]);
            const rip = Math.sin(x * 0.55 - tAnim + y * 0.35) * (0.04 + spd * 0.22);

            const wdx = (hR - hL) * 11.0 + rip;
            const wdy = (hB - hT) * 11.0 + Math.cos(y * 0.5 - tAnim * 1.1) * (0.03 + spd * 0.16);
            const wInv = 1 / Math.sqrt(wdx * wdx + wdy * wdy + 1);
            const wnx = -wdx * wInv;
            const wny = -wdy * wInv;
            const wnz = wInv;

            // Sunlit underwater caustic shimmer projected onto wet sandbed!
            const caustic = Math.max(0, Math.sin((x + wnx * 4) * 0.42 + tAnim) * Math.cos((y + wny * 4) * 0.42 - tAnim * 0.8));
            const cGlow = caustic * caustic * Math.min(1, depth * 7) * 38;
            r += cGlow;
            g += cGlow * 1.04;
            b += cGlow * 0.92;

            // Depth-based clear-water turquoise/sky reflection (even shallow rushing rivers gleam bright sky-blue!)
            const clarity = Math.min(0.88, 1 - Math.exp(-depth * 8.8));
            const shallowR = 118, shallowG = 198, shallowB = 224;
            const deepR = 46, deepG = 136, deepB = 188;
            const dT = Math.min(1, depth * 2.4);
            const watR = shallowR + (deepR - shallowR) * dT;
            const watG = shallowG + (deepG - shallowG) * dT;
            const watB = shallowB + (deepB - shallowB) * dT;

            // Blend refracted wet riverbed with clear sky-reflecting water
            const blend = 0.24 + clarity * 0.56;
            r = r * (1 - blend) + watR * blend;
            g = g * (1 - blend) + watG * blend;
            b = b * (1 - blend) + watB * blend;

            // Crisp sunlight specular glint on ripples (Blinn-Phong half-vector!)
            const hx = -0.34, hy = -0.28, hz = 0.896;
            const ndh = Math.max(0, wnx * hx + wny * hy + wnz * hz);
            const spec = Math.pow(ndh, 26) * 155 * Math.min(1, depth * 12);

            // Delicate crisp whitewater foam only on swift surging rapids!
            const foam = Math.max(0, Math.min(0.55, (spd - 0.35) * 0.95)) * 120;

            // Subtle glistening wet shoreline edge highlight
            const edgeGleam = depth < 0.04 ? (1 - depth / 0.04) * 20 : 0;

            r += spec + foam + edgeGleam;
            g += spec * 0.98 + foam + edgeGleam;
            b += spec * 0.92 + foam + edgeGleam;
          }

          // Clamp & pack ABGR uint32 (little-endian RGBA)
          const cr = r < 0 ? 0 : (r > 255 ? 255 : r | 0);
          const cg = g < 0 ? 0 : (g > 255 ? 255 : g | 0);
          const cb = b < 0 ? 0 : (b > 255 ? 255 : b | 0);
          px[i] = (255 << 24) | (cb << 16) | (cg << 8) | cr;
        }
      }

      this.simCtx.putImageData(this.imgData, 0, 0);
    }

    drawToMain(ctx, W, H, time) {
      this.renderPixels(time);

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.simCanvas, 0, 0, W, H);

      // Overlay crisp high-resolution quartz sand micro-grain so Retina iPad Pro looks razor-sharp!
      const pat = ctx.createPattern(this.grainTile, 'repeat');
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  window.SandboxRiver.SandWaterSim = SandWaterSim;
  window.SandboxRiver.mulberry32 = mulberry32;
})();
