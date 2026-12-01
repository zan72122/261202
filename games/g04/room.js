// Realistic sunlit living room renderer with offscreen static baking + dynamic sunlight & dust
(function () {
  const STAGE_W = 1200;
  const STAGE_H = 840;

  // Deterministic pseudo-random helper for organic textures (wood grain, wool weave)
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

  function roundedRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  class LivingRoomRenderer {
    constructor() {
      this.stageW = STAGE_W;
      this.stageH = STAGE_H;
      this.bakedCanvas = null;
      this.tableCanvas = null;
      this.dustMotes = [];
      this._initDust();
      this._bakeStaticLayers();
    }

    _initDust() {
      const rand = mulberry32(4219);
      this.dustMotes = [];
      for (let i = 0; i < 64; i++) {
        // Distributed inside the afternoon sunbeam zone
        const t = rand();
        const x = 1090 - t * 760 + (rand() - 0.5) * 180;
        const y = 110 + t * 650 + (rand() - 0.5) * 90;
        this.dustMotes.push({
          x,
          y,
          homeX: x,
          homeY: y,
          r: 0.9 + rand() * 1.9,
          phase: rand() * Math.PI * 2,
          speed: 0.35 + rand() * 0.55,
          alpha: 0.22 + rand() * 0.45
        });
      }
    }

    _bakeStaticLayers() {
      // High-res offscreen bake (1.5x for sharp Retina rendering without huge memory)
      const scale = 1.5;

      // Layer 1: Background room (wall, floor, window, bookshelf, sofa, wool blanket, rug)
      const bg = document.createElement('canvas');
      bg.width = STAGE_W * scale;
      bg.height = STAGE_H * scale;
      const ctx = bg.getContext('2d');
      ctx.scale(scale, scale);

      this._drawWallAndFloor(ctx);
      this._drawWindow(ctx);
      this._drawWallFrame(ctx);
      this._drawBookshelf(ctx);
      this._drawSofaAndBlanket(ctx);
      this._drawWoolRug(ctx);

      this.bakedCanvas = bg;

      // Layer 2: Coffee table & grounded static items on table (drawn in front of sofa/cat/back balloons)
      const tbl = document.createElement('canvas');
      tbl.width = STAGE_W * scale;
      tbl.height = STAGE_H * scale;
      const tctx = tbl.getContext('2d');
      tctx.scale(scale, scale);

      this._drawCoffeeTable(tctx);
      this._drawTableStaticProps(tctx);

      this.tableCanvas = tbl;
    }

    // Seamless full-bleed backdrop extension for aspect ratios wider/taller than 1200x840
    drawBleedBackdrop(ctx, viewW, viewH, offsetX, offsetY, scale) {
      const floorScreenY = offsetY + 536 * scale;

      // Wall bleed
      const wallGrad = ctx.createLinearGradient(0, 0, viewW, floorScreenY);
      wallGrad.addColorStop(0, '#ebe2d3');
      wallGrad.addColorStop(0.55, '#f4ecdf');
      wallGrad.addColorStop(1, '#f8f0e2');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, viewW, Math.max(0, floorScreenY + 2));

      // Baseboard bleed
      ctx.fillStyle = '#e5dac9';
      ctx.fillRect(0, offsetY + 516 * scale, viewW, 20 * scale);
      ctx.fillStyle = 'rgba(120, 95, 70, 0.16)';
      ctx.fillRect(0, offsetY + 534 * scale, viewW, 3 * scale);

      // Oak floor bleed
      const floorGrad = ctx.createLinearGradient(0, floorScreenY, 0, viewH);
      floorGrad.addColorStop(0, '#c79f73');
      floorGrad.addColorStop(0.45, '#be9365');
      floorGrad.addColorStop(1, '#a97d51');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, floorScreenY, viewW, Math.max(0, viewH - floorScreenY));
    }

    _drawWallAndFloor(ctx) {
      const rand = mulberry32(101);

      // Warm cream plaster back wall with directional sunlight falloff from right window
      const wallGrad = ctx.createLinearGradient(0, 0, STAGE_W, 536);
      wallGrad.addColorStop(0, '#e5dac9');
      wallGrad.addColorStop(0.38, '#efe6d8');
      wallGrad.addColorStop(0.76, '#f6eee0');
      wallGrad.addColorStop(1, '#f9f2e4');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, STAGE_W, 536);

      // Subtle warm sunlight glow splashed on back wall near window
      const sunWall = ctx.createRadialGradient(840, 260, 40, 740, 290, 560);
      sunWall.addColorStop(0, 'rgba(255, 245, 215, 0.42)');
      sunWall.addColorStop(0.55, 'rgba(255, 238, 198, 0.14)');
      sunWall.addColorStop(1, 'rgba(255, 238, 198, 0)');
      ctx.fillStyle = sunWall;
      ctx.fillRect(0, 0, STAGE_W, 536);

      // Subtle plaster grain texture
      ctx.fillStyle = 'rgba(130, 108, 86, 0.022)';
      for (let i = 0; i < 650; i++) {
        ctx.fillRect(rand() * STAGE_W, rand() * 516, 2 + rand() * 4, 1 + rand() * 2);
      }

      // Soft ceiling vignette at very top
      const ceilGrad = ctx.createLinearGradient(0, 0, 0, 75);
      ceilGrad.addColorStop(0, 'rgba(128, 106, 84, 0.14)');
      ceilGrad.addColorStop(1, 'rgba(128, 106, 84, 0)');
      ctx.fillStyle = ceilGrad;
      ctx.fillRect(0, 0, STAGE_W, 75);

      // Baseboard trim
      ctx.fillStyle = '#e6dbca';
      ctx.fillRect(0, 516, STAGE_W, 20);
      ctx.fillStyle = 'rgba(255, 252, 246, 0.7)';
      ctx.fillRect(0, 516, STAGE_W, 2);
      ctx.fillStyle = 'rgba(110, 86, 62, 0.22)';
      ctx.fillRect(0, 534, STAGE_W, 3);

      // Oak wood floor base
      const floorGrad = ctx.createLinearGradient(0, 536, 0, STAGE_H);
      floorGrad.addColorStop(0, '#c8a074');
      floorGrad.addColorStop(0.42, '#c09567');
      floorGrad.addColorStop(1, '#aa7e52');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, 536, STAGE_W, STAGE_H - 536);

      // Horizontal wood floorboards with subtle perspective spacing & natural oak grain
      const rowYs = [536, 558, 583, 612, 645, 683, 726, 776, 840];
      for (let r = 0; r < rowYs.length - 1; r++) {
        const y0 = rowYs[r];
        const y1 = rowYs[r + 1];
        const h = y1 - y0;
        // Slight per-row wood tone variation
        const tone = (rand() - 0.5) * 16;
        ctx.fillStyle = `rgba(${tone > 0 ? 255 : 70}, ${tone > 0 ? 230 : 40}, ${tone > 0 ? 190 : 18}, ${Math.abs(tone) * 0.0045})`;
        ctx.fillRect(0, y0, STAGE_W, h);

        // Wood grain horizontal wisps
        ctx.strokeStyle = 'rgba(92, 58, 28, 0.08)';
        ctx.lineWidth = 1;
        for (let g = 0; g < 6; g++) {
          const gy = y0 + (g + 0.5) * (h / 6) + (rand() - 0.5) * 3;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(STAGE_W * 0.33, gy + (rand() - 0.5) * 4, STAGE_W * 0.66, gy + (rand() - 0.5) * 4, STAGE_W, gy);
          ctx.stroke();
        }

        // Plank vertical joints
        let jx = 80 + ((r * 173) % 240);
        ctx.strokeStyle = 'rgba(84, 54, 28, 0.22)';
        ctx.lineWidth = 1.2;
        while (jx < STAGE_W) {
          ctx.beginPath();
          ctx.moveTo(jx, y0);
          ctx.lineTo(jx + (jx - STAGE_W * 0.5) * 0.04, y1);
          ctx.stroke();
          jx += 240 + rand() * 140;
        }

        // Plank horizontal seam
        ctx.strokeStyle = 'rgba(84, 54, 28, 0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y1);
        ctx.lineTo(STAGE_W, y1);
        ctx.stroke();
      }

      // Warm afternoon sunlight trapezoid cast on the floor from the right window
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(640, 536);
      ctx.lineTo(1140, 536);
      ctx.lineTo(960, 840);
      ctx.lineTo(250, 840);
      ctx.closePath();
      const sunFloor = ctx.createLinearGradient(960, 536, 480, 840);
      sunFloor.addColorStop(0, 'rgba(255, 244, 212, 0.36)');
      sunFloor.addColorStop(0.65, 'rgba(255, 236, 190, 0.2)');
      sunFloor.addColorStop(1, 'rgba(255, 232, 180, 0.06)');
      ctx.fillStyle = sunFloor;
      ctx.fill();
      ctx.restore();

      // Subtle floor ambient occlusion along baseboard
      const aoFloor = ctx.createLinearGradient(0, 536, 0, 564);
      aoFloor.addColorStop(0, 'rgba(72, 48, 28, 0.22)');
      aoFloor.addColorStop(1, 'rgba(72, 48, 28, 0)');
      ctx.fillStyle = aoFloor;
      ctx.fillRect(0, 536, STAGE_W, 28);
    }

    _drawWindow(ctx) {
      const wx = 768;
      const wy = 58;
      const ww = 358;
      const wh = 372;

      // Outer recess shadow
      ctx.fillStyle = 'rgba(110, 88, 65, 0.16)';
      roundedRectPath(ctx, wx - 12, wy - 8, ww + 24, wh + 24, 4);
      ctx.fill();

      // Sky outside (crisp sunny winter afternoon)
      ctx.save();
      ctx.beginPath();
      ctx.rect(wx, wy, ww, wh);
      ctx.clip();

      const skyGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      skyGrad.addColorStop(0, '#96c4e8');
      skyGrad.addColorStop(0.52, '#cae2f4');
      skyGrad.addColorStop(0.84, '#f5ebd6');
      skyGrad.addColorStop(1, '#fbe6c4');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(wx, wy, ww, wh);

      // Soft sun glow in upper right sky
      const sunGlow = ctx.createRadialGradient(wx + ww * 0.78, wy + wh * 0.2, 10, wx + ww * 0.78, wy + wh * 0.2, 220);
      sunGlow.addColorStop(0, 'rgba(255, 253, 240, 0.92)');
      sunGlow.addColorStop(0.38, 'rgba(255, 246, 214, 0.45)');
      sunGlow.addColorStop(1, 'rgba(255, 246, 214, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(wx, wy, ww, wh);

      // Soft wispy winter clouds
      ctx.fillStyle = 'rgba(255, 253, 248, 0.55)';
      const clouds = [
        [wx + 88, wy + 78, 64, 18],
        [wx + 130, wy + 72, 48, 16],
        [wx + 240, wy + 135, 76, 17],
        [wx + 65, wy + 162, 54, 14]
      ];
      clouds.forEach(([cx, cy, rx, ry]) => {
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      // Soft-focus distant garden hedge & tree branch outside
      ctx.fillStyle = '#9bb08a';
      ctx.beginPath();
      ctx.ellipse(wx + 75, wy + wh - 15, 110, 62, 0, 0, Math.PI * 2);
      ctx.ellipse(wx + 265, wy + wh - 10, 125, 58, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#7e996f';
      ctx.beginPath();
      ctx.ellipse(wx + 42, wy + wh + 6, 85, 52, 0, 0, Math.PI * 2);
      ctx.ellipse(wx + 318, wy + wh - 24, 92, 68, 0, 0, Math.PI * 2);
      ctx.fill();

      // Delicate tree twig & sunlit leaves in upper left corner of window
      ctx.strokeStyle = 'rgba(98, 78, 60, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(wx - 6, wy + 125);
      ctx.quadraticCurveTo(wx + 58, wy + 110, wx + 118, wy + 142);
      ctx.stroke();

      const leafCoords = [
        [wx + 28, wy + 108, -0.4],
        [wx + 55, wy + 104, 0.2],
        [wx + 82, wy + 115, -0.2],
        [wx + 106, wy + 132, 0.5],
        [wx + 66, wy + 130, 0.7]
      ];
      ctx.fillStyle = 'rgba(132, 162, 102, 0.65)';
      leafCoords.forEach(([lx, ly, rot]) => {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, 13, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Subtle diagonal glass reflections
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.beginPath();
      ctx.moveTo(wx + 35, wy);
      ctx.lineTo(wx + 95, wy);
      ctx.lineTo(wx, wy + 145);
      ctx.lineTo(wx, wy + 80);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(wx + 215, wy);
      ctx.lineTo(wx + 245, wy);
      ctx.lineTo(wx + 110, wy + wh);
      ctx.lineTo(wx + 80, wy + wh);
      ctx.closePath();
      ctx.fill();

      ctx.restore();

      // Wooden window mullions & outer frame
      ctx.strokeStyle = '#efe5d6';
      ctx.lineWidth = 10;
      ctx.strokeRect(wx, wy, ww, wh);

      // Center vertical & horizontal wood sash
      ctx.fillStyle = '#e8dcc9';
      ctx.fillRect(wx + ww * 0.5 - 5, wy, 10, wh);
      ctx.fillRect(wx, wy + wh * 0.54 - 4, ww, 8);
      ctx.fillStyle = 'rgba(120, 96, 72, 0.18)';
      ctx.fillRect(wx + ww * 0.5 + 4, wy, 2, wh);
      ctx.fillRect(wx, wy + wh * 0.54 + 3, ww, 2);

      // Natural wood outer window casing
      ctx.strokeStyle = '#d3b692';
      ctx.lineWidth = 12;
      ctx.strokeRect(wx - 5, wy - 5, ww + 10, wh + 10);
      ctx.strokeStyle = 'rgba(120, 88, 58, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(wx - 11, wy - 11, ww + 22, wh + 22);

      // Sunlit wooden windowsill
      const sillGrad = ctx.createLinearGradient(0, wy + wh, 0, wy + wh + 18);
      sillGrad.addColorStop(0, '#e5cba8');
      sillGrad.addColorStop(1, '#bfa07a');
      ctx.fillStyle = sillGrad;
      roundedRectPath(ctx, wx - 22, wy + wh + 2, ww + 44, 16, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(100, 74, 48, 0.18)';
      ctx.fillRect(wx - 18, wy + wh + 18, ww + 36, 5);

      // Wooden curtain rod above window
      ctx.fillStyle = 'rgba(95, 72, 50, 0.16)';
      ctx.fillRect(wx - 46, wy - 18, ww + 92, 9);
      const rodGrad = ctx.createLinearGradient(0, wy - 22, 0, wy - 12);
      rodGrad.addColorStop(0, '#c9a67d');
      rodGrad.addColorStop(0.5, '#9d7a54');
      rodGrad.addColorStop(1, '#7c5d3d');
      ctx.fillStyle = rodGrad;
      roundedRectPath(ctx, wx - 48, wy - 22, ww + 96, 10, 5);
      ctx.fill();

      // Rod finials
      [wx - 52, wx + ww + 52].forEach((fx) => {
        const fg = ctx.createRadialGradient(fx - 2, wy - 20, 1, fx, wy - 17, 10);
        fg.addColorStop(0, '#d8b992');
        fg.addColorStop(1, '#7a5c3d');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fx, wy - 17, 9, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    _drawWallFrame(ctx) {
      const fx = 86;
      const fy = 102;
      const fw = 114;
      const fh = 136;

      // Drop shadow on wall
      ctx.fillStyle = 'rgba(105, 86, 66, 0.14)';
      roundedRectPath(ctx, fx + 5, fy + 6, fw, fh, 3);
      ctx.fill();

      // Natural wood frame
      ctx.fillStyle = '#c49f77';
      roundedRectPath(ctx, fx, fy, fw, fh, 3);
      ctx.fill();
      ctx.fillStyle = '#f8f4ec';
      ctx.fillRect(fx + 8, fy + 8, fw - 16, fh - 16);

      // Pressed botanical leaf art (zero text!)
      ctx.save();
      ctx.translate(fx + fw * 0.5, fy + fh * 0.5 + 6);
      ctx.strokeStyle = '#6f8564';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 38);
      ctx.quadraticCurveTo(-4, 0, 2, -40);
      ctx.stroke();

      const leaves = [
        [-14, 18, -0.7, 13, 6],
        [15, 14, 0.65, 13, 6],
        [-16, -2, -0.6, 14, 6.5],
        [16, -6, 0.6, 14, 6.5],
        [-12, -22, -0.5, 11, 5.5],
        [12, -25, 0.5, 11, 5.5],
        [2, -40, 0.05, 9, 5]
      ];
      ctx.fillStyle = 'rgba(116, 145, 100, 0.82)';
      leaves.forEach(([lx, ly, rot, rx, ry]) => {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();

      // Subtle glass sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.moveTo(fx + 8, fy + 8);
      ctx.lineTo(fx + 52, fy + 8);
      ctx.lineTo(fx + 8, fy + 74);
      ctx.closePath();
      ctx.fill();
    }

    _drawBookshelf(ctx) {
      const bx = 34;
      const by = 294;
      const bw = 194;
      const bh = 244;

      // Floor & wall contact shadow
      ctx.fillStyle = 'rgba(85, 62, 42, 0.18)';
      ctx.fillRect(bx + 6, by + 6, bw + 6, bh);

      // Oak cabinet outer box
      const woodGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
      woodGrad.addColorStop(0, '#c69e74');
      woodGrad.addColorStop(0.5, '#d2ad84');
      woodGrad.addColorStop(1, '#ba9166');
      ctx.fillStyle = woodGrad;
      roundedRectPath(ctx, bx, by, bw, bh, 4);
      ctx.fill();

      // Recessed shelf cavities
      const shelves = [
        [bx + 12, by + 14, bw - 24, 96],
        [bx + 12, by + 124, bw - 24, 96]
      ];
      shelves.forEach(([sx, sy, sw, sh]) => {
        const cav = ctx.createLinearGradient(sx, sy, sx, sy + sh);
        cav.addColorStop(0, '#8d6b4a');
        cav.addColorStop(0.25, '#a8845f');
        cav.addColorStop(1, '#b6916b');
        ctx.fillStyle = cav;
        ctx.fillRect(sx, sy, sw, sh);
      });

      // Row 1 books (matte textured spines, zero text)
      const row1 = [
        { w: 16, h: 74, c: '#c97e6d' },
        { w: 13, h: 68, c: '#e5d8c3' },
        { w: 18, h: 79, c: '#799386' },
        { w: 14, h: 70, c: '#d8b272' },
        { w: 15, h: 76, c: '#6e7f96' },
        { w: 12, h: 64, c: '#d6a496' }
      ];
      let curX = bx + 18;
      row1.forEach((b) => {
        const y = by + 110 - b.h;
        ctx.fillStyle = b.c;
        ctx.fillRect(curX, y, b.w - 1, b.h);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(curX + 1, y, 3, b.h);
        ctx.fillStyle = 'rgba(40,25,15,0.14)';
        ctx.fillRect(curX + b.w - 3, y, 2, b.h);
        curX += b.w + 1;
      });

      // Small leaning book
      ctx.save();
      ctx.translate(curX + 14, by + 110);
      ctx.rotate(0.22);
      ctx.fillStyle = '#c88c60';
      ctx.fillRect(-7, -64, 14, 64);
      ctx.restore();

      // Row 2 woven storage basket + stacked picture books
      ctx.fillStyle = '#c4ab87';
      roundedRectPath(ctx, bx + 20, by + 158, 84, 62, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 86, 58, 0.25)';
      ctx.lineWidth = 1.4;
      for (let wy = by + 168; wy < by + 216; wy += 9) {
        ctx.beginPath();
        ctx.moveTo(bx + 22, wy);
        ctx.lineTo(bx + 102, wy);
        ctx.stroke();
      }
      // Stacked books beside basket
      ctx.fillStyle = '#8aa18c';
      ctx.fillRect(bx + 114, by + 204, 62, 16);
      ctx.fillStyle = '#d9b580';
      ctx.fillRect(bx + 118, by + 190, 56, 14);
      ctx.fillStyle = '#c97e6d';
      ctx.fillRect(bx + 124, by + 178, 48, 12);

      // Potted trailing pothos plant on top of the bookshelf!
      const px = bx + 138;
      const py = by;
      // Terracotta pot
      const potGrad = ctx.createLinearGradient(px - 22, py - 38, px + 22, py - 38);
      potGrad.addColorStop(0, '#c87354');
      potGrad.addColorStop(0.45, '#da8667');
      potGrad.addColorStop(1, '#a95c41');
      ctx.fillStyle = potGrad;
      ctx.beginPath();
      ctx.moveTo(px - 20, py - 34);
      ctx.lineTo(px + 20, py - 34);
      ctx.lineTo(px + 15, py);
      ctx.lineTo(px - 15, py);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d47f60';
      roundedRectPath(ctx, px - 23, py - 41, 46, 9, 3);
      ctx.fill();

      // Lush pothos vines & heart-shaped leaves
      const drawLeaf = (lx, ly, rot, size, shade) => {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.bezierCurveTo(size * 0.9, -size * 0.4, size * 0.75, size * 0.7, 0, size);
        ctx.bezierCurveTo(-size * 0.75, size * 0.7, -size * 0.9, -size * 0.4, 0, -size);
        ctx.fill();
        ctx.strokeStyle = 'rgba(220, 240, 195, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -size * 0.8);
        ctx.lineTo(0, size * 0.7);
        ctx.stroke();
        ctx.restore();
      };

      // Stems
      ctx.strokeStyle = '#537649';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px - 8, py - 40);
      ctx.quadraticCurveTo(px - 28, py - 58, px - 32, py - 32);
      ctx.moveTo(px + 6, py - 40);
      ctx.quadraticCurveTo(px + 34, py - 44, px + 36, py + 28);
      ctx.moveTo(px + 2, py - 40);
      ctx.quadraticCurveTo(px + 18, py - 68, px + 26, py - 52);
      ctx.stroke();

      drawLeaf(px - 22, py - 52, -0.7, 13, '#5c874e');
      drawLeaf(px - 32, py - 34, -1.1, 12, '#4d7641');
      drawLeaf(px - 4, py - 56, -0.1, 14, '#6b985c');
      drawLeaf(px + 16, py - 58, 0.45, 13, '#73a263');
      drawLeaf(px + 30, py - 38, 0.95, 13, '#58824b');
      drawLeaf(px + 38, py - 10, 1.3, 12, '#628e53');
      drawLeaf(px + 34, py + 18, 1.5, 11, '#4c7540');
    }

    _drawSofaAndBlanket(ctx) {
      const sx = 258;
      const sy = 304;
      const sw = 472;
      const sh = 216;

      // Soft shadow under sofa on oak floor
      ctx.fillStyle = 'rgba(72, 50, 32, 0.25)';
      ctx.beginPath();
      ctx.ellipse(sx + sw * 0.5, 548, sw * 0.48, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tapered oak sofa legs
      ctx.fillStyle = '#8b6542';
      [sx + 28, sx + sw - 38].forEach((lx) => {
        ctx.beginPath();
        ctx.moveTo(lx, sy + sh - 12);
        ctx.lineTo(lx + 12, sy + sh - 12);
        ctx.lineTo(lx + 8, 548);
        ctx.lineTo(lx + 1, 548);
        ctx.closePath();
        ctx.fill();
      });

      // Back cushions (warm sage-oatmeal woven fabric)
      const drawCushion = (x, y, w, h, r, cTop, cBot) => {
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, cTop);
        g.addColorStop(1, cBot);
        ctx.fillStyle = g;
        roundedRectPath(ctx, x, y, w, h, r);
        ctx.fill();

        // Subtle sunlit top highlight
        ctx.strokeStyle = 'rgba(255, 250, 238, 0.35)';
        ctx.lineWidth = 2;
        roundedRectPath(ctx, x + 2, y + 2, w - 4, h - 4, r - 1);
        ctx.stroke();
      };

      // Sofa outer frame
      drawCushion(sx, sy + 12, sw, sh - 22, 26, '#a5ad98', '#838b78');

      // Two plush back cushions
      drawCushion(sx + 38, sy, 198, 128, 28, '#bcc4af', '#959e89');
      drawCushion(sx + 238, sy, 196, 128, 28, '#c2cab5', '#99a28d');

      // Subtle cushion crease shadow
      ctx.fillStyle = 'rgba(65, 72, 58, 0.16)';
      ctx.fillRect(sx + 234, sy + 16, 4, 108);

      // Seat cushions
      drawCushion(sx + 34, sy + 112, 202, 74, 20, '#c6ceba', '#9fa793');
      drawCushion(sx + 238, sy + 112, 200, 74, 20, '#cbd3bf', '#a3ab97');

      // Sofa front base apron
      drawCushion(sx + 24, sy + 174, sw - 48, 38, 10, '#969f8a', '#7c8571');

      // Left & right rounded armrests
      drawCushion(sx - 4, sy + 88, 52, 122, 22, '#b9c1ac', '#8b9480');
      drawCushion(sx + sw - 48, sy + 88, 52, 122, 22, '#c0c8b3', '#909985');

      // Subtle woven linen grain across sofa
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.06)';
      ctx.lineWidth = 1;
      for (let ly = sy + 10; ly < sy + sh; ly += 6) {
        ctx.beginPath();
        ctx.moveTo(sx + 4, ly);
        ctx.lineTo(sx + sw - 4, ly);
        ctx.stroke();
      }
      ctx.restore();

      // Chunky knitted wool throw blanket draped over the left side of the sofa!
      // (High-static wool zone!)
      ctx.save();
      // Blanket shadow on sofa
      ctx.fillStyle = 'rgba(72, 60, 48, 0.2)';
      ctx.beginPath();
      ctx.moveTo(294, 344);
      ctx.bezierCurveTo(360, 336, 434, 354, 462, 412);
      ctx.bezierCurveTo(476, 456, 466, 504, 452, 528);
      ctx.lineTo(292, 524);
      ctx.bezierCurveTo(278, 474, 276, 395, 294, 344);
      ctx.closePath();
      ctx.fill();

      // Blanket body (warm cream & honey oatmeal wool)
      const blkGrad = ctx.createLinearGradient(290, 340, 455, 522);
      blkGrad.addColorStop(0, '#f4e8d3');
      blkGrad.addColorStop(0.5, '#ead9bc');
      blkGrad.addColorStop(1, '#d8c3a0');
      ctx.fillStyle = blkGrad;
      ctx.beginPath();
      ctx.moveTo(290, 340);
      ctx.bezierCurveTo(356, 332, 428, 352, 456, 408);
      ctx.bezierCurveTo(470, 452, 460, 498, 446, 522);
      ctx.lineTo(286, 518);
      ctx.bezierCurveTo(272, 468, 272, 390, 290, 340);
      ctx.closePath();
      ctx.fill();

      // Clip knit cable ribs inside blanket
      ctx.clip();
      ctx.strokeStyle = 'rgba(165, 132, 92, 0.24)';
      ctx.lineWidth = 2.2;
      for (let kx = 286; kx < 462; kx += 16) {
        ctx.beginPath();
        ctx.moveTo(kx, 334);
        for (let ky = 342; ky < 524; ky += 12) {
          ctx.lineTo(kx + (ky % 24 === 0 ? 3 : -3), ky);
        }
        ctx.stroke();
      }
      // Subtle soft warm stripe across blanket
      ctx.fillStyle = 'rgba(205, 150, 118, 0.25)';
      ctx.fillRect(270, 444, 200, 18);
      ctx.fillRect(270, 468, 200, 7);
      ctx.restore();

      // Wool tassels along bottom edge of blanket
      ctx.strokeStyle = '#dfd0b4';
      ctx.lineWidth = 2.4;
      for (let tx = 292; tx <= 442; tx += 11) {
        ctx.beginPath();
        ctx.moveTo(tx, 518);
        ctx.lineTo(tx + ((tx % 22 === 0) ? -2 : 2), 532);
        ctx.stroke();
      }
    }

    _drawWoolRug(ctx) {
      const rand = mulberry32(909);

      // Soft perspective trapezoid/rounded plush wool rug in center foreground
      const rx = 148;
      const ry = 562;
      const rw = 904;
      const rh = 252;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(72, 48, 26, 0.24)';
      roundedRectPath(ctx, rx - 4, ry + 5, rw + 8, rh + 6, 36);
      ctx.fill();

      // Woven cream/warm-rose wool rug body
      ctx.save();
      roundedRectPath(ctx, rx, ry, rw, rh, 34);
      const rugGrad = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
      rugGrad.addColorStop(0, '#eadfce');
      rugGrad.addColorStop(0.52, '#f2e8d9');
      rugGrad.addColorStop(1, '#e4d5c0');
      ctx.fillStyle = rugGrad;
      ctx.fill();
      ctx.clip();

      // Soft muted woven border bands
      ctx.fillStyle = 'rgba(196, 146, 128, 0.22)';
      ctx.fillRect(rx, ry + 18, rw, 14);
      ctx.fillRect(rx, ry + rh - 34, rw, 14);
      ctx.fillStyle = 'rgba(156, 140, 118, 0.16)';
      ctx.fillRect(rx, ry + 38, rw, 5);
      ctx.fillRect(rx, ry + rh - 44, rw, 5);

      // Subtle diamond woven motif in center
      ctx.strokeStyle = 'rgba(176, 146, 118, 0.16)';
      ctx.lineWidth = 2;
      for (let cx = rx + 90; cx < rx + rw - 60; cx += 110) {
        ctx.beginPath();
        ctx.moveTo(cx, ry + rh * 0.5 - 32);
        ctx.lineTo(cx + 46, ry + rh * 0.5);
        ctx.lineTo(cx, ry + rh * 0.5 + 32);
        ctx.lineTo(cx - 46, ry + rh * 0.5);
        ctx.closePath();
        ctx.stroke();
      }

      // Fine tactile wool nap flecks
      for (let i = 0; i < 2400; i++) {
        const px = rx + rand() * rw;
        const py = ry + rand() * rh;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 252, 245, 0.28)' : 'rgba(148, 122, 96, 0.12)';
        ctx.fillRect(px, py, 2.2, 1.4);
      }

      // Warm sunlight cast across the right-middle of the rug
      const sunRug = ctx.createLinearGradient(880, ry, 380, ry + rh);
      sunRug.addColorStop(0, 'rgba(255, 246, 214, 0.34)');
      sunRug.addColorStop(0.6, 'rgba(255, 240, 198, 0.14)');
      sunRug.addColorStop(1, 'rgba(255, 240, 198, 0)');
      ctx.fillStyle = sunRug;
      ctx.fillRect(rx, ry, rw, rh);

      ctx.restore();

      // Rug stitched edge highlight
      ctx.strokeStyle = 'rgba(182, 156, 128, 0.45)';
      ctx.lineWidth = 2;
      roundedRectPath(ctx, rx + 1, ry + 1, rw - 2, rh - 2, 34);
      ctx.stroke();

      // Left & right wool fringes
      ctx.strokeStyle = '#dfd2be';
      ctx.lineWidth = 2.2;
      for (let fy = ry + 34; fy < ry + rh - 30; fy += 9) {
        ctx.beginPath();
        ctx.moveTo(rx, fy);
        ctx.lineTo(rx - 14 - (fy % 3), fy + ((fy % 2) ? 1 : -1));
        ctx.moveTo(rx + rw, fy);
        ctx.lineTo(rx + rw + 14 + (fy % 3), fy + ((fy % 2) ? -1 : 1));
        ctx.stroke();
      }
    }

    _drawCoffeeTable(ctx) {
      const tx = 560;
      const ty = 576;
      const tw = 466;
      const th = 64;

      // Soft diffused table shadow on wool rug
      ctx.fillStyle = 'rgba(84, 62, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(tx + tw * 0.5, 738, tw * 0.47, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tapered wooden legs (back pair darker, front pair lighter)
      const legs = [
        [tx + 46, ty + 48, tx + 34, 720, '#8d6641'],
        [tx + tw - 58, ty + 48, tx + tw - 46, 720, '#8d6641'],
        [tx + 34, ty + 54, tx + 20, 744, '#ad8156'],
        [tx + tw - 46, ty + 54, tx + tw - 32, 744, '#ad8156']
      ];
      legs.forEach(([x0, y0, x1, y1, col]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + 14, y0);
        ctx.lineTo(x1 + 9, y1);
        ctx.lineTo(x1 + 1, y1);
        ctx.closePath();
        ctx.fill();
      });

      // Table front beveled thickness edge
      const edgeGrad = ctx.createLinearGradient(tx, ty + th - 6, tx + tw, ty + th + 10);
      edgeGrad.addColorStop(0, '#9d744c');
      edgeGrad.addColorStop(0.55, '#b68a5f');
      edgeGrad.addColorStop(1, '#986e46');
      ctx.fillStyle = edgeGrad;
      roundedRectPath(ctx, tx, ty + 14, tw, th - 2, 16);
      ctx.fill();

      // Table top surface (perspective rounded oak slab)
      ctx.save();
      roundedRectPath(ctx, tx, ty, tw, th, 16);
      const topGrad = ctx.createLinearGradient(tx, ty, tx + tw, ty + th);
      topGrad.addColorStop(0, '#cfa679');
      topGrad.addColorStop(0.45, '#deb88d');
      topGrad.addColorStop(1, '#c99e71');
      ctx.fillStyle = topGrad;
      ctx.fill();
      ctx.clip();

      // Fine wood grain lines across tabletop
      ctx.strokeStyle = 'rgba(116, 78, 42, 0.11)';
      ctx.lineWidth = 1.2;
      for (let gy = ty + 6; gy < ty + th; gy += 6) {
        ctx.beginPath();
        ctx.moveTo(tx, gy);
        ctx.bezierCurveTo(tx + tw * 0.35, gy + 2, tx + tw * 0.7, gy - 2, tx + tw, gy + 1);
        ctx.stroke();
      }

      // Soft afternoon specular sheen from right window
      const sheen = ctx.createRadialGradient(tx + tw * 0.78, ty + 20, 12, tx + tw * 0.78, ty + 22, 180);
      sheen.addColorStop(0, 'rgba(255, 250, 232, 0.34)');
      sheen.addColorStop(1, 'rgba(255, 250, 232, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(tx, ty, tw, th);
      ctx.restore();

      // Crisp tabletop top rim highlight
      ctx.strokeStyle = 'rgba(255, 245, 224, 0.42)';
      ctx.lineWidth = 1.5;
      roundedRectPath(ctx, tx + 1, ty + 1, tw - 2, th - 2, 15);
      ctx.stroke();
    }

    _drawTableStaticProps(ctx) {
      // 1. Sturdy ceramic mug (grounded non-floating contrast object)
      const mx = 596;
      const my = 594;
      ctx.fillStyle = 'rgba(72, 48, 28, 0.24)';
      ctx.beginPath();
      ctx.ellipse(mx + 2, my + 12, 19, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Mug handle
      ctx.strokeStyle = '#e7dfd4';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(mx - 15, my - 6, 9, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();

      // Mug cylinder
      const mugG = ctx.createLinearGradient(mx - 15, my, mx + 15, my);
      mugG.addColorStop(0, '#ddd3c6');
      mugG.addColorStop(0.65, '#f6f1e9');
      mugG.addColorStop(1, '#cfc3b4');
      ctx.fillStyle = mugG;
      roundedRectPath(ctx, mx - 15, my - 24, 30, 35, 6);
      ctx.fill();

      // Tea surface inside mug rim
      ctx.fillStyle = '#efe8de';
      ctx.beginPath();
      ctx.ellipse(mx, my - 23, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b97e4a';
      ctx.beginPath();
      ctx.ellipse(mx, my - 22.5, 11.5, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Floral/dotted living-room tissue box (ZERO text!)
      const bx = 630;
      const by = 560;
      const bw = 92;
      const bh = 46;

      // Contact shadow
      ctx.fillStyle = 'rgba(72, 48, 28, 0.24)';
      roundedRectPath(ctx, bx + 4, by + 12, bw + 4, bh - 4, 6);
      ctx.fill();

      // Front face of box
      const boxFront = ctx.createLinearGradient(bx, by + 14, bx, by + bh + 8);
      boxFront.addColorStop(0, '#f7f1e7');
      boxFront.addColorStop(1, '#e6dbcb');
      ctx.fillStyle = boxFront;
      roundedRectPath(ctx, bx, by + 14, bw, bh - 6, 5);
      ctx.fill();

      // Simple minimalist olive/blush dots pattern (zero text)
      const dots = [
        [bx + 15, by + 29, '#c99382'],
        [bx + 36, by + 39, '#98ac8c'],
        [bx + 56, by + 28, '#d9b57c'],
        [bx + 76, by + 40, '#c99382'],
        [bx + 26, by + 44, '#98ac8c'],
        [bx + 68, by + 25, '#98ac8c']
      ];
      dots.forEach(([dx, dy, c]) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Box top face (perspective)
      ctx.fillStyle = '#fbf7f0';
      ctx.beginPath();
      ctx.moveTo(bx + 8, by);
      ctx.lineTo(bx + bw - 8, by);
      ctx.lineTo(bx + bw, by + 16);
      ctx.lineTo(bx, by + 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 108, 84, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Oval slot on top of tissue box
      ctx.fillStyle = '#6c5d50';
      ctx.beginPath();
      ctx.ellipse(bx + bw * 0.5, by + 8, 22, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3. Two natural beechwood toy blocks (grounded contrast!)
      const drawBlock = (x, y, w, h, topC, frontC) => {
        ctx.fillStyle = 'rgba(72, 48, 28, 0.2)';
        ctx.fillRect(x + 2, y + h - 2, w + 2, 5);
        ctx.fillStyle = frontC;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = topC;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 5, y - 5);
        ctx.lineTo(x + w + 5, y - 5);
        ctx.lineTo(x + w, y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(120, 82, 46, 0.22)';
        ctx.beginPath();
        ctx.moveTo(x + w, y);
        ctx.lineTo(x + w + 5, y - 5);
        ctx.lineTo(x + w + 5, y + h - 5);
        ctx.lineTo(x + w, y + h);
        ctx.closePath();
        ctx.fill();
      };
      drawBlock(738, 616, 22, 16, '#edd3ae', '#d9b88e');
      drawBlock(763, 620, 20, 14, '#e5c69d', '#cfa97c');

      // 4. Clear glass vase with water & green dandelion stems (dandelion puffs are live physics!)
      const vx = 975;
      const vy = 602;
      ctx.fillStyle = 'rgba(72, 48, 28, 0.22)';
      ctx.beginPath();
      ctx.ellipse(vx, vy + 6, 24, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Green dandelion stems inside & rising above the vase
      const stems = [
        [vx - 4, vy - 6, vx - 24, vy - 102],
        [vx - 1, vy - 5, vx - 8, vy - 122],
        [vx + 2, vy - 6, vx + 12, vy - 116],
        [vx + 5, vy - 5, vx + 26, vy - 96],
        [vx, vy - 6, vx + 2, vy - 90]
      ];
      ctx.strokeStyle = '#6c9152';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      stems.forEach(([x0, y0, x1, y1]) => {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 6, x1, y1);
        ctx.stroke();
      });

      // Water inside glass vase
      const watGrad = ctx.createLinearGradient(vx - 18, vy - 38, vx + 18, vy);
      watGrad.addColorStop(0, 'rgba(182, 220, 232, 0.34)');
      watGrad.addColorStop(0.5, 'rgba(220, 242, 248, 0.22)');
      watGrad.addColorStop(1, 'rgba(148, 192, 208, 0.36)');
      ctx.fillStyle = watGrad;
      roundedRectPath(ctx, vx - 18, vy - 36, 36, 40, 8);
      ctx.fill();

      // Water meniscus highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(vx, vy - 36, 17, 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Outer glass vase silhouette
      const glassGrad = ctx.createLinearGradient(vx - 20, vy - 62, vx + 20, vy);
      glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
      glassGrad.addColorStop(0.25, 'rgba(255, 255, 255, 0.08)');
      glassGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.1)');
      glassGrad.addColorStop(1, 'rgba(255, 255, 255, 0.48)');
      ctx.fillStyle = glassGrad;
      roundedRectPath(ctx, vx - 19, vy - 66, 38, 71, 9);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.lineWidth = 1.6;
      roundedRectPath(ctx, vx - 19, vy - 66, 38, 71, 9);
      ctx.stroke();

      // Glass rim & bright vertical window highlight
      ctx.beginPath();
      ctx.ellipse(vx, vy - 65, 19, 4.2, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      roundedRectPath(ctx, vx + 9, vy - 56, 4, 46, 2);
      ctx.fill();
    }

    drawBackground(ctx) {
      ctx.drawImage(this.bakedCanvas, 0, 0, STAGE_W, STAGE_H);
    }

    drawTableLayer(ctx) {
      ctx.drawImage(this.tableCanvas, 0, 0, STAGE_W, STAGE_H);
    }

    // Dynamic afternoon sunbeams + floating dust motes reacting subtly to electric field
    drawSunbeamsAndDust(ctx, dt, time, fieldSources, roomCharge) {
      // Soft diagonal sunbeams streaming from window panes
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const beam1 = ctx.createLinearGradient(1060, 100, 440, 780);
      beam1.addColorStop(0, 'rgba(255, 246, 212, 0.16)');
      beam1.addColorStop(0.55, 'rgba(255, 238, 192, 0.08)');
      beam1.addColorStop(1, 'rgba(255, 234, 180, 0)');
      ctx.fillStyle = beam1;
      ctx.beginPath();
      ctx.moveTo(785, 65);
      ctx.lineTo(1118, 65);
      ctx.lineTo(860, 840);
      ctx.lineTo(240, 840);
      ctx.closePath();
      ctx.fill();

      // Second narrower bright shaft
      const beam2 = ctx.createLinearGradient(1110, 140, 620, 740);
      beam2.addColorStop(0, 'rgba(255, 250, 226, 0.13)');
      beam2.addColorStop(1, 'rgba(255, 244, 206, 0)');
      ctx.fillStyle = beam2;
      ctx.beginPath();
      ctx.moveTo(950, 72);
      ctx.lineTo(1122, 165);
      ctx.lineTo(790, 840);
      ctx.lineTo(540, 840);
      ctx.closePath();
      ctx.fill();

      ctx.restore();

      // Update & draw real sunlit dust motes (align slightly toward charged balloons!)
      ctx.save();
      for (let i = 0; i < this.dustMotes.length; i++) {
        const m = this.dustMotes[i];
        let ax = Math.cos(time * m.speed + m.phase) * 8;
        let ay = Math.sin(time * m.speed * 0.8 + m.phase) * 6 - 1.5;

        // Gentle pull toward charged sources
        for (let j = 0; j < fieldSources.length; j++) {
          const s = fieldSources[j];
          if (s.charge < 0.08) continue;
          const dx = s.x - m.x;
          const dy = s.y - m.y;
          const d2 = dx * dx + dy * dy + 1600;
          const pull = (s.charge * 48000) / d2;
          ax += (dx / Math.sqrt(d2)) * pull;
          ay += (dy / Math.sqrt(d2)) * pull;
        }

        // Gentle spring return toward sunbeam home
        ax += (m.homeX - m.x) * 0.14;
        ay += (m.homeY - m.y) * 0.14;

        m.x += ax * dt;
        m.y += ay * dt;

        const twinkle = 0.65 + 0.35 * Math.sin(time * 2.1 + m.phase);
        const glowBoost = 1 + roomCharge * 0.35;
        ctx.fillStyle = `rgba(255, 248, 224, ${Math.min(0.85, m.alpha * twinkle * glowBoost)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  window.LivingRoomRenderer = LivingRoomRenderer;
  window.STAGE_W = STAGE_W;
  window.STAGE_H = STAGE_H;
})();
