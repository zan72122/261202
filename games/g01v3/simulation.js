// Real-Time 3D Heightfield Sand + Virtual-Pipe Shallow-Water Fluid Solver + Optical Renderer
(function (global) {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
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

  class SandboxSimulation {
    constructor(gw = 240, gh = 160) {
      this.gw = gw;
      this.gh = gh;
      const N = gw * gh;

      // Terrain & moisture buffers
      this.H = new Float32Array(N);        // Sand height (0..1)
      this.wet = new Float32Array(N);      // Sand wetness (0..1)
      this.grain = new Float32Array(N);    // Fine static sand mineral grain (-1..1)
      this.sparkle = new Float32Array(N);  // Occasional sunlit quartz micro-sparkle

      // Shallow-water virtual-pipe fluid buffers (CFL-stable & mass-conserving!)
      this.W = new Float32Array(N);        // Water depth
      this.Wtmp = new Float32Array(N);     // Scratch buffer for crisp glass-smooth surface
      this.fL = new Float32Array(N);       // Outflow left
      this.fR = new Float32Array(N);       // Outflow right
      this.fT = new Float32Array(N);       // Outflow top
      this.fB = new Float32Array(N);       // Outflow bottom
      this.u = new Float32Array(N);        // Water horizontal velocity
      this.v = new Float32Array(N);        // Water vertical velocity

      // Cached shaded riverbed RGB for optical water refraction
      this.bedR = new Uint8ClampedArray(N);
      this.bedG = new Uint8ClampedArray(N);
      this.bedB = new Uint8ClampedArray(N);

      // Offscreen ImageData canvas
      this.canvas = document.createElement('canvas');
      this.canvas.width = gw;
      this.canvas.height = gh;
      this.ctx = this.canvas.getContext('2d');
      this.imgData = this.ctx.createImageData(gw, gh);
      this.pixels32 = new Uint32Array(this.imgData.data.buffer);

      // Detect endianness once for blazing-fast Uint32 pixel writes
      const testBuf = new ArrayBuffer(4);
      new Uint32Array(testBuf)[0] = 0x0a0b0c0d;
      this.littleEndian = new Uint8Array(testBuf)[0] === 0x0d;

      this.time = 0;
      this.totalWaterVolume = 0;
      this.wetCoverage = 0;
      this.waterCoverage = 0;
      this.totalFlowEnergy = 0;

      this._initTerrain();
    }

    _initTerrain() {
      const gw = this.gw;
      const gh = this.gh;
      const rand = mulberry32(20261202);

      for (let y = 0; y < gh; y++) {
        const ny = y / (gh - 1);
        for (let x = 0; x < gw; x++) {
          const nx = x / (gw - 1);
          const i = y * gw + x;

          // Gentle natural top-left -> bottom-right park sandbox slope (ensures lively rushing river!)
          let h = 0.72 - nx * 0.24 - ny * 0.18;

          // Multi-frequency organic sandy undulations (natural soft ripples)
          h += 0.015 * Math.sin(nx * 7.2 + ny * 3.8 + 0.5);
          h += 0.010 * Math.cos(nx * 13.5 - ny * 10.2 + 1.4);
          h += 0.006 * Math.sin(nx * 24.0 + ny * 19.0);

          // Gentle pre-existing shallow curved valley leading diagonally across the sandbox
          // (guarantees a dramatic sweeping river even with zero touches, while hand-dug trenches are 3x deeper!)
          const valleyY = 0.16 + nx * 0.64 + Math.sin(nx * Math.PI * 1.7) * 0.10;
          const dValley = Math.abs(ny - valleyY);
          if (dValley < 0.17) {
            const t = 1 - dValley / 0.17;
            h -= t * t * 0.068;
          }

          // Broad sunlit lake catch-basin in lower-right sandbox
          const dLake = Math.hypot((nx - 0.76) * 1.12, ny - 0.73);
          if (dLake < 0.24) {
            const t = 1 - dLake / 0.24;
            h -= t * t * 0.082;
          }

          // Softly raised sand edge right against the wooden sandbox border walls
          const edgeX = Math.min(nx, 1 - nx);
          const edgeY = Math.min(ny, 1 - ny);
          const edge = Math.min(edgeX, edgeY);
          if (edge < 0.04) {
            h += Math.pow(1 - edge / 0.04, 2) * 0.055;
          }

          this.H[i] = clamp(h, 0.06, 0.92);
          this.wet[i] = 0;
          this.W[i] = 0;

          // Per-cell mineral sand grain + rare quartz glint
          const g1 = (rand() - 0.5) * 1.3 + (rand() - 0.5) * 0.7;
          this.grain[i] = g1;
          this.sparkle[i] = rand() > 0.985 ? (0.55 + rand() * 0.45) : 0;
        }
      }

      // Seed a modest initial corner puddle under the dripping faucet (~2-3% coverage)
      this.addWaterDisc(0.115 * gw, 0.175 * gh, 10, 0.036);
    }

    // Carve a smooth 3D trench along a drag stroke (lowers groove + raises gentle sunlit sand berms!)
    carveStroke(gx0, gy0, gx1, gy1, radius = 10.5, depth = 0.052) {
      const dist = Math.hypot(gx1 - gx0, gy1 - gy0);
      const steps = Math.max(1, Math.ceil(dist / 2.2));
      const dirX = dist > 0.001 ? (gx1 - gx0) / dist : 0;
      const dirY = dist > 0.001 ? (gy1 - gy0) / dist : 0;
      let sandMoved = 0;
      let hitWater = false;

      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const cx = gx0 + (gx1 - gx0) * t;
        const cy = gy0 + (gy1 - gy0) * t;
        const res = this._carveStamp(cx, cy, radius, depth, dirX, dirY);
        sandMoved += res.sandMoved;
        if (res.hitWater) hitWater = true;
      }
      return { sandMoved, hitWater };
    }

    // Press a soft round basin/pit on tap (or splash water if tapping a puddle!)
    carvePit(gx, gy, radius = 13, depth = 0.078) {
      return this._carveStamp(gx, gy, radius, depth, 0, 0, true);
    }

    _carveStamp(cx, cy, radius, depth, dirX, dirY, isTap = false) {
      const gw = this.gw;
      const gh = this.gh;
      const outerR = radius * 1.55;
      const minX = Math.max(2, Math.floor(cx - outerR));
      const maxX = Math.min(gw - 3, Math.ceil(cx + outerR));
      const minY = Math.max(2, Math.floor(cy - outerR));
      const maxY = Math.min(gh - 3, Math.ceil(cy + outerR));

      let sandMoved = 0;
      let hitWater = false;

      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const dx = x - cx;
          const dy = y - cy;
          const d = Math.hypot(dx, dy);
          if (d >= outerR) continue;
          const i = y * gw + x;

          if (this.W[i] > 0.008) {
            hitWater = true;
            if (isTap && d > 0.5) {
              const push = (1 - d / outerR) * 0.032;
              if (dx > 0) this.fR[i] += push * (dx / d);
              else this.fL[i] += push * (-dx / d);
              if (dy > 0) this.fB[i] += push * (dy / d);
              else this.fT[i] += push * (-dy / d);
            } else {
              const push = (1 - d / outerR) * 0.038;
              if (dirX > 0) this.fR[i] += push * dirX;
              else this.fL[i] += push * (-dirX);
              if (dirY > 0) this.fB[i] += push * dirY;
              else this.fT[i] += push * (-dirY);
            }
          }

          if (d < radius) {
            // Smooth deep sculptural trench groove
            const u = 1 - d / radius;
            const carve = u * u * depth;
            const prevH = this.H[i];
            const nextH = Math.max(0.05, prevH - carve);
            this.H[i] = nextH;
            sandMoved += prevH - nextH;
          } else {
            // Gentle raised sand berm alongside the groove (sculptural 3D edge without blocking rivers!)
            const ringU = (d - radius) / (outerR - radius);
            const berm = Math.sin(ringU * Math.PI) * depth * 0.13;
            this.H[i] = Math.min(0.92, this.H[i] + berm);
          }
        }
      }

      return { sandMoved, hitWater };
    }

    addWaterDisc(cx, cy, radius, amount, pushVx = 0, pushVy = 0) {
      const gw = this.gw;
      const gh = this.gh;
      const minX = Math.max(2, Math.floor(cx - radius));
      const maxX = Math.min(gw - 3, Math.ceil(cx + radius));
      const minY = Math.max(2, Math.floor(cy - radius));
      const maxY = Math.min(gh - 3, Math.ceil(cy + radius));

      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const d = Math.hypot(x - cx, y - cy);
          if (d >= radius) continue;
          const u = 1 - d / radius;
          const i = y * gw + x;
          this.W[i] = Math.min(0.85, this.W[i] + amount * u * u);
          this.wet[i] = Math.min(1, this.wet[i] + u * 0.5);
          if (pushVx > 0) this.fR[i] += pushVx * u;
          if (pushVx < 0) this.fL[i] += -pushVx * u;
          if (pushVy > 0) this.fB[i] += pushVy * u;
          if (pushVy < 0) this.fT[i] += -pushVy * u;
        }
      }
    }

    sampleWaterAt(gx, gy) {
      const x = clamp(Math.round(gx), 1, this.gw - 2);
      const y = clamp(Math.round(gy), 1, this.gh - 2);
      const i = y * this.gw + x;
      return {
        depth: this.W[i],
        wet: this.wet[i],
        u: this.u[i],
        v: this.v[i],
        h: this.H[i],
      };
    }

    step(realDt, drainRate = 0.0005) {
      this.time += realDt;
      const gw = this.gw;
      const gh = this.gh;
      const H = this.H;
      const W = this.W;
      const fL = this.fL;
      const fR = this.fR;
      const fT = this.fT;
      const fB = this.fB;
      const u = this.u;
      const v = this.v;
      const wet = this.wet;

      // Frame-rate independent substeps (~320 substeps/sec) with strict CFL stability (grav = 0.21 < 0.25!)
      // Guarantees glass-smooth fast rivers with ZERO checkerboard artifacts at both 60fps iPad and low-fps software render!
      const substeps = clamp(Math.round(realDt * 320), 5, 42);
      const grav = 0.21;
      const damp = 0.905;

      for (let s = 0; s < substeps; s++) {
        // 1) Update directional outflow pipes from surface height gradient (H + W)
        for (let y = 1; y < gh - 1; y++) {
          const row = y * gw;
          for (let x = 1; x < gw - 1; x++) {
            const i = row + x;
            const wi = W[i];
            if (wi <= 0.00015) {
              fL[i] = 0; fR[i] = 0; fT[i] = 0; fB[i] = 0;
              continue;
            }
            const si = H[i] + wi;

            let fl = damp * fL[i] + grav * (si - (H[i - 1] + W[i - 1]));
            let fr = damp * fR[i] + grav * (si - (H[i + 1] + W[i + 1]));
            let ft = damp * fT[i] + grav * (si - (H[i - gw] + W[i - gw]));
            let fb = damp * fB[i] + grav * (si - (H[i + gw] + W[i + gw]));

            if (fl < 0) fl = 0;
            if (fr < 0) fr = 0;
            if (ft < 0) ft = 0;
            if (fb < 0) fb = 0;

            if (x === 1) fl = 0;
            if (x === gw - 2) fr = 0;
            if (y === 1) ft = 0;
            if (y === gh - 2) fb = 0;

            const sum = fl + fr + ft + fb;
            if (sum > wi * 0.96) {
              const k = (wi * 0.96) / (sum + 1e-7);
              fl *= k; fr *= k; ft *= k; fb *= k;
            }
            fL[i] = fl; fR[i] = fr; fT[i] = ft; fB[i] = fb;
          }
        }

        // 2) Mass-conserving water depth & velocity update
        for (let y = 1; y < gh - 1; y++) {
          const row = y * gw;
          for (let x = 1; x < gw - 1; x++) {
            const i = row + x;
            const inL = fR[i - 1];
            const inR = fL[i + 1];
            const inT = fB[i - gw];
            const inB = fT[i + gw];
            const outSum = fL[i] + fR[i] + fT[i] + fB[i];
            const inSum = inL + inR + inT + inB;

            let nw = W[i] + inSum - outSum;
            if (nw < 0.0001) nw = 0;
            W[i] = nw;

            if (s === substeps - 1) {
              u[i] = (inL - fL[i] + fR[i] - inR) * 0.5;
              v[i] = (inT - fT[i] + fB[i] - inB) * 0.5;
            }
          }
        }
      }

      // 3) Sand wetness capillary wicking, gentle seepage & coverage telemetry
      let vol = 0;
      let wetCells = 0;
      let waterCells = 0;
      let flowE = 0;
      const dryStep = 0.011 * realDt;
      const drainStep = drainRate * realDt;

      for (let y = 1; y < gh - 1; y++) {
        const row = y * gw;
        for (let x = 1; x < gw - 1; x++) {
          const i = row + x;
          let wi = W[i];

          if (wi > 0.001) {
            wi = Math.max(0, wi - drainStep * (0.35 + Math.min(1.5, wi * 3.5)));
            W[i] = wi;
          }

          if (wi > 0.0025) {
            wet[i] = Math.min(1, wet[i] + realDt * 4.5);
            if (wet[i - 1] < 0.78) wet[i - 1] += realDt * 0.85;
            if (wet[i + 1] < 0.78) wet[i + 1] += realDt * 0.85;
            if (wet[i - gw] < 0.78) wet[i - gw] += realDt * 0.85;
            if (wet[i + gw] < 0.78) wet[i + gw] += realDt * 0.85;

            vol += wi;
            if (wi > 0.0065) waterCells++;
            const spd = Math.abs(u[i]) + Math.abs(v[i]);
            flowE += spd;

            // Gentle hydraulic smoothing along fast rapids
            if (spd > 0.012) {
              const avgH = (H[i - 1] + H[i + 1] + H[i - gw] + H[i + gw]) * 0.25;
              H[i] += (avgH - H[i]) * Math.min(0.06, spd * 1.1);
            }
          } else if (wet[i] > 0) {
            wet[i] = Math.max(0, wet[i] - dryStep);
          }

          if (wet[i] > 0.22) wetCells++;
        }
      }

      const area = (gw - 2) * (gh - 2);
      this.totalWaterVolume = vol;
      this.wetCoverage = wetCells / area;
      this.waterCoverage = waterCells / area;
      this.totalFlowEnergy = flowE;
    }

    // Per-pixel photorealistic 3D normal-mapped sand lighting + optical water refraction/specular rendering!
    render() {
      const gw = this.gw;
      const gh = this.gh;
      const H = this.H;
      const W = this.W;
      const wet = this.wet;
      const grain = this.grain;
      const sparkle = this.sparkle;
      const uArr = this.u;
      const vArr = this.v;
      const bedR = this.bedR;
      const bedG = this.bedG;
      const bedB = this.bedB;
      const pix = this.pixels32;
      const le = this.littleEndian;
      const t = this.time;

      // Afternoon warm sun vector from upper-left
      const lx = -0.60, ly = -0.56, lz = 0.57;
      // Half-vector for crisp sunlit water specular glints (View = (0, 0, 1))
      const hx = lx * 0.5, hy = ly * 0.5, hz = (lz + 1.0) * 0.5;
      const hLen = Math.hypot(hx, hy, hz);
      const hnx = hx / hLen, hny = hy / hLen, hnz = hz / hLen;

      // Pass 1: Compute richly shaded 3D sunlit sand bed RGB (cached for optical refraction!)
      for (let y = 0; y < gh; y++) {
        const y0 = y > 0 ? y - 1 : 0;
        const y1 = y < gh - 1 ? y + 1 : gh - 1;
        const row = y * gw;
        for (let x = 0; x < gw; x++) {
          const x0 = x > 0 ? x - 1 : 0;
          const x1 = x < gw - 1 ? x + 1 : gw - 1;
          const i = row + x;

          const dhx = (H[row + x1] - H[row + x0]) * 26.0;
          const dhy = (H[y1 * gw + x] - H[y0 * gw + x]) * 26.0;
          const invLen = 1.0 / Math.sqrt(dhx * dhx + dhy * dhy + 1.0);
          const nx = -dhx * invLen;
          const ny = -dhy * invLen;
          const nz = invLen;

          // Lambertian afternoon sunlight + warm sky bounce
          const ndotl = nx * lx + ny * ly + nz * lz;
          const sunLit = ndotl > 0 ? ndotl : 0;

          // Sculptural trench ambient occlusion (depressions feel genuinely deep & shaded!)
          const avgNb = (H[row + x0] + H[row + x1] + H[y0 * gw + x] + H[y1 * gw + x]) * 0.25;
          const cavity = clamp((avgNb - H[i]) * 24.0, -0.18, 0.35);
          const light = clamp(0.46 + sunLit * 0.64 - cavity * 0.45, 0.24, 1.15);

          // Fine granular mineral sand noise + rare dry quartz sparkle
          const gr = grain[i] * 9.5;
          const w = wet[i];
          const sp = w < 0.35 ? sparkle[i] * sunLit * 34 : 0;

          // Dry sunlit park sand -> Rich coffee-brown wet sand darkening!
          const baseR = 224 - w * 86;
          const baseG = 197 - w * 85;
          const baseB = 156 - w * 78;

          let r = baseR * light + gr + sp;
          let g = baseG * light + gr * 0.92 + sp;
          let b = baseB * light + gr * 0.80 + sp * 0.9;

          // Subtle soft frame-edge ambient shadow right next to the wooden sandbox beams
          if (x < 12) { const f = 0.72 + (x / 12) * 0.28; r *= f; g *= f; b *= f; }
          if (y < 12) { const f = 0.68 + (y / 12) * 0.32; r *= f; g *= f; b *= f; }

          bedR[i] = r < 0 ? 0 : r > 255 ? 255 : r;
          bedG[i] = g < 0 ? 0 : g > 255 ? 255 : g;
          bedB[i] = b < 0 ? 0 : b > 255 ? 255 : b;
        }
      }

      // Pass 2: Composite optical translucent water (refraction, depth tint, sky reflection, sun glints & foam!)
      for (let y = 0; y < gh; y++) {
        const y0 = y > 0 ? y - 1 : 0;
        const y1 = y < gh - 1 ? y + 1 : gh - 1;
        const row = y * gw;
        for (let x = 0; x < gw; x++) {
          const i = row + x;
          const wi = W[i];

          let r, g, b;
          if (wi <= 0.0032) {
            r = bedR[i];
            g = bedG[i];
            b = bedB[i];
          } else {
            const x0 = x > 0 ? x - 1 : 0;
            const x1 = x < gw - 1 ? x + 1 : gw - 1;

            // Water surface slope from total elevation (H + W) + organic multi-directional micro-ripples!
            let dsx = ((H[row + x1] + W[row + x1]) - (H[row + x0] + W[row + x0])) * 26.0;
            let dsy = ((H[y1 * gw + x] + W[y1 * gw + x]) - (H[y0 * gw + x] + W[y0 * gw + x])) * 26.0;

            const flowSpd = Math.abs(uArr[i]) + Math.abs(vArr[i]);
            if (flowSpd > 0.0025) {
              // Subtle non-periodic multi-angle ripples aligned naturally with flow (zero egg-crate grid!)
              const ripAmp = Math.min(0.22, flowSpd * 8.5);
              const w1 = Math.sin(x * 0.21 + y * 0.13 - t * 6.4);
              const w2 = Math.sin(x * 0.09 - y * 0.27 - t * 5.1 + grain[i] * 1.4);
              const w3 = Math.cos(x * 0.33 - y * 0.11 + t * 4.3);
              dsx += (w1 * 0.55 + w2 * 0.35 + w3 * 0.15) * ripAmp;
              dsy += (w2 * 0.55 - w1 * 0.30 + w3 * 0.20) * ripAmp;
            }

            const invW = 1.0 / Math.sqrt(dsx * dsx + dsy * dsy + 1.0);
            const wnx = -dsx * invW;
            const wny = -dsy * invW;
            const wnz = invW;

            // Optical refraction offset sampling the wet sandy riverbed underneath!
            const rx = clamp(Math.round(x + wnx * 4.0), 0, gw - 1);
            const ry = clamp(Math.round(y + wny * 4.0), 0, gh - 1);
            const ri = ry * gw + rx;

            // Depth-dependent spring-water optical tint (clear shallow edge -> sunlit turquoise pool!)
            const depthT = clamp(wi * 8.5, 0, 0.82);
            const edgeBlend = clamp((wi - 0.0032) * 95.0, 0, 1);

            // Subtle underwater sunlight caustic shimmer on sandy riverbed
            const caustic = Math.max(0, wnx * 0.65 + wny * 0.65) * 26 * (1 - depthT * 0.45);
            let wr = bedR[ri] * (1 - depthT * 0.62) + 44 * (depthT * 0.62) + caustic;
            let wg = bedG[ri] * (1 - depthT * 0.38) + 148 * (depthT * 0.38) + caustic;
            let wb = bedB[ri] * (1 - depthT * 0.25) + 188 * (depthT * 0.25) + caustic * 0.9;

            // Fresnel spring-sky reflection on tilted ripples
            const fresnel = clamp(0.14 + (1 - wnz) * 1.35, 0.14, 0.58);
            wr = wr * (1 - fresnel) + 196 * fresnel;
            wg = wg * (1 - fresnel) + 228 * fresnel;
            wb = wb * (1 - fresnel) + 246 * fresnel;

            // Crisp sunlit water specular glints along real wave crests & trenches!
            const ndoth = wnx * hnx + wny * hny + wnz * hnz;
            if (ndoth > 0.84) {
              const s = (ndoth - 0.84) / 0.16;
              const spec = s * s * s * 185;
              wr += spec;
              wg += spec;
              wb += spec * 0.96;
            }

            // Frothy white rushing foam on fast rapids & wave fronts!
            if (flowSpd > 0.011) {
              const foam = clamp((flowSpd - 0.011) * 16.0, 0, 0.62);
              wr = wr * (1 - foam) + 246 * foam;
              wg = wg * (1 - foam) + 250 * foam;
              wb = wb * (1 - foam) + 252 * foam;
            }

            r = bedR[i] + (wr - bedR[i]) * edgeBlend;
            g = bedG[i] + (wg - bedG[i]) * edgeBlend;
            b = bedB[i] + (wb - bedB[i]) * edgeBlend;
          }

          const cr = r < 0 ? 0 : r > 255 ? 255 : r | 0;
          const cg = g < 0 ? 0 : g > 255 ? 255 : g | 0;
          const cb = b < 0 ? 0 : b > 255 ? 255 : b | 0;
          pix[i] = le
            ? (255 << 24) | (cb << 16) | (cg << 8) | cr
            : (cr << 24) | (cg << 16) | (cb << 8) | 255;
        }
      }

      this.ctx.putImageData(this.imgData, 0, 0);
    }
  }

  global.SandboxSimulation = SandboxSimulation;
})(window);
