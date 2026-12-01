// Procedural photographic stone pavement, organic puddle SDF, underwater pebble bed,
// winter morning sky reflection map, and crystalline ice texture maps
(function () {
  const STAGE_W = 1200;
  const STAGE_H = 840;
  const GRID_W = 300;
  const GRID_H = 210;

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

  // Smooth value noise for organic stone grain, clouds, and dendritic ice crystal patterns
  function createNoise2D(seed) {
    const rand = mulberry32(seed);
    const perm = new Uint8Array(512);
    const vals = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      perm[i] = i;
      vals[i] = rand();
    }
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = perm[i];
      perm[i] = perm[j];
      perm[j] = tmp;
    }
    for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];

    return function noise(x, y) {
      const xi = Math.floor(x) & 255;
      const yi = Math.floor(y) & 255;
      const xf = x - Math.floor(x);
      const yf = y - Math.floor(y);
      const u = xf * xf * (3 - 2 * xf);
      const v = yf * yf * (3 - 2 * yf);
      const aa = vals[perm[perm[xi] + yi]];
      const ab = vals[perm[perm[xi] + yi + 1]];
      const ba = vals[perm[perm[xi + 1] + yi]];
      const bb = vals[perm[perm[xi + 1] + yi + 1]];
      const x1 = aa + u * (ba - aa);
      const x2 = ab + u * (bb - ab);
      return x1 + v * (x2 - x1);
    };
  }

  // Natural organic rainwater puddle signed distance field (in stage coordinates 1200x840)
  // Negative = inside water (more negative = deeper), 0 = shoreline, Positive = surrounding stone
  function puddleSDF(x, y) {
    const cx = 602;
    const cy = 428;
    const dx = (x - cx) / 470;
    const dy = (y - cy) / 315;
    const a = Math.atan2(dy, dx);
    const r = Math.hypot(dx, dy);

    // Organic multi-lobe natural rainwater contour
    const contour =
      1.0 +
      0.075 * Math.cos(2 * a - 0.5) +
      0.068 * Math.sin(3 * a + 0.9) +
      0.042 * Math.cos(4 * a + 1.8) +
      0.026 * Math.sin(5 * a - 0.4) +
      0.015 * Math.cos(7 * a + 2.3);

    return (r - contour) * 340;
  }

  // Flagstone paver layout shared by dry pavement & submerged bed so seams continue underwater!
  function buildFlagstones() {
    const rand = mulberry32(7331);
    const stones = [];
    const rowHeights = [175, 168, 178, 166, 170];
    let y = -12;
    for (let r = 0; r < rowHeights.length; r++) {
      const h = rowHeights[r];
      let x = -30 - (r % 2) * 115;
      while (x < STAGE_W + 40) {
        const w = 185 + Math.floor(rand() * 130);
        // Natural mineral hues: cool slate, warm sandstone-grey, muted granite
        const palette = [
          [136, 132, 125],
          [148, 141, 130],
          [124, 125, 122],
          [142, 135, 124],
          [130, 128, 124],
          [154, 146, 135]
        ];
        const base = palette[Math.floor(rand() * palette.length)];
        const jitter = (rand() - 0.5) * 10;
        stones.push({
          x,
          y,
          w,
          h,
          r: Math.round(base[0] + jitter),
          g: Math.round(base[1] + jitter * 0.9),
          b: Math.round(base[2] + jitter * 0.8),
          seed: Math.floor(rand() * 10000)
        });
        x += w + 8;
      }
      y += h + 8;
    }
    return stones;
  }

  function drawPavementSurface(ctx, stones, underwater) {
    const rand = mulberry32(underwater ? 5511 : 5501);

    // Earthy dark mortar / soil base between stones
    ctx.fillStyle = underwater ? '#2a2b26' : '#4a4741';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    // Draw each natural flagstone with beveled rim & mineral grain
    for (let i = 0; i < stones.length; i++) {
      const s = stones[i];
      const dark = underwater ? 0.56 : 1.0;
      const r0 = Math.round(s.r * dark);
      const g0 = Math.round(s.g * dark * (underwater ? 1.02 : 1.0));
      const b0 = Math.round(s.b * dark * (underwater ? 1.06 : 1.0));

      const grad = ctx.createLinearGradient(s.x, s.y, s.x + s.w, s.y + s.h);
      grad.addColorStop(0, `rgb(${Math.min(255, r0 + 14)}, ${Math.min(255, g0 + 12)}, ${Math.min(255, b0 + 10)})`);
      grad.addColorStop(0.55, `rgb(${r0}, ${g0}, ${b0})`);
      grad.addColorStop(1, `rgb(${Math.max(0, r0 - 15)}, ${Math.max(0, g0 - 14)}, ${Math.max(0, b0 - 12)})`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2, 10);
      ctx.fill();

      // Subtle top-right sunlit edge highlight + bottom-left stone bevel shadow
      ctx.strokeStyle = underwater ? 'rgba(210, 225, 220, 0.08)' : 'rgba(255, 248, 232, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x + 12, s.y + 2);
      ctx.lineTo(s.x + s.w - 10, s.y + 2);
      ctx.lineTo(s.x + s.w - 2, s.y + s.h - 12);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(28, 26, 22, 0.26)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(s.x + 2, s.y + 12);
      ctx.lineTo(s.x + 2, s.y + s.h - 10);
      ctx.lineTo(s.x + s.w - 12, s.y + s.h - 2);
      ctx.stroke();

      // Mineral stone pitting & mica flecks inside stone
      const localRand = mulberry32(s.seed);
      for (let k = 0; k < 140; k++) {
        const px = s.x + 6 + localRand() * (s.w - 12);
        const py = s.y + 6 + localRand() * (s.h - 12);
        const light = localRand() > 0.48;
        ctx.fillStyle = light
          ? `rgba(248, 244, 234, ${underwater ? 0.06 : 0.14})`
          : `rgba(34, 31, 28, ${underwater ? 0.14 : 0.16})`;
        const sz = 1 + localRand() * 2.8;
        ctx.fillRect(px, py, sz, sz * (0.6 + localRand() * 0.7));
      }
    }

    // Velvety natural green moss tufts nestled in mortar crevices around the courtyard
    for (let m = 0; m < 65; m++) {
      const s = stones[Math.floor(rand() * stones.length)];
      const onVert = rand() > 0.5;
      const mx = onVert ? s.x + s.w + 3 : s.x + 18 + rand() * (s.w - 36);
      const my = onVert ? s.y + 18 + rand() * (s.h - 36) : s.y + s.h + 3;
      const clumps = 3 + Math.floor(rand() * 5);
      for (let c = 0; c < clumps; c++) {
        const ox = (rand() - 0.5) * 18;
        const oy = (rand() - 0.5) * 10;
        const rad = 3 + rand() * 5.5;
        ctx.fillStyle = underwater
          ? (c % 2 === 0 ? 'rgba(54, 78, 44, 0.62)' : 'rgba(42, 62, 36, 0.58)')
          : (c % 2 === 0 ? 'rgba(84, 114, 58, 0.72)' : 'rgba(66, 94, 46, 0.68)');
        ctx.beginPath();
        ctx.arc(mx + ox, my + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  class PuddleTextures {
    constructor() {
      this.stageW = STAGE_W;
      this.stageH = STAGE_H;
      this.gridW = GRID_W;
      this.gridH = GRID_H;

      this.stones = buildFlagstones();
      this.sdfGrid = new Float32Array(GRID_W * GRID_H);
      this.insideMask = new Uint8Array(GRID_W * GRID_H);
      this.frostGrain = new Float32Array(GRID_W * GRID_H);
      this.bubbleMap = new Float32Array(GRID_W * GRID_H);

      this.underwaterRGB = null; // Uint8ClampedArray (GRID_W * GRID_H * 4)
      this.skyRGB = null;        // Uint8ClampedArray (GRID_W * GRID_H * 4)
      this.borderCanvas = null;  // High-res stone border WITH puddle cutout hole!
      this.dryStoneCanvas = null;

      this._buildGrids();
      this._bakeUnderwater();
      this._bakeSkyReflection();
      this._bakeStoneBorder();
    }

    _buildGrids() {
      const n1 = createNoise2D(1204);
      const n2 = createNoise2D(9821);
      const rand = mulberry32(31415);

      for (let gy = 0; gy < GRID_H; gy++) {
        const sy = (gy + 0.5) * (STAGE_H / GRID_H);
        for (let gx = 0; gx < GRID_W; gx++) {
          const sx = (gx + 0.5) * (STAGE_W / GRID_W);
          const idx = gy * GRID_W + gx;
          const d = puddleSDF(sx, sy);
          this.sdfGrid[idx] = d;
          this.insideMask[idx] = d < 0 ? 1 : 0;

          // Anisotropic 60-degree hexagonal crystalline frost & fern grain
          const a1 = sx * 0.065 + sy * 0.038;
          const a2 = -sx * 0.065 + sy * 0.038;
          const a3 = sy * 0.075;
          const f1 = Math.abs(Math.sin(a1 + n1(sx * 0.018, sy * 0.018) * 5.0));
          const f2 = Math.abs(Math.sin(a2 + n2(sx * 0.022, sy * 0.022) * 5.0));
          const f3 = Math.abs(Math.sin(a3 + n1(sx * 0.03, sy * 0.03) * 4.0));
          const ridge = Math.pow(Math.max(f1, Math.max(f2, f3)), 2.2);
          const fine = n2(sx * 0.14, sy * 0.14);
          this.frostGrain[idx] = ridge * 0.65 + fine * 0.35;
        }
      }

      // Trapped white micro-bubbles frozen inside real puddle ice (tiny organic clusters)
      for (let b = 0; b < 320; b++) {
        const bx = Math.floor(rand() * GRID_W);
        const by = Math.floor(rand() * GRID_H);
        if (!this.insideMask[by * GRID_W + bx]) continue;
        const cluster = 1 + Math.floor(rand() * 4);
        for (let c = 0; c < cluster; c++) {
          const cx = Math.min(GRID_W - 1, Math.max(0, bx + Math.round((rand() - 0.5) * 5)));
          const cy = Math.min(GRID_H - 1, Math.max(0, by + Math.round((rand() - 0.5) * 5)));
          const r = rand() < 0.72 ? 0.55 : 0.95;
          this.bubbleMap[cy * GRID_W + cx] = Math.max(this.bubbleMap[cy * GRID_W + cx], r);
        }
      }
    }

    _bakeUnderwater() {
      const c = document.createElement('canvas');
      c.width = GRID_W;
      c.height = GRID_H;
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.scale(GRID_W / STAGE_W, GRID_H / STAGE_H);

      // Submerged darkened continuation of the courtyard stone tiles
      drawPavementSurface(ctx, this.stones, true);

      // Smooth submerged river pebbles resting on the puddle floor!
      const rand = mulberry32(8842);
      const pebbleCols = [
        ['#999287', '#666057'],
        ['#b0a28e', '#766b5b'],
        ['#7a8082', '#4c5154'],
        ['#c2b6a3', '#877d6e'],
        ['#8e7866', '#5c4c40'],
        ['#6d716b', '#444842']
      ];
      for (let i = 0; i < 92; i++) {
        const px = 110 + rand() * 980;
        const py = 95 + rand() * 655;
        const d = puddleSDF(px, py);
        if (d > -14) continue; // inside puddle floor
        const rx = 7 + rand() * 17;
        const ry = rx * (0.58 + rand() * 0.35);
        const rot = rand() * Math.PI;
        const [cHi, cLo] = pebbleCols[Math.floor(rand() * pebbleCols.length)];

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);

        // Soft underwater shadow
        ctx.fillStyle = 'rgba(12, 16, 18, 0.38)';
        ctx.beginPath();
        ctx.ellipse(-2, 3, rx * 1.05, ry * 1.02, 0, 0, Math.PI * 2);
        ctx.fill();

        const g = ctx.createRadialGradient(rx * 0.25, -ry * 0.25, 1, 0, 0, rx * 1.15);
        g.addColorStop(0, cHi);
        g.addColorStop(1, cLo);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // A couple sunken damp brown autumn leaves on the puddle floor for depth!
      const sunken = [
        [430, 500, 0.5, 24],
        [780, 350, -0.8, 22],
        [520, 290, 1.9, 19]
      ];
      sunken.forEach(([lx, ly, rot, sz]) => {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        ctx.fillStyle = 'rgba(92, 62, 38, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, sz, sz * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Depth water absorption darkening toward the center of the puddle
      const depthG = ctx.createRadialGradient(602, 428, 30, 602, 428, 490);
      depthG.addColorStop(0, 'rgba(18, 36, 46, 0.42)');
      depthG.addColorStop(0.68, 'rgba(22, 38, 44, 0.24)');
      depthG.addColorStop(1, 'rgba(26, 34, 34, 0.05)');
      ctx.fillStyle = depthG;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);

      ctx.restore();
      this.underwaterRGB = ctx.getImageData(0, 0, GRID_W, GRID_H).data;
    }

    _bakeSkyReflection() {
      const c = document.createElement('canvas');
      c.width = GRID_W;
      c.height = GRID_H;
      const ctx = c.getContext('2d');

      // Crisp winter morning sky reflected in the puddle (deep sky blue -> luminous pale morning gold!)
      const sky = ctx.createLinearGradient(0, GRID_H, GRID_W, 0);
      sky.addColorStop(0, '#3a6ea8');
      sky.addColorStop(0.45, '#6da2d8');
      sky.addColorStop(0.76, '#b7d7f0');
      sky.addColorStop(0.93, '#f3e9d6');
      sky.addColorStop(1, '#fff6df');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, GRID_W, GRID_H);

      // Soft organic wispy morning clouds reflected on water (noise-modulated, zero hard ovals!)
      const cloudNoise = createNoise2D(7741);
      const cImg = ctx.getImageData(0, 0, GRID_W, GRID_H);
      const cd = cImg.data;
      for (let py = 0; py < GRID_H; py++) {
        for (let px = 0; px < GRID_W; px++) {
          const n =
            cloudNoise(px * 0.022, py * 0.036) * 0.58 +
            cloudNoise(px * 0.052 + 12, py * 0.072 + 7) * 0.28 +
            cloudNoise(px * 0.11 + 31, py * 0.14 + 19) * 0.14;
          const wisp = Math.max(0, (n - 0.52) * 2.15);
          if (wisp > 0) {
            const a = Math.min(0.46, wisp * 0.44);
            const i = (py * GRID_W + px) << 2;
            cd[i] = Math.round(cd[i] * (1 - a) + 252 * a);
            cd[i + 1] = Math.round(cd[i + 1] * (1 - a) + 250 * a);
            cd[i + 2] = Math.round(cd[i + 2] * (1 - a) + 247 * a);
          }
        }
      }
      ctx.putImageData(cImg, 0, 0);

      // Dazzling winter morning sun glow in upper-right reflection
      const sun = ctx.createRadialGradient(252, 34, 2, 252, 34, 78);
      sun.addColorStop(0, 'rgba(255, 254, 246, 0.96)');
      sun.addColorStop(0.22, 'rgba(255, 248, 224, 0.62)');
      sun.addColorStop(0.6, 'rgba(255, 238, 200, 0.16)');
      sun.addColorStop(1, 'rgba(255, 238, 200, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, GRID_W, GRID_H);

      // Real overhanging bare winter tree branches silhouetted in the reflected sky!
      // (Bending these branches with real wave ripples looks extraordinarily real!)
      const drawBranch = (x, y, angle, len, width, depth) => {
        if (depth <= 0 || len < 4) return;
        const x2 = x + Math.cos(angle) * len;
        const y2 = y + Math.sin(angle) * len;
        ctx.strokeStyle = `rgba(34, 42, 54, ${0.42 + depth * 0.08})`;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo((x + x2) * 0.5 + 3, (y + y2) * 0.5 - 2, x2, y2);
        ctx.stroke();

        drawBranch(x2, y2, angle - 0.36, len * 0.72, width * 0.68, depth - 1);
        drawBranch(x2, y2, angle + 0.31, len * 0.66, width * 0.64, depth - 1);
      };

      drawBranch(-6, 18, 0.42, 46, 3.6, 4);
      drawBranch(24, 214, -0.82, 42, 3.2, 4);
      drawBranch(306, 175, -2.55, 38, 2.8, 3);

      this.skyRGB = ctx.getImageData(0, 0, GRID_W, GRID_H).data;
    }

    _bakeStoneBorder() {
      const scale = 1.5;
      const c = document.createElement('canvas');
      c.width = STAGE_W * scale;
      c.height = STAGE_H * scale;
      const ctx = c.getContext('2d');
      ctx.scale(scale, scale);

      // Draw full high-res dry courtyard stone pavement
      drawPavementSurface(ctx, this.stones, false);

      // Apply capillary wet-stone darkening ring around the organic puddle shoreline (SDF 0..48px)
      // plus crisp transparent cutout inside the puddle (SDF < 0)
      const img = ctx.getImageData(0, 0, c.width, c.height);
      const data = img.data;
      const w = c.width;
      const h = c.height;

      for (let py = 0; py < h; py++) {
        const sy = py / scale;
        for (let px = 0; px < w; px++) {
          const sx = px / scale;
          const d = puddleSDF(sx, sy);
          const i = (py * w + px) * 4;

          if (d < -1.5) {
            // Cut out puddle interior cleanly (water/ice optics layer renders underneath!)
            data[i + 3] = 0;
          } else {
            // Apply subtle warm morning sunlight gradient smoothly across ALL stone
            const sunLift = Math.max(0, (sx / STAGE_W - (sy / STAGE_H) * 0.55) * 0.12);
            let r = Math.min(255, data[i] * (1 + sunLift));
            let g = Math.min(255, data[i + 1] * (1 + sunLift * 0.92));
            let b = Math.min(255, data[i + 2] * (1 + sunLift * 0.72));

            if (d < 2.4) {
              // Soft anti-aliased water shoreline edge with subtle glossy sunlit meniscus
              const a = (d + 1.5) / 3.9;
              const meniscus = (sx < 600 && sy > 360) ? 1.06 : 0.58;
              data[i] = Math.min(255, Math.round(r * meniscus));
              data[i + 1] = Math.min(255, Math.round(g * meniscus));
              data[i + 2] = Math.min(255, Math.round(b * (meniscus + 0.03)));
              data[i + 3] = Math.round(a * 255);
            } else if (d < 56) {
              // Seamless capillary wet-stone darkening gradient fading smoothly into dry stone
              const t = (d - 2.4) / 53.6;
              const wet = Math.pow(1 - t, 2.2);
              const factor = 1 - wet * 0.36;
              data[i] = Math.round(r * factor);
              data[i + 1] = Math.round(g * factor);
              data[i + 2] = Math.round(b * (factor + wet * 0.022));
            } else {
              data[i] = Math.round(r);
              data[i + 1] = Math.round(g);
              data[i + 2] = Math.round(b);
            }
          }
        }
      }
      ctx.putImageData(img, 0, 0);

      // Subtle crisp morning frost dust glints along cold outer stone edges
      const rand = mulberry32(4049);
      ctx.fillStyle = 'rgba(235, 246, 255, 0.32)';
      for (let i = 0; i < 420; i++) {
        const fx = rand() * STAGE_W;
        const fy = rand() * STAGE_H;
        const d = puddleSDF(fx, fy);
        if (d > 48) {
          ctx.fillRect(fx, fy, 1.3, 1.3);
        }
      }

      this.borderCanvas = c;
    }

    // Seamless stone pavement bleed beyond the 1200x840 frame for any aspect ratio (no black bars!)
    drawBleedStone(ctx, viewW, viewH) {
      const g = ctx.createLinearGradient(0, viewH, viewW, 0);
      g.addColorStop(0, '#6a6761');
      g.addColorStop(0.5, '#7e7971');
      g.addColorStop(1, '#928a7e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, viewW, viewH);
    }
  }

  window.PuddleTextures = PuddleTextures;
  window.puddleSDF = puddleSDF;
  window.STAGE_W = STAGE_W;
  window.STAGE_H = STAGE_H;
  window.GRID_W = GRID_W;
  window.GRID_H = GRID_H;
})();
