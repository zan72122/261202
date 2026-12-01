// Photorealistic sunlit Japanese afternoon park path, clover lawn edge,
// weathered wooden park bench with bakery bag & bread roll, and swaying komorebi sunlight
(function () {
  const STAGE_W = 1200;
  const STAGE_H = 840;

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

  class ParkRenderer {
    constructor() {
      this.stageW = STAGE_W;
      this.stageH = STAGE_H;
      this.bgCanvas = null;
      this.benchCanvas = null;
      this.canopyPatches = [];
      this._initCanopy();
      this._bakePark();
    }

    _initCanopy() {
      const rand = mulberry32(6142);
      // Soft leaf-canopy shadow clusters for natural swaying komorebi (木漏れ日)
      this.canopyPatches = [];
      for (let i = 0; i < 24; i++) {
        this.canopyPatches.push({
          x: -80 + rand() * (STAGE_W + 160),
          y: 60 + rand() * (STAGE_H - 80),
          rx: 55 + rand() * 95,
          ry: 28 + rand() * 52,
          rot: (rand() - 0.5) * 0.7,
          phase: rand() * Math.PI * 2,
          speed: 0.45 + rand() * 0.45,
          bright: rand() > 0.55 // mix of warm sunlit openings & soft shade patches
        });
      }
    }

    _bakePark() {
      const scale = 1.5;

      // Layer 1: Background lawn, curb, and sunlit gravel/earth park walking path
      const bg = document.createElement('canvas');
      bg.width = STAGE_W * scale;
      bg.height = STAGE_H * scale;
      const ctx = bg.getContext('2d');
      ctx.scale(scale, scale);

      this._drawParkLawnAndCurb(ctx);
      this._drawGravelPath(ctx);
      this.bgCanvas = bg;

      // Layer 2: Foreground weathered wooden bench edge + kraft bakery bag & crusty bread roll
      // (drawn in front of ground shadows so sparrows can also perch right on the bench edge!)
      const b = document.createElement('canvas');
      b.width = STAGE_W * scale;
      b.height = STAGE_H * scale;
      const bctx = b.getContext('2d');
      bctx.scale(scale, scale);

      this._drawBenchAndBread(bctx);
      this.benchCanvas = b;
    }

    _drawParkLawnAndCurb(ctx) {
      const rand = mulberry32(2025);

      // Soft-focus sunlit park lawn at top of frame (natural depth-of-field warmth)
      const lawnG = ctx.createLinearGradient(0, 0, 0, 185);
      lawnG.addColorStop(0, '#5a7c45');
      lawnG.addColorStop(0.42, '#719651');
      lawnG.addColorStop(0.85, '#84a65e');
      lawnG.addColorStop(1, '#6c8b4e');
      ctx.fillStyle = lawnG;
      ctx.fillRect(0, 0, STAGE_W, 186);

      // Warm afternoon sunlight pools on the grass
      for (let i = 0; i < 16; i++) {
        const sx = rand() * STAGE_W;
        const sy = rand() * 165;
        const sr = 55 + rand() * 95;
        const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, sr);
        sg.addColorStop(0, 'rgba(232, 236, 152, 0.28)');
        sg.addColorStop(1, 'rgba(232, 236, 152, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.ellipse(sx, sy, sr, sr * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft shadowed park shrub depth along very top edge
      const topShade = ctx.createLinearGradient(0, 0, 0, 72);
      topShade.addColorStop(0, 'rgba(34, 54, 28, 0.48)');
      topShade.addColorStop(1, 'rgba(34, 54, 28, 0)');
      ctx.fillStyle = topShade;
      ctx.fillRect(0, 0, STAGE_W, 72);

      // Hundreds of layered organic grass blades & soft clover patches
      for (let g = 0; g < 680; g++) {
        const gx = rand() * STAGE_W;
        const gy = 14 + rand() * 162;
        const h = 7 + (gy / 176) * 14 + rand() * 8;
        const lean = (rand() - 0.5) * 9;
        ctx.strokeStyle = rand() > 0.42
          ? `rgba(${104 + Math.floor(rand() * 44)}, ${138 + Math.floor(rand() * 42)}, ${64 + Math.floor(rand() * 28)}, 0.55)`
          : `rgba(${74 + Math.floor(rand() * 26)}, ${104 + Math.floor(rand() * 32)}, ${46 + Math.floor(rand() * 20)}, 0.48)`;
        ctx.lineWidth = 1.2 + (gy / 176) * 1.1;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + lean * 0.5, gy - h * 0.6, gx + lean, gy - h);
        ctx.stroke();
      }

      // Tiny real white clover blossoms (シロツメクサ) dotted naturally across the park grass
      for (let c = 0; c < 22; c++) {
        const cx = 40 + rand() * (STAGE_W - 80);
        const cy = 28 + rand() * 125;
        const r = 3.2 + (cy / 160) * 2.5;
        ctx.fillStyle = 'rgba(255, 253, 246, 0.85)';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.55, cy - r * 0.25, r * 0.72, 0, Math.PI * 2);
        ctx.arc(cx - r * 0.5, cy - r * 0.2, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }

      // Weathered stone/concrete park border curb separating lawn and walking path
      const curbY = 172;
      const curbH = 26;
      const curbGrad = ctx.createLinearGradient(0, curbY, 0, curbY + curbH);
      curbGrad.addColorStop(0, '#c8c2b6');
      curbGrad.addColorStop(0.55, '#b6afa2');
      curbGrad.addColorStop(1, '#948d81');
      ctx.fillStyle = curbGrad;
      ctx.fillRect(0, curbY, STAGE_W, curbH);

      // Curb block joints & weathered granite texture
      ctx.strokeStyle = 'rgba(66, 60, 52, 0.35)';
      ctx.lineWidth = 2;
      for (let x = 110; x < STAGE_W; x += 175) {
        ctx.beginPath();
        ctx.moveTo(x, curbY);
        ctx.lineTo(x - 4, curbY + curbH);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255, 250, 240, 0.32)';
      ctx.fillRect(0, curbY, STAGE_W, 2.5);
      // Soft curb cast shadow onto gravel path
      const curbShadow = ctx.createLinearGradient(0, curbY + curbH, 0, curbY + curbH + 18);
      curbShadow.addColorStop(0, 'rgba(68, 54, 38, 0.26)');
      curbShadow.addColorStop(1, 'rgba(68, 54, 38, 0)');
      ctx.fillStyle = curbShadow;
      ctx.fillRect(0, curbY + curbH, STAGE_W, 18);

      // Little stray grass & clover tufts hugging the curb seam
      for (let t = 0; t < 48; t++) {
        const tx = rand() * STAGE_W;
        const ty = curbY + 4 + (rand() - 0.5) * 6;
        ctx.strokeStyle = 'rgba(92, 128, 56, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + (rand() - 0.5) * 10, ty - 8 - rand() * 9);
        ctx.stroke();
      }
    }

    _drawGravelPath(ctx) {
      const rand = mulberry32(8191);
      const y0 = 198;

      // Warm afternoon sunlit compacted dirt & sandy gravel park path
      const pathGrad = ctx.createLinearGradient(0, y0, 0, STAGE_H);
      pathGrad.addColorStop(0, '#c9b79c');
      pathGrad.addColorStop(0.35, '#d6c3a6');
      pathGrad.addColorStop(0.75, '#ceb99b');
      pathGrad.addColorStop(1, '#bca688');
      ctx.fillStyle = pathGrad;
      ctx.fillRect(0, y0, STAGE_W, STAGE_H - y0);

      // Subtle organic moisture/sun patches across compacted soil
      for (let p = 0; p < 34; p++) {
        const px = rand() * STAGE_W;
        const py = y0 + rand() * (STAGE_H - y0);
        const rx = 65 + rand() * 140;
        const ry = rx * (0.28 + rand() * 0.22);
        const light = rand() > 0.45;
        const g = ctx.createRadialGradient(px, py, 5, px, py, rx);
        g.addColorStop(0, light ? 'rgba(248, 236, 212, 0.22)' : 'rgba(132, 108, 82, 0.14)');
        g.addColorStop(1, 'rgba(200, 180, 150, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, (rand() - 0.5) * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine sandy mineral grain & thousands of tiny real park gravel pebbles (perspective-scaled!)
      for (let i = 0; i < 4200; i++) {
        const gx = rand() * STAGE_W;
        const gy = y0 + rand() * (STAGE_H - y0);
        const depth = (gy - y0) / (STAGE_H - y0); // 0 far -> 1 near
        const sz = (0.9 + rand() * 2.1) * (0.65 + depth * 0.95);
        const pick = rand();
        if (pick < 0.34) {
          ctx.fillStyle = `rgba(250, 242, 226, ${0.24 + rand() * 0.22})`;
        } else if (pick < 0.68) {
          ctx.fillStyle = `rgba(128, 108, 86, ${0.18 + rand() * 0.22})`;
        } else {
          ctx.fillStyle = `rgba(98, 92, 84, ${0.16 + rand() * 0.2})`;
        }
        ctx.beginPath();
        ctx.ellipse(gx, gy, sz, sz * 0.62, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // A few distinct natural tiny pebbles & dry fallen leaves near the curb edge
      for (let k = 0; k < 75; k++) {
        const px = rand() * STAGE_W;
        const py = y0 + 10 + rand() * (STAGE_H - y0 - 20);
        const depth = (py - y0) / (STAGE_H - y0);
        const r = (2.2 + rand() * 3.8) * (0.6 + depth * 0.85);
        ctx.fillStyle = 'rgba(72, 56, 38, 0.22)';
        ctx.beginPath();
        ctx.ellipse(px - 1, py + 1.4, r, r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();

        const cols = ['#b5a898', '#8f877e', '#c9baa4', '#9e8c76', '#7e7c78'];
        ctx.fillStyle = cols[Math.floor(rand() * cols.length)];
        ctx.beginPath();
        ctx.ellipse(px, py, r, r * 0.56, rand() * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawBenchAndBread(ctx) {
      // Weathered warm cedar park bench edge across bottom-left corner (where child is sitting!)
      // Subtle cast shadow under the bench onto the sunlit path
      ctx.fillStyle = 'rgba(54, 40, 26, 0.34)';
      ctx.beginPath();
      ctx.moveTo(0, 728);
      ctx.lineTo(440, 774);
      ctx.lineTo(426, 840);
      ctx.lineTo(0, 840);
      ctx.closePath();
      ctx.fill();

      // Main angled wooden park bench slat (warm aged oak/cedar)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-10, 718);
      ctx.lineTo(424, 762);
      ctx.quadraticCurveTo(436, 764, 434, 778);
      ctx.lineTo(420, 845);
      ctx.lineTo(-10, 845);
      ctx.closePath();

      const woodG = ctx.createLinearGradient(0, 718, 0, 845);
      woodG.addColorStop(0, '#c89e72');
      woodG.addColorStop(0.22, '#b4875a');
      woodG.addColorStop(0.7, '#9c7046');
      woodG.addColorStop(1, '#7e5633');
      ctx.fillStyle = woodG;
      ctx.fill();
      ctx.clip();

      // Wood grain planks & natural growth streaks
      ctx.strokeStyle = 'rgba(72, 46, 24, 0.16)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 16; i++) {
        const yy = 720 + i * 8;
        ctx.beginPath();
        ctx.moveTo(-10, yy);
        ctx.bezierCurveTo(140, yy + 14, 280, yy + 30, 440, yy + 44);
        ctx.stroke();
      }
      // Gap between two wooden bench slats
      ctx.strokeStyle = 'rgba(42, 28, 16, 0.55)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-10, 796);
      ctx.lineTo(432, 840);
      ctx.stroke();

      // Sunlit beveled top edge highlight
      ctx.strokeStyle = 'rgba(255, 240, 212, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-10, 720);
      ctx.lineTo(424, 764);
      ctx.stroke();
      ctx.restore();

      // --- Crumpled kraft paper bakery bag & warm crusty golden bread roll on the bench! ---
      ctx.save();
      ctx.translate(158, 772);
      ctx.rotate(0.09);

      // Bag shadow on wood
      ctx.fillStyle = 'rgba(46, 30, 16, 0.28)';
      ctx.beginPath();
      ctx.ellipse(-4, 16, 98, 42, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Brown kraft paper bag (rolled-back open cuff)
      const bagG = ctx.createLinearGradient(-95, -35, 70, 42);
      bagG.addColorStop(0, '#d9be95');
      bagG.addColorStop(0.55, '#c6a577');
      bagG.addColorStop(1, '#ab8a5d');
      ctx.fillStyle = bagG;
      ctx.beginPath();
      ctx.moveTo(-98, -28);
      ctx.lineTo(35, -38);
      ctx.lineTo(48, 36);
      ctx.lineTo(-92, 42);
      ctx.closePath();
      ctx.fill();

      // Paper creases
      ctx.strokeStyle = 'rgba(116, 86, 52, 0.25)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-78, -22);
      ctx.lineTo(-42, 34);
      ctx.moveTo(-24, -30);
      ctx.lineTo(8, 28);
      ctx.stroke();

      // Warm golden-crusted bakery bread roll peeking out of the bag!
      const rollG = ctx.createRadialGradient(48, -16, 8, 38, 2, 68);
      rollG.addColorStop(0, '#f0c57e');
      rollG.addColorStop(0.45, '#d6974a');
      rollG.addColorStop(0.85, '#b3712b');
      rollG.addColorStop(1, '#8d531d');
      ctx.fillStyle = rollG;
      ctx.beginPath();
      ctx.ellipse(38, 0, 58, 34, -0.08, 0, Math.PI * 2);
      ctx.fill();

      // Soft torn creamy-white bread interior at the right tip (where crumbs are torn off!)
      ctx.fillStyle = '#f8ecd4';
      ctx.beginPath();
      ctx.ellipse(84, 3, 18, 22, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(208, 178, 132, 0.45)';
      ctx.beginPath();
      ctx.arc(82, -4, 4, 0, Math.PI * 2);
      ctx.arc(89, 6, 3.5, 0, Math.PI * 2);
      ctx.arc(78, 9, 3, 0, Math.PI * 2);
      ctx.fill();

      // Crust scoring highlight
      ctx.strokeStyle = 'rgba(255, 236, 198, 0.48)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(16, -20);
      ctx.quadraticCurveTo(36, -14, 48, -4);
      ctx.moveTo(38, -24);
      ctx.quadraticCurveTo(56, -16, 66, -6);
      ctx.stroke();

      // Folded kraft paper bag cuff overlapping back half of roll
      ctx.fillStyle = '#e0c69f';
      ctx.beginPath();
      ctx.moveTo(16, -40);
      ctx.lineTo(36, -38);
      ctx.lineTo(42, 36);
      ctx.lineTo(20, 38);
      ctx.closePath();
      ctx.fill();

      // Scattered tiny real crumbs on the wood beside the torn bread roll
      const cr = [
        [108, 8, 3.2], [116, -4, 2.5], [102, 20, 2.8],
        [124, 15, 2.2], [96, -12, 2.4], [114, 24, 3.0]
      ];
      ctx.fillStyle = '#f5e4bf';
      cr.forEach(([cx, cy, r]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    drawBleedGround(ctx, viewW, viewH) {
      const g = ctx.createLinearGradient(0, 0, 0, viewH);
      g.addColorStop(0, '#6c8b4e');
      g.addColorStop(0.22, '#c8b69b');
      g.addColorStop(1, '#bba587');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    drawBackground(ctx) {
      ctx.drawImage(this.bgCanvas, 0, 0, STAGE_W, STAGE_H);
    }

    drawBench(ctx) {
      ctx.drawImage(this.benchCanvas, 0, 0, STAGE_W, STAGE_H);
    }

    // Swaying dappled afternoon tree-canopy light & shade (木漏れ日)
    drawKomorebi(ctx, time) {
      ctx.save();
      for (let i = 0; i < this.canopyPatches.length; i++) {
        const p = this.canopyPatches[i];
        const ox = Math.sin(time * p.speed + p.phase) * 18;
        const oy = Math.cos(time * p.speed * 0.8 + p.phase) * 9;
        const x = p.x + ox;
        const y = p.y + oy;

        const g = ctx.createRadialGradient(x, y, 4, x, y, p.rx);
        if (p.bright) {
          g.addColorStop(0, 'rgba(255, 248, 214, 0.14)');
          g.addColorStop(1, 'rgba(255, 248, 214, 0)');
        } else {
          g.addColorStop(0, 'rgba(54, 48, 34, 0.12)');
          g.addColorStop(1, 'rgba(54, 48, 34, 0)');
        }
        ctx.fillStyle = g;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  window.ParkRenderer = ParkRenderer;
  window.STAGE_W = STAGE_W;
  window.STAGE_H = STAGE_H;
})();
