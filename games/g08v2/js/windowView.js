(function () {
  window.FrostWindow = window.FrostWindow || {};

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

  // Safari-safe smooth pyramid Gaussian-like blur (works on all iPadOS Safari versions without ctx.filter!)
  function createBlurredCopy(sourceCanvas, targetW, targetH, passes = 3, downscale = 0.085) {
    const sw = Math.max(24, Math.round(targetW * downscale));
    const sh = Math.max(18, Math.round(targetH * downscale));

    const c1 = document.createElement('canvas');
    c1.width = sw;
    c1.height = sh;
    const x1 = c1.getContext('2d');
    x1.imageSmoothingEnabled = true;
    x1.imageSmoothingQuality = 'high';
    x1.drawImage(sourceCanvas, 0, 0, sw, sh);

    const c2 = document.createElement('canvas');
    c2.width = Math.round(sw * 1.5);
    c2.height = Math.round(sh * 1.5);
    const x2 = c2.getContext('2d');
    x2.imageSmoothingEnabled = true;
    x2.imageSmoothingQuality = 'high';

    for (let p = 0; p < passes; p++) {
      x2.clearRect(0, 0, c2.width, c2.height);
      x2.drawImage(c1, 0, 0, c2.width, c2.height);
      x1.clearRect(0, 0, sw, sh);
      x1.globalAlpha = 1;
      x1.drawImage(c2, 0, 0, sw, sh);
      // Slight multi-tap offset soften
      x1.globalAlpha = 0.25;
      x1.drawImage(c2, -1, 0, sw, sh);
      x1.drawImage(c2, 1, 0, sw, sh);
      x1.drawImage(c2, 0, -1, sw, sh);
      x1.drawImage(c2, 0, 1, sw, sh);
      x1.globalAlpha = 1;
    }

    const out = document.createElement('canvas');
    out.width = targetW;
    out.height = targetH;
    const ox = out.getContext('2d');
    ox.imageSmoothingEnabled = true;
    ox.imageSmoothingQuality = 'high';
    ox.drawImage(c1, 0, 0, targetW, targetH);
    return out;
  }

  class WinterWindowView {
    constructor() {
      this.W = 1194;
      this.H = 834;
      this.dpr = 1;
      this.framePad = 24;

      this.clearBg = document.createElement('canvas');
      this.frostedBg = document.createElement('canvas');
      this.frameCanvas = document.createElement('canvas');

      // Low crisp winter morning sun position (normalized)
      this.sunX = 0.72;
      this.sunY = 0.34;

      // Subtle floating morning outdoor sunlit dust/snowflakes (very sparse & dreamy)
      const rand = mulberry32(9021);
      this.motes = [];
      for (let i = 0; i < 28; i++) {
        this.motes.push({
          x: rand(),
          y: rand() * 0.85,
          r: 1.4 + rand() * 3.8,
          vx: 0.002 + rand() * 0.005,
          vy: 0.003 + rand() * 0.007,
          alpha: 0.14 + rand() * 0.32,
          phase: rand() * Math.PI * 2
        });
      }
    }

    resize(W, H, dpr) {
      this.W = W;
      this.H = H;
      this.dpr = dpr;
      this.framePad = Math.max(18, Math.round(Math.min(W, H) * 0.026));

      this._buildClearBackdrop();
      this._buildFrostedBackdrop();
      this._buildWindowFrame();
    }

    _drawOrganicBranch(ctx, x, y, len, angle, width, depth, rand, sunPx, sunPy) {
      if (depth <= 0 || len < 7) return;

      // Organic slight curve in each limb segment
      const midAngle = angle + (rand() - 0.5) * 0.22;
      const mx = x + Math.cos(midAngle) * len * 0.52;
      const my = y + Math.sin(midAngle) * len * 0.52;
      const ex = x + Math.cos(angle) * len;
      const ey = y + Math.sin(angle) * len;

      // Dark winter bark silhouette
      ctx.strokeStyle = depth >= 4 ? '#2b323b' : '#3a424d';
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();

      // Warm golden morning sunlight rim on sun-facing edge of branch!
      const toSunY = sunPy > my ? 0.65 : -0.65;
      const toSunX = sunPx > mx ? 0.75 : -0.75;
      ctx.strokeStyle = 'rgba(255, 224, 178, 0.36)';
      ctx.lineWidth = Math.max(0.7, width * 0.24);
      ctx.beginPath();
      ctx.moveTo(x + toSunX * width * 0.35, y + toSunY * width * 0.35);
      ctx.quadraticCurveTo(mx + toSunX * width * 0.35, my + toSunY * width * 0.35, ex + toSunX * width * 0.25, ey + toSunY * width * 0.25);
      ctx.stroke();

      // Subtle snow/frost cap resting along upper ridge of thicker limbs
      if (depth >= 3 && Math.abs(Math.cos(angle)) > 0.4) {
        ctx.strokeStyle = 'rgba(242, 248, 255, 0.45)';
        ctx.lineWidth = Math.max(1.1, width * 0.32);
        ctx.beginPath();
        ctx.moveTo(x, y - width * 0.34);
        ctx.quadraticCurveTo(mx, my - width * 0.34, ex, ey - width * 0.28);
        ctx.stroke();
      }

      // Natural branching forks
      const subCount = depth >= 4 ? 2 : (rand() < 0.78 ? 2 : 1);
      for (let i = 0; i < subCount; i++) {
        const spread = (i === 0 ? -1 : 1) * (0.28 + rand() * 0.36) + (rand() - 0.5) * 0.14;
        const startT = 0.52 + rand() * 0.48;
        const bx = x + (ex - x) * startT;
        const by = y + (ey - y) * startT;
        this._drawOrganicBranch(
          ctx,
          bx,
          by,
          len * (0.64 + rand() * 0.18),
          angle + spread,
          width * 0.64,
          depth - 1,
          rand,
          sunPx,
          sunPy
        );
      }

      // Tiny winter buds on terminal twigs
      if (depth === 1 && rand() < 0.65) {
        ctx.fillStyle = '#514a47';
        ctx.beginPath();
        ctx.arc(ex, ey, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _buildClearBackdrop() {
      const W = this.W;
      const H = this.H;
      const rand = mulberry32(202612);

      // Render crisp scene first into a temp canvas, then softly depth-of-field blur the far background!
      const raw = document.createElement('canvas');
      raw.width = W;
      raw.height = H;
      const ctx = raw.getContext('2d');

      const sunPx = this.sunX * W;
      const sunPy = this.sunY * H;

      // 1. Crisp, luminous winter morning sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0.00, '#2a588e');
      sky.addColorStop(0.28, '#558ac0');
      sky.addColorStop(0.56, '#9fc4de');
      sky.addColorStop(0.76, '#e7d7cb');
      sky.addColorStop(0.90, '#f3d8bc');
      sky.addColorStop(1.00, '#c8c0be');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // 2. Atmospheric morning sun scattering (warm golden bloom)
      const glow1 = ctx.createRadialGradient(sunPx, sunPy, 8, sunPx, sunPy, W * 0.56);
      glow1.addColorStop(0.00, 'rgba(255, 253, 240, 0.96)');
      glow1.addColorStop(0.10, 'rgba(255, 242, 208, 0.72)');
      glow1.addColorStop(0.32, 'rgba(255, 218, 168, 0.32)');
      glow1.addColorStop(0.68, 'rgba(242, 198, 162, 0.08)');
      glow1.addColorStop(1.00, 'rgba(242, 198, 162, 0)');
      ctx.fillStyle = glow1;
      ctx.fillRect(0, 0, W, H);

      // Soft cirrus dawn wisps
      for (let i = 0; i < 6; i++) {
        const cx = (0.1 + i * 0.17 + rand() * 0.08) * W;
        const cy = (0.12 + rand() * 0.24) * H;
        const rw = (0.14 + rand() * 0.16) * W;
        const rh = (0.015 + rand() * 0.02) * H;
        const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rw);
        cg.addColorStop(0, 'rgba(255, 244, 232, 0.34)');
        cg.addColorStop(1, 'rgba(255, 244, 232, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rw, rh, -0.06, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Organic, softly defocused distant winter residential horizon (varied Japanese roofs & conifers, no repeating gaps!)
      // Far mountain/hill blue-violet winter morning haze
      ctx.fillStyle = 'rgba(126, 148, 178, 0.44)';
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H * 0.72);
      ctx.bezierCurveTo(W * 0.22, H * 0.62, W * 0.42, H * 0.74, W * 0.64, H * 0.66);
      ctx.bezierCurveTo(W * 0.80, H * 0.61, W * 0.92, H * 0.68, W, H * 0.65);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Solid misty mid-distance residential backdrop band (eliminates artificial vertical bright gaps!)
      const townBase = ctx.createLinearGradient(0, H * 0.72, 0, H);
      townBase.addColorStop(0, '#5a6a7d');
      townBase.addColorStop(0.45, '#465466');
      townBase.addColorStop(1, '#364150');
      ctx.fillStyle = townBase;
      ctx.fillRect(0, H * 0.77, W, H * 0.23);

      // Irregular overlapping pitched & flat neighborhood rooftops with frost-dusted ridges
      const buildings = [
        { x: -0.02, y: 0.74, w: 0.14, h: 0.28, roof: 'gable', lit: false },
        { x: 0.10, y: 0.77, w: 0.12, h: 0.25, roof: 'gable', lit: true },
        { x: 0.20, y: 0.71, w: 0.16, h: 0.31, roof: 'flat',  lit: true },
        { x: 0.34, y: 0.76, w: 0.13, h: 0.26, roof: 'gable', lit: false },
        { x: 0.45, y: 0.73, w: 0.15, h: 0.29, roof: 'gable', lit: true },
        { x: 0.58, y: 0.78, w: 0.12, h: 0.24, roof: 'flat',  lit: false },
        { x: 0.68, y: 0.74, w: 0.16, h: 0.28, roof: 'gable', lit: true },
        { x: 0.82, y: 0.72, w: 0.13, h: 0.30, roof: 'gable', lit: false },
        { x: 0.92, y: 0.76, w: 0.12, h: 0.26, roof: 'flat',  lit: true }
      ];
      for (const b of buildings) {
        const x = b.x * W, y = b.y * H, w = b.w * W, h = b.h * H;
        ctx.fillStyle = b.roof === 'flat' ? '#49586b' : '#526275';
        ctx.fillRect(x, y + (b.roof === 'gable' ? h * 0.18 : 0), w, h);

        if (b.roof === 'gable') {
          ctx.fillStyle = '#384658';
          ctx.beginPath();
          ctx.moveTo(x - 10, y + h * 0.20);
          ctx.lineTo(x + w * 0.48, y);
          ctx.lineTo(x + w + 10, y + h * 0.20);
          ctx.closePath();
          ctx.fill();
          // Warm morning frost catching sunlight on roof slope
          ctx.fillStyle = 'rgba(250, 240, 228, 0.78)';
          ctx.beginPath();
          ctx.moveTo(x - 6, y + h * 0.18);
          ctx.lineTo(x + w * 0.48, y - 2);
          ctx.lineTo(x + w + 6, y + h * 0.18);
          ctx.lineTo(x + w * 0.48, y + h * 0.07);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(246, 236, 224, 0.72)';
          ctx.fillRect(x - 2, y - 3, w + 4, 8);
        }

        // Warm glowing morning indoor windows (authentic cozy winter dawn!)
        if (b.lit) {
          ctx.fillStyle = 'rgba(255, 224, 148, 0.76)';
          ctx.fillRect(x + w * 0.28, y + h * 0.36, w * 0.14, h * 0.11);
          if (b.roof === 'flat') {
            ctx.fillRect(x + w * 0.56, y + h * 0.36, w * 0.14, h * 0.11);
          }
        }
      }

      // Organic irregular winter evergreen & garden hedge clusters (asymmetric, varied heights)
      const foliageClusters = [
        [0.06, 0.87, 46], [0.09, 0.90, 38], [0.27, 0.88, 52], [0.31, 0.85, 36],
        [0.54, 0.89, 44], [0.58, 0.86, 54], [0.79, 0.88, 48], [0.84, 0.84, 40], [0.95, 0.89, 50]
      ];
      for (const [tx, ty, tr] of foliageClusters) {
        ctx.fillStyle = '#293e40';
        ctx.beginPath();
        ctx.ellipse(tx * W, ty * H, tr * 1.15, tr * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#344c4d';
        ctx.beginPath();
        ctx.ellipse(tx * W + tr * 0.25, ty * H - tr * 0.22, tr * 0.75, tr * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Apply authentic optical depth-of-field blur to the distant exterior view
      // (so the camera focus is right on the window glass surface, making water droplets & frost look hyper-real!)
      const softBg = createBlurredCopy(raw, W, H, 2, 0.26);

      // Composite final clearBg canvas
      this.clearBg.width = W;
      this.clearBg.height = H;
      const out = this.clearBg.getContext('2d');
      out.drawImage(softBg, 0, 0, W, H);

      // Re-add crisp bright sun core & gentle optical bokeh circles
      const sunCore = out.createRadialGradient(sunPx, sunPy, 2, sunPx, sunPy, W * 0.13);
      sunCore.addColorStop(0.0, 'rgba(255, 255, 248, 0.98)');
      sunCore.addColorStop(0.22, 'rgba(255, 248, 224, 0.78)');
      sunCore.addColorStop(0.55, 'rgba(255, 228, 182, 0.24)');
      sunCore.addColorStop(1.0, 'rgba(255, 228, 182, 0)');
      out.fillStyle = sunCore;
      out.beginPath();
      out.arc(sunPx, sunPy, W * 0.13, 0, Math.PI * 2);
      out.fill();

      // Closer bare winter tree branches reaching across upper-left & right (slightly sharper, still shallow DOF)
      const branchCanvas = document.createElement('canvas');
      branchCanvas.width = W;
      branchCanvas.height = H;
      const bctx = branchCanvas.getContext('2d');
      const bRand = mulberry32(4882);
      // Left graceful winter garden tree (plum/cherry bare boughs with winter frost hints)
      this._drawOrganicBranch(bctx, -W * 0.02, H * 0.48, W * 0.21, -0.34, 15, 5, bRand, sunPx, sunPy);
      this._drawOrganicBranch(bctx, -W * 0.01, H * 0.18, W * 0.17, 0.16, 11, 4, bRand, sunPx, sunPy);
      // Right upper reaching twig
      this._drawOrganicBranch(bctx, W * 1.03, H * 0.22, W * 0.18, Math.PI - 0.22, 10, 4, bRand, sunPx, sunPy);

      const softBranches = createBlurredCopy(branchCanvas, W, H, 1, 0.55);
      out.drawImage(softBranches, 0, 0, W, H);

      // Subtle cool glass-surface tint + very delicate natural edge condensation vignette
      const glassEdge = out.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.36, W * 0.5, H * 0.5, Math.max(W, H) * 0.74);
      glassEdge.addColorStop(0, 'rgba(215, 236, 250, 0)');
      glassEdge.addColorStop(0.78, 'rgba(205, 228, 246, 0.08)');
      glassEdge.addColorStop(1, 'rgba(185, 214, 238, 0.26)');
      out.fillStyle = glassEdge;
      out.fillRect(0, 0, W, H);
    }

    // Authentic backlit frosted-glass scattering layer!
    // Wherever ice crystals grow, this diffused luminous golden-and-ice-blue glow shines through them!
    _buildFrostedBackdrop() {
      const W = this.W;
      const H = this.H;
      const blurred = createBlurredCopy(this.clearBg, W, H, 4, 0.055);

      this.frostedBg.width = W;
      this.frostedBg.height = H;
      const ctx = this.frostedBg.getContext('2d');
      ctx.drawImage(blurred, 0, 0, W, H);

      // Real ice crystal Mie scattering brightens and cools shadows while keeping golden sun luminous!
      ctx.fillStyle = 'rgba(232, 245, 255, 0.54)';
      ctx.fillRect(0, 0, W, H);

      // Backlit warm morning sun radiance glowing through the frost!
      const sunPx = this.sunX * W;
      const sunPy = this.sunY * H;
      const backGlow = ctx.createRadialGradient(sunPx, sunPy, 10, sunPx, sunPy, W * 0.48);
      backGlow.addColorStop(0.0, 'rgba(255, 252, 236, 0.68)');
      backGlow.addColorStop(0.35, 'rgba(255, 242, 214, 0.30)');
      backGlow.addColorStop(1.0, 'rgba(208, 232, 250, 0.08)');
      ctx.fillStyle = backGlow;
      ctx.fillRect(0, 0, W, H);

      // Subtle micro-crystalline frost sparkle grain baked into frosted transmission
      const rand = mulberry32(7331);
      for (let i = 0; i < 4500; i++) {
        const x = rand() * W;
        const y = rand() * H;
        const s = 0.8 + rand() * 1.4;
        ctx.fillStyle = rand() > 0.35 ? 'rgba(255, 255, 255, 0.24)' : 'rgba(165, 205, 238, 0.16)';
        ctx.fillRect(x, y, s, s);
      }
    }

    // Real warm timber & satin aluminum home window sash framing the edges of the glass
    _buildWindowFrame() {
      const W = this.W;
      const H = this.H;
      const pad = this.framePad;

      this.frameCanvas.width = W;
      this.frameCanvas.height = H;
      const ctx = this.frameCanvas.getContext('2d');
      const rand = mulberry32(6151);

      ctx.clearRect(0, 0, W, H);

      // Subtle diagonal glass specular reflection streak across clear pane
      ctx.save();
      const glassSheen = ctx.createLinearGradient(0, 0, W * 0.55, H * 0.85);
      glassSheen.addColorStop(0.0, 'rgba(255,255,255,0)');
      glassSheen.addColorStop(0.38, 'rgba(255,255,255,0.045)');
      glassSheen.addColorStop(0.45, 'rgba(255,255,255,0.015)');
      glassSheen.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = glassSheen;
      ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.restore();

      // Inner shadow cast by deep wooden window sash onto glass edges
      const sh = 14;
      const drawEdgeShadow = (x, y, w, h, gx0, gy0, gx1, gy1) => {
        const g = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
        g.addColorStop(0, 'rgba(20, 28, 38, 0.34)');
        g.addColorStop(1, 'rgba(20, 28, 38, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);
      };
      drawEdgeShadow(pad, pad, W - pad * 2, sh, 0, pad, 0, pad + sh);
      drawEdgeShadow(pad, H - pad - sh, W - pad * 2, sh, 0, H - pad, 0, H - pad - sh);
      drawEdgeShadow(pad, pad, sh, H - pad * 2, pad, 0, pad + sh, 0);
      drawEdgeShadow(W - pad - sh, pad, sh, H - pad * 2, W - pad, 0, W - pad - sh, 0);

      // Natural warm honey-oak / cedar wooden window frame (4 beveled rails)
      const drawWoodBar = (x, y, w, h, horiz) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();

        const g = horiz
          ? ctx.createLinearGradient(0, y, 0, y + h)
          : ctx.createLinearGradient(x, 0, x + w, 0);
        g.addColorStop(0, '#785a43');
        g.addColorStop(0.35, '#8f6c51');
        g.addColorStop(0.75, '#6e503a');
        g.addColorStop(1, '#543b2a');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);

        // Fine wood grain lines
        ctx.strokeStyle = 'rgba(42, 26, 15, 0.16)';
        ctx.lineWidth = 1;
        if (horiz) {
          for (let yy = y + 2; yy < y + h; yy += 3) {
            ctx.beginPath();
            ctx.moveTo(x, yy);
            ctx.lineTo(x + w, yy + (rand() - 0.5) * 3);
            ctx.stroke();
          }
        } else {
          for (let xx = x + 2; xx < x + w; xx += 3) {
            ctx.beginPath();
            ctx.moveTo(xx, y);
            ctx.lineTo(xx + (rand() - 0.5) * 3, y + h);
            ctx.stroke();
          }
        }
        ctx.restore();
      };

      drawWoodBar(0, 0, W, pad, true);
      drawWoodBar(0, H - pad, W, pad, true);
      drawWoodBar(0, pad, pad, H - pad * 2, false);
      drawWoodBar(W - pad, pad, pad, H - pad * 2, false);

      // Thin dark rubber glazing gasket & warm sunlit wood inner bevel
      ctx.strokeStyle = '#383330';
      ctx.lineWidth = 3;
      ctx.strokeRect(pad - 1, pad - 1, W - pad * 2 + 2, H - pad * 2 + 2);

      // Sunlit golden highlight along bottom wooden sill lip!
      ctx.strokeStyle = 'rgba(255, 228, 190, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad, H - pad + 2);
      ctx.lineTo(W - pad, H - pad + 2);
      ctx.stroke();
    }

    update(dt) {
      for (const m of this.motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x > 1.04) m.x = -0.04;
        if (m.y > 0.96) m.y = -0.04;
      }
    }

    drawClearView(ctx, time) {
      ctx.drawImage(this.clearBg, 0, 0, this.W, this.H);

      // Subtle drifting sunlit outdoor snow/dust motes catching the winter morning light
      ctx.save();
      for (const m of this.motes) {
        const tw = 0.65 + 0.35 * Math.sin(time * 2.1 + m.phase);
        ctx.fillStyle = `rgba(255, 250, 236, ${m.alpha * tw})`;
        ctx.beginPath();
        ctx.arc(m.x * this.W, m.y * this.H, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawFrame(ctx) {
      ctx.drawImage(this.frameCanvas, 0, 0, this.W, this.H);
    }
  }

  window.FrostWindow.WinterWindowView = WinterWindowView;
})();
