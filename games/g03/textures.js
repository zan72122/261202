window.GardenGame = window.GardenGame || {};

(function (G) {
  'use strict';

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function createCedarWood(ctx, baseHex, darkHex, lightHex, vertical = true) {
    const w = 160;
    const h = 160;
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');

    g.fillStyle = baseHex;
    g.fillRect(0, 0, w, h);

    // Subtle organic wood fibers
    for (let i = 0; i < 90; i++) {
      const pos = (i / 90) * (vertical ? w : h);
      const waveAmp = 1.2 + Math.random() * 2.2;
      const waveFreq = 0.03 + Math.random() * 0.04;
      const phase = Math.random() * Math.PI * 2;
      g.beginPath();
      g.strokeStyle = i % 3 === 0 ? lightHex : darkHex;
      g.globalAlpha = 0.07 + Math.random() * 0.09;
      g.lineWidth = 0.7 + Math.random() * 1.4;
      for (let t = 0; t <= (vertical ? h : w); t += 8) {
        const off = Math.sin(t * waveFreq + phase) * waveAmp;
        if (vertical) {
          if (t === 0) g.moveTo(pos + off, t);
          else g.lineTo(pos + off, t);
        } else {
          if (t === 0) g.moveTo(t, pos + off);
          else g.lineTo(t, pos + off);
        }
      }
      g.stroke();
    }

    // Subtle natural wood knot
    g.globalAlpha = 0.09;
    g.strokeStyle = darkHex;
    const kx = 48 + Math.random() * 64;
    const ky = 48 + Math.random() * 64;
    for (let r = 3; r <= 12; r += 3) {
      g.beginPath();
      g.ellipse(kx, ky, vertical ? r * 0.55 : r * 1.3, vertical ? r * 1.3 : r * 0.55, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;

    return ctx.createPattern(c, 'repeat');
  }

  function createTerracotta(ctx) {
    const w = 128;
    const h = 128;
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');

    g.fillStyle = '#c46c47';
    g.fillRect(0, 0, w, h);

    // Subtle horizontal wheel throwing ridges
    for (let y = 0; y < h; y += 3) {
      g.fillStyle = y % 6 === 0 ? 'rgba(255, 224, 198, 0.06)' : 'rgba(90, 38, 18, 0.06)';
      g.fillRect(0, y, w, 1.5);
    }

    // Mineral speckles (porous unglazed clay feel)
    for (let i = 0; i < 480; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const s = 0.6 + Math.random() * 1.4;
      g.fillStyle = Math.random() < 0.5 ? 'rgba(72, 28, 12, 0.14)' : 'rgba(250, 212, 182, 0.12)';
      g.fillRect(x, y, s, s);
    }

    return ctx.createPattern(c, 'repeat');
  }

  function createGalvanizedMetal(ctx) {
    const w = 128;
    const h = 128;
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');

    g.fillStyle = '#9aa7ae';
    g.fillRect(0, 0, w, h);

    // Zinc crystal spangle facets
    for (let i = 0; i < 95; i++) {
      const cx = Math.random() * w;
      const cy = Math.random() * h;
      const r = 4 + Math.random() * 11;
      g.beginPath();
      const sides = 5 + Math.floor(Math.random() * 3);
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2 + Math.random() * 0.4;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (s === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fillStyle = Math.random() < 0.5
        ? `rgba(235, 244, 248, ${0.06 + Math.random() * 0.09})`
        : `rgba(74, 86, 94, ${0.06 + Math.random() * 0.09})`;
      g.fill();
    }

    return ctx.createPattern(c, 'repeat');
  }

  function createSoilTexture(ctx) {
    const w = 180;
    const h = 180;
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');

    g.fillStyle = '#7e684e';
    g.fillRect(0, 0, w, h);

    for (let i = 0; i < 950; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = 0.6 + Math.random() * 2.2;
      const pick = Math.random();
      if (pick < 0.45) g.fillStyle = 'rgba(65, 48, 32, 0.16)';
      else if (pick < 0.85) g.fillStyle = 'rgba(162, 138, 108, 0.13)';
      else g.fillStyle = 'rgba(205, 190, 165, 0.18)'; // tiny sand/pebble fleck
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }

    return ctx.createPattern(c, 'repeat');
  }

  G.createTextures = function (ctx) {
    return {
      fenceWood: createCedarWood(ctx, '#b89a78', '#6b5139', '#e2caa8', true),
      warmWood: createCedarWood(ctx, '#c79964', '#7a522c', '#ebd0a4', true),
      terracotta: createTerracotta(ctx),
      galvanized: createGalvanizedMetal(ctx),
      soil: createSoilTexture(ctx),
    };
  };
})(window.GardenGame);
