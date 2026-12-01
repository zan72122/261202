// Photographic Shallow-DOF Sunlit Park Backdrop & Detailed Backlit Dandelion Seed Sprites
(function (global) {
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

  function createCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // Pre-render the warm sunlit spring park backdrop with genuine shallow depth-of-field bokeh!
  function buildParkBackdrop(w = 1600, h = 1020) {
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(20260418);

    // 1) Spring afternoon sky gradient (luminous sunlit cerulean -> warm misty horizon)
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
    sky.addColorStop(0, '#5a99d4');
    sky.addColorStop(0.38, '#8ec0e8');
    sky.addColorStop(0.75, '#cbe3f2');
    sky.addColorStop(1, '#eef3e6');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Warm afternoon sun bloom from upper-left
    const sun = ctx.createRadialGradient(w * 0.14, h * 0.10, 15, w * 0.18, h * 0.15, w * 0.56);
    sun.addColorStop(0, 'rgba(255, 253, 238, 0.85)');
    sun.addColorStop(0.25, 'rgba(255, 248, 222, 0.42)');
    sun.addColorStop(0.6, 'rgba(255, 244, 210, 0.12)');
    sun.addColorStop(1, 'rgba(255, 244, 210, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // 2) Out-of-focus sunlit distant park trees & shrubs (soft bokeh canopy!)
    const treeLayer = createCanvas(w, h);
    const tctx = treeLayer.getContext('2d');

    // Distant hazy blue-green park hill
    tctx.fillStyle = '#8eb188';
    tctx.beginPath();
    tctx.moveTo(0, h * 0.62);
    tctx.bezierCurveTo(w * 0.25, h * 0.54, w * 0.62, h * 0.52, w, h * 0.58);
    tctx.lineTo(w, h);
    tctx.lineTo(0, h);
    tctx.closePath();
    tctx.fill();

    // Soft tree canopy masses on left & right framing the sunlit park clearing
    const canopyClusters = [
      { x: w * 0.08, y: h * 0.44, r: 190, col: '#5c844a' },
      { x: w * 0.22, y: h * 0.48, r: 165, col: '#6d9953' },
      { x: w * 0.36, y: h * 0.54, r: 130, col: '#84ae64' },
      { x: w * 0.72, y: h * 0.49, r: 175, col: '#638f4d' },
      { x: w * 0.86, y: h * 0.42, r: 215, col: '#4f7a41' },
      { x: w * 0.96, y: h * 0.46, r: 180, col: '#5b8648' },
    ];
    for (let i = 0; i < canopyClusters.length; i++) {
      const cl = canopyClusters[i];
      for (let j = 0; j < 18; j++) {
        const a = rand() * Math.PI * 2;
        const d = Math.sqrt(rand()) * cl.r;
        const br = 38 + rand() * 72;
        tctx.fillStyle = cl.col;
        tctx.globalAlpha = 0.26 + rand() * 0.24;
        tctx.beginPath();
        tctx.arc(cl.x + Math.cos(a) * d, cl.y + Math.sin(a) * d * 0.72, br, 0, Math.PI * 2);
        tctx.fill();
      }
    }
    tctx.globalAlpha = 1;

    // Sunlit green park lawn slope (warm chartreuse highlights -> rich emerald depth)
    const lawnGrad = tctx.createLinearGradient(0, h * 0.57, 0, h);
    lawnGrad.addColorStop(0, '#8fb862');
    lawnGrad.addColorStop(0.28, '#6e9e47');
    lawnGrad.addColorStop(0.65, '#4b7b32');
    lawnGrad.addColorStop(1, '#2b5320');
    tctx.fillStyle = lawnGrad;
    tctx.beginPath();
    tctx.moveTo(0, h * 0.62);
    tctx.bezierCurveTo(w * 0.32, h * 0.57, w * 0.68, h * 0.58, w, h * 0.63);
    tctx.lineTo(w, h);
    tctx.lineTo(0, h);
    tctx.closePath();
    tctx.fill();

    // Soft distant sunlight pools & out-of-focus yellow dandelions / white clover dots in the lawn
    for (let i = 0; i < 65; i++) {
      const lx = rand() * w;
      const ly = h * 0.61 + rand() * h * 0.34;
      const isYellow = rand() < 0.38;
      const isWhite = !isYellow && rand() < 0.45;
      const r = 8 + rand() * 24;
      if (isYellow) {
        tctx.fillStyle = `rgba(255, 224, 82, ${0.22 + rand() * 0.32})`;
      } else if (isWhite) {
        tctx.fillStyle = `rgba(255, 254, 245, ${0.18 + rand() * 0.26})`;
      } else {
        tctx.fillStyle = `rgba(176, 214, 108, ${0.16 + rand() * 0.2})`;
      }
      tctx.beginPath();
      tctx.ellipse(lx, ly, r * 1.15, r * 0.72, 0, 0, Math.PI * 2);
      tctx.fill();
    }

    // Apply authentic optical camera depth-of-field blur to background trees & distant lawn!
    ctx.save();
    ctx.filter = 'blur(14px)';
    ctx.drawImage(treeLayer, 0, 0);
    ctx.restore();

    // 3) Soft authentic camera-lens bokeh orbs (玉ボケ) filtering through sunlit tree canopy
    ctx.save();
    for (let i = 0; i < 34; i++) {
      const bx = rand() * w;
      const by = h * 0.28 + rand() * h * 0.40;
      const br = 14 + rand() * 38;
      const g = ctx.createRadialGradient(bx, by, br * 0.05, bx, by, br);
      const warm = rand() > 0.35;
      if (warm) {
        g.addColorStop(0, 'rgba(255, 253, 232, 0.17)');
        g.addColorStop(0.70, 'rgba(255, 249, 212, 0.09)');
        g.addColorStop(1, 'rgba(255, 249, 212, 0)');
      } else {
        g.addColorStop(0, 'rgba(220, 244, 184, 0.14)');
        g.addColorStop(0.72, 'rgba(195, 230, 155, 0.06)');
        g.addColorStop(1, 'rgba(195, 230, 155, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    return c;
  }

  // Pre-render a realistic anatomical dandelion parachute seed sprite!
  // Anchor: origin centered around the delicate beak midpoint; parachute umbrella on top, brown seed at bottom.
  function buildSeedSprite(size, blurPx, alphaScale) {
    const c = createCanvas(size, size);
    const ctx = c.getContext('2d');
    const cx = size * 0.5;
    const cy = size * 0.52;
    const s = size / 96;

    ctx.save();
    if (blurPx > 0) ctx.filter = `blur(${blurPx}px)`;
    ctx.globalAlpha = alphaScale;

    // 1) Soft backlit sunlit halo around the silk parachute crown (real optical Rim-Scattering!)
    const pappusY = cy - 17 * s;
    const halo = ctx.createRadialGradient(cx, pappusY - 3 * s, 2 * s, cx, pappusY - 2 * s, 26 * s);
    halo.addColorStop(0, 'rgba(255, 254, 248, 0.56)');
    halo.addColorStop(0.45, 'rgba(255, 253, 244, 0.26)');
    halo.addColorStop(1, 'rgba(255, 252, 240, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, pappusY - 2 * s, 26 * s, 0, Math.PI * 2);
    ctx.fill();

    // 2) Delicate translucent silk umbrella filaments (冠毛 / pappus — 13 fine gossamer rays)
    ctx.lineCap = 'round';
    const rays = 13;
    for (let i = 0; i < rays; i++) {
      const frac = i / (rays - 1);
      // Natural upturned fan from -112 deg to +112 deg
      const ang = -Math.PI * 0.5 + (frac - 0.5) * Math.PI * 0.92;
      const len = (17 + Math.sin(frac * Math.PI) * 7.5) * s;
      const ex = cx + Math.cos(ang) * len;
      const ey = pappusY + Math.sin(ang) * len;
      const mx = cx + Math.cos(ang) * len * 0.52;
      const my = pappusY + Math.sin(ang) * len * 0.42;

      ctx.strokeStyle = i % 2 === 0
        ? 'rgba(255, 255, 252, 0.92)'
        : 'rgba(248, 245, 236, 0.68)';
      ctx.lineWidth = (i % 2 === 0 ? 1.25 : 0.9) * s;
      ctx.beginPath();
      ctx.moveTo(cx, pappusY);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();

      // Tiny sunlit dew-sparkle tip
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(ex, ey, 0.85 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3) Razor-thin pale straw beak (嘴) connecting parachute crown to seed
    ctx.strokeStyle = 'rgba(232, 224, 198, 0.88)';
    ctx.lineWidth = 1.35 * s;
    ctx.beginPath();
    ctx.moveTo(cx, pappusY + 1 * s);
    ctx.lineTo(cx, cy + 16 * s);
    ctx.stroke();

    // 4) Real teardrop warm-ochre/brown achene seed (痩果) at the bottom tip
    const seedGrad = ctx.createLinearGradient(cx - 3 * s, cy + 14 * s, cx + 3 * s, cy + 28 * s);
    seedGrad.addColorStop(0, '#a88351');
    seedGrad.addColorStop(0.55, '#7c582e');
    seedGrad.addColorStop(1, '#583b1c');
    ctx.fillStyle = seedGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 14.5 * s);
    ctx.quadraticCurveTo(cx + 3.2 * s, cy + 21 * s, cx, cy + 27.5 * s);
    ctx.quadraticCurveTo(cx - 3.2 * s, cy + 21 * s, cx, cy + 14.5 * s);
    ctx.closePath();
    ctx.fill();

    // Subtle tiny highlight on the achene
    ctx.fillStyle = 'rgba(255, 244, 215, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx - 0.8 * s, cy + 19.5 * s, 0.8 * s, 2.5 * s, 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return c;
  }

  // Soft fluffy sunlit spring cloud sprite
  function buildCloudSprite(w = 340, h = 140) {
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d');
    const puffs = [
      { x: w * 0.28, y: h * 0.62, r: 46 },
      { x: w * 0.43, y: h * 0.46, r: 58 },
      { x: w * 0.58, y: h * 0.50, r: 52 },
      { x: w * 0.72, y: h * 0.64, r: 40 },
      { x: w * 0.50, y: h * 0.66, r: 48 },
    ];
    ctx.save();
    ctx.filter = 'blur(8px)';
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const g = ctx.createRadialGradient(p.x - p.r * 0.2, p.y - p.r * 0.25, p.r * 0.1, p.x, p.y, p.r);
      g.addColorStop(0, 'rgba(255, 255, 252, 0.78)');
      g.addColorStop(0.65, 'rgba(246, 250, 255, 0.42)');
      g.addColorStop(1, 'rgba(232, 242, 252, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return c;
  }

  global.MeadowSprites = {
    createAll() {
      return {
        backdrop: buildParkBackdrop(1600, 1020),
        cloud: buildCloudSprite(340, 140),
        seedMid: buildSeedSprite(96, 0, 1.0),
        seedFar: buildSeedSprite(72, 1.1, 0.85),
        seedNear: buildSeedSprite(124, 2.2, 0.92),
      };
    },
  };
})(window);
