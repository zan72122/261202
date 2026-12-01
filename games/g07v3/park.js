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

  class ParkScene {
    constructor() {
      this.w = 1194;
      this.h = 834;
      this.dpr = 1;

      this.bgCanvas = document.createElement('canvas');
      this.bgCtx = this.bgCanvas.getContext('2d');

      this.layout = {};
      this.bagRustle = 0; // 0..1 paper bag crinkle wobble
      this.waterRipples = [];
      this.splashes = [];
      this.overheadShadows = []; // dramatic bird shadows sweeping ground during flock arrival!
      this.leaves = [];
    }

    reset() {
      this.bagRustle = 0;
      this.waterRipples = [];
      this.splashes = [];
      this.overheadShadows = [];
    }

    resize(w, h, dpr) {
      this.w = w;
      this.h = h;
      this.dpr = dpr;
      this._computeLayout();

      this.bgCanvas.width = Math.max(1, Math.floor(w * dpr));
      this.bgCanvas.height = Math.max(1, Math.floor(h * dpr));
      this.bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this._renderStaticPark(this.bgCtx);
    }

    _computeLayout() {
      const w = this.w;
      const h = this.h;
      const scale = Math.min(w / 1194, h / 834);

      const curbY = h * 0.21;

      // Wooden park bench across upper-center
      const benchLeft = w * 0.20;
      const benchRight = w * 0.77;
      const benchBackY = h * 0.165;
      const benchSeatY = h * 0.285;
      const benchSeatH = h * 0.088;

      // Kraft paper bakery bag resting on left side of bench seat
      const bagX = benchLeft + (benchRight - benchLeft) * 0.18;
      const bagY = benchSeatY + benchSeatH * 0.36;

      // Shallow granite birdbath on right midground
      const bathX = w * 0.855;
      const bathY = h * 0.56;
      const bathRx = 86 * scale;
      const bathRy = 56 * scale;

      // Terracotta clover planter on left midground
      const potX = w * 0.102;
      const potY = h * 0.455;
      const potR = 64 * scale;

      this.layout = {
        scale,
        curbY,
        bench: {
          left: benchLeft,
          right: benchRight,
          backY: benchBackY,
          seatY: benchSeatY,
          seatH: benchSeatH,
          legBottomY: benchSeatY + benchSeatH + 54 * scale
        },
        bag: {
          x: bagX,
          y: bagY,
          w: 94 * scale,
          h: 64 * scale
        },
        bath: {
          x: bathX,
          y: bathY,
          rx: bathRx,
          ry: bathRy
        },
        pot: {
          x: potX,
          y: potY,
          r: potR
        }
      };
    }

    // Perch spots where arriving sparrows line up shoulder-to-shoulder!
    getPerchSlots() {
      const L = this.layout;
      const slots = [];
      // 1. Long backrest rail of the wooden park bench (fits ~16 sparrows shoulder-to-shoulder!)
      const bSpan = L.bench.right - L.bench.left - 34;
      const railCount = 16;
      for (let i = 0; i < railCount; i++) {
        slots.push({
          x: L.bench.left + 17 + (i / (railCount - 1)) * bSpan,
          y: L.bench.backY - 2,
          kind: 'rail',
          taken: false
        });
      }
      // 2. Front edge of wooden bench seat (skipping the bakery bag area)
      const seatCount = 10;
      for (let i = 0; i < seatCount; i++) {
        const sx = L.bench.left + 26 + (i / (seatCount - 1)) * (bSpan - 18);
        if (Math.abs(sx - L.bag.x) < L.bag.w * 0.65) continue;
        slots.push({
          x: sx,
          y: L.bench.seatY + L.bench.seatH * 0.62,
          kind: 'seat',
          taken: false
        });
      }
      // 3. Rim of granite stone birdbath
      const bathAngles = [-2.5, -1.9, -1.2, -0.5, 0.3, 1.0, 2.3];
      for (const a of bathAngles) {
        slots.push({
          x: L.bath.x + Math.cos(a) * L.bath.rx * 0.92,
          y: L.bath.y + Math.sin(a) * L.bath.ry * 0.90,
          kind: 'bath_rim',
          taken: false
        });
      }
      // 4. Rim of terracotta planter
      for (const a of [-0.9, -0.2, 0.5, 1.1]) {
        slots.push({
          x: L.pot.x + Math.cos(a) * L.pot.r * 0.96,
          y: L.pot.y + Math.sin(a) * L.pot.r * 0.72,
          kind: 'pot_rim',
          taken: false
        });
      }
      return slots;
    }

    hitTestProp(x, y) {
      const L = this.layout;
      if (Math.abs(x - L.bag.x) < L.bag.w * 0.75 && Math.abs(y - L.bag.y) < L.bag.h * 0.85) {
        return 'bag';
      }
      const bdx = (x - L.bath.x) / L.bath.rx;
      const bdy = (y - L.bath.y) / L.bath.ry;
      if (bdx * bdx + bdy * bdy <= 1.1) {
        return 'bath';
      }
      return null;
    }

    triggerBagRustle() {
      this.bagRustle = 1.0;
    }

    addWaterSplash(x, y, strength = 1.0) {
      const b = this.layout.bath;
      // Clamp splash inside water ellipse
      const dx = (x - b.x) / (b.rx * 0.78);
      const dy = (y - b.y) / (b.ry * 0.78);
      const d = Math.hypot(dx, dy);
      const sx = d > 1 ? b.x + (dx / d) * b.rx * 0.72 : x;
      const sy = d > 1 ? b.y + (dy / d) * b.ry * 0.72 : y;

      this.waterRipples.push({ x: sx, y: sy, r: 4, maxR: b.rx * 0.85, alpha: 0.72 * strength });
      const drops = Math.floor(6 + strength * 8);
      for (let i = 0; i < drops; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 110 * strength;
        this.splashes.push({
          x: sx,
          y: sy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.5 - 65 - Math.random() * 75,
          r: 1.8 + Math.random() * 2.2,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7
        });
      }
    }

    spawnOverheadFlockShadows(count = 26) {
      for (let i = 0; i < count; i++) {
        const fromLeft = Math.random() < 0.55;
        this.overheadShadows.push({
          x: fromLeft ? -120 - Math.random() * 480 : this.w + 120 + Math.random() * 480,
          y: this.h * (0.18 + Math.random() * 0.78),
          vx: (fromLeft ? 1 : -1) * (420 + Math.random() * 340),
          vy: 45 + Math.random() * 90,
          scale: 0.75 + Math.random() * 0.65,
          flapPhase: Math.random() * Math.PI * 2,
          life: 3.2
        });
      }
    }

    _renderStaticPark(ctx) {
      const w = this.w;
      const h = this.h;
      const L = this.layout;
      const rand = mulberry32(20260703);

      // 1. Top sunlit park lawn & soft shrubbery border
      const lawnGrad = ctx.createLinearGradient(0, 0, 0, L.curbY);
      lawnGrad.addColorStop(0, '#6e8c52');
      lawnGrad.addColorStop(0.65, '#829f61');
      lawnGrad.addColorStop(1, '#718e53');
      ctx.fillStyle = lawnGrad;
      ctx.fillRect(0, 0, w, L.curbY);

      // Organic sunlit grass blades & subtle clover flecks
      for (let i = 0; i < 650; i++) {
        const gx = rand() * w;
        const gy = rand() * L.curbY;
        ctx.strokeStyle = rand() > 0.45 ? 'rgba(164, 194, 118, 0.36)' : 'rgba(66, 92, 46, 0.26)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + (rand() - 0.5) * 6, gy - 5 - rand() * 8);
        ctx.stroke();
      }
      // Tiny real white park clover blossoms in the grass
      for (let i = 0; i < 24; i++) {
        const fx = rand() * w;
        const fy = 12 + rand() * (L.curbY - 26);
        ctx.fillStyle = 'rgba(255, 252, 240, 0.85)';
        ctx.beginPath();
        ctx.arc(fx, fy, 3 + rand() * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Weathered granite park curb separating lawn from stone plaza
      const curbH = 18;
      const curbGrad = ctx.createLinearGradient(0, L.curbY - 6, 0, L.curbY + curbH);
      curbGrad.addColorStop(0, '#dcd4c6');
      curbGrad.addColorStop(0.55, '#c2b8a8');
      curbGrad.addColorStop(1, '#9b9182');
      ctx.fillStyle = curbGrad;
      ctx.fillRect(0, L.curbY - 6, w, curbH);
      ctx.fillStyle = 'rgba(54, 44, 32, 0.20)';
      ctx.fillRect(0, L.curbY + curbH - 6, w, 6);

      // 3. Natural sunlit park stone flagstones (warm sandstone & granite pavers!)
      const plazaTop = L.curbY + curbH - 6;
      ctx.fillStyle = '#a99e8d'; // mortar bed
      ctx.fillRect(0, plazaTop, w, h - plazaTop);

      const rows = 7;
      let prevY = plazaTop;
      const stonePalette = [
        [214, 203, 186],
        [206, 195, 179],
        [221, 211, 194],
        [198, 189, 174],
        [211, 198, 180]
      ];

      for (let r = 1; r <= rows; r++) {
        // Gentle natural perspective scaling toward foreground
        const t = Math.pow(r / rows, 1.18);
        const y = plazaTop + t * (h - plazaTop);
        const rowH = y - prevY;
        const cols = 6;
        const offset = (r % 2) * 0.48;

        for (let c = -1; c <= cols; c++) {
          const x0 = ((c + offset) / cols) * w;
          const x1 = ((c + 1 + offset) / cols) * w;
          const pad = 2.6;
          const sw = x1 - x0 - pad * 2;
          const sh = rowH - pad * 2;
          if (x1 < 0 || x0 > w) continue;

          const base = stonePalette[Math.floor(rand() * stonePalette.length)];
          const shift = Math.floor((rand() - 0.5) * 10);
          const sr = base[0] + shift;
          const sg = base[1] + shift;
          const sb = base[2] + shift;

          const sGrad = ctx.createLinearGradient(x0, prevY, x1, y);
          sGrad.addColorStop(0, `rgb(${sr + 8}, ${sg + 7}, ${sb + 5})`);
          sGrad.addColorStop(1, `rgb(${sr - 9}, ${sg - 9}, ${sb - 8})`);
          ctx.fillStyle = sGrad;
          ctx.beginPath();
          ctx.roundRect(x0 + pad, prevY + pad, sw, sh, 4);
          ctx.fill();

          // Subtle bevel highlight on top-left stone edge
          ctx.strokeStyle = 'rgba(255, 250, 240, 0.28)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(x0 + pad + 3, y - pad - 3);
          ctx.lineTo(x0 + pad + 3, prevY + pad + 3);
          ctx.lineTo(x1 - pad - 3, prevY + pad + 3);
          ctx.stroke();

          // Fine granite mineral speckle grain inside each stone
          for (let g = 0; g < 34; g++) {
            const gx = x0 + pad + rand() * sw;
            const gy = prevY + pad + rand() * sh;
            ctx.fillStyle = rand() > 0.5 ? 'rgba(110, 96, 80, 0.12)' : 'rgba(255, 252, 244, 0.16)';
            ctx.fillRect(gx, gy, 1.5 + rand() * 1.8, 1.5 + rand() * 1.8);
          }
        }

        // Occasional delicate green moss tufts along mortar seams
        for (let m = 0; m < 5; m++) {
          const mx = rand() * w;
          ctx.fillStyle = 'rgba(104, 134, 72, 0.42)';
          ctx.beginPath();
          ctx.ellipse(mx, prevY + 1, 8 + rand() * 12, 2.2 + rand() * 1.8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        prevY = y;
      }

      // 4. A few natural dry fallen leaves resting peacefully on the park stones
      const leafCols = ['#b87644', '#c9934c', '#9c643b', '#bfa052'];
      for (let i = 0; i < 11; i++) {
        const lx = w * (0.06 + rand() * 0.88);
        const ly = plazaTop + 30 + rand() * (h - plazaTop - 60);
        const ang = rand() * Math.PI * 2;
        const sz = 9 + rand() * 7;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(54, 42, 28, 0.18)';
        ctx.beginPath();
        ctx.ellipse(2, 3, sz, sz * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = leafCols[i % leafCols.length];
        ctx.beginPath();
        ctx.ellipse(0, 0, sz, sz * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(72, 42, 20, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-sz, 0);
        ctx.lineTo(sz * 1.15, 0);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Weathered Cedar Wooden Park Bench (Hero Perch Structure!)
      this._drawParkBench(ctx, L.bench, rand);

      // 6. Terracotta Clover Planter on left
      this._drawPlanter(ctx, L.pot, rand);

      // 7. Shallow Granite Stone Birdbath base (water ripples rendered dynamically on top!)
      this._drawBirdbathBase(ctx, L.bath, rand);
    }

    _drawParkBench(ctx, b, rand) {
      const bw = b.right - b.left;
      ctx.save();

      // Cast sunlight ground shadow underneath the bench
      ctx.fillStyle = 'rgba(54, 44, 30, 0.28)';
      ctx.beginPath();
      ctx.roundRect(b.left + 16, b.seatY + b.seatH + 8, bw, 46, 12);
      ctx.fill();

      // Cast-iron dark green-charcoal bench legs & armrests
      const legXs = [b.left + 32, b.right - 32];
      ctx.fillStyle = '#334039';
      for (const lx of legXs) {
        ctx.fillRect(lx - 7, b.seatY + b.seatH - 6, 14, b.legBottomY - (b.seatY + b.seatH - 6));
        // Rounded iron foot
        ctx.beginPath();
        ctx.ellipse(lx, b.legBottomY, 13, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Vertical back-support iron straps
      for (const sx of [b.left + 34, (b.left + b.right) * 0.5, b.right - 34]) {
        ctx.fillStyle = '#2d3933';
        ctx.fillRect(sx - 5, b.backY - 2, 10, b.seatY - b.backY + 12);
      }

      // Wooden backrest slats (2 warm weathered cedar boards)
      const backSlatH = (b.seatY - b.backY - 16) * 0.48;
      for (let i = 0; i < 2; i++) {
        const sy = b.backY + i * (backSlatH + 7);
        this._drawWoodPlank(ctx, b.left, sy, bw, backSlatH, rand, true);
      }

      // Wooden seat slats (3 warm weathered cedar boards)
      const seatSlatH = (b.seatH - 10) / 3;
      for (let i = 0; i < 3; i++) {
        const sy = b.seatY + i * (seatSlatH + 4.5);
        this._drawWoodPlank(ctx, b.left - 4, sy, bw + 8, seatSlatH, rand, false);
      }

      // Curved dark cast-iron armrests on left & right ends
      ctx.strokeStyle = '#36453d';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      for (const ax of [b.left + 12, b.right - 12]) {
        ctx.beginPath();
        ctx.moveTo(ax, b.backY + 14);
        ctx.quadraticCurveTo(ax, b.seatY + 6, ax, b.seatY + b.seatH - 4);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(200, 214, 206, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax - 2, b.backY + 16);
        ctx.lineTo(ax - 2, b.seatY + b.seatH - 6);
        ctx.stroke();
        ctx.strokeStyle = '#36453d';
        ctx.lineWidth = 10;
      }

      ctx.restore();
    }

    _drawWoodPlank(ctx, x, y, w, h, rand, isBack) {
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      if (isBack) {
        grad.addColorStop(0, '#c89b6d');
        grad.addColorStop(0.55, '#b18152');
        grad.addColorStop(1, '#8f6239');
      } else {
        grad.addColorStop(0, '#d2a778');
        grad.addColorStop(0.65, '#ba8a5b');
        grad.addColorStop(1, '#986a3f');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 3);
      ctx.fill();

      // Subtle top sunlit bevel
      ctx.fillStyle = 'rgba(255, 245, 224, 0.26)';
      ctx.fillRect(x + 2, y + 1, w - 4, 2.2);

      // Horizontal wood grain streaks
      ctx.strokeStyle = 'rgba(78, 46, 20, 0.16)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 4; g++) {
        const gy = y + 3 + (g / 4) * (h - 5);
        ctx.beginPath();
        ctx.moveTo(x + 4, gy);
        ctx.bezierCurveTo(x + w * 0.33, gy + (rand() - 0.5) * 2.5, x + w * 0.66, gy + (rand() - 0.5) * 2.5, x + w - 4, gy);
        ctx.stroke();
      }

      // Brass carriage bolt heads
      ctx.fillStyle = '#5c4632';
      for (const bx of [x + 34, x + w * 0.5, x + w - 34]) {
        ctx.beginPath();
        ctx.arc(bx, y + h * 0.5, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawPlanter(ctx, pot, rand) {
      const { x, y, r } = pot;
      ctx.save();
      // Drop shadow on stone courtyard
      ctx.fillStyle = 'rgba(54, 42, 28, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x + 12, y + 18, r * 1.06, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();

      // Terracotta clay outer pot rim
      const rimGrad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
      rimGrad.addColorStop(0, '#d88b68');
      rimGrad.addColorStop(0.7, '#bc6c4a');
      rimGrad.addColorStop(1, '#924d31');
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dark rich soil inside pot
      ctx.fillStyle = '#4a3628';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, r * 0.78, r * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();

      // Lush real white clover leaves & tiny delicate blooms
      for (let i = 0; i < 28; i++) {
        const a = rand() * Math.PI * 2;
        const dist = Math.sqrt(rand()) * r * 0.76;
        const lx = x + Math.cos(a) * dist;
        const ly = y - 2 + Math.sin(a) * dist * 0.72;
        ctx.fillStyle = i % 3 === 0 ? '#6f9c54' : i % 3 === 1 ? '#578341' : '#84b064';
        ctx.beginPath();
        ctx.arc(lx, ly, 7 + rand() * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Small real white clover blossoms
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        const dist = r * (0.25 + rand() * 0.38);
        const fx = x + Math.cos(a) * dist;
        const fy = y - 4 + Math.sin(a) * dist * 0.65;
        ctx.fillStyle = '#fffdf5';
        ctx.beginPath();
        ctx.arc(fx, fy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e7d288';
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawBirdbathBase(ctx, b, rand) {
      const { x, y, rx, ry } = b;
      ctx.save();
      // Soft ground shadow
      ctx.fillStyle = 'rgba(54, 44, 32, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x + 12, y + 14, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
      ctx.fill();

      // Carved granite outer stone rim
      const stoneGrad = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
      stoneGrad.addColorStop(0, '#dcd8cf');
      stoneGrad.addColorStop(0.55, '#b6b0a4');
      stoneGrad.addColorStop(1, '#878176');
      ctx.fillStyle = stoneGrad;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Granite mineral speckles on rim
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      for (let i = 0; i < 160; i++) {
        const a = rand() * Math.PI * 2;
        const d = Math.sqrt(rand());
        ctx.fillStyle = rand() > 0.5 ? 'rgba(65, 62, 56, 0.20)' : 'rgba(255, 254, 248, 0.25)';
        ctx.fillRect(x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, 2, 2);
      }
      ctx.restore();

      // Recessed shallow rainwater basin reflecting blue afternoon sky
      const wGrad = ctx.createRadialGradient(x - rx * 0.22, y - ry * 0.2, 6, x, y, rx * 0.84);
      wGrad.addColorStop(0, '#c6deeb');
      wGrad.addColorStop(0.55, '#9ab9cb');
      wGrad.addColorStop(1, '#6f8b9c');
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.ellipse(x, y + 2, rx * 0.81, ry * 0.77, 0, 0, Math.PI * 2);
      ctx.fill();

      // Two smooth submerged river pebbles visible under clear shallow water
      ctx.fillStyle = 'rgba(116, 110, 98, 0.65)';
      ctx.beginPath();
      ctx.ellipse(x - rx * 0.24, y + ry * 0.16, 14, 9, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(148, 140, 128, 0.58)';
      ctx.beginPath();
      ctx.ellipse(x + rx * 0.18, y - ry * 0.12, 10, 7, -0.4, 0, Math.PI * 2);
      ctx.fill();

      // Soft sky cloud reflection sheen on water
      ctx.fillStyle = 'rgba(255, 253, 246, 0.34)';
      ctx.beginPath();
      ctx.ellipse(x - rx * 0.18, y - ry * 0.22, rx * 0.34, ry * 0.20, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Inner stone rim shadow lip
      ctx.strokeStyle = 'rgba(64, 58, 50, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(x, y + 2, rx * 0.81, ry * 0.77, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }

    update(dt) {
      if (this.bagRustle > 0) this.bagRustle = Math.max(0, this.bagRustle - dt * 2.2);

      for (let i = this.waterRipples.length - 1; i >= 0; i--) {
        const rp = this.waterRipples[i];
        rp.r += dt * 78;
        rp.alpha *= Math.exp(-2.8 * dt);
        if (rp.alpha < 0.02 || rp.r > rp.maxR) this.waterRipples.splice(i, 1);
      }

      for (let i = this.splashes.length - 1; i >= 0; i--) {
        const sp = this.splashes[i];
        sp.life -= dt;
        sp.vy += 340 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (sp.life <= 0) this.splashes.splice(i, 1);
      }

      for (let i = this.overheadShadows.length - 1; i >= 0; i--) {
        const sh = this.overheadShadows[i];
        sh.life -= dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.flapPhase += dt * 18;
        if (sh.life <= 0) this.overheadShadows.splice(i, 1);
      }
    }

    drawBackground(ctx, time) {
      ctx.drawImage(this.bgCanvas, 0, 0, this.w, this.h);
      this._drawWaterEffects(ctx);
      this._drawBakeryBag(ctx, time);
      this._drawOverheadShadows(ctx);
    }

    _drawWaterEffects(ctx) {
      const b = this.layout.bath;
      if (this.waterRipples.length > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 2, b.rx * 0.80, b.ry * 0.76, 0, 0, Math.PI * 2);
        ctx.clip();
        for (const rp of this.waterRipples) {
          ctx.strokeStyle = `rgba(255, 254, 248, ${rp.alpha.toFixed(3)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.66, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Bright flying splash droplets
      for (const sp of this.splashes) {
        const a = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = `rgba(235, 248, 255, ${(a * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawBakeryBag(ctx, time) {
      const bg = this.layout.bag;
      const rustle = this.bagRustle;
      const wobble = Math.sin(time * 2.1) * 0.015 + Math.sin(rustle * Math.PI * 5) * rustle * 0.14;
      const lift = Math.sin(rustle * Math.PI) * 5;

      ctx.save();
      ctx.translate(bg.x, bg.y - lift);
      ctx.rotate(-0.14 + wobble);

      const hw = bg.w * 0.5;
      const hh = bg.h * 0.5;

      // Soft cast shadow on wooden bench
      ctx.fillStyle = 'rgba(54, 34, 16, 0.25)';
      ctx.beginPath();
      ctx.roundRect(-hw + 5, -hh + 8 + lift, bg.w, bg.h, 8);
      ctx.fill();

      // Warm golden toasted crusty bread peeking slightly from right open mouth of kraft bag
      ctx.fillStyle = '#e8c488';
      ctx.beginPath();
      ctx.ellipse(hw * 0.82, 2, 16, 19, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a86b32';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Crinkled warm brown kraft paper bakery bag body
      const bagGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
      bagGrad.addColorStop(0, '#d8b482');
      bagGrad.addColorStop(0.55, '#c69d69');
      bagGrad.addColorStop(1, '#a97e4c');
      ctx.fillStyle = bagGrad;
      ctx.beginPath();
      ctx.moveTo(-hw, -hh * 0.82);
      ctx.lineTo(hw * 0.72, -hh);
      ctx.lineTo(hw * 0.84, -hh * 0.55);
      ctx.lineTo(hw * 0.65, 0);
      ctx.lineTo(hw * 0.86, hh * 0.55);
      ctx.lineTo(hw * 0.68, hh);
      ctx.lineTo(-hw, hh * 0.85);
      ctx.closePath();
      ctx.fill();

      // Realistic paper crease highlight & shadow fold
      ctx.strokeStyle = 'rgba(255, 242, 214, 0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.7, -hh * 0.4);
      ctx.lineTo(hw * 0.45, -hh * 0.15);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(110, 74, 38, 0.30)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.65, hh * 0.25);
      ctx.lineTo(hw * 0.5, hh * 0.42);
      ctx.stroke();

      // Subtle folded left end seam
      ctx.strokeStyle = 'rgba(98, 66, 34, 0.32)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-hw + 12, -hh * 0.82);
      ctx.lineTo(-hw + 12, hh * 0.84);
      ctx.stroke();

      ctx.restore();
    }

    _drawOverheadShadows(ctx) {
      if (this.overheadShadows.length === 0) return;
      ctx.save();
      for (const sh of this.overheadShadows) {
        const wing = Math.sin(sh.flapPhase) * 0.45;
        const fade = Math.min(1, sh.life * 0.8);
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.scale(sh.scale * (sh.vx >= 0 ? 1 : -1), sh.scale);
        ctx.fillStyle = `rgba(38, 30, 20, ${(0.095 * fade).toFixed(3)})`;
        ctx.beginPath();
        // Smooth swept-wing flying bird shadow silhouette
        const span = 22 + wing * 6;
        ctx.moveTo(14, 0);
        ctx.quadraticCurveTo(4, -5, -4, -span);
        ctx.quadraticCurveTo(-12, -span * 0.45, -14, -2);
        ctx.lineTo(-19, 0);
        ctx.lineTo(-14, 2);
        ctx.quadraticCurveTo(-12, span * 0.45, -4, span);
        ctx.quadraticCurveTo(4, 5, 14, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // Living swaying dappled tree-canopy sunlight (木漏れ日) overlaid softly across the whole courtyard!
    drawKomorebi(ctx, time) {
      const w = this.w;
      const h = this.h;
      const swayX = Math.sin(time * 0.62) * 18;
      const swayY = Math.cos(time * 0.48) * 10;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      // Warm golden dappled sunbeams filtering through overhead park tree leaves
      const spots = [
        [0.18, 0.36, 175],
        [0.44, 0.28, 195],
        [0.64, 0.46, 220],
        [0.34, 0.68, 210],
        [0.72, 0.78, 190],
        [0.52, 0.56, 240]
      ];
      for (let i = 0; i < spots.length; i++) {
        const [nx, ny, rad] = spots[i];
        const sx = nx * w + swayX * (0.7 + (i % 3) * 0.25);
        const sy = ny * h + swayY * (0.6 + (i % 2) * 0.35);
        const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, rad);
        g.addColorStop(0, 'rgba(255, 246, 206, 0.14)');
        g.addColorStop(0.6, 'rgba(255, 238, 186, 0.06)');
        g.addColorStop(1, 'rgba(255, 238, 186, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Subtle cool dappled tree-branch shade along far corners
      ctx.save();
      const shade = ctx.createRadialGradient(w * 0.5, h * 0.52, Math.min(w, h) * 0.36, w * 0.5, h * 0.52, Math.max(w, h) * 0.74);
      shade.addColorStop(0, 'rgba(0,0,0,0)');
      shade.addColorStop(1, 'rgba(48, 54, 38, 0.20)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  window.G07V3Park = ParkScene;
})();
