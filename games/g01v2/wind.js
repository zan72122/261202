// 2D Eulerian Wind Velocity Field with Finger Vortices & Rolling Spring Gust Waves
(function (global) {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  class WindField {
    constructor(stageW, stageH, cols = 32, rows = 22) {
      this.stageW = stageW;
      this.stageH = stageH;
      this.cols = cols;
      this.rows = rows;
      this.cellW = stageW / (cols - 1);
      this.cellH = stageH / (rows - 1);

      const n = cols * rows;
      this.vx = new Float32Array(n);
      this.vy = new Float32Array(n);
      this.tmpVx = new Float32Array(n);
      this.tmpVy = new Float32Array(n);

      this.time = 0;
      this.baseWind = 18;      // gentle calm spring breeze (px/sec)
      this.gustStrength = 0;   // 0..1 massive spring gust amplitude
      this.gustWaveX = -400;   // advancing gust front X position across the meadow
    }

    // Inject directional wind momentum & subtle curling turbulence from finger drag
    injectDrag(x, y, dx, dy, radius = 155) {
      const speed = Math.hypot(dx, dy);
      if (speed < 0.5) return;
      const cap = Math.min(speed, 95);
      const scale = (cap / speed) * 14.5;
      const fx = dx * scale;
      const fy = dy * scale;

      const minC = Math.max(0, Math.floor((x - radius) / this.cellW));
      const maxC = Math.min(this.cols - 1, Math.ceil((x + radius) / this.cellW));
      const minR = Math.max(0, Math.floor((y - radius) / this.cellH));
      const maxR = Math.min(this.rows - 1, Math.ceil((y + radius) / this.cellH));

      for (let r = minR; r <= maxR; r++) {
        const cy = r * this.cellH;
        for (let c = minC; c <= maxC; c++) {
          const cx = c * this.cellW;
          const dist = Math.hypot(cx - x, cy - y);
          if (dist < radius) {
            const w = Math.pow(1 - dist / radius, 1.5);
            const idx = r * this.cols + c;
            // Forward drag flow + tiny upward buoyant swirl so fluff dances delightfully
            this.vx[idx] = clamp(this.vx[idx] + fx * w, -950, 950);
            this.vy[idx] = clamp(this.vy[idx] + (fy - Math.abs(fx) * 0.12) * w, -750, 750);
          }
        }
      }
    }

    // Soft radial breeze burst when player taps anywhere
    injectBurst(x, y, power = 1.0, radius = 175) {
      const minC = Math.max(0, Math.floor((x - radius) / this.cellW));
      const maxC = Math.min(this.cols - 1, Math.ceil((x + radius) / this.cellW));
      const minR = Math.max(0, Math.floor((y - radius) / this.cellH));
      const maxR = Math.min(this.rows - 1, Math.ceil((y + radius) / this.cellH));

      for (let r = minR; r <= maxR; r++) {
        const cy = r * this.cellH;
        for (let c = minC; c <= maxC; c++) {
          const cx = c * this.cellW;
          const rx = cx - x;
          const ry = cy - y;
          const dist = Math.hypot(rx, ry);
          if (dist < radius) {
            const w = Math.pow(1 - dist / radius, 1.35) * 320 * power;
            const len = dist || 1;
            const idx = r * this.cols + c;
            // Outward + gentle upward lift + slight rightward spring breeze drift
            this.vx[idx] = clamp(this.vx[idx] + (rx / len) * w + 48 * power * (1 - dist / radius), -950, 950);
            this.vy[idx] = clamp(this.vy[idx] + (ry / len) * w - 115 * power * (1 - dist / radius), -750, 750);
          }
        }
      }
    }

    update(dt, gustStrength, gustWaveX) {
      this.time += dt;
      this.gustStrength = gustStrength;
      this.gustWaveX = gustWaveX;

      const cols = this.cols;
      const rows = this.rows;
      const decay = Math.pow(0.16, dt);
      const diff = clamp(dt * 4.2, 0, 0.22);

      // Diffuse & decay injected finger wind smoothly across neighbors
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          let sumX = this.vx[idx] * 4;
          let sumY = this.vy[idx] * 4;
          let wSum = 4;

          if (c > 0) { sumX += this.vx[idx - 1]; sumY += this.vy[idx - 1]; wSum++; }
          if (c < cols - 1) { sumX += this.vx[idx + 1]; sumY += this.vy[idx + 1]; wSum++; }
          if (r > 0) { sumX += this.vx[idx - cols]; sumY += this.vy[idx - cols]; wSum++; }
          if (r < rows - 1) { sumX += this.vx[idx + cols]; sumY += this.vy[idx + cols]; wSum++; }

          const avgX = sumX / wSum;
          const avgY = sumY / wSum;
          this.tmpVx[idx] = (this.vx[idx] + (avgX - this.vx[idx]) * diff) * decay;
          this.tmpVy[idx] = (this.vy[idx] + (avgY - this.vy[idx]) * diff) * decay;
        }
      }

      this.vx.set(this.tmpVx);
      this.vy.set(this.tmpVy);
    }

    // Sample combined ambient + rolling spring gust + interactive finger wind at any (x, y)
    sample(x, y) {
      const gx = clamp(x / this.cellW, 0, this.cols - 1.001);
      const gy = clamp(y / this.cellH, 0, this.rows - 1.001);
      const c0 = Math.floor(gx);
      const r0 = Math.floor(gy);
      const tx = gx - c0;
      const ty = gy - r0;

      const i00 = r0 * this.cols + c0;
      const i10 = i00 + 1;
      const i01 = i00 + this.cols;
      const i11 = i01 + 1;

      const fx0 = this.vx[i00] + (this.vx[i10] - this.vx[i00]) * tx;
      const fx1 = this.vx[i01] + (this.vx[i11] - this.vx[i01]) * tx;
      const localVx = fx0 + (fx1 - fx0) * ty;

      const fy0 = this.vy[i00] + (this.vy[i10] - this.vy[i00]) * tx;
      const fy1 = this.vy[i01] + (this.vy[i11] - this.vy[i01]) * tx;
      const localVy = fy0 + (fy1 - fy0) * ty;

      // Natural organic afternoon breeze (layered smooth turbulence)
      const t = this.time;
      const nx = x * 0.0032;
      const ny = y * 0.0042;
      const calmVx = this.baseWind + Math.sin(t * 0.85 + nx * 2.2) * 14 + Math.cos(t * 1.45 - ny * 1.8) * 7;
      const calmVy = Math.sin(t * 1.1 + nx * 3.1 + ny) * 10 - 3;

      // Rolling BIG SPRING GUST wave sweeping left-to-right with rich uplifting swirls!
      let gustVx = 0;
      let gustVy = 0;
      if (this.gustStrength > 0.005) {
        // Wave front envelope: hits left side first and roars across the whole meadow!
        const behindFront = clamp((this.gustWaveX - x + 360) / 420, 0, 1);
        const envelope = behindFront * this.gustStrength;
        const swirl = Math.sin(t * 3.6 - nx * 4.5 + ny * 2.6);
        const eddy = Math.cos(t * 2.7 + nx * 2.8 - ny * 3.8);
        gustVx = envelope * (420 + swirl * 115 + eddy * 65);
        // Upward thermal lift & swooping S-waves so 500 seeds soar across the whole sunlit sky!
        gustVy = envelope * (-95 + eddy * 135 + Math.sin(t * 4.4 + nx * 5.2) * 75);
      }

      return {
        vx: localVx + calmVx + gustVx,
        vy: localVy + calmVy + gustVy,
      };
    }
  }

  global.WindField = WindField;
})(window);
