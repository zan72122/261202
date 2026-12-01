window.SandboxGame = window.SandboxGame || {};

(function (G) {
  'use strict';

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  /**
   * Real-time 200x140 CFL-Stable Heightmap Sand Sculpting + Shallow-Water Pipe Simulation
   * + Hydraulic Dam Erosion + 3x3 Sobel Normal-Mapped Sunlight & Silky Optical Water Renderer.
   */
  class SandWaterSim {
    constructor() {
      this.gw = 200;
      this.gh = 140;
      const n = this.gw * this.gh;

      this.sand = new Float32Array(n);
      this.water = new Float32Array(n);
      this.wet = new Float32Array(n);
      this.fluxL = new Float32Array(n);
      this.fluxR = new Float32Array(n);
      this.fluxT = new Float32Array(n);
      this.fluxB = new Float32Array(n);
      this.vx = new Float32Array(n);
      this.vy = new Float32Array(n);
      this.grain = new Float32Array(n);

      for (let i = 0; i < n; i++) {
        this.grain[i] = (Math.random() - 0.5) * 1.4 + (Math.random() < 0.045 ? 1.0 : 0);
      }

      this.simCanvas = document.createElement('canvas');
      this.simCanvas.width = this.gw;
      this.simCanvas.height = this.gh;
      this.simCtx = this.simCanvas.getContext('2d');
      this.imgData = this.simCtx.createImageData(this.gw, this.gh);
      this.pixels32 = new Uint32Array(this.imgData.data.buffer);

      // Upper-left sculpted sand-dammed pond geometry
      this.basinCx = Math.round(this.gw * 0.145);
      this.basinCy = Math.round(this.gh * 0.22);
      this.damRadius = Math.round(this.gw * 0.15);

      this.floodTriggered = false;
      this.floodTriggeredAt = null;
      this.floodAge = 0;
      this.floodEstablished = false;
      this.playerActivity = 0;
      this.waterCoverage = 0;
      this.outsideWaterRatio = 0;
      this.activeFlowEnergy = 0;
    }

    reset() {
      const gw = this.gw;
      const gh = this.gh;

      this.water.fill(0);
      this.wet.fill(0);
      this.fluxL.fill(0);
      this.fluxR.fill(0);
      this.fluxT.fill(0);
      this.fluxB.fill(0);
      this.vx.fill(0);
      this.vy.fill(0);

      this.floodTriggered = false;
      this.floodTriggeredAt = null;
      this.floodAge = 0;
      this.floodEstablished = false;
      this.playerActivity = 0;
      this.waterCoverage = 0;
      this.outsideWaterRatio = 0;
      this.activeFlowEnergy = 0;

      const bcx = this.basinCx;
      const bcy = this.basinCy;
      const damR = this.damRadius;

      for (let y = 0; y < gh; y++) {
        const ny = y / gh;
        for (let x = 0; x < gw; x++) {
          const nx = x / gw;
          const idx = y * gw + x;

          // Clear natural downhill park slope from upper-left faucet toward lower-right
          // so breached water rushes swiftly and gracefully across the entire sandbox!
          let h = 1.24 - 0.56 * (nx * 0.68 + ny * 0.32);

          // Gentle organic sunlit sand undulations
          h += Math.sin(nx * 8.5 + ny * 4.0) * 0.018 + Math.cos(nx * 5.0 - ny * 7.8) * 0.015;

          // Smoothly windowed faint dry valley curving across the yard (ZERO hard edges!)
          const riverY = 0.24 + 0.44 * nx + Math.sin(nx * 5.2) * 0.12;
          const distRiver = Math.abs(ny - riverY);
          const xWin = smoothstep(0.18, 0.34, nx) * smoothstep(0.95, 0.78, nx);
          if (distRiver < 0.17 && xWin > 0) {
            const groove = Math.cos((distRiver / 0.17) * Math.PI * 0.5);
            h -= groove * groove * 0.18 * xWin;
          }

          // Broad gentle sandy basin in lower-right where a shimmering sunlit lake collects
          const dLake = Math.hypot((nx - 0.72) * 1.08, (ny - 0.64) * 1.25);
          if (dLake < 0.30) {
            const bowl = Math.cos((dLake / 0.30) * Math.PI * 0.5);
            h -= bowl * bowl * 0.22;
          }

          // Upper-left Sand-Dammed Basin holding the starting shimmering puddle
          const dBasin = Math.hypot(x - bcx, y - bcy);
          if (dBasin < damR * 0.86) {
            const t = 1 - dBasin / (damR * 0.86);
            h -= t * 0.42;
            this.water[idx] = Math.max(0, 0.32 * t + 0.10);
            this.wet[idx] = 1.0;
          } else if (dBasin < damR * 1.38) {
            const ridgeCenter = damR * 1.05;
            const ridgeW = damR * 0.32;
            const rt = Math.max(0, 1 - Math.abs(dBasin - ridgeCenter) / ridgeW);
            const ang = Math.atan2(y - bcy, x - bcx);
            // Smooth southeast saddle facing the sandbox
            const saddleFactor = Math.exp(-Math.pow((ang - 0.54) / 0.45, 2));
            const ridgeHeight = 0.52 - saddleFactor * 0.16;
            h += rt * rt * ridgeHeight;
            if (dBasin < damR * 1.02) this.wet[idx] = 0.72;
          }

          // Soft raised sand berm hugging the wooden border frame
          const edgeDist = Math.min(x, gw - 1 - x, y, gh - 1 - y);
          if (edgeDist < 5) {
            h += (5 - edgeDist) * 0.045;
          }

          this.sand[idx] = Math.max(0.10, h);
        }
      }
    }

    /**
     * Real volume-conserving finger sand sculpting:
     * carves a crisp concave riverbed and pushes displaced sand into sunlit banks on both sides!
     */
    carveSand(gx, gy, radiusCells = 10, strength = 0.14) {
      const gw = this.gw;
      const gh = this.gh;
      const outerR = Math.ceil(radiusCells * 1.48);
      const x0 = Math.max(2, Math.floor(gx - outerR));
      const x1 = Math.min(gw - 3, Math.ceil(gx + outerR));
      const y0 = Math.max(2, Math.floor(gy - outerR));
      const y1 = Math.min(gh - 3, Math.ceil(gy + outerR));

      let movedSand = 0;
      let hitWater = false;

      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x - gx, y - gy);
          if (d >= outerR) continue;
          const idx = y * gw + x;
          if (this.water[idx] > 0.04) hitWater = true;

          if (d < radiusCells * 0.72) {
            const f = Math.cos((d / (radiusCells * 0.72)) * Math.PI * 0.5);
            const scoop = f * f * strength;
            const prev = this.sand[idx];
            const next = Math.max(0.08, prev - scoop);
            this.sand[idx] = next;
            movedSand += prev - next;
          } else {
            const rimPos = (d - radiusCells * 0.72) / (outerR - radiusCells * 0.72);
            const bump = Math.sin(rimPos * Math.PI) * strength * 0.34;
            this.sand[idx] = Math.min(2.1, this.sand[idx] + bump);
          }
        }
      }

      return { movedSand, hitWater };
    }

    addPlayerActivity(amount) {
      if (!this.floodTriggered) {
        this.playerActivity = Math.min(1.0, this.playerActivity + amount);
      }
    }

    splashWater(gx, gy, radiusCells = 8.5, amount = 0.28) {
      const gw = this.gw;
      const gh = this.gh;
      const r = Math.ceil(radiusCells);
      const x0 = Math.max(2, Math.floor(gx - r));
      const x1 = Math.min(gw - 3, Math.ceil(gx + r));
      const y0 = Math.max(2, Math.floor(gy - r));
      const y1 = Math.min(gh - 3, Math.ceil(gy + r));

      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x - gx, y - gy);
          if (d >= r) continue;
          const idx = y * gw + x;
          const f = 1 - d / r;
          this.water[idx] += f * f * amount;
          this.wet[idx] = Math.min(1, this.wet[idx] + f * 0.9);
          this.sand[idx] = Math.max(0.12, this.sand[idx] - f * 0.015);
        }
      }
    }

    /**
     * Washes open a broad, natural breached spillway right through the sand dam
     * so rushing river water pours rapidly out across the entire sandbox!
     */
    _erodeDamBreach() {
      const gw = this.gw;
      const gh = this.gh;
      const bcx = this.basinCx;
      const bcy = this.basinCy;
      const damR = this.damRadius;

      const steps = 18;
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const bx = bcx + Math.cos(0.54) * (damR * (0.45 + f * 1.45));
        const by = bcy + Math.sin(0.54) * (damR * (0.45 + f * 1.45));
        const rad = 11 + f * 5;
        for (let y = Math.max(2, Math.floor(by - rad)); y <= Math.min(gh - 3, Math.ceil(by + rad)); y++) {
          for (let x = Math.max(2, Math.floor(bx - rad)); x <= Math.min(gw - 3, Math.ceil(bx + rad)); x++) {
            const d = Math.hypot(x - bx, y - by);
            if (d < rad) {
              const t = 1 - d / rad;
              const idx = y * gw + x;
              // Smoothly lower the breached spillway well below basin water level
              const targetH = 0.72 - f * 0.14;
              this.sand[idx] = this.sand[idx] * (1 - t * t) + Math.min(this.sand[idx], targetH) * (t * t);
              this.water[idx] += t * 0.35;
              this.wet[idx] = 1.0;
            }
          }
        }
      }
    }

    /**
     * Triggers THE ONE BIG CHANGE: Sand Dam Breach & Rushing Sunlit River Flood!
     */
    triggerDamBreach(realElapsed, audio) {
      if (this.floodTriggered) return;
      this.floodTriggered = true;
      this.floodTriggeredAt = realElapsed;
      this.floodAge = 0;

      this._erodeDamBreach();
      // Big headwater wave pouring out of the breached upper pond
      this.splashWater(this.basinCx + 5, this.basinCy + 5, 22, 0.95);

      if (audio) {
        audio.playDamBreachSurge();
      }
    }

    step(dt, realDt, realElapsed, audio) {
      const gw = this.gw;
      const gh = this.gh;

      // 1. Trigger check:
      //    - Direct physical breach (child digs straight through the sand dam!) after 3s
      //    - Accumulated sculpting & splashing -> triggers around ~18-30s
      //    - Zero-input wall-clock automatic fallback -> guaranteed at ~36s (well < 60s!)
      if (!this.floodTriggered) {
        const pressure = (realElapsed / 36.0) + this.playerActivity * 0.7;
        if (pressure >= 1.0 || (realElapsed > 3.5 && this.outsideWaterRatio > 0.045)) {
          this.triggerDamBreach(realElapsed, audio);
        }
      } else {
        this.floodAge += Math.min(0.45, realDt);
      }

      // 2. Park faucet water inflow at upper-left basin
      const fx = this.basinCx - 4;
      const fy = this.basinCy - 4;
      let inflow = 0.012;
      if (this.floodTriggered) {
        // Strong thrilling flood torrent for ~9s so water sweeps all the way across the entire sandbox,
        // then settles into a steady shimmering flowing brook!
        if (this.floodAge < 9.5 && this.waterCoverage < 0.56) {
          inflow = 0.48;
        } else if (this.waterCoverage < 0.48) {
          inflow = 0.22;
        } else {
          inflow = 0.085;
        }
      } else {
        // Pre-breach gentle filling of the dammed pond
        inflow = this.waterCoverage < 0.115 ? 0.018 : 0.004;
      }

      const spoutR = this.floodTriggered ? 10 : 6;
      for (let y = Math.max(2, fy - spoutR); y <= Math.min(gh - 3, fy + spoutR); y++) {
        for (let x = Math.max(2, fx - spoutR); x <= Math.min(gw - 3, fx + spoutR); x++) {
          const d = Math.hypot(x - fx, y - fy);
          if (d < spoutR) {
            const idx = y * gw + x;
            this.water[idx] += (1 - d / spoutR) * inflow;
            this.wet[idx] = 1.0;
          }
        }
      }

      // 3. CFL-stable, zero-checkerboard shallow-water pipe solver!
      //    Run 8 fast substeps per frame so rivers race visibly and smoothly across the whole sandbox!
      const substeps = this.floodTriggered && this.floodAge < 12.0 ? 10 : 7;
      const pipeAccel = 0.34;
      const damp = 0.89;

      const sand = this.sand;
      const water = this.water;
      const wet = this.wet;
      const fL = this.fluxL;
      const fR = this.fluxR;
      const fT = this.fluxT;
      const fB = this.fluxB;

      for (let sub = 0; sub < substeps; sub++) {
        for (let y = 1; y < gh - 1; y++) {
          const row = y * gw;
          for (let x = 1; x < gw - 1; x++) {
            const i = row + x;
            const w = water[i];
            if (w <= 0.0005) {
              fL[i] = 0;
              fR[i] = 0;
              fT[i] = 0;
              fB[i] = 0;
              continue;
            }
            const h = sand[i] + w;

            let nl = fL[i] * damp + pipeAccel * (h - (sand[i - 1] + water[i - 1]));
            let nr = fR[i] * damp + pipeAccel * (h - (sand[i + 1] + water[i + 1]));
            let nt = fT[i] * damp + pipeAccel * (h - (sand[i - gw] + water[i - gw]));
            let nb = fB[i] * damp + pipeAccel * (h - (sand[i + gw] + water[i + gw]));

            if (nl < 0) nl = 0;
            if (nr < 0) nr = 0;
            if (nt < 0) nt = 0;
            if (nb < 0) nb = 0;

            const sum = nl + nr + nt + nb;
            const cap = w * 0.82;
            if (sum > cap && sum > 0.00001) {
              const k = cap / sum;
              nl *= k;
              nr *= k;
              nt *= k;
              nb *= k;
            }
            fL[i] = nl;
            fR[i] = nr;
            fT[i] = nt;
            fB[i] = nb;
          }
        }

        for (let y = 1; y < gh - 1; y++) {
          const row = y * gw;
          for (let x = 1; x < gw - 1; x++) {
            const i = row + x;
            const inflowSum = fR[i - 1] + fL[i + 1] + fB[i - gw] + fT[i + gw];
            const outflowSum = fL[i] + fR[i] + fT[i] + fB[i];
            let nw = water[i] + (inflowSum - outflowSum) * 0.25;
            if (nw < 0.0003) nw = 0;
            water[i] = nw;

            if (sub === substeps - 1) {
              const ux = (fR[i - 1] - fL[i] + fR[i] - fL[i + 1]) * 0.5;
              const uy = (fB[i - gw] - fT[i] + fB[i] - fT[i + gw]) * 0.5;
              this.vx[i] = ux;
              this.vy[i] = uy;

              if (nw > 0.015) {
                wet[i] = Math.min(1, wet[i] + 0.16);
                // Real gentle hydraulic erosion smooths and widens rushing river channels!
                const spd = Math.abs(ux) + Math.abs(uy);
                if (this.floodTriggered && spd > 0.018 && sand[i] > 0.22) {
                  sand[i] -= Math.min(0.0035, spd * 0.016);
                }
              } else if (wet[i] > 0) {
                const maxNb = Math.max(wet[i - 1], wet[i + 1], wet[i - gw], wet[i + gw]);
                if (maxNb > wet[i] + 0.14) {
                  wet[i] = Math.min(0.78, wet[i] + 0.025);
                }
              }
            }
          }
        }
      }

      // 4. Subtle sandy corner seepage drain at far lower-right so rivers keep flowing briskly!
      if (this.floodTriggered) {
        for (let y = gh - 26; y < gh - 2; y++) {
          const row = y * gw;
          for (let x = gw - 30; x < gw - 2; x++) {
            const i = row + x;
            if (water[i] > 0.24) {
              water[i] *= 0.945;
            }
          }
        }
      }

      // 5. Coverage & flow energy metrics
      let wetCells = 0;
      let outsideCells = 0;
      let sampled = 0;
      let energy = 0;
      const bcx = this.basinCx;
      const bcy = this.basinCy;
      const damR2 = (this.damRadius * 1.24) * (this.damRadius * 1.24);

      for (let y = 4; y < gh - 4; y += 2) {
        const row = y * gw;
        for (let x = 4; x < gw - 4; x += 2) {
          sampled++;
          const i = row + x;
          if (water[i] > 0.018) {
            wetCells++;
            energy += Math.abs(this.vx[i]) + Math.abs(this.vy[i]);
            const dx = x - bcx;
            const dy = y - bcy;
            if (dx * dx + dy * dy > damR2) outsideCells++;
          }
        }
      }

      this.waterCoverage = wetCells / Math.max(1, sampled);
      this.outsideWaterRatio = outsideCells / Math.max(1, sampled);
      this.activeFlowEnergy = Math.min(1, energy / 28);

      if (this.floodTriggered && !this.floodEstablished && this.floodAge > 4.0 && this.outsideWaterRatio > 0.24) {
        this.floodEstablished = true;
      }

      if (audio) {
        const flowSound = this.floodTriggered
          ? Math.min(1, 0.4 + this.activeFlowEnergy * 0.6)
          : 0.14 + this.outsideWaterRatio * 0.45;
        audio.setWaterFlow(flowSound);
      }
    }

    sampleAtNorm(nx, ny) {
      const x = Math.max(1, Math.min(this.gw - 2, Math.floor(nx * this.gw)));
      const y = Math.max(1, Math.min(this.gh - 2, Math.floor(ny * this.gh)));
      const i = y * this.gw + x;
      return {
        sand: this.sand[i],
        water: this.water[i],
        wet: this.wet[i],
        vx: this.vx[i],
        vy: this.vy[i],
      };
    }

    /**
     * Silky 3x3 Sobel normal-mapped sunlit sand + crystal-clear optical water renderer!
     * Zero checkerboard artifacts, smooth shoreline meniscus, luminous sky reflections & caustics.
     */
    renderToBuffer(time) {
      const gw = this.gw;
      const gh = this.gh;
      const sand = this.sand;
      const water = this.water;
      const wet = this.wet;
      const vx = this.vx;
      const vy = this.vy;
      const grain = this.grain;
      const out = this.pixels32;

      const lx = -0.60;
      const ly = -0.58;
      const lz = 0.55;
      const hx = -0.34;
      const hy = -0.33;
      const hz = 0.88;
      const tWave = time * 2.5;

      for (let y = 0; y < gh; y++) {
        const yU = y > 0 ? y - 1 : 0;
        const yD = y < gh - 1 ? y + 1 : gh - 1;
        const row = y * gw;
        const rowU = yU * gw;
        const rowD = yD * gw;

        for (let x = 0; x < gw; x++) {
          const xL = x > 0 ? x - 1 : 0;
          const xR = x < gw - 1 ? x + 1 : gw - 1;
          const i = row + x;

          // Smooth 3x3 Sobel normal for sand bed -> silky organic dunes & finger grooves!
          const sTL = sand[rowU + xL];
          const sT = sand[rowU + x];
          const sTR = sand[rowU + xR];
          const sL = sand[row + xL];
          const sR = sand[row + xR];
          const sBL = sand[rowD + xL];
          const sB = sand[rowD + x];
          const sBR = sand[rowD + xR];

          const snx = ((sTL + 2 * sL + sBL) - (sTR + 2 * sR + sBR)) * 1.15;
          const sny = ((sTL + 2 * sT + sTR) - (sBL + 2 * sB + sBR)) * 1.15;
          const sInv = 1.0 / Math.sqrt(snx * snx + sny * sny + 1.0);
          const sDot = Math.max(0.26, Math.min(1.24, (snx * lx + sny * ly + lz) * sInv * 1.18 + 0.36));

          const wt = wet[i];
          const gNoise = grain[i] * (9.0 - wt * 4.5);

          let r = (232 * (1 - wt * 0.42) + gNoise) * sDot;
          let g = (206 * (1 - wt * 0.48) + gNoise * 0.9) * sDot;
          let b = (160 * (1 - wt * 0.56) + gNoise * 0.72) * sDot;

          // Optical water layer with smooth 3x3 Sobel surface normals (zero stair-stepping!)
          const wd = water[i];
          if (wd > 0.01) {
            const tTL = sTL + water[rowU + xL];
            const tT = sT + water[rowU + x];
            const tTR = sTR + water[rowU + xR];
            const tL = sL + water[row + xL];
            const tR = sR + water[row + xR];
            const tBL = sBL + water[rowD + xL];
            const tB = sB + water[rowD + x];
            const tBR = sBR + water[rowD + xR];

            const rip = Math.sin(x * 0.34 + y * 0.22 - tWave) * 0.032 + Math.cos(x * 0.22 - y * 0.38 + tWave * 0.85) * 0.026;
            const wnx = ((tTL + 2 * tL + tBL) - (tTR + 2 * tR + tBR)) * 1.65 + rip;
            const wny = ((tTL + 2 * tT + tTR) - (tBL + 2 * tB + tBR)) * 1.65 - rip;
            const wInv = 1.0 / Math.sqrt(wnx * wnx + wny * wny + 1.0);

            // Smooth shoreline alpha feather + Beer-Lambert depth absorption
            const edgeFade = Math.min(1.0, (wd - 0.01) * 28.0);
            const depthMix = (1.0 - Math.exp(-wd * 5.2)) * edgeFade;
            const deepFactor = Math.min(1.0, wd * 1.9);

            // Soft shimmering sunlit caustics on submerged sand
            const caustic = Math.max(0, Math.sin(x * 0.46 + tWave + y * 0.18) * Math.cos(y * 0.42 - tWave * 0.75)) * (1 - deepFactor * 0.5) * 28 * edgeFade;

            // Luminous clear aqua -> sky-reflecting cerulean water palette
            const wr = 42 + (1 - deepFactor) * 52;
            const wg = 158 + (1 - deepFactor) * 40;
            const wb = 198 + (1 - deepFactor) * 22;

            const blend = depthMix * 0.78;
            r = (r + caustic) * (1 - blend) + wr * blend;
            g = (g + caustic * 0.95) * (1 - blend) + wg * blend;
            b = (b + caustic * 0.85) * (1 - blend) + wb * blend;

            // Silky specular sun sparkles on water ripples
            const specDot = Math.max(0, (wnx * hx + wny * hy + hz) * wInv);
            const s2 = specDot * specDot;
            const s4 = s2 * s2;
            const s16 = s4 * s4 * s4 * s4;
            const glint = s16 * 185 * edgeFade;

            // Delicate sunlit rapid foam only on brisk rushing currents
            const speed = Math.abs(vx[i]) + Math.abs(vy[i]);
            const foam = speed > 0.025 ? Math.min(72, (speed - 0.025) * 1100) * edgeFade : 0;

            r += glint + foam;
            g += glint + foam;
            b += glint * 0.96 + foam;
          }

          const cr = r < 0 ? 0 : r > 255 ? 255 : r | 0;
          const cg = g < 0 ? 0 : g > 255 ? 255 : g | 0;
          const cb = b < 0 ? 0 : b > 255 ? 255 : b | 0;
          out[i] = (255 << 24) | (cb << 16) | (cg << 8) | cr;
        }
      }

      this.simCtx.putImageData(this.imgData, 0, 0);
    }
  }

  G.SandWaterSim = SandWaterSim;
})(window.SandboxGame);
