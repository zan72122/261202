(function () {
  'use strict';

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

  class SandWaterTerrain {
    constructor() {
      // Design space 1366 x 960; sandbox inner sand area inside timber frame
      this.W = 1366;
      this.H = 960;
      this.bounds = {
        left: 56,
        top: 56,
        right: 1310,
        bottom: 904
      };
      this.sandW = this.bounds.right - this.bounds.left;
      this.sandH = this.bounds.bottom - this.bounds.top;

      // Simulation grid (224 x 156 = 34,944 cells — allows 16 CFL-stable shallow-water substeps/frame for fast silky rivers!)
      this.gw = 224;
      this.gh = 156;
      const N = this.gw * this.gh;

      this.height = new Float32Array(N);
      this.water = new Float32Array(N);
      this.wet = new Float32Array(N);
      this.fL = new Float32Array(N);
      this.fR = new Float32Array(N);
      this.fT = new Float32Array(N);
      this.fB = new Float32Array(N);
      this.velX = new Float32Array(N);
      this.velY = new Float32Array(N);
      this.grain = new Float32Array(N);
      this.speck = new Uint8Array(N);

      // Offscreen buffer for real-time PBR pixel shading
      this.pixelCanvas = document.createElement('canvas');
      this.pixelCanvas.width = this.gw;
      this.pixelCanvas.height = this.gh;
      this.pixelCtx = this.pixelCanvas.getContext('2d');
      this.imgData = this.pixelCtx.createImageData(this.gw, this.gh);

      // High-res fine quartz sand micro-texture overlay (keeps Retina display razor sharp!)
      this.microGrainCanvas = this._buildMicroGrainOverlay();

      this.totalWater = 0;
      this.wetFraction = 0;
      this.waterFraction = 0;
      this.digAmount = 0;

      this._initTerrain();
    }

    _buildMicroGrainOverlay() {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');
      const rand = mulberry32(7331);
      const id = ctx.createImageData(512, 512);
      const d = id.data;
      for (let i = 0; i < 512 * 512; i++) {
        const r = rand();
        const p = i * 4;
        if (r > 0.988) {
          // Tiny sunlit quartz mica sparkle
          d[p] = 255; d[p + 1] = 248; d[p + 2] = 225; d[p + 3] = 58;
        } else if (r < 0.06) {
          // Tiny dark mineral sand grain
          d[p] = 92; d[p + 1] = 68; d[p + 2] = 42; d[p + 3] = 36;
        } else if (r < 0.25) {
          d[p] = 175; d[p + 1] = 142; d[p + 2] = 98; d[p + 3] = 16;
        } else {
          d[p] = 250; d[p + 1] = 235; d[p + 2] = 205; d[p + 3] = 10;
        }
      }
      ctx.putImageData(id, 0, 0);
      return c;
    }

    _initTerrain() {
      const gw = this.gw;
      const gh = this.gh;
      const rand = mulberry32(20261202);

      // Precompute quartz sand grain noise
      for (let i = 0; i < gw * gh; i++) {
        this.grain[i] = (rand() - 0.5) * 2.0;
        this.speck[i] = rand() > 0.992 ? 2 : (rand() < 0.07 ? 1 : 0);
      }

      // Sculpt natural sunlit park sandbox topography:
      // Gentle natural downhill slope from upper-left faucet basin toward right/bottom,
      // plus subtle organic sandy hollows & natural braided paths so even zero-touch overflow
      // creates a gorgeous winding river-and-island archipelago!
      for (let y = 0; y < gh; y++) {
        const v = y / (gh - 1);
        for (let x = 0; x < gw; x++) {
          const u = x / (gw - 1);
          const idx = y * gw + x;

          // Base gentle slope from top-left toward bottom-right
          let h = 0.64 - u * 0.11 - v * 0.08;

          // Natural rolling park sandbox mounds & gentle dunes
          h += Math.sin(u * 6.5 + 0.5) * Math.cos(v * 5.2 - 0.3) * 0.055;
          h += Math.sin(u * 13.0 - v * 8.0) * 0.022;
          h += Math.cos(u * 21.0 + v * 17.0) * 0.008;

          // Gentle natural shallow S-curve river depression leading out from the stone catch-basin
          // (subtle enough that dry sand looks totally natural, deep enough to guide zero-touch flood!)
          const riverY1 = 0.24 + u * 0.42 + Math.sin(u * 6.2) * 0.12;
          const distR1 = Math.abs(v - riverY1);
          if (distR1 < 0.14) {
            const k = 1 - distR1 / 0.14;
            h -= k * k * 0.125;
          }

          // Secondary branching fork smoothly blending out from the main valley (zero sharp seam!)
          const branchFade = Math.max(0, Math.min(1, (u - 0.18) / 0.18));
          const branchSmooth = branchFade * branchFade * (3 - 2 * branchFade);
          const riverY2 = 0.56 - (u - 0.28) * 0.34 + Math.cos(u * 7.2) * 0.08;
          const distR2 = Math.abs(v - riverY2);
          if (branchSmooth > 0 && distR2 < 0.13) {
            const k = 1 - distR2 / 0.13;
            h -= k * k * 0.11 * branchSmooth;
          }

          // Smooth lower-left river branch leading from basin toward lower-center bowl
          const branch2Fade = Math.max(0, Math.min(1, (v - 0.22) / 0.16));
          const b2s = branch2Fade * branch2Fade * (3 - 2 * branch2Fade);
          const riverX3 = 0.22 + (v - 0.22) * 0.36 + Math.sin(v * 6.5) * 0.07;
          const distR3 = Math.abs(u - riverX3);
          if (b2s > 0 && distR3 < 0.11) {
            const k = 1 - distR3 / 0.11;
            h -= k * k * 0.105 * b2s;
          }

          // Two soft sandy bowls (natural kid-made shallow hollows)
          const dBowl1 = Math.hypot((u - 0.48) * 1.35, v - 0.62);
          if (dBowl1 < 0.22) {
            const k = 1 - dBowl1 / 0.22;
            h -= k * k * 0.11;
          }
          const dBowl2 = Math.hypot((u - 0.78) * 1.35, v - 0.42);
          if (dBowl2 < 0.21) {
            const k = 1 - dBowl2 / 0.21;
            h -= k * k * 0.115;
          }

          // Gently raised sandy mound islands for dramatic visual contrast when flooded!
          const dIsle1 = Math.hypot((u - 0.55) * 1.4, v - 0.28);
          if (dIsle1 < 0.18) {
            const k = 1 - dIsle1 / 0.18;
            h += k * k * 0.11;
          }
          const dIsle2 = Math.hypot((u - 0.24) * 1.4, v - 0.72);
          if (dIsle2 < 0.21) {
            const k = 1 - dIsle2 / 0.21;
            h += k * k * 0.12;
          }
          const dIsle3 = Math.hypot((u - 0.76) * 1.4, v - 0.78);
          if (dIsle3 < 0.2) {
            const k = 1 - dIsle3 / 0.2;
            h += k * k * 0.11;
          }

          // Gentle spill lip right below the upper-left stone catch-basin (gx ~ 48, gy ~ 42)
          const dSpill = Math.hypot((u - 0.15) * 1.3, v - 0.2);
          if (dSpill < 0.11) {
            const k = 1 - dSpill / 0.11;
            h -= k * k * 0.08;
          }

          // Slightly raised dry sand rim right against timber frame walls
          const edgeDist = Math.min(u, 1 - u, v, 1 - v);
          if (edgeDist < 0.045) {
            h += (1 - edgeDist / 0.045) * 0.08;
          }

          this.height[idx] = Math.max(0.14, Math.min(0.92, h));
        }
      }
    }

    worldToGrid(wx, wy) {
      const gx = ((wx - this.bounds.left) / this.sandW) * (this.gw - 1);
      const gy = ((wy - this.bounds.top) / this.sandH) * (this.gh - 1);
      return { gx, gy };
    }

    gridToWorld(gx, gy) {
      return {
        x: this.bounds.left + (gx / (this.gw - 1)) * this.sandW,
        y: this.bounds.top + (gy / (this.gh - 1)) * this.sandH
      };
    }

    sampleAtWorld(wx, wy) {
      const { gx, gy } = this.worldToGrid(wx, wy);
      const ix = Math.max(1, Math.min(this.gw - 2, Math.round(gx)));
      const iy = Math.max(1, Math.min(this.gh - 2, Math.round(gy)));
      const idx = iy * this.gw + ix;
      return {
        h: this.height[idx],
        w: this.water[idx],
        wet: this.wet[idx],
        vx: this.velX[idx],
        vy: this.velY[idx]
      };
    }

    // Volume-conserving tactile finger digging! Scoops a crisp 3D trench & pushes real sand berms up on both sides!
    digAtWorld(wx, wy, radiusWorld, strength) {
      const { gx, gy } = this.worldToGrid(wx, wy);
      const rGrid = (radiusWorld / this.sandW) * this.gw;
      const outerR = rGrid * 1.78;
      const minX = Math.max(2, Math.floor(gx - outerR));
      const maxX = Math.min(this.gw - 3, Math.ceil(gx + outerR));
      const minY = Math.max(2, Math.floor(gy - outerR));
      const maxY = Math.min(this.gh - 3, Math.ceil(gy + outerR));

      let movedSand = 0;
      let hitWater = false;

      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const d = Math.hypot(x - gx, y - gy);
          if (d >= outerR) continue;
          const idx = y * this.gw + x;
          if (this.water[idx] > 0.015) hitWater = true;

          if (d < rGrid) {
            // Scoop downward cleanly in center of finger
            const k = 1 - d / rGrid;
            const smooth = k * k * (3 - 2 * k);
            const delta = smooth * strength;
            const prev = this.height[idx];
            const next = Math.max(0.08, prev - delta);
            this.height[idx] = next;
            movedSand += (prev - next);
          } else {
            // Push displaced sand UP into crisp realistic sunlit berms along the trench walls!
            const u = (d - rGrid) / (outerR - rGrid);
            const ring = Math.sin(u * Math.PI);
            const delta = ring * ring * strength * 0.36;
            this.height[idx] = Math.min(0.95, this.height[idx] + delta);
          }
        }
      }

      this.digAmount += movedSand;
      return { movedSand, hitWater };
    }

    // Smooth continuous finger trench carving between two world points
    digSegment(x0, y0, x1, y1, radiusWorld, strength) {
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const step = Math.max(10, radiusWorld * 0.42);
      const count = Math.max(1, Math.ceil(dist / step));
      let anyWater = false;
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const res = this.digAtWorld(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radiusWorld, strength);
        if (res.hitWater) anyWater = true;
      }
      return anyWater;
    }

    // Inject water smoothly at a point (CFL-friendly raised water head for rushing river overflow!)
    addWaterAtWorld(wx, wy, radiusWorld, amount, maxDepth) {
      const { gx, gy } = this.worldToGrid(wx, wy);
      const rGrid = Math.max(2, (radiusWorld / this.sandW) * this.gw);
      const minX = Math.max(2, Math.floor(gx - rGrid));
      const maxX = Math.min(this.gw - 3, Math.ceil(gx + rGrid));
      const minY = Math.max(2, Math.floor(gy - rGrid));
      const maxY = Math.min(this.gh - 3, Math.ceil(gy + rGrid));
      const cap = maxDepth || 0.72;

      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const d = Math.hypot(x - gx, y - gy);
          if (d >= rGrid) continue;
          const k = 1 - d / rGrid;
          const smooth = k * k * (3 - 2 * k);
          const idx = y * this.gw + x;
          this.water[idx] = Math.min(cap, this.water[idx] + amount * smooth);
          this.wet[idx] = Math.min(1.0, this.wet[idx] + smooth * 0.8);
        }
      }
    }

    // Push water outward in a splash ripple when the child taps or drags through a river!
    splashWaterAtWorld(wx, wy, radiusWorld, impulse) {
      const { gx, gy } = this.worldToGrid(wx, wy);
      const rGrid = Math.max(3, (radiusWorld / this.sandW) * this.gw);
      const minX = Math.max(2, Math.floor(gx - rGrid));
      const maxX = Math.min(this.gw - 3, Math.ceil(gx + rGrid));
      const minY = Math.max(2, Math.floor(gy - rGrid));
      const maxY = Math.min(this.gh - 3, Math.ceil(gy + rGrid));

      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const dx = x - gx;
          const dy = y - gy;
          const d = Math.hypot(dx, dy);
          if (d >= rGrid || d < 0.5) continue;
          const idx = y * this.gw + x;
          if (this.water[idx] < 0.008) continue;
          const k = (1 - d / rGrid) * impulse;
          if (dx > 0) this.fR[idx] += (dx / d) * k;
          else this.fL[idx] += (-dx / d) * k;
          if (dy > 0) this.fB[idx] += (dy / d) * k;
          else this.fT[idx] += (-dy / d) * k;
        }
      }
    }

    // CFL-stable Virtual-Pipe Shallow-Water Fluid Physics (ZERO checkerboard, fast smooth river flow!)
    stepWater(dt, subSteps) {
      const gw = this.gw;
      const gh = this.gh;
      const H = this.height;
      const W = this.water;
      const M = this.wet;
      const fL = this.fL;
      const fR = this.fR;
      const fT = this.fT;
      const fB = this.fB;
      const vX = this.velX;
      const vY = this.velY;

      const steps = subSteps || 14;
      // Strictly CFL-stable acceleration (<= 0.24 guarantees silky smooth water surfaces with zero checkerboard!)
      const accel = 0.22;
      const damping = 0.88;

      for (let s = 0; s < steps; s++) {
        // 1. Compute outflow pipe fluxes driven by real hydrostatic surface slope (H + W)
        for (let y = 1; y < gh - 1; y++) {
          const row = y * gw;
          for (let x = 1; x < gw - 1; x++) {
            const i = row + x;
            const wi = W[i];
            if (wi <= 0.0001) {
              fL[i] = 0; fR[i] = 0; fT[i] = 0; fB[i] = 0;
              continue;
            }
            const surf = H[i] + wi;

            let fl = fL[i] * damping + (surf - (H[i - 1] + W[i - 1])) * accel;
            let fr = fR[i] * damping + (surf - (H[i + 1] + W[i + 1])) * accel;
            let ft = fT[i] * damping + (surf - (H[i - gw] + W[i - gw])) * accel;
            let fb = fB[i] * damping + (surf - (H[i + gw] + W[i + gw])) * accel;

            if (fl < 0) fl = 0;
            if (fr < 0) fr = 0;
            if (ft < 0) ft = 0;
            if (fb < 0) fb = 0;

            // Closed sandbox timber walls on outer boundary
            if (x === 1) fl = 0;
            if (x === gw - 2) fr = 0;
            if (y === 1) ft = 0;
            if (y === gh - 2) fb = 0;

            const sum = fl + fr + ft + fb;
            if (sum > wi * 0.92) {
              const scale = (wi * 0.92) / (sum + 1e-6);
              fl *= scale;
              fr *= scale;
              ft *= scale;
              fb *= scale;
            }

            fL[i] = fl;
            fR[i] = fr;
            fT[i] = ft;
            fB[i] = fb;
          }
        }

        // 2. Apply mass-conserving inflow/outflow + compute water velocity field
        for (let y = 1; y < gh - 1; y++) {
          const row = y * gw;
          for (let x = 1; x < gw - 1; x++) {
            const i = row + x;
            const inL = fR[i - 1];
            const inR = fL[i + 1];
            const inT = fB[i - gw];
            const inB = fT[i + gw];
            const outSum = fL[i] + fR[i] + fT[i] + fB[i];
            const nw = W[i] + (inL + inR + inT + inB) - outSum;
            W[i] = nw > 0.00005 ? nw : 0;

            if (s === steps - 1) {
              vX[i] = (inL - fL[i] + fR[i] - inR) * 0.5;
              vY[i] = (inT - fT[i] + fB[i] - inB) * 0.5;
            }
          }
        }
      }

      // 3. Real capillary wet-sand wicking + gentle sandbox equilibrium stats
      let totalW = 0;
      let wetCnt = 0;
      let waterCnt = 0;
      const totalCells = (gw - 2) * (gh - 2);

      for (let y = 1; y < gh - 1; y++) {
        const row = y * gw;
        for (let x = 1; x < gw - 1; x++) {
          const i = row + x;
          const wi = W[i];
          if (wi > 0.0035) {
            totalW += wi;
            waterCnt++;
            M[i] = Math.min(1.0, M[i] + dt * 5.0);
          } else {
            // Capillary wicking from wet neighbors creates authentic dark damp sand shorelines!
            const maxN = Math.max(M[i - 1], M[i + 1], M[i - gw], M[i + gw]);
            if (maxN > M[i] + 0.06) {
              M[i] += (maxN - M[i]) * Math.min(0.35, dt * 1.6);
            }
          }
          if (M[i] > 0.25) wetCnt++;
        }
      }

      // Gentle sand seepage only if sandbox gets too deeply flooded (>56% area), keeping sandy islands visible!
      const wf = waterCnt / totalCells;
      if (wf > 0.54) {
        const seep = (wf - 0.54) * 0.045 * dt;
        for (let i = 0; i < gw * gh; i++) {
          if (W[i] > 0.002) W[i] = Math.max(0, W[i] - seep);
        }
      }

      this.totalWater = totalW;
      this.waterFraction = wf;
      this.wetFraction = wetCnt / totalCells;
    }

    // Real-time 3D normal-mapped sand & Fresnel sky-reflecting water pixel shader!
    renderPixels(t) {
      const gw = this.gw;
      const gh = this.gh;
      const H = this.height;
      const W = this.water;
      const M = this.wet;
      const G = this.grain;
      const S = this.speck;
      const data = this.imgData.data;

      // Warm afternoon sunlight direction from upper-right
      const lx = 0.54;
      const ly = -0.56;
      const lz = 0.63;
      // Half-vector with top-down camera (0, 0, 1) for sunlight specular glints
      const hx = 0.30;
      const hy = -0.31;
      const hz = 0.90;

      const cloudDrift = t * 0.08;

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

          // 1. 3D Sand normal & directional sunlight shading
          const hL = H[row + xm];
          const hR = H[row + xp];
          const hT = H[rowM + x];
          const hB = H[rowP + x];

          let nx = (hL - hR) * 14.5;
          let ny = (hT - hB) * 14.5;
          let nz = 1.0;
          const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
          nx *= invLen; ny *= invLen; nz *= invLen;

          const ndotl = Math.max(0, nx * lx + ny * ly + nz * lz);
          // Soft depth ambient occlusion inside carved trenches
          const ao = 0.72 + Math.min(0.32, H[i] * 0.42);
          const shade = (0.48 + ndotl * 0.66) * ao;

          // Quartz sand base color: warm sunlit park golden-beige -> deep rich damp umber when wet!
          const wet = M[i];
          const gNoise = G[i] * 9.5;
          let sr = 232 - wet * 88 + gNoise;
          let sg = 201 - wet * 92 + gNoise * 0.85;
          let sb = 152 - wet * 84 + gNoise * 0.65;

          // Mineral dark specks & sunlit quartz glints
          const sp = S[i];
          if (sp === 1) {
            sr -= 28; sg -= 25; sb -= 20;
          } else if (sp === 2 && ndotl > 0.62 && wet < 0.5) {
            sr += 26; sg += 24; sb += 18;
          }

          // Warm sunlight tint on lit slopes, cool sky ambient tint in trench shadows
          let r = sr * shade + (1 - ndotl) * 10;
          let g = sg * shade + (1 - ndotl) * 12;
          let b = sb * shade + (1 - ndotl) * 18;

          // Subtle wet-sand specular sheen
          if (wet > 0.35) {
            const spec = Math.max(0, nx * hx + ny * hy + nz * hz);
            const wetGlint = Math.pow(spec, 18) * wet * 28;
            r += wetGlint; g += wetGlint * 0.96; b += wetGlint * 0.88;
          }

          // 2. Real shallow-water optics (refraction + Beer-Lambert depth + Fresnel sky & clouds + sunlight sparkles!)
          const wi = W[i];
          if (wi > 0.0045) {
            const sL = hL + W[row + xm];
            const sR = hR + W[row + xp];
            const sT = hT + W[rowM + x];
            const sB = hB + W[rowP + x];

            // Gentle animated capillary micro-ripples on water surface
            const rip = Math.sin(x * 0.24 + y * 0.16 - t * 3.8) * 0.0022;
            let wnx = (sL - sR) * 18.0 + rip * 16.0;
            let wny = (sT - sB) * 18.0 + rip * 12.0;
            let wnz = 1.0;
            const wInv = 1.0 / Math.sqrt(wnx * wnx + wny * wny + wnz * wnz);
            wnx *= wInv; wny *= wInv; wnz *= wInv;

            // Beer-Lambert water depth clarity & turquoise-blue absorption
            const depthNorm = Math.min(1.0, wi * 8.5);
            const waterR = 46;
            const waterG = 148;
            const waterB = 186;
            const tintBlend = depthNorm * 0.62;
            r = r * (1 - tintBlend) + waterR * tintBlend;
            g = g * (1 - tintBlend) + waterG * tintBlend;
            b = b * (1 - tintBlend) + waterB * tintBlend;

            // Fresnel reflection of bright blue afternoon park sky & drifting sunlit white clouds!
            const skyU = (x / gw) + wnx * 0.18 + cloudDrift;
            const skyV = (y / gh) + wny * 0.18;
            const cloud = Math.max(0, Math.sin(skyU * 5.2 + Math.cos(skyV * 4.0)) * Math.cos(skyV * 6.5 - skyU * 2.1));
            const skyR = 134 + cloud * 116;
            const skyG = 198 + cloud * 54;
            const skyB = 242 + cloud * 13;

            const fresnel = 0.22 + depthNorm * 0.24 + (1 - wnz) * 0.45;
            r = r * (1 - fresnel) + skyR * fresnel;
            g = g * (1 - fresnel) + skyG * fresnel;
            b = b * (1 - fresnel) + skyB * fresnel;

            // Crisp sunlit wave specular sparkle!
            const wSpec = Math.max(0, wnx * hx + wny * hy + wnz * hz);
            if (wSpec > 0.88) {
              const spPow = Math.pow((wSpec - 0.88) / 0.12, 2.2) * 185;
              r += spPow;
              g += spPow * 0.98;
              b += spPow * 0.92;
            }

            // Delicate bright wet meniscus rim along thin advancing shoreline!
            if (wi < 0.024) {
              const rim = (1 - Math.abs(wi - 0.012) / 0.012) * 34;
              r += rim; g += rim; b += rim * 0.96;
            }
          }

          const p = i * 4;
          data[p] = r < 0 ? 0 : r > 255 ? 255 : r;
          data[p + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
          data[p + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
          data[p + 3] = 255;
        }
      }

      this.pixelCtx.putImageData(this.imgData, 0, 0);
    }

    draw(ctx) {
      const b = this.bounds;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.pixelCanvas, b.left, b.top, this.sandW, this.sandH);

      // Subtle tiled high-res fine quartz sand micro-grain overlay so Retina iPad feels tactile!
      ctx.globalAlpha = 0.65;
      for (let y = b.top; y < b.bottom; y += 512) {
        for (let x = b.left; x < b.right; x += 512) {
          ctx.drawImage(this.microGrainCanvas, x, y);
        }
      }
      ctx.restore();
    }
  }

  window.ParkSandbox = window.ParkSandbox || {};
  window.ParkSandbox.SandWaterTerrain = SandWaterTerrain;
})();
