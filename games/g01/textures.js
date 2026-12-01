// Procedural real-world kitchen surface textures (cached on offscreen canvases)
(function (global) {
  'use strict';

  function createCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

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

  function buildTileTexture() {
    // Seamless 4x4 glazed cream subway tiles
    const tileW = 148;
    const tileH = 74;
    const cols = 4;
    const rows = 4;
    const w = tileW * cols;
    const h = tileH * rows;
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(104729);

    // Warm cement grout base
    ctx.fillStyle = '#d3c8b9';
    ctx.fillRect(0, 0, w, h);

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (tileW * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * tileW + offset;
        const y = r * tileH;
        const gap = 3.2;

        // Slight natural glaze variation per tile
        const warmShift = (rand() - 0.5) * 9;
        const l = Math.round(244 + warmShift);
        const g1 = Math.round(238 + warmShift * 0.9);
        const b1 = Math.round(228 + warmShift * 0.7);

        const grad = ctx.createLinearGradient(x, y, x + tileW, y + tileH);
        grad.addColorStop(0, `rgb(${Math.min(255, l + 4)},${Math.min(255, g1 + 4)},${Math.min(255, b1 + 3)})`);
        grad.addColorStop(0.5, `rgb(${l},${g1},${b1})`);
        grad.addColorStop(1, `rgb(${Math.max(0, l - 10)},${Math.max(0, g1 - 10)},${Math.max(0, b1 - 11)})`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x + gap * 0.5, y + gap * 0.5, tileW - gap, tileH - gap, 3.5);
        ctx.fill();

        // Top-left ceramic glaze specular bevel
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x + gap + 3, y + tileH - gap - 2);
        ctx.lineTo(x + gap + 3, y + gap + 2);
        ctx.lineTo(x + tileW - gap - 3, y + gap + 2);
        ctx.stroke();

        // Bottom-right subtle glaze shadow
        ctx.strokeStyle = 'rgba(135,118,96,0.22)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + tileW - gap - 2, y + gap + 4);
        ctx.lineTo(x + tileW - gap - 2, y + tileH - gap - 2);
        ctx.lineTo(x + gap + 4, y + tileH - gap - 2);
        ctx.stroke();
      }
    }

    return c;
  }

  function buildBrushedSteelTexture() {
    const w = 512;
    const h = 256;
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(8831);

    const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0, '#c8c6c2');
    baseGrad.addColorStop(0.5, '#d7d5d1');
    baseGrad.addColorStop(1, '#b8b5b0');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Fine horizontal brushed hairline scratches
    for (let i = 0; i < 1600; i++) {
      const y = rand() * h;
      const x = rand() * w;
      const len = 40 + rand() * 240;
      const bright = rand() > 0.5;
      ctx.strokeStyle = bright
        ? `rgba(255,255,255,${0.04 + rand() * 0.08})`
        : `rgba(70,68,64,${0.03 + rand() * 0.07})`;
      ctx.lineWidth = 0.6 + rand() * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + (rand() - 0.5) * 0.7);
      ctx.stroke();
    }

    return c;
  }

  function buildWoodTexture() {
    // Warm hinoki cutting board grain
    const w = 360;
    const h = 240;
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(4219);

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#e3c396');
    grad.addColorStop(0.5, '#d8b27f');
    grad.addColorStop(1, '#c99f6b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Soft organic grain lines
    for (let y = 0; y < h; y += 2.2) {
      const alpha = 0.04 + rand() * 0.1;
      ctx.strokeStyle = rand() > 0.35
        ? `rgba(138, 92, 46, ${alpha})`
        : `rgba(255, 238, 206, ${alpha * 0.75})`;
      ctx.lineWidth = 0.8 + rand() * 1.6;
      ctx.beginPath();
      const waveAmp = 1.5 + rand() * 3.5;
      const waveFreq = 0.012 + rand() * 0.015;
      const phase = rand() * Math.PI * 2;
      for (let x = 0; x <= w; x += 12) {
        const wy = y + Math.sin(x * waveFreq + phase) * waveAmp;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    return c;
  }

  function buildCeramicPorousTexture() {
    // Porous ceramic diffuser plate under the wire grill
    const w = 256;
    const h = 256;
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(99371);

    ctx.fillStyle = '#ddd7cc';
    ctx.fillRect(0, 0, w, h);

    // Tiny ceramic pores and mineral flecks
    for (let i = 0; i < 1800; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 0.6 + rand() * 1.9;
      ctx.fillStyle = rand() > 0.45
        ? `rgba(110, 98, 86, ${0.08 + rand() * 0.14})`
        : `rgba(255, 252, 245, ${0.12 + rand() * 0.16})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    return c;
  }

  function buildMochiStarchTexture() {
    // Subtle powdery rice-starch matte grain for the mochi
    const w = 256;
    const h = 256;
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d');
    const rand = mulberry32(55109);

    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 0.5 + rand() * 1.6;
      ctx.fillStyle = rand() > 0.5
        ? `rgba(255,255,255,${0.09 + rand() * 0.14})`
        : `rgba(195,182,160,${0.05 + rand() * 0.08})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  global.KitchenTextures = {
    createAll() {
      return {
        tiles: buildTileTexture(),
        steel: buildBrushedSteelTexture(),
        wood: buildWoodTexture(),
        ceramic: buildCeramicPorousTexture(),
        starch: buildMochiStarchTexture(),
      };
    },
  };
})(window);
