(function () {
  'use strict';

  // Exact Bessel function of the first kind J_m(x)
  function besselJ(m, x) {
    const half = x * 0.5;
    let term = 1;
    for (let i = 1; i <= m; i++) term *= half / i;
    let sum = term;
    const negHalfSq = -half * half;
    for (let k = 1; k <= 28; k++) {
      term *= negHalfSq / (k * (k + m));
      sum += term;
      if (Math.abs(term) < 1e-11) break;
    }
    return sum;
  }

  // 8 authentic circular-plate Chladni Bessel standing-wave eigenmodes!
  // Every mode has pure circular radial + concentric-ring harmony matching a real round tin lid.
  const MODES = [
    {
      // Mode 0 (First Big Reveal!): Iconic 8-Spoke Chladni Star-Wheel (J_4 + concentric rings)
      name: 'bessel-8-star-wheel',
      freq: 261.63, // C4
      evalPolar: (r, th) => {
        const radial = besselJ(4, 11.4 * r) * (1 + 0.85 * Math.exp(-r * r * 12));
        return radial * Math.cos(4 * th);
      }
    },
    {
      // Mode 1: 6-Petal Daisy Snowflake Wheel (J_3 + 2 rings)
      name: 'bessel-6-daisy-wheel',
      freq: 293.66, // D4
      evalPolar: (r, th) => {
        const radial = besselJ(3, 10.4 * r) * (1 + 0.75 * Math.exp(-r * r * 10));
        return radial * Math.cos(3 * th);
      }
    },
    {
      // Mode 2: 10-Petal Sunburst Mandala (J_5 + 2 rings)
      name: 'bessel-10-sunburst',
      freq: 329.63, // E4
      evalPolar: (r, th) => {
        const radial = besselJ(5, 12.6 * r) * (1 + 1.15 * Math.exp(-r * r * 10));
        return radial * Math.cos(5 * th);
      }
    },
    {
      // Mode 3: Pure Concentric Ripple Rings (J_0 standing bullseye wave)
      name: 'bessel-concentric-rings',
      freq: 392.0, // G4
      evalPolar: (r, _th) => besselJ(0, 10.6 * r)
    },
    {
      // Mode 4: 12-Spoke Crystal Snowflake (J_6 + 2 rings)
      name: 'bessel-12-snowflake',
      freq: 440.0, // A4
      evalPolar: (r, th) => {
        const radial = besselJ(6, 13.8 * r) * (1 + 1.3 * Math.exp(-r * r * 9));
        return radial * Math.cos(6 * th);
      }
    },
    {
      // Mode 5: 4-Petal Clover & Triple Rings (J_2 + 3 rings)
      name: 'bessel-4-clover',
      freq: 523.25, // C5
      evalPolar: (r, th) => {
        const radial = besselJ(2, 11.8 * r) * (1 + 0.55 * Math.exp(-r * r * 12));
        return radial * Math.cos(2 * th);
      }
    },
    {
      // Mode 6: Intricate 8-Petal Double-Ring Lace (J_4 higher harmonic)
      name: 'bessel-8-double-lace',
      freq: 587.33, // D5
      evalPolar: (r, th) => {
        const radial = besselJ(4, 14.5 * r) * (1 + 1.0 * Math.exp(-r * r * 10));
        return radial * Math.cos(4 * th);
      }
    },
    {
      // Mode 7: 14-Petal Kaleidoscope Star (J_7)
      name: 'bessel-14-star',
      freq: 659.25, // E5
      evalPolar: (r, th) => {
        const radial = besselJ(7, 15.0 * r) * (1 + 1.4 * Math.exp(-r * r * 8));
        return radial * Math.cos(7 * th);
      }
    }
  ];

  class ChladniField {
    constructor(gridSize = 240) {
      this.N = gridSize;
      this.modeIndex = 0;
      this.modes = MODES;
      this.fields = [];
      this._precomputeAll();
    }

    _precomputeAll() {
      const N = this.N;
      const half = (N - 1) * 0.5;

      for (let m = 0; m < this.modes.length; m++) {
        const evalPolar = this.modes[m].evalPolar;
        const rawAbs = new Float32Array(N * N);
        let maxAbs = 0.0001;

        for (let iy = 0; iy < N; iy++) {
          const ny = (iy - half) / half;
          for (let ix = 0; ix < N; ix++) {
            const nx = (ix - half) / half;
            const r = Math.hypot(nx, ny);
            if (r > 1.04) {
              rawAbs[iy * N + ix] = 1;
              continue;
            }
            const th = Math.atan2(ny, nx);
            const val = Math.abs(evalPolar(Math.min(1, r), th));
            rawAbs[iy * N + ix] = val;
            if (r <= 0.94 && val > maxAbs) maxAbs = val;
          }
        }

        const amp = new Float32Array(N * N);
        for (let iy = 0; iy < N; iy++) {
          const ny = (iy - half) / half;
          for (let ix = 0; ix < N; ix++) {
            const nx = (ix - half) / half;
            const r = Math.hypot(nx, ny);
            const idx = iy * N + ix;
            let a = Math.min(1, Math.pow(rawAbs[idx] / maxAbs, 0.78));
            // Rolled steel rim slightly nudges stray outer grains gently inward off the vertical wall
            if (r > 0.91) {
              a = Math.min(1, a + (r - 0.91) * 4.5);
            }
            amp[idx] = a;
          }
        }

        // Precompute downhill acoustic gradient -grad(amp)
        const gx = new Float32Array(N * N);
        const gy = new Float32Array(N * N);
        const scale = half * 0.5;

        for (let iy = 1; iy < N - 1; iy++) {
          for (let ix = 1; ix < N - 1; ix++) {
            const idx = iy * N + ix;
            gx[idx] = -(amp[idx + 1] - amp[idx - 1]) * scale;
            gy[idx] = -(amp[idx + N] - amp[idx - N]) * scale;
          }
        }

        this.fields.push({ amp, gx, gy });
      }
    }

    setMode(idx) {
      this.modeIndex = ((idx % this.modes.length) + this.modes.length) % this.modes.length;
      return this.modes[this.modeIndex];
    }

    nextMode() {
      return this.setMode(this.modeIndex + 1);
    }

    getCurrentMode() {
      return this.modes[this.modeIndex];
    }

    sample(nx, ny, out) {
      const N = this.N;
      const fx = (nx * 0.5 + 0.5) * (N - 1);
      const fy = (ny * 0.5 + 0.5) * (N - 1);
      const ix = fx < 1 ? 1 : fx > N - 2 ? N - 2 : fx | 0;
      const iy = fy < 1 ? 1 : fy > N - 2 ? N - 2 : fy | 0;
      const idx = iy * N + ix;
      const f = this.fields[this.modeIndex];
      out.amp = f.amp[idx];
      out.gx = f.gx[idx];
      out.gy = f.gy[idx];
    }
  }

  window.G07V2Chladni = ChladniField;
})();
