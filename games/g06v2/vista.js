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

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  class WinterVista {
    constructor() {
      this.W = 1366;
      this.H = 960;
      // Glass inner bounds inside the wooden window frame
      this.glass = {
        left: 34,
        top: 32,
        right: 1332,
        bottom: 912
      };
      this.sunPos = { x: 1015, y: 315 };

      this.sharpOutside = this._buildSharpOutside();
      this.fogOutside = this._buildFogOutside(this.sharpOutside);
      this.frameCanvas = this._buildWindowFrame();
    }

    _buildSharpOutside() {
      const W = this.W;
      const H = this.H;
      const c = makeCanvas(W, H);
      const ctx = c.getContext('2d');
      const rand = mulberry32(20260115);

      // 1. Luminous crisp winter morning sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.85);
      sky.addColorStop(0.0, '#366396');
      sky.addColorStop(0.24, '#6694be');
      sky.addColorStop(0.46, '#b4cce0');
      sky.addColorStop(0.66, '#efe0c6');
      sky.addColorStop(0.82, '#f5c68a');
      sky.addColorStop(1.0, '#d8b498');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // 2. Low radiant golden winter sun & warm atmospheric scatter
      const sx = this.sunPos.x;
      const sy = this.sunPos.y;
      const halo1 = ctx.createRadialGradient(sx, sy, 18, sx, sy, 560);
      halo1.addColorStop(0.0, 'rgba(255, 252, 238, 0.96)');
      halo1.addColorStop(0.12, 'rgba(255, 240, 200, 0.78)');
      halo1.addColorStop(0.32, 'rgba(255, 214, 152, 0.36)');
      halo1.addColorStop(0.68, 'rgba(255, 194, 134, 0.12)');
      halo1.addColorStop(1.0, 'rgba(255, 194, 134, 0)');
      ctx.fillStyle = halo1;
      ctx.fillRect(0, 0, W, H);

      // Soft cirrus dawn clouds illuminated pink-gold on underside
      ctx.save();
      if (typeof ctx.filter !== 'undefined') ctx.filter = 'blur(8px)';
      const clouds = [
        { x: 260, y: 185, rx: 220, ry: 26, a: 0.48 },
        { x: 560, y: 150, rx: 190, ry: 22, a: 0.4 },
        { x: 820, y: 215, rx: 260, ry: 28, a: 0.52 },
        { x: 1180, y: 190, rx: 210, ry: 24, a: 0.46 },
        { x: 420, y: 275, rx: 170, ry: 18, a: 0.36 }
      ];
      clouds.forEach((cl) => {
        const cg = ctx.createLinearGradient(cl.x, cl.y - cl.ry, cl.x, cl.y + cl.ry);
        cg.addColorStop(0, `rgba(255, 249, 238, ${cl.a})`);
        cg.addColorStop(1, `rgba(255, 212, 168, ${cl.a * 0.7})`);
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cl.x, cl.y, cl.rx, cl.ry, -0.04, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // 3. Soft-focus authentic Japanese winter morning neighborhood & garden vista
      const bgLayer = makeCanvas(W, H);
      const bctx = bgLayer.getContext('2d');

      // Far hazy winter mountain ridge
      const ridge1 = bctx.createLinearGradient(0, 470, 0, 620);
      ridge1.addColorStop(0, '#9db0c7');
      ridge1.addColorStop(1, '#c9cfd8');
      bctx.fillStyle = ridge1;
      bctx.beginPath();
      bctx.moveTo(0, 565);
      bctx.bezierCurveTo(210, 485, 430, 518, 650, 542);
      bctx.bezierCurveTo(890, 565, 1110, 475, 1366, 515);
      bctx.lineTo(1366, H);
      bctx.lineTo(0, H);
      bctx.closePath();
      bctx.fill();

      // Mid-distance tree line silhouetted gently in golden morning mist
      bctx.fillStyle = 'rgba(104, 118, 134, 0.65)';
      bctx.beginPath();
      bctx.moveTo(0, 615);
      for (let x = 0; x <= W + 40; x += 32) {
        const treeH = 18 + Math.sin(x * 0.017) * 14 + Math.cos(x * 0.043) * 10 + (rand() - 0.5) * 14;
        bctx.lineTo(x, 608 - treeH);
      }
      bctx.lineTo(W, H);
      bctx.lineTo(0, H);
      bctx.closePath();
      bctx.fill();

      // Atmospheric sunlit winter morning haze along horizon
      const mist = bctx.createLinearGradient(0, 475, 0, 685);
      mist.addColorStop(0, 'rgba(255, 238, 208, 0.52)');
      mist.addColorStop(0.55, 'rgba(246, 228, 206, 0.36)');
      mist.addColorStop(1, 'rgba(220, 224, 230, 0)');
      bctx.fillStyle = mist;
      bctx.fillRect(0, 475, W, 220);

      // Subtle, asymmetric, realistic neighboring Japanese rooftops (hipped & gabled, NOT uniform boxes!)
      const drawRoof = (x, y, w, h, roofH, style, litWin) => {
        // Wall
        bctx.fillStyle = '#6f7885';
        bctx.fillRect(x, y, w, h);
        // Roof silhouette (Japanese kawara hipped or gentle gabled)
        bctx.fillStyle = '#4a5565';
        bctx.beginPath();
        if (style === 'hip') {
          bctx.moveTo(x - 18, y + 6);
          bctx.lineTo(x + w * 0.24, y - roofH);
          bctx.lineTo(x + w * 0.76, y - roofH);
          bctx.lineTo(x + w + 18, y + 6);
        } else {
          bctx.moveTo(x - 16, y + 6);
          bctx.lineTo(x + w * 0.5, y - roofH);
          bctx.lineTo(x + w + 16, y + 6);
        }
        bctx.closePath();
        bctx.fill();

        // Crisp white frost & sunlit snow dusting along roof ridge
        bctx.strokeStyle = 'rgba(255, 246, 232, 0.75)';
        bctx.lineWidth = 4.5;
        bctx.lineCap = 'round';
        bctx.beginPath();
        if (style === 'hip') {
          bctx.moveTo(x - 10, y + 2);
          bctx.lineTo(x + w * 0.24, y - roofH + 1);
          bctx.lineTo(x + w * 0.76, y - roofH + 1);
          bctx.lineTo(x + w + 10, y + 2);
        } else {
          bctx.moveTo(x - 10, y + 2);
          bctx.lineTo(x + w * 0.5, y - roofH + 1);
          bctx.lineTo(x + w + 10, y + 2);
        }
        bctx.stroke();

        if (litWin) {
          bctx.fillStyle = 'rgba(255, 218, 138, 0.72)';
          bctx.fillRect(x + w * 0.28, y + 24, 34, 22);
        }
      };

      // Asymmetric cozy neighborhood framing: left house, tucked lower roof, distant sunlit roof on far right
      drawRoof(42, 608, 255, 135, 58, 'hip', true);
      drawRoof(278, 634, 165, 110, 38, 'gable', false);
      drawRoof(1065, 616, 265, 130, 54, 'hip', false);

      // Subtle distant Japanese wooden garden fence across the yard
      bctx.fillStyle = '#5c5855';
      bctx.fillRect(0, 718, W, 38);
      bctx.fillStyle = 'rgba(248, 245, 238, 0.45)';
      bctx.fillRect(0, 716, W, 4);

      // Frosted snowy winter garden ground with organic light & shadow contours
      const gardenGrad = bctx.createLinearGradient(0, 725, 0, H);
      gardenGrad.addColorStop(0, '#a8b5be');
      gardenGrad.addColorStop(0.35, '#cfd8df');
      gardenGrad.addColorStop(0.75, '#dce2e7');
      gardenGrad.addColorStop(1, '#b6c2cc');
      bctx.fillStyle = gardenGrad;
      bctx.fillRect(0, 725, W, H - 725);

      // Warm golden morning sunlight cast across the frosted snow-dusted backyard
      const yardSun = bctx.createRadialGradient(980, 775, 40, 920, 785, 520);
      yardSun.addColorStop(0, 'rgba(255, 236, 196, 0.55)');
      yardSun.addColorStop(0.6, 'rgba(255, 228, 184, 0.22)');
      yardSun.addColorStop(1, 'rgba(255, 228, 184, 0)');
      bctx.fillStyle = yardSun;
      bctx.fillRect(0, 715, W, H - 715);

      // Organic irregular winter evergreen clusters & frosted shrubbery (NOT uniform domes!)
      const foliageColors = ['#465b4e', '#536858', '#3c4f46', '#61715c', '#506055'];
      const shrubGroups = [
        { cx: 125, cy: 745, rx: 145, ry: 55, n: 14 },
        { cx: 485, cy: 752, rx: 160, ry: 48, n: 15 },
        { cx: 880, cy: 746, rx: 130, ry: 42, n: 12 },
        { cx: 1230, cy: 735, rx: 165, ry: 58, n: 16 }
      ];
      shrubGroups.forEach((sg) => {
        for (let i = 0; i < sg.n; i++) {
          const px = sg.cx + (rand() - 0.5) * sg.rx * 1.9;
          const py = sg.cy + (rand() - 0.5) * sg.ry * 1.3;
          const prx = 22 + rand() * 36;
          const pry = 16 + rand() * 26;
          bctx.fillStyle = foliageColors[Math.floor(rand() * foliageColors.length)];
          bctx.beginPath();
          bctx.ellipse(px, py, prx, pry, (rand() - 0.5) * 0.5, 0, Math.PI * 2);
          bctx.fill();
          if (py < sg.cy) {
            bctx.fillStyle = 'rgba(250, 248, 240, 0.32)';
            bctx.beginPath();
            bctx.ellipse(px + 3, py - pry * 0.35, prx * 0.65, pry * 0.35, 0, 0, Math.PI * 2);
            bctx.fill();
          }
        }
      });

      // Composite background with soft photographic depth-of-field blur
      ctx.save();
      if (typeof ctx.filter !== 'undefined') ctx.filter = 'blur(5.5px)';
      ctx.drawImage(bgLayer, 0, 0);
      ctx.restore();

      // 4. Crisp near-window real winter branches & glossy red Nanten berries (南天)
      // Reaching in right outside the windowpane so wiping reveals vivid natural beauty!
      this._drawWinterBranches(ctx, rand);

      // 5. Warm morning sun optical bokeh & backlit shimmer
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const bokeh = [
        { x: 920, y: 255, r: 42, c: 'rgba(255, 236, 186, 0.22)' },
        { x: 1095, y: 395, r: 58, c: 'rgba(255, 224, 168, 0.18)' },
        { x: 845, y: 425, r: 34, c: 'rgba(255, 245, 214, 0.22)' },
        { x: 1175, y: 265, r: 28, c: 'rgba(255, 242, 200, 0.25)' },
        { x: 740, y: 350, r: 22, c: 'rgba(220, 240, 255, 0.18)' },
        { x: 640, y: 465, r: 46, c: 'rgba(255, 232, 185, 0.13)' }
      ];
      bokeh.forEach((bk) => {
        const g = ctx.createRadialGradient(bk.x, bk.y, bk.r * 0.2, bk.x, bk.y, bk.r);
        g.addColorStop(0, bk.c);
        g.addColorStop(0.8, bk.c);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bk.x, bk.y, bk.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      return c;
    }

    _drawWinterBranches(ctx, rand) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const drawTwig = (x0, y0, cx, cy, x1, y1, width) => {
        // Dark winter bark
        ctx.strokeStyle = '#3c3028';
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx, cy, x1, y1);
        ctx.stroke();

        // Crisp pale frost/sunlight highlight along top rim of branch
        ctx.strokeStyle = 'rgba(255, 246, 232, 0.55)';
        ctx.lineWidth = Math.max(1.2, width * 0.28);
        ctx.beginPath();
        ctx.moveTo(x0, y0 - width * 0.35);
        ctx.quadraticCurveTo(cx, cy - width * 0.35, x1, y1 - width * 0.35);
        ctx.stroke();
      };

      const drawBerryCluster = (bx, by, count) => {
        for (let i = 0; i < count; i++) {
          const ox = (rand() - 0.5) * 44;
          const oy = rand() * 48;
          const px = bx + ox;
          const py = by + oy;
          const r = 6.2 + rand() * 2.8;

          // Fine stem
          ctx.strokeStyle = '#5a392b';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(px, py);
          ctx.stroke();

          // Glossy ruby-crimson winter berry (南天の実)
          const g = ctx.createRadialGradient(px + r * 0.28, py - r * 0.28, 1, px, py, r);
          g.addColorStop(0, '#ff6e5e');
          g.addColorStop(0.45, '#d62724');
          g.addColorStop(1, '#781012');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();

          // Crisp sunlit specular pinpoint
          ctx.fillStyle = 'rgba(255, 250, 244, 0.85)';
          ctx.beginPath();
          ctx.arc(px + r * 0.3, py - r * 0.32, r * 0.24, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      const drawNantenLeaf = (lx, ly, ang, len, col) => {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.45, -len * 0.22, len, 0);
        ctx.quadraticCurveTo(len * 0.45, len * 0.22, 0, 0);
        ctx.fill();
        // Delicate white frost edge
        ctx.strokeStyle = 'rgba(248, 252, 255, 0.45)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.restore();
      };

      // Right-side winter branch sweeping gracefully across the golden sun
      drawTwig(1380, 440, 1170, 470, 965, 535, 12);
      drawTwig(1210, 462, 1085, 405, 975, 360, 7.5);
      drawTwig(1105, 495, 1015, 555, 915, 610, 6);
      drawTwig(1365, 245, 1245, 275, 1125, 255, 8);

      // Left-upper winter branch reaching gently into morning blue sky
      drawTwig(-15, 290, 155, 325, 325, 295, 11);
      drawTwig(145, 315, 245, 370, 350, 415, 6.5);
      drawTwig(95, 305, 175, 240, 275, 205, 5.5);

      // Deep winter-olive & reddish Nanten leaves
      const leafSpots = [
        [1035, 390, -2.5, 46, '#4c6648'],
        [1035, 390, -1.9, 40, '#6e4738'],
        [1035, 390, -2.9, 38, '#556e4e'],
        [1165, 468, -2.2, 52, '#435b42'],
        [1165, 468, -1.5, 44, '#7d4034'],
        [1005, 535, 2.6, 48, '#4a6246'],
        [1005, 535, 2.0, 42, '#7c3f32'],
        [240, 310, 0.35, 46, '#485f46'],
        [240, 310, -0.25, 42, '#6f4234'],
        [295, 392, 0.6, 44, '#4c6348'],
        [215, 228, -0.5, 40, '#5a6b4d']
      ];
      leafSpots.forEach(([x, y, a, l, col]) => drawNantenLeaf(x, y, a, l, col));

      // Vibrant crimson winter berry clusters (stunning color pop when revealed through fog!)
      drawBerryCluster(1045, 495, 13);
      drawBerryCluster(1215, 455, 11);
      drawBerryCluster(260, 318, 12);
      drawBerryCluster(1155, 265, 9);

      ctx.restore();
    }

    // Genuine optical frosted-condensation glass image (heavy Gaussian blur + milky steam + micro-beads!)
    _buildFogOutside(sharp) {
      const W = this.W;
      const H = this.H;
      const c = makeCanvas(W, H);
      const ctx = c.getContext('2d');
      const rand = mulberry32(80801);

      // 1. Heavily blurred light transmission from the winter morning outside
      ctx.save();
      if (typeof ctx.filter !== 'undefined') {
        ctx.filter = 'blur(26px)';
        // Overscan slightly so blur edges stay bright & clean
        ctx.drawImage(sharp, -36, -36, W + 72, H + 72);
      } else {
        // Fallback multi-pass downscale/upscale blur
        const small = makeCanvas(68, 48);
        const sctx = small.getContext('2d');
        sctx.drawImage(sharp, 0, 0, 68, 48);
        ctx.drawImage(small, 0, 0, W, H);
      }
      ctx.restore();

      // 2. Translucent milky room condensation veil (thicker along cool edges & bottom sill)
      ctx.fillStyle = 'rgba(232, 239, 246, 0.56)';
      ctx.fillRect(0, 0, W, H);

      const edgeMist = ctx.createRadialGradient(W * 0.54, H * 0.44, 180, W * 0.5, H * 0.5, W * 0.72);
      edgeMist.addColorStop(0.0, 'rgba(244, 248, 252, 0.08)');
      edgeMist.addColorStop(0.65, 'rgba(228, 238, 248, 0.24)');
      edgeMist.addColorStop(1.0, 'rgba(216, 230, 244, 0.46)');
      ctx.fillStyle = edgeMist;
      ctx.fillRect(0, 0, W, H);

      // Warm sunrise bloom softly diffusing through the steam near sun position
      const sunDiff = ctx.createRadialGradient(this.sunPos.x, this.sunPos.y, 30, this.sunPos.x, this.sunPos.y, 440);
      sunDiff.addColorStop(0, 'rgba(255, 246, 224, 0.34)');
      sunDiff.addColorStop(1, 'rgba(255, 240, 210, 0)');
      ctx.fillStyle = sunDiff;
      ctx.fillRect(0, 0, W, H);

      // 3. Realistic microscopic condensation mist stipple (thousands of subtle frosted micro-beads!)
      for (let i = 0; i < 4200; i++) {
        const x = rand() * W;
        const y = rand() * H;
        const r = 0.7 + rand() * 1.8;
        const bright = rand() > 0.42;
        ctx.fillStyle = bright
          ? `rgba(255, 255, 255, ${0.14 + rand() * 0.22})`
          : `rgba(148, 170, 192, ${0.06 + rand() * 0.1})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft organic uneven steam-cloud patches so the fog feels genuinely breathed/steamed onto glass
      for (let i = 0; i < 24; i++) {
        const x = rand() * W;
        const y = rand() * H;
        const r = 90 + rand() * 160;
        const g = ctx.createRadialGradient(x, y, 10, x, y, r);
        g.addColorStop(0, 'rgba(244, 249, 254, 0.12)');
        g.addColorStop(1, 'rgba(244, 249, 254, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      return c;
    }

    // Authentic warm home wooden window frame & dark-bronze sash gasket framing the glass
    _buildWindowFrame() {
      const W = this.W;
      const H = this.H;
      const g = this.glass;
      const c = makeCanvas(W, H);
      const ctx = c.getContext('2d');
      const rand = mulberry32(44991);

      // Helper to paint textured natural cedar/oak wood strip
      const paintWood = (x, y, w, h, horizontal) => {
        const grad = horizontal
          ? ctx.createLinearGradient(x, y, x, y + h)
          : ctx.createLinearGradient(x, y, x + w, y);
        grad.addColorStop(0, '#5a3f28');
        grad.addColorStop(0.28, '#8a6443');
        grad.addColorStop(0.7, '#755335');
        grad.addColorStop(1, '#48311e');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, w, h);

        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        ctx.strokeStyle = 'rgba(42, 24, 10, 0.2)';
        ctx.lineWidth = 1;
        const lines = horizontal ? 12 : 10;
        for (let i = 0; i < lines; i++) {
          ctx.beginPath();
          if (horizontal) {
            const ly = y + rand() * h;
            ctx.moveTo(x, ly);
            ctx.lineTo(x + w, ly + (rand() - 0.5) * 4);
          } else {
            const lx = x + rand() * w;
            ctx.moveTo(lx, y);
            ctx.lineTo(lx + (rand() - 0.5) * 4, y + h);
          }
          ctx.stroke();
        }
        ctx.restore();
      };

      // Outer wooden frame rails
      paintWood(0, 0, W, g.top - 6, true); // top
      paintWood(0, g.bottom + 6, W, H - g.bottom - 6, true); // bottom sill
      paintWood(0, 0, g.left - 6, H, false); // left
      paintWood(g.right + 6, 0, W - g.right - 6, H, false); // right

      // Inner dark-bronze aluminum sash / rubber window seal right against the glass
      ctx.strokeStyle = '#312b27';
      ctx.lineWidth = 12;
      ctx.strokeRect(g.left - 2, g.top - 2, g.right - g.left + 4, g.bottom - g.top + 4);

      // Subtle metallic highlight on inner sash bevel
      ctx.strokeStyle = 'rgba(220, 228, 236, 0.24)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(g.left + 2, g.top + 2, g.right - g.left - 4, g.bottom - g.top - 4);

      // Soft indoor shadow cast from window frame onto glass perimeter
      const shadowPad = 24;
      const topSh = ctx.createLinearGradient(0, g.top, 0, g.top + shadowPad);
      topSh.addColorStop(0, 'rgba(20, 28, 38, 0.28)');
      topSh.addColorStop(1, 'rgba(20, 28, 38, 0)');
      ctx.fillStyle = topSh;
      ctx.fillRect(g.left, g.top, g.right - g.left, shadowPad);

      const botSh = ctx.createLinearGradient(0, g.bottom - shadowPad, 0, g.bottom);
      botSh.addColorStop(0, 'rgba(20, 28, 38, 0)');
      botSh.addColorStop(1, 'rgba(20, 28, 38, 0.26)');
      ctx.fillStyle = botSh;
      ctx.fillRect(g.left, g.bottom - shadowPad, g.right - g.left, shadowPad);

      // Warm morning light highlight resting on the wooden bottom sill ledge!
      const sillGlow = ctx.createLinearGradient(0, g.bottom + 8, 0, g.bottom + 20);
      sillGlow.addColorStop(0, 'rgba(255, 236, 198, 0.36)');
      sillGlow.addColorStop(1, 'rgba(255, 236, 198, 0)');
      ctx.fillStyle = sillGlow;
      ctx.fillRect(g.left, g.bottom + 8, g.right - g.left, 12);

      return c;
    }
  }

  window.WinterWindow = window.WinterWindow || {};
  window.WinterWindow.WinterVista = WinterVista;
})();
