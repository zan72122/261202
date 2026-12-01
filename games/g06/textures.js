(function () {
  'use strict';

  // Deterministic pseudo-random helper for stable woodgrain & textures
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

  function createOffscreen(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // Build rich realistic cedar wood floorboards texture for the engawa
  function buildEngawaWoodTexture(w, h) {
    const c = createOffscreen(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(4217);

    // Base warm sun-aged Japanese cedar (sugi)
    const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0, '#a67647');
    baseGrad.addColorStop(0.18, '#b98552');
    baseGrad.addColorStop(0.55, '#c48f5a');
    baseGrad.addColorStop(1, '#9d6d40');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Horizontal planks with realistic perspective widening toward bottom
    const plankEdges = [0, 36, 78, 126, 180, 240, 308, 384, h];

    for (let p = 0; p < plankEdges.length - 1; p++) {
      const y0 = plankEdges[p];
      const y1 = plankEdges[p + 1];
      const ph = y1 - y0;

      // Subtle per-plank warm hue variation
      const toneShift = (rand() - 0.5) * 18;
      const r = Math.round(184 + toneShift);
      const g = Math.round(132 + toneShift * 0.8);
      const b = Math.round(82 + toneShift * 0.55);

      const pGrad = ctx.createLinearGradient(0, y0, 0, y1);
      pGrad.addColorStop(0, `rgb(${r - 12},${g - 10},${b - 8})`);
      pGrad.addColorStop(0.12, `rgb(${r + 5},${g + 4},${b + 2})`);
      pGrad.addColorStop(0.85, `rgb(${r},${g},${b})`);
      pGrad.addColorStop(1, `rgb(${r - 18},${g - 14},${b - 10})`);
      ctx.fillStyle = pGrad;
      ctx.fillRect(0, y0, w, ph);

      // Fine horizontal annual woodgrain lines
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, y0, w, ph);
      ctx.clip();

      const grainCount = Math.floor(ph * 0.72);
      for (let i = 0; i < grainCount; i++) {
        const gy = y0 + rand() * ph;
        const amp = 1.2 + rand() * 3.8;
        const freq = 0.002 + rand() * 0.005;
        const phase = rand() * Math.PI * 2;
        const dark = rand() > 0.35;
        ctx.strokeStyle = dark
          ? `rgba(88, 52, 22, ${0.06 + rand() * 0.13})`
          : `rgba(242, 206, 158, ${0.05 + rand() * 0.09})`;
        ctx.lineWidth = 0.7 + rand() * 1.4;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 28) {
          const yy = gy + Math.sin(x * freq + phase) * amp;
          if (x === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }

      // Occasional subtle realistic wood knots
      const knots = 1 + Math.floor(rand() * 2);
      for (let k = 0; k < knots; k++) {
        const kx = 80 + rand() * (w - 160);
        const ky = y0 + ph * (0.28 + rand() * 0.44);
        const krx = 12 + rand() * 16;
        const kry = 3.5 + rand() * 4.5;
        for (let ring = 3; ring >= 1; ring--) {
          ctx.beginPath();
          ctx.ellipse(kx, ky, krx * (ring / 3), kry * (ring / 3), 0, 0, Math.PI * 2);
          ctx.fillStyle =
            ring === 1
              ? 'rgba(72, 42, 18, 0.38)'
              : `rgba(98, 58, 25, ${0.12 + (3 - ring) * 0.06})`;
          ctx.fill();
        }
      }

      // Subtle vertical plank butt-joint
      if (rand() > 0.35) {
        const jx = 240 + rand() * (w - 480);
        ctx.strokeStyle = 'rgba(65, 38, 18, 0.42)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(jx, y0);
        ctx.lineTo(jx, y1);
        ctx.stroke();
      }

      ctx.restore();

      // Plank bevel seam line
      ctx.fillStyle = 'rgba(56, 33, 14, 0.52)';
      ctx.fillRect(0, y1 - 1.5, w, 2);
      ctx.fillStyle = 'rgba(255, 224, 178, 0.18)';
      ctx.fillRect(0, y1 + 0.5, w, 1.2);
    }

    // Soft warm satin wood sheen along the center planks
    const sheen = ctx.createLinearGradient(0, 0, w, h * 0.8);
    sheen.addColorStop(0, 'rgba(255, 240, 210, 0.0)');
    sheen.addColorStop(0.42, 'rgba(255, 242, 215, 0.14)');
    sheen.addColorStop(0.68, 'rgba(255, 232, 190, 0.08)');
    sheen.addColorStop(1, 'rgba(80, 48, 22, 0.12)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    return c;
  }

  // Build cozy woven wool blanket texture (oatmeal cream + warm terracotta & mustard plaid)
  function buildWoolBlanketTexture(w, h) {
    const c = createOffscreen(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(9901);

    // Warm oatmeal wool base
    ctx.fillStyle = '#eadbc5';
    ctx.fillRect(0, 0, w, h);

    // Soft woven plaid bands (terracotta, sage-brown, warm mustard)
    const stripesY = [
      { y: 0.14, h: 0.075, color: 'rgba(182, 88, 60, 0.42)' },
      { y: 0.24, h: 0.025, color: 'rgba(198, 146, 62, 0.46)' },
      { y: 0.52, h: 0.085, color: 'rgba(182, 88, 60, 0.38)' },
      { y: 0.63, h: 0.024, color: 'rgba(126, 134, 98, 0.42)' },
      { y: 0.84, h: 0.06, color: 'rgba(182, 88, 60, 0.42)' }
    ];
    stripesY.forEach((s) => {
      ctx.fillStyle = s.color;
      ctx.fillRect(0, s.y * h, w, s.h * h);
    });

    const stripesX = [
      { x: 0.15, w: 0.065, color: 'rgba(182, 88, 60, 0.35)' },
      { x: 0.24, w: 0.022, color: 'rgba(198, 146, 62, 0.42)' },
      { x: 0.54, w: 0.075, color: 'rgba(182, 88, 60, 0.34)' },
      { x: 0.64, w: 0.02, color: 'rgba(126, 134, 98, 0.38)' },
      { x: 0.86, w: 0.055, color: 'rgba(182, 88, 60, 0.36)' }
    ];
    stripesX.forEach((s) => {
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x * w, 0, s.w * w, h);
    });

    // Knitted herringbone / yarn stitch texture
    ctx.lineWidth = 1.25;
    for (let y = 3; y < h; y += 6) {
      for (let x = 2; x < w; x += 8) {
        const bright = ((x + y) % 16 === 0);
        ctx.strokeStyle = bright
          ? 'rgba(255, 250, 240, 0.35)'
          : 'rgba(116, 86, 58, 0.16)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 4, y + 3);
        ctx.lineTo(x + 8, y);
        ctx.stroke();
      }
    }

    // Soft fuzzy wool micro-fibers
    for (let i = 0; i < 650; i++) {
      const fx = rand() * w;
      const fy = rand() * h;
      const ang = rand() * Math.PI * 2;
      const len = 3 + rand() * 5;
      ctx.strokeStyle =
        rand() > 0.5
          ? 'rgba(255, 248, 236, 0.26)'
          : 'rgba(128, 92, 62, 0.14)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Soft stitched edge highlight & fabric drape shading
    const drape = ctx.createLinearGradient(0, 0, w, h);
    drape.addColorStop(0, 'rgba(255, 248, 232, 0.22)');
    drape.addColorStop(0.5, 'rgba(255, 248, 232, 0.0)');
    drape.addColorStop(1, 'rgba(92, 60, 34, 0.22)');
    ctx.fillStyle = drape;
    ctx.fillRect(0, 0, w, h);

    return c;
  }

  // Build authentic Japanese shoji screen with kumiko lattice & warm washi fibers
  function buildShojiTexture(w, h) {
    const c = createOffscreen(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(7711);

    // Warm translucent washi paper backdrop
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#f4ebd7');
    grad.addColorStop(0.5, '#ede1c8');
    grad.addColorStop(1, '#dfd0b2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle indoor shadow silhouette behind washi (hint of quiet room)
    const roomShade = ctx.createRadialGradient(w * 0.25, h * 0.35, 20, w * 0.4, h * 0.5, w * 1.1);
    roomShade.addColorStop(0, 'rgba(255, 246, 224, 0.35)');
    roomShade.addColorStop(1, 'rgba(145, 118, 86, 0.22)');
    ctx.fillStyle = roomShade;
    ctx.fillRect(0, 0, w, h);

    // Washi kozo fibers
    for (let i = 0; i < 420; i++) {
      const fx = rand() * w;
      const fy = rand() * h;
      const len = 6 + rand() * 16;
      const ang = rand() * Math.PI * 2;
      ctx.strokeStyle =
        rand() > 0.5
          ? 'rgba(255, 252, 244, 0.34)'
          : 'rgba(176, 154, 122, 0.14)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Outer cedar frame
    const frame = 20;
    ctx.fillStyle = '#996a3f';
    ctx.fillRect(0, 0, w, frame);
    ctx.fillRect(0, h - frame * 2.2, w, frame * 2.2); // lower kick panel (koshi-ita)
    ctx.fillRect(0, 0, frame, h);
    ctx.fillRect(w - frame, 0, frame, h);

    // Lower wooden panel grain (腰板)
    const koshiY = h - frame * 3.4;
    const koshiGrad = ctx.createLinearGradient(0, koshiY, 0, h);
    koshiGrad.addColorStop(0, '#a87648');
    koshiGrad.addColorStop(1, '#845831');
    ctx.fillStyle = koshiGrad;
    ctx.fillRect(frame, koshiY, w - frame * 2, h - koshiY);
    ctx.strokeStyle = 'rgba(62, 36, 16, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(frame, koshiY, w - frame * 2, h - koshiY - 1);

    // Fine kumiko cedar grid
    const cols = 4;
    const rows = 5;
    const innerW = w - frame * 2;
    const innerH = koshiY - frame;
    ctx.fillStyle = '#a47549';
    for (let i = 1; i < cols; i++) {
      const x = frame + (innerW / cols) * i - 3;
      ctx.fillRect(x, frame, 6, innerH);
      ctx.fillStyle = 'rgba(65, 38, 16, 0.25)';
      ctx.fillRect(x + 6, frame, 2, innerH);
      ctx.fillStyle = '#a47549';
    }
    for (let j = 1; j < rows; j++) {
      const y = frame + (innerH / rows) * j - 3;
      ctx.fillRect(frame, y, innerW, 6);
      ctx.fillStyle = 'rgba(65, 38, 16, 0.22)';
      ctx.fillRect(frame, y + 6, innerW, 2);
      ctx.fillStyle = '#a47549';
    }

    // Recessed metal/wood pull handle (hikite)
    ctx.fillStyle = '#5c3c22';
    ctx.beginPath();
    ctx.roundRect(w - frame - 26, koshiY - 86, 16, 44, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 212, 170, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    return c;
  }

  // Draw a realistic 5-lobed Japanese maple leaf (momiji) centered at 0,0
  function drawMapleLeaf(ctx, size, colorMain, colorEdge, veinColor) {
    ctx.save();
    const s = size;

    // Stem
    ctx.strokeStyle = veinColor || 'rgba(90, 36, 16, 0.7)';
    ctx.lineWidth = Math.max(1, s * 0.08);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.quadraticCurveTo(s * 0.08, s * 0.72, -s * 0.05, s * 1.02);
    ctx.stroke();

    // 5 palmate pointed lobes
    const lobes = [
      { ang: -Math.PI * 0.5, len: 1.0, spread: 0.22 },
      { ang: -Math.PI * 0.2, len: 0.88, spread: 0.2 },
      { ang: -Math.PI * 0.8, len: 0.88, spread: 0.2 },
      { ang: Math.PI * 0.08, len: 0.62, spread: 0.18 },
      { ang: -Math.PI * 1.08, len: 0.62, spread: 0.18 }
    ];

    const grad = ctx.createRadialGradient(0, 0, s * 0.05, 0, -s * 0.1, s * 1.05);
    grad.addColorStop(0, colorMain);
    grad.addColorStop(1, colorEdge || colorMain);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.38);

    // Draw symmetric palmate contour going clockwise from left lower lobe
    const ordered = [lobes[4], lobes[2], lobes[0], lobes[1], lobes[3]];
    for (let i = 0; i < ordered.length; i++) {
      const l = ordered[i];
      const tipX = Math.cos(l.ang) * s * l.len;
      const tipY = Math.sin(l.ang) * s * l.len + s * 0.18;
      const leftX = Math.cos(l.ang - l.spread) * s * l.len * 0.58;
      const leftY = Math.sin(l.ang - l.spread) * s * l.len * 0.58 + s * 0.2;
      const rightX = Math.cos(l.ang + l.spread) * s * l.len * 0.58;
      const rightY = Math.sin(l.ang + l.spread) * s * l.len * 0.58 + s * 0.2;

      ctx.quadraticCurveTo(leftX, leftY, tipX, tipY);
      ctx.quadraticCurveTo(rightX, rightY, Math.cos(l.ang + 0.36) * s * 0.24, Math.sin(l.ang + 0.36) * s * 0.24 + s * 0.24);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle papery dry-leaf edge highlight
    ctx.strokeStyle = 'rgba(255, 228, 175, 0.25)';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // Delicate veins
    ctx.strokeStyle = veinColor || 'rgba(92, 34, 14, 0.35)';
    ctx.lineWidth = Math.max(0.6, s * 0.045);
    for (let i = 0; i < ordered.length; i++) {
      const l = ordered[i];
      ctx.beginPath();
      ctx.moveTo(0, s * 0.24);
      ctx.lineTo(Math.cos(l.ang) * s * l.len * 0.72, Math.sin(l.ang) * s * l.len * 0.72 + s * 0.18);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Draw a realistic dandelion seed with silky white pappus umbrella
  function drawDandelionSeed(ctx, size, glint) {
    ctx.save();
    const s = size;

    // Seed achene at bottom
    ctx.fillStyle = '#7d5f3d';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.65, s * 0.11, s * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fine beak stalk
    ctx.strokeStyle = 'rgba(225, 214, 192, 0.85)';
    ctx.lineWidth = Math.max(0.8, s * 0.055);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.45);
    ctx.lineTo(0, -s * 0.2);
    ctx.stroke();

    // Silky pappus filaments radiating upward like a tiny umbrella
    const filaments = 13;
    for (let i = 0; i < filaments; i++) {
      const t = i / (filaments - 1) - 0.5; // -0.5 to 0.5
      const ang = -Math.PI * 0.5 + t * 2.15;
      const len = s * (0.76 - Math.abs(t) * 0.25);
      const ex = Math.cos(ang) * len;
      const ey = -s * 0.2 + Math.sin(ang) * len;
      ctx.strokeStyle = glint
        ? 'rgba(255, 253, 245, 0.92)'
        : 'rgba(248, 245, 236, 0.78)';
      ctx.lineWidth = Math.max(0.65, s * 0.04);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.2);
      ctx.quadraticCurveTo(ex * 0.55, -s * 0.2 + Math.sin(ang) * len * 0.35, ex, ey);
      ctx.stroke();
    }

    // Soft backlit glow on the fluff crown
    const glow = ctx.createRadialGradient(0, -s * 0.5, 1, 0, -s * 0.5, s * 0.75);
    glow.addColorStop(0, 'rgba(255, 252, 240, 0.42)');
    glow.addColorStop(1, 'rgba(255, 252, 240, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -s * 0.5, s * 0.75, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Draw torn origami / thin tissue paper scrap with realistic irregular vertices & crease
  function drawPaperScrap(ctx, vertices, color, creaseAlpha) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < vertices.length; i++) {
      const v = vertices[i];
      if (i === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle paper fiber torn rim
    ctx.strokeStyle = 'rgba(255, 252, 245, 0.48)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Subtle origami fold shading
    if (vertices.length >= 4) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.14 + (creaseAlpha || 0) * 0.16})`;
      ctx.beginPath();
      ctx.moveTo(vertices[0].x, vertices[0].y);
      ctx.lineTo(vertices[1].x, vertices[1].y);
      ctx.lineTo(vertices[2].x, vertices[2].y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  window.EngawaGame = window.EngawaGame || {};
  window.EngawaGame.Textures = {
    mulberry32,
    buildEngawaWoodTexture,
    buildWoolBlanketTexture,
    buildShojiTexture,
    drawMapleLeaf,
    drawDandelionSeed,
    drawPaperScrap
  };
})();
