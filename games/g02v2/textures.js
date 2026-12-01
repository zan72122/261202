// High-craft procedural pixel-level textures & photorealistic 3D-lit sprites:
// Oak butcher-block kitchen table, seasoned pebbled cast-iron skillet,
// stoneware ceramic bowl, glossy amber corn kernels, and 14 unique craggy real popcorn puffs.

(function () {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // Fast deterministic PRNG for organic textures
  function makeRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // Smooth 2D value noise for wood grain & cast iron micro-pitting
  function hash2(ix, iy) {
    let n = (ix * 374761393 + iy * 668265263) ^ 0x5bf03635;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function noise2(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
  }

  function fbm(x, y) {
    return noise2(x, y) * 0.55 + noise2(x * 2.07, y * 2.07) * 0.30 + noise2(x * 4.13, y * 4.13) * 0.15;
  }

  // 1. Procedural Oak Butcher-Block Kitchen Countertop Texture
  function createWoodTableCanvas(W, H) {
    // Render wood pixels at half-res then draw smoothly for ultra-fast boot & crisp organic grain
    const rw = Math.min(960, Math.max(480, Math.round(W * 0.7)));
    const rh = Math.min(680, Math.max(340, Math.round(H * 0.7)));
    const raw = document.createElement('canvas');
    raw.width = rw;
    raw.height = rh;
    const rctx = raw.getContext('2d');
    const img = rctx.createImageData(rw, rh);
    const data = img.data;

    const plankCount = 7;
    const plankH = rh / plankCount;
    const plankSeeds = [];
    for (let p = 0; p < plankCount + 1; p++) {
      plankSeeds.push({
        tone: (hash2(p, 11) - 0.5) * 18,
        warm: (hash2(p, 29) - 0.5) * 8,
        ox: hash2(p, 47) * 80,
        oy: hash2(p, 73) * 40,
        freq: 0.16 + hash2(p, 91) * 0.08,
      });
    }

    for (let y = 0; y < rh; y++) {
      const pIdx = Math.min(plankCount - 1, Math.floor(y / plankH));
      const p = plankSeeds[pIdx];
      const localY = (y - pIdx * plankH) / plankH;
      // Subtle dark plank seam bevel
      const edgeDist = Math.min(localY, 1 - localY) * plankH;
      const seam = edgeDist < 1.8 ? (edgeDist / 1.8) * 0.25 + 0.75 : 1.0;

      for (let x = 0; x < rw; x++) {
        const nx = x * 0.011 + p.ox;
        const ny = y * 0.055 + p.oy;
        const warp = fbm(nx * 0.7, ny * 0.5) * 7.5;
        const ring = Math.sin((y * p.freq + warp) * 1.15);
        const grain = ring * 0.5 + 0.5;
        const fineFiber = (noise2(x * 0.18, y * 0.85) - 0.5) * 10;
        const pore = noise2(x * 0.55, y * 1.8) < 0.09 ? -11 : 0;

        // Soft warm morning kitchen sunlight streaming from upper-left window
        const u = x / rw;
        const v = y / rh;
        const sun = clamp(1.14 - Math.hypot((u - 0.16) * 0.95, (v - 0.12) * 1.05) * 0.38, 0.78, 1.16);

        let r = (206 + p.tone + p.warm - grain * 24 + fineFiber + pore) * seam * sun;
        let g = (167 + p.tone * 0.85 - grain * 23 + fineFiber * 0.85 + pore * 0.8) * seam * sun;
        let b = (122 + p.tone * 0.65 - grain * 20 + fineFiber * 0.7 + pore * 0.6) * seam * sun;

        const idx = (y * rw + x) * 4;
        data[idx] = clamp(r, 0, 255);
        data[idx + 1] = clamp(g, 0, 255);
        data[idx + 2] = clamp(b, 0, 255);
        data[idx + 3] = 255;
      }
    }
    rctx.putImageData(img, 0, 0);

    // Upscale onto full canvas + add subtle sunlit window light shafts & soft vignette
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    ctx.drawImage(raw, 0, 0, W, H);

    // Subtle diagonal warm sunlight band across kitchen counter
    const sunBand = ctx.createLinearGradient(0, 0, W * 0.85, H * 0.85);
    sunBand.addColorStop(0, 'rgba(255, 248, 224, 0.24)');
    sunBand.addColorStop(0.38, 'rgba(255, 242, 210, 0.08)');
    sunBand.addColorStop(0.75, 'rgba(72, 46, 22, 0.06)');
    sunBand.addColorStop(1, 'rgba(54, 34, 16, 0.18)');
    ctx.fillStyle = sunBand;
    ctx.fillRect(0, 0, W, H);

    // Subtle woven natural linen kitchen cloth tucked cleanly at bottom-left
    ctx.save();
    ctx.translate(W * 0.075, H * 0.86);
    ctx.rotate(-0.12);
    ctx.fillStyle = 'rgba(48, 30, 14, 0.24)';
    ctx.beginPath();
    ctx.roundRect(-84, -52, 174, 114, 9);
    ctx.fill();

    const clothG = ctx.createLinearGradient(-86, -54, 86, 56);
    clothG.addColorStop(0, '#ebe2d2');
    clothG.addColorStop(0.55, '#dfd3be');
    clothG.addColorStop(1, '#c9baa2');
    ctx.fillStyle = clothG;
    ctx.beginPath();
    ctx.roundRect(-86, -54, 172, 112, 8);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-86, -54, 172, 112, 8);
    ctx.clip();
    // Fine realistic woven linen thread crosshatch
    ctx.strokeStyle = 'rgba(128, 108, 86, 0.12)';
    ctx.lineWidth = 1;
    for (let x = -86; x <= 86; x += 4) {
      ctx.beginPath(); ctx.moveTo(x, -56); ctx.lineTo(x, 60); ctx.stroke();
    }
    for (let y = -54; y <= 58; y += 4) {
      ctx.beginPath(); ctx.moveTo(-88, y); ctx.lineTo(88, y); ctx.stroke();
    }
    // Warm terracotta kitchen-cloth accent stripes
    ctx.strokeStyle = 'rgba(164, 102, 80, 0.28)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-88, 22); ctx.lineTo(88, 22); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-88, 31); ctx.lineTo(88, 31); ctx.stroke();
    ctx.restore();
    ctx.restore();

    return out;
  }

  // 1b. Realistic Tabletop Ceramic-Glass Induction Cooktop Base (grounds BOTH skillet & heat dial!)
  function createCooktopCanvas(W, H, pan, dial, unit) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const pad = 26 * unit;
    const left = Math.round(pan.x - pan.radius * 1.12);
    const right = Math.round(dial.x + dial.r * 1.48);
    const top = Math.round(pan.y - pan.radius * 1.12);
    const bottom = Math.round(pan.y + pan.radius * 1.12);
    const cw = right - left;
    const ch = bottom - top;
    const r = Math.round(28 * unit);

    ctx.save();
    // Deep grounded drop shadow onto oak wood counter
    ctx.fillStyle = 'rgba(32, 18, 6, 0.34)';
    ctx.beginPath();
    ctx.roundRect(left + 10 * unit, top + 14 * unit, cw, ch, r);
    ctx.fill();

    // Brushed aluminum/stainless outer trim frame of tabletop cooktop
    const frameG = ctx.createLinearGradient(left, top, right, bottom);
    frameG.addColorStop(0, '#c8cdd2');
    frameG.addColorStop(0.25, '#899098');
    frameG.addColorStop(0.65, '#585e66');
    frameG.addColorStop(1, '#3d4248');
    ctx.fillStyle = frameG;
    ctx.beginPath();
    ctx.roundRect(left, top, cw, ch, r);
    ctx.fill();

    // Recessed matte dark ceramic glass cooktop surface
    const inset = Math.round(7 * unit);
    const glassG = ctx.createLinearGradient(left + inset, top + inset, right - inset, bottom - inset);
    glassG.addColorStop(0, '#363940');
    glassG.addColorStop(0.35, '#25282e');
    glassG.addColorStop(0.8, '#1b1d22');
    glassG.addColorStop(1, '#262930');
    ctx.fillStyle = glassG;
    ctx.beginPath();
    ctx.roundRect(left + inset, top + inset, cw - inset * 2, ch - inset * 2, r - inset * 0.6);
    ctx.fill();

    // Subtle glass specular diagonal reflection from kitchen window
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(left + inset, top + inset, cw - inset * 2, ch - inset * 2, r - inset * 0.6);
    ctx.clip();
    const sheen = ctx.createLinearGradient(left, top, left + cw * 0.65, top + ch * 0.65);
    sheen.addColorStop(0, 'rgba(255, 252, 244, 0.11)');
    sheen.addColorStop(0.45, 'rgba(255, 252, 244, 0.03)');
    sheen.addColorStop(0.55, 'rgba(255, 252, 244, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(left, top, cw, ch);

    // Subtle matte etched ceramic-glass heating zone guide circle beneath skillet
    ctx.strokeStyle = 'rgba(220, 224, 230, 0.14)';
    ctx.lineWidth = Math.max(1.5, 2 * unit);
    ctx.setLineDash([8 * unit, 6 * unit]);
    ctx.beginPath();
    ctx.arc(pan.x, pan.y, pan.radius * 1.045, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Top-left bevel highlight on brushed trim
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5 * unit;
    ctx.beginPath();
    ctx.roundRect(left + 1, top + 1, cw - 2, ch - 2, r);
    ctx.stroke();

    ctx.restore();
    return c;
  }

  // 2. Procedural Seasoned Pebbled Cast-Iron Skillet Texture (with handle, pour ears, metallic bevel)
  function createSkilletCanvas(radius) {
    const padL = Math.round(radius * 0.92); // extra room on left for sturdy cast-iron handle
    const pad = Math.round(radius * 0.24);
    const w = Math.round(radius * 2 + padL + pad);
    const h = Math.round(radius * 2 + pad * 2);
    const cx = padL + radius;
    const cy = pad + radius;

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    // Deep multi-layered ambient + directional cast shadow on oak table
    ctx.save();
    const shG = ctx.createRadialGradient(cx + radius * 0.09, cy + radius * 0.11, radius * 0.65, cx + radius * 0.09, cy + radius * 0.11, radius * 1.18);
    shG.addColorStop(0, 'rgba(34, 20, 8, 0.56)');
    shG.addColorStop(0.75, 'rgba(34, 20, 8, 0.34)');
    shG.addColorStop(1, 'rgba(34, 20, 8, 0)');
    ctx.fillStyle = shG;
    ctx.beginPath();
    ctx.arc(cx + radius * 0.09, cy + radius * 0.11, radius * 1.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Heavy cast-iron handle extending left with realistic bevel, bolster & oval hanging hole
    ctx.save();
    // Handle shadow
    ctx.fillStyle = 'rgba(34, 20, 8, 0.36)';
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.94, cy - radius * 0.14 + 14);
    ctx.lineTo(cx - radius * 1.72, cy - radius * 0.09 + 16);
    ctx.arc(cx - radius * 1.72, cy + 16, radius * 0.105, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(cx - radius * 0.94, cy + radius * 0.14 + 14);
    ctx.closePath();
    ctx.fill();

    // Handle body
    const hG = ctx.createLinearGradient(0, cy - radius * 0.14, 0, cy + radius * 0.15);
    hG.addColorStop(0, '#464a51');
    hG.addColorStop(0.24, '#32353b');
    hG.addColorStop(0.65, '#1e2024');
    hG.addColorStop(1, '#121316');
    ctx.fillStyle = hG;
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.95, cy - radius * 0.14);
    ctx.quadraticCurveTo(cx - radius * 1.16, cy - radius * 0.11, cx - radius * 1.72, cy - radius * 0.095);
    ctx.arc(cx - radius * 1.72, cy, radius * 0.098, -Math.PI / 2, Math.PI / 2, true);
    ctx.quadraticCurveTo(cx - radius * 1.16, cy + radius * 0.11, cx - radius * 0.95, cy + radius * 0.14);
    ctx.closePath();
    ctx.fill();

    // Subtle specular ridge along upper edge of handle
    ctx.strokeStyle = 'rgba(220, 226, 236, 0.24)';
    ctx.lineWidth = Math.max(2, radius * 0.012);
    ctx.beginPath();
    ctx.moveTo(cx - radius * 1.02, cy - radius * 0.09);
    ctx.lineTo(cx - radius * 1.68, cy - radius * 0.06);
    ctx.stroke();

    // Hanging hole cut-out in handle tip
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.ellipse(cx - radius * 1.66, cy, radius * 0.068, radius * 0.036, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Inner bevel of hanging hole
    ctx.strokeStyle = 'rgba(200, 206, 214, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx - radius * 1.66, cy, radius * 0.068, radius * 0.036, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Helper tab handle on right rim (like real Lodge cast-iron skillets!)
    ctx.fillStyle = '#25272c';
    ctx.beginPath();
    ctx.roundRect(cx + radius * 0.95, cy - radius * 0.16, radius * 0.14, radius * 0.32, radius * 0.06);
    ctx.fill();
    ctx.strokeStyle = 'rgba(215, 222, 232, 0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Authentic subtle cast-iron side pour spouts (top & bottom rim ears)
    for (const sgn of [-1, 1]) {
      ctx.fillStyle = '#282b30';
      ctx.beginPath();
      ctx.ellipse(cx, cy + sgn * radius * 0.995, radius * 0.14, radius * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer cast-iron bevelled wall & thick lip
    const rimOuterR = radius * 1.025;
    const rimGrad = ctx.createLinearGradient(cx - rimOuterR, cy - rimOuterR, cx + rimOuterR, cy + rimOuterR);
    rimGrad.addColorStop(0, '#5a6069');
    rimGrad.addColorStop(0.2, '#3a3e45');
    rimGrad.addColorStop(0.55, '#222429');
    rimGrad.addColorStop(0.85, '#17191d');
    rimGrad.addColorStop(1, '#3b4048');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, rimOuterR, 0, Math.PI * 2);
    ctx.fill();

    // Sloped dark inner wall of skillet (gives real physical depth!)
    const innerRimR = radius * 0.945;
    const floorR = radius * 0.865;
    const wallGrad = ctx.createLinearGradient(cx - innerRimR, cy - innerRimR, cx + innerRimR, cy + innerRimR);
    wallGrad.addColorStop(0, '#141619');
    wallGrad.addColorStop(0.45, '#212429');
    wallGrad.addColorStop(0.82, '#3a3f47');
    wallGrad.addColorStop(1, '#4c525c');
    ctx.fillStyle = wallGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, innerRimR, 0, Math.PI * 2);
    ctx.fill();

    // Pixel-level pebbled seasoned cast-iron cooking floor!
    const fSize = Math.round(floorR * 2);
    const floorTex = document.createElement('canvas');
    floorTex.width = fSize;
    floorTex.height = fSize;
    const fctx = floorTex.getContext('2d');
    const fImg = fctx.createImageData(fSize, fSize);
    const fData = fImg.data;
    const half = fSize * 0.5;

    for (let y = 0; y < fSize; y++) {
      const dy = y - half;
      for (let x = 0; x < fSize; x++) {
        const dx = x - half;
        const dist = Math.hypot(dx, dy);
        if (dist > half) continue;

        // Pebbled sand-cast micro-grain + subtle concentric machined lathe sheen
        const pebble = hash2(x, y) * 14 + noise2(x * 0.25, y * 0.25) * 12;
        const lathe = Math.sin(dist * 0.35) * 2.2;
        // Soft directional sheen from upper-left kitchen window
        const nx = dx / half;
        const ny = dy / half;
        const sheen = clamp(1 - Math.hypot(nx + 0.34, ny + 0.34) * 0.72, 0, 1);
        const oilPatina = sheen * sheen * 28;
        // Subtle ambient occlusion near the bottom inner wall crease
        const creaseAO = dist > half * 0.86 ? (1 - (dist - half * 0.86) / (half * 0.14)) * 0.25 + 0.75 : 1.0;

        const base = (24 + pebble + lathe + oilPatina) * creaseAO;
        const idx = (y * fSize + x) * 4;
        fData[idx] = clamp(base * 1.02, 0, 255);
        fData[idx + 1] = clamp(base * 1.01, 0, 255);
        fData[idx + 2] = clamp(base * 1.06, 0, 255);
        fData[idx + 3] = 255;
      }
    }
    fctx.putImageData(fImg, 0, 0);
    ctx.drawImage(floorTex, cx - floorR, cy - floorR);

    // Crisp metallic specular highlight arc along the top-left skillet lip
    ctx.strokeStyle = 'rgba(235, 240, 248, 0.38)';
    ctx.lineWidth = Math.max(2.5, radius * 0.014);
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.985, Math.PI * 0.95, Math.PI * 1.62);
    ctx.stroke();

    // Subtle warm bounce reflection on opposite bottom-right lip
    ctx.strokeStyle = 'rgba(255, 224, 185, 0.16)';
    ctx.lineWidth = Math.max(2, radius * 0.01);
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.985, Math.PI * 0.08, Math.PI * 0.55);
    ctx.stroke();

    return { canvas: c, cx, cy, floorR, innerRimR };
  }

  // 3. Photorealistic Unpopped Corn Kernel Sprites (6 subtle organic shapes & golden-amber hues)
  function createKernelSprites() {
    const sprites = [];
    const size = 48;
    const half = size / 2;

    for (let i = 0; i < 6; i++) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      const rng = makeRng(901 + i * 73);

      const len = 14 + rng() * 2.5;
      const wid = 10.5 + rng() * 1.8;
      const hueShift = (rng() - 0.5) * 14;

      ctx.save();
      ctx.translate(half, half);

      // Teardrop flint-corn silhouette (rounded amber crown on right, tapered germ tip on left)
      const bodyG = ctx.createRadialGradient(len * 0.15, -wid * 0.28, 1.5, 0, 0, len * 1.25);
      bodyG.addColorStop(0, `rgb(${Math.round(255)}, ${Math.round(218 + hueShift)}, 78)`);
      bodyG.addColorStop(0.42, `rgb(${Math.round(238 + hueShift * 0.4)}, ${Math.round(156 + hueShift)}, 24)`);
      bodyG.addColorStop(0.82, `rgb(${Math.round(192 + hueShift * 0.3)}, ${Math.round(98 + hueShift * 0.6)}, 12)`);
      bodyG.addColorStop(1, '#8c3f08');

      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.moveTo(-len * 0.95, 0);
      ctx.bezierCurveTo(-len * 0.55, -wid * 0.92, len * 0.72, -wid * 1.04, len * 0.95, 0);
      ctx.bezierCurveTo(len * 0.72, wid * 1.04, -len * 0.55, wid * 0.92, -len * 0.95, 0);
      ctx.closePath();
      ctx.fill();

      // Pale creamy-ivory germ cap at the pointed base (authentic real corn kernel detail!)
      const tipG = ctx.createRadialGradient(-len * 0.68, -1, 0.5, -len * 0.62, 0, len * 0.48);
      tipG.addColorStop(0, '#fff7dc');
      tipG.addColorStop(0.65, '#edd18b');
      tipG.addColorStop(1, 'rgba(232, 168, 42, 0)');
      ctx.fillStyle = tipG;
      ctx.beginPath();
      ctx.ellipse(-len * 0.62, 0, len * 0.38, wid * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp glossy specular reflection along upper-left shoulder
      ctx.fillStyle = 'rgba(255, 253, 240, 0.82)';
      ctx.beginPath();
      ctx.ellipse(len * 0.18, -wid * 0.38, len * 0.34, wid * 0.16, -0.22, 0, Math.PI * 2);
      ctx.fill();

      // Tiny secondary warm bounce highlight on lower belly
      ctx.fillStyle = 'rgba(255, 212, 108, 0.32)';
      ctx.beginPath();
      ctx.ellipse(len * 0.1, wid * 0.45, len * 0.32, wid * 0.14, 0.18, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      sprites.push(c);
    }
    return sprites;
  }

  // 4. Photorealistic Popped Popcorn Sprites (14 unique craggy organic butterfly & mushroom puffs!)
  function createPopcornSprites() {
    const sprites = [];
    const size = 144;
    const half = size / 2;

    // Pre-generate subtle porous matte starch micro-grain noise tile
    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = size;
    grainCanvas.height = size;
    const gctx = grainCanvas.getContext('2d');
    const gImg = gctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const v = (hash2(i % size, Math.floor(i / size)) - 0.5) * 42;
      gImg.data[i * 4] = v > 0 ? 255 : 158;
      gImg.data[i * 4 + 1] = v > 0 ? 250 : 122;
      gImg.data[i * 4 + 2] = v > 0 ? 235 : 70;
      gImg.data[i * 4 + 3] = Math.abs(v) * 0.9;
    }
    gctx.putImageData(gImg, 0, 0);

    for (let idx = 0; idx < 14; idx++) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      const rng = makeRng(4201 + idx * 197);

      const isButterfly = idx % 3 !== 0; // mix of wing-like butterfly and plump mushroom popcorn
      const lobes = [];

      // Core lobes (warm buttery center)
      const coreCount = 3 + Math.floor(rng() * 2);
      for (let k = 0; k < coreCount; k++) {
        const a = (k / coreCount) * Math.PI * 2 + rng() * 0.7;
        const d = 6 + rng() * 10;
        lobes.push({
          x: half + Math.cos(a) * d,
          y: half + Math.sin(a) * d,
          rx: 16 + rng() * 8,
          ry: 14 + rng() * 8,
          rot: rng() * Math.PI,
          tier: 0, // deep buttery core
        });
      }

      // Outer billowing crisp white puffed starch wings/lobes
      const wingCount = isButterfly ? (5 + Math.floor(rng() * 3)) : (6 + Math.floor(rng() * 2));
      for (let k = 0; k < wingCount; k++) {
        const a = (k / wingCount) * Math.PI * 2 + (rng() - 0.5) * 0.55;
        const reach = isButterfly ? (20 + rng() * 18) : (15 + rng() * 11);
        const rx = isButterfly ? (14 + rng() * 11) : (16 + rng() * 8);
        const ry = rx * (0.72 + rng() * 0.42);
        lobes.push({
          x: half + Math.cos(a) * reach,
          y: half + Math.sin(a) * reach,
          rx,
          ry,
          rot: a + (rng() - 0.5) * 0.6,
          tier: 1,
        });
        // Secondary small craggy sub-puff bud on tip of wing
        if (rng() < 0.75) {
          const sa = a + (rng() - 0.5) * 0.55;
          const sd = reach + rx * 0.52;
          lobes.push({
            x: half + Math.cos(sa) * sd,
            y: half + Math.sin(sa) * sd,
            rx: 8.5 + rng() * 6,
            ry: 7.5 + rng() * 5.5,
            rot: rng() * Math.PI,
            tier: 2,
          });
        }
      }

      // Pass 1: Warm toasted-butter underside occlusion base
      for (const l of lobes) {
        ctx.save();
        ctx.translate(l.x + 2.5, l.y + 3.2);
        ctx.rotate(l.rot);
        ctx.fillStyle = l.tier === 0 ? '#c99342' : '#dcc086';
        ctx.beginPath();
        ctx.ellipse(0, 0, l.rx, l.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Pass 2: Shaded volumetric lobes (3D directional lighting from upper-left!)
      for (const l of lobes) {
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.rot);
        const rMax = Math.max(l.rx, l.ry);
        const lg = ctx.createRadialGradient(-l.rx * 0.34, -l.ry * 0.36, rMax * 0.08, 0, 0, rMax * 1.08);
        if (l.tier === 0) {
          // Warm golden-buttery folded center crevices
          lg.addColorStop(0, '#fff7d8');
          lg.addColorStop(0.5, '#f2cf7c');
          lg.addColorStop(0.86, '#d99e42');
          lg.addColorStop(1, '#b67524');
        } else if (l.tier === 1) {
          // Bright creamy-white sunlit starch lobes
          lg.addColorStop(0, '#ffffff');
          lg.addColorStop(0.55, '#fdf7e7');
          lg.addColorStop(0.85, '#ecd9ad');
          lg.addColorStop(1, '#d3b374');
        } else {
          // Crisp bright sunlit outer puff tips
          lg.addColorStop(0, '#ffffff');
          lg.addColorStop(0.62, '#fef9ee');
          lg.addColorStop(1, '#e6d09c');
        }
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.ellipse(0, 0, l.rx, l.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Pass 3: Tiny crunchy toasted-amber burst corn-hull flakes tucked in center crevice!
      const hullCount = 2 + Math.floor(rng() * 2);
      for (let h = 0; h < hullCount; h++) {
        const ha = rng() * Math.PI * 2;
        const hd = 3 + rng() * 10;
        const hx = half + Math.cos(ha) * hd;
        const hy = half + Math.sin(ha) * hd;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(ha + 0.5);
        const hg = ctx.createLinearGradient(-6, -3, 6, 3);
        hg.addColorStop(0, '#d68224');
        hg.addColorStop(0.55, '#9d4b0e');
        hg.addColorStop(1, '#6f3006');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.quadraticCurveTo(0, -4.5, 6.5, -1);
        ctx.quadraticCurveTo(1, 3.8, -6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Pass 4: Overlay subtle porous matte starch grain strictly inside the popcorn silhouette
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.drawImage(grainCanvas, 0, 0);
      ctx.restore();

      sprites.push(c);
    }
    return sprites;
  }

  // 5. Speckled Cream Stoneware Ceramic Bowl (holds extra glossy amber corn kernels on counter)
  function createCeramicBowlCanvas(radius) {
    const size = Math.round(radius * 2.5);
    const half = size / 2;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    // Grounded soft shadow on oak counter
    const sh = ctx.createRadialGradient(half + radius * 0.14, half + radius * 0.16, radius * 0.4, half + radius * 0.14, half + radius * 0.16, radius * 1.15);
    sh.addColorStop(0, 'rgba(38, 22, 8, 0.46)');
    sh.addColorStop(0.75, 'rgba(38, 22, 8, 0.2)');
    sh.addColorStop(1, 'rgba(38, 22, 8, 0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.arc(half + radius * 0.14, half + radius * 0.16, radius * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Outer stoneware rim
    const outerG = ctx.createLinearGradient(half - radius, half - radius, half + radius, half + radius);
    outerG.addColorStop(0, '#fcf9f2');
    outerG.addColorStop(0.45, '#ebe2d3');
    outerG.addColorStop(1, '#b8aa96');
    ctx.fillStyle = outerG;
    ctx.beginPath();
    ctx.arc(half, half, radius, 0, Math.PI * 2);
    ctx.fill();

    // Concave glazed ceramic interior
    const innerR = radius * 0.85;
    const innerG = ctx.createRadialGradient(half + radius * 0.18, half + radius * 0.18, innerR * 0.1, half, half, innerR);
    innerG.addColorStop(0, '#f5efe4');
    innerG.addColorStop(0.65, '#dfd4c2');
    innerG.addColorStop(1, '#a99a84');
    ctx.fillStyle = innerG;
    ctx.beginPath();
    ctx.arc(half, half, innerR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle organic stoneware mineral speckles
    const rng = makeRng(771);
    for (let i = 0; i < 65; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * radius * 0.94;
      ctx.fillStyle = `rgba(116, 98, 78, ${0.15 + rng() * 0.22})`;
      ctx.beginPath();
      ctx.arc(half + Math.cos(a) * d, half + Math.sin(a) * d, 0.8 + rng() * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp ceramic glaze specular rim highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = Math.max(2, radius * 0.04);
    ctx.beginPath();
    ctx.arc(half, half, radius * 0.93, Math.PI * 0.92, Math.PI * 1.55);
    ctx.stroke();

    return c;
  }

  window.KitchenTextures = {
    createWoodTableCanvas,
    createCooktopCanvas,
    createSkilletCanvas,
    createKernelSprites,
    createPopcornSprites,
    createCeramicBowlCanvas,
  };
})();
