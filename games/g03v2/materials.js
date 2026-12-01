window.SkilletGame = window.SkilletGame || {};

(function (S) {
  'use strict';

  /**
   * Generates a real per-pixel pebbled cast-iron surface texture.
   */
  function createCastIronPattern(ctx) {
    const sz = 160;
    const c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    const g = c.getContext('2d');
    const img = g.createImageData(sz, sz);
    const d = img.data;

    // Fine cast-iron sand-casting micro-pebble grain
    for (let i = 0; i < sz * sz; i++) {
      const n = (Math.random() - 0.5) * 18 + (Math.random() < 0.08 ? 12 : 0);
      const base = 36 + n;
      const idx = i * 4;
      d[idx] = Math.max(18, Math.min(68, base + 2));
      d[idx + 1] = Math.max(18, Math.min(66, base + 1));
      d[idx + 2] = Math.max(18, Math.min(66, base));
      d[idx + 3] = 255;
    }
    g.putImageData(img, 0, 0);

    // Subtle dark seasoned patina swirls
    g.globalAlpha = 0.08;
    for (let i = 0; i < 12; i++) {
      const x = Math.random() * sz;
      const y = Math.random() * sz;
      const r = 16 + Math.random() * 28;
      const gr = g.createRadialGradient(x, y, 2, x, y, r);
      gr.addColorStop(0, i % 2 === 0 ? '#665b50' : '#121010');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;

    return ctx.createPattern(c, 'repeat');
  }

  /**
   * Builds the full high-DPI static kitchen stove countertop & cast-iron skillet layer
   * (minus dynamic shake offset, which applies to the skillet layer separately!).
   */
  function buildCountertopCanvas(W, H, dpr, cx, cy, panR, scale) {
    const c = document.createElement('canvas');
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Warm glazed Japanese kitchen countertop tiles
    g.fillStyle = '#e8e1d5';
    g.fillRect(0, 0, W, H);

    const tile = Math.round(86 * scale);
    for (let ty = -tile; ty < H + tile; ty += tile) {
      for (let tx = -tile; tx < W + tile; tx += tile) {
        const hash = Math.sin(tx * 0.13 + ty * 0.29) * 0.5 + 0.5;
        const v = Math.round(234 + (hash - 0.5) * 8);
        g.fillStyle = `rgb(${v}, ${v - 6}, ${v - 16})`;
        g.fillRect(tx + 1.5, ty + 1.5, tile - 3, tile - 3);

        // Subtle top-left ceramic bevel sheen
        g.fillStyle = 'rgba(255, 253, 248, 0.32)';
        g.fillRect(tx + 2, ty + 2, tile - 4, 2);
        g.fillRect(tx + 2, ty + 2, 2, tile - 4);
      }
    }

    // Subtle kitchen tile grout lines
    g.strokeStyle = 'rgba(150, 140, 126, 0.42)';
    g.lineWidth = 2.2;
    for (let tx = 0; tx < W; tx += tile) {
      g.beginPath();
      g.moveTo(tx, 0);
      g.lineTo(tx, H);
      g.stroke();
    }
    for (let ty = 0; ty < H; ty += tile) {
      g.beginPath();
      g.moveTo(0, ty);
      g.lineTo(W, ty);
      g.stroke();
    }

    // Natural kitchen window daylight gradient (warm bright top-left -> cozy shadow bottom-right)
    const light = g.createLinearGradient(0, 0, W, H);
    light.addColorStop(0, 'rgba(255, 252, 240, 0.34)');
    light.addColorStop(0.5, 'rgba(255, 250, 236, 0.04)');
    light.addColorStop(1, 'rgba(72, 58, 44, 0.22)');
    g.fillStyle = light;
    g.fillRect(0, 0, W, H);

    // 2. Brushed stainless-steel built-in stove top plate around the burner
    const plateW = panR * 2.55;
    const plateH = panR * 2.3;
    const plateX = cx - plateW * 0.5;
    const plateY = cy - plateH * 0.5;

    g.save();
    // Recessed counter shadow under stove glass/metal frame
    g.shadowColor = 'rgba(42, 34, 26, 0.28)';
    g.shadowBlur = 22 * scale;
    g.shadowOffsetX = 4 * scale;
    g.shadowOffsetY = 8 * scale;
    g.fillStyle = '#c8c4bc';
    g.beginPath();
    g.roundRect(plateX, plateY, plateW, plateH, 28 * scale);
    g.fill();
    g.restore();

    // Brushed steel plate gradient
    const steelGrad = g.createLinearGradient(plateX, plateY, plateX + plateW, plateY + plateH);
    steelGrad.addColorStop(0, '#dad7d0');
    steelGrad.addColorStop(0.45, '#c4c0b8');
    steelGrad.addColorStop(1, '#a9a59c');
    g.fillStyle = steelGrad;
    g.beginPath();
    g.roundRect(plateX, plateY, plateW, plateH, 28 * scale);
    g.fill();

    g.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    g.lineWidth = 2 * scale;
    g.stroke();

    // Subtle fine brushed steel horizontal grain lines
    g.save();
    g.beginPath();
    g.roundRect(plateX, plateY, plateW, plateH, 28 * scale);
    g.clip();
    g.strokeStyle = 'rgba(255,255,255,0.08)';
    g.lineWidth = 1;
    for (let y = plateY; y < plateY + plateH; y += 3) {
      g.beginPath();
      g.moveTo(plateX, y);
      g.lineTo(plateX + plateW, y);
      g.stroke();
    }
    g.restore();

    // Recessed circular stove burner ring & matte cast-iron trivet arms (五徳)
    g.beginPath();
    g.arc(cx, cy, panR * 1.12, 0, Math.PI * 2);
    const wellGrad = g.createRadialGradient(cx, cy, panR * 0.7, cx, cy, panR * 1.14);
    wellGrad.addColorStop(0, '#1f1d1c');
    wellGrad.addColorStop(0.86, '#383533');
    wellGrad.addColorStop(1, '#8c8880');
    g.fillStyle = wellGrad;
    g.fill();

    // 6 heavy matte black cast-iron stove grate prongs peeking out under the skillet
    g.save();
    g.translate(cx, cy);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      g.save();
      g.rotate(a);
      g.fillStyle = '#2b2928';
      g.beginPath();
      g.roundRect(panR * 0.92, -10 * scale, panR * 0.30, 20 * scale, 5 * scale);
      g.fill();
      g.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      g.lineWidth = 1.4 * scale;
      g.stroke();
      g.restore();
    }
    g.restore();

    // Subtle wooden kitchen spoon resting neatly on the right countertop (props real kitchen context!)
    drawCounterWoodenSpoon(g, cx + panR * 1.24, cy + panR * 0.12, scale);

    return c;
  }

  function drawCounterWoodenSpoon(g, x, y, scale) {
    g.save();
    g.translate(x, y);
    g.rotate(0.14);
    g.scale(scale, scale);

    // Soft countertop shadow
    g.save();
    g.translate(6, 9);
    g.fillStyle = 'rgba(42, 32, 22, 0.2)';
    g.beginPath();
    g.ellipse(0, -105, 26, 40, 0, 0, Math.PI * 2);
    g.roundRect(-7, -70, 14, 210, 6);
    g.fill();
    g.restore();

    // Beechwood spoon handle
    const woodGrad = g.createLinearGradient(-16, 0, 18, 0);
    woodGrad.addColorStop(0, '#dfc092');
    woodGrad.addColorStop(0.55, '#cca672');
    woodGrad.addColorStop(1, '#a98252');
    g.fillStyle = woodGrad;
    g.beginPath();
    g.roundRect(-6.5, -72, 13, 212, 6);
    g.fill();

    // Concave wooden spoon bowl
    g.beginPath();
    g.ellipse(0, -105, 26, 40, 0, 0, Math.PI * 2);
    g.fill();
    const bowlShade = g.createRadialGradient(-6, -112, 4, 2, -102, 32);
    bowlShade.addColorStop(0, 'rgba(130, 88, 44, 0.32)');
    bowlShade.addColorStop(0.75, 'rgba(130, 88, 44, 0.08)');
    bowlShade.addColorStop(1, 'rgba(255, 240, 210, 0.25)');
    g.fillStyle = bowlShade;
    g.fill();

    g.restore();
  }

  /**
   * Pre-renders the seasoned cast-iron skillet (including left handle + dual pour spouts)
   * onto its own canvas so the entire pan can physically jolt/shake when tapped!
   */
  function buildSkilletCanvas(W, H, dpr, cx, cy, panR, scale, ironPattern) {
    const c = document.createElement('canvas');
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const outerR = panR * 1.075;

    // 1. Deep drop shadow cast by the heavy skillet onto the stove
    g.save();
    g.fillStyle = 'rgba(16, 12, 10, 0.45)';
    g.beginPath();
    g.arc(cx + 12 * scale, cy + 16 * scale, outerR * 1.02, 0, Math.PI * 2);
    g.fill();
    // Handle shadow
    g.beginPath();
    g.roundRect(cx - outerR - 235 * scale, cy - 22 * scale + 15 * scale, 250 * scale, 48 * scale, 22 * scale);
    g.fill();
    g.restore();

    // 2. Heavy cast-iron handle extending to the left (tappable to toss/shake the pan!)
    g.save();
    const hx = cx - outerR - 232 * scale;
    const hy = cy - 24 * scale;
    const hw = 250 * scale;
    const hh = 48 * scale;

    g.beginPath();
    g.moveTo(cx - outerR + 12 * scale, cy - 30 * scale);
    g.quadraticCurveTo(cx - outerR - 44 * scale, cy - 22 * scale, hx + 24 * scale, hy);
    g.arc(hx + 24 * scale, cy, hh * 0.5, -Math.PI * 0.5, Math.PI * 0.5, true);
    g.quadraticCurveTo(cx - outerR - 44 * scale, cy + 22 * scale, cx - outerR + 12 * scale, cy + 30 * scale);
    g.closePath();
    g.fillStyle = ironPattern;
    g.fill();

    // 3D cylindrical handle shading
    const hShade = g.createLinearGradient(0, hy, 0, hy + hh);
    hShade.addColorStop(0, 'rgba(255, 250, 244, 0.22)');
    hShade.addColorStop(0.28, 'rgba(255, 250, 244, 0.06)');
    hShade.addColorStop(0.75, 'rgba(0, 0, 0, 0.25)');
    hShade.addColorStop(1, 'rgba(0, 0, 0, 0.52)');
    g.fillStyle = hShade;
    g.fill();

    // Teardrop hanging hole punched cleanly through handle end
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.ellipse(hx + 34 * scale, cy, 18 * scale, 9.5 * scale, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Metallic bevel rim around hanging hole
    g.strokeStyle = 'rgba(255, 250, 242, 0.24)';
    g.lineWidth = 1.6 * scale;
    g.beginPath();
    g.ellipse(hx + 34 * scale, cy, 18 * scale, 9.5 * scale, 0, 0, Math.PI * 2);
    g.stroke();

    // Cast-iron helper loop handle on right side
    g.beginPath();
    g.arc(cx + outerR + 8 * scale, cy, 34 * scale, -Math.PI * 0.45, Math.PI * 0.45);
    g.strokeStyle = '#2d2b2a';
    g.lineWidth = 16 * scale;
    g.lineCap = 'round';
    g.stroke();
    g.strokeStyle = 'rgba(255, 250, 240, 0.16)';
    g.lineWidth = 4 * scale;
    g.stroke();
    g.restore();

    // 3. Dual side pouring spouts (top & bottom — authentic cast-iron skillet silhouette!)
    [-1, 1].forEach((dir) => {
      g.save();
      g.translate(cx, cy + dir * outerR);
      g.beginPath();
      g.moveTo(-34 * scale, -dir * 8 * scale);
      g.quadraticCurveTo(0, dir * 20 * scale, 34 * scale, -dir * 8 * scale);
      g.closePath();
      g.fillStyle = ironPattern;
      g.fill();
      g.strokeStyle = 'rgba(255, 250, 242, 0.2)';
      g.lineWidth = 2 * scale;
      g.stroke();
      g.restore();
    });

    // 4. Thick cast-iron outer wall & machined metallic top rim
    g.beginPath();
    g.arc(cx, cy, outerR, 0, Math.PI * 2);
    g.fillStyle = ironPattern;
    g.fill();

    // Directional rim highlight (overhead morning kitchen window catching beveled iron lip!)
    const rimGrad = g.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
    rimGrad.addColorStop(0, 'rgba(255, 252, 245, 0.34)');
    rimGrad.addColorStop(0.28, 'rgba(220, 215, 208, 0.12)');
    rimGrad.addColorStop(0.65, 'rgba(12, 10, 10, 0.25)');
    rimGrad.addColorStop(1, 'rgba(180, 175, 168, 0.18)');
    g.fillStyle = rimGrad;
    g.fill();

    // 5. Deep sloped inner skillet wall
    const slopeGrad = g.createLinearGradient(cx - panR, cy - panR, cx + panR, cy + panR);
    slopeGrad.addColorStop(0, '#141312');
    slopeGrad.addColorStop(0.42, '#22201f');
    slopeGrad.addColorStop(0.76, '#363331');
    slopeGrad.addColorStop(1, '#4a4542');
    g.beginPath();
    g.arc(cx, cy, panR * 1.015, 0, Math.PI * 2);
    g.fillStyle = slopeGrad;
    g.fill();

    // 6. Flat seasoned cast-iron cooking floor
    g.save();
    g.beginPath();
    g.arc(cx, cy, panR * 0.945, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = ironPattern;
    g.fillRect(cx - panR, cy - panR, panR * 2, panR * 2);

    // Subtle seasoned oil-sheen radial lighting on the cooking floor
    const floorSheen = g.createRadialGradient(
      cx - panR * 0.28,
      cy - panR * 0.26,
      panR * 0.05,
      cx,
      cy,
      panR * 0.96
    );
    floorSheen.addColorStop(0, 'rgba(255, 245, 226, 0.10)');
    floorSheen.addColorStop(0.55, 'rgba(40, 34, 28, 0.04)');
    floorSheen.addColorStop(0.88, 'rgba(10, 8, 8, 0.28)');
    floorSheen.addColorStop(1, 'rgba(5, 4, 4, 0.56)');
    g.fillStyle = floorSheen;
    g.fillRect(cx - panR, cy - panR, panR * 2, panR * 2);

    // Very subtle fine machined concentric turning rings (like real vintage cast iron)
    g.strokeStyle = 'rgba(255, 248, 236, 0.025)';
    g.lineWidth = 1;
    for (let r = 24 * scale; r < panR * 0.92; r += 11 * scale) {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();

    // Crisp specular edge highlight on the beveled iron lip
    g.beginPath();
    g.arc(cx, cy, outerR - 3 * scale, Math.PI * 0.85, Math.PI * 1.68);
    g.strokeStyle = 'rgba(255, 250, 240, 0.28)';
    g.lineWidth = 2.6 * scale;
    g.lineCap = 'round';
    g.stroke();

    return c;
  }

  /**
   * Builds 5 realistic high-DPI sprites of hard glossy dried popcorn kernels.
   */
  function buildKernelSprites() {
    const sprites = [];
    const tones = [
      { hi: '#ffd45e', mid: '#e89624', dark: '#9e4d0c' },
      { hi: '#ffcb4d', mid: '#df851a', dark: '#8f4109' },
      { hi: '#ffe078', mid: '#eda32e', dark: '#a85912' },
      { hi: '#ffc645', mid: '#d87b16', dark: '#853807' },
      { hi: '#ffd866', mid: '#e49020', dark: '#96470c' },
    ];

    const sz = 64;
    for (let i = 0; i < tones.length; i++) {
      const t = tones[i];
      const c = document.createElement('canvas');
      c.width = sz;
      c.height = sz;
      const g = c.getContext('2d');
      g.translate(sz * 0.5, sz * 0.5);

      const rx = 18 + (i % 2) * 1.5;
      const ry = 13.5 + ((i + 1) % 2) * 1.2;

      // Authentic rounded-teardrop corn kernel silhouette (tapered base on left, plump crown on right)
      g.beginPath();
      g.moveTo(-rx, 0);
      g.bezierCurveTo(-rx * 0.9, -ry * 0.95, rx * 0.45, -ry * 1.12, rx, -ry * 0.35);
      g.bezierCurveTo(rx * 1.15, 0, rx * 1.15, 0, rx, ry * 0.35);
      g.bezierCurveTo(rx * 0.45, ry * 1.12, -rx * 0.9, ry * 0.95, -rx, 0);
      g.closePath();

      const grad = g.createRadialGradient(-rx * 0.15, -ry * 0.32, 2, 2, 2, rx * 1.35);
      grad.addColorStop(0, t.hi);
      grad.addColorStop(0.55, t.mid);
      grad.addColorStop(1, t.dark);
      g.fillStyle = grad;
      g.fill();

      // Pale creamy-ivory germ tip at the narrow kernel base (signature real corn detail!)
      g.beginPath();
      g.ellipse(-rx * 0.72, 0, rx * 0.32, ry * 0.44, 0, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255, 246, 214, 0.82)';
      g.fill();

      // Crisp glossy hard-shell specular highlight
      g.beginPath();
      g.ellipse(rx * 0.14, -ry * 0.44, rx * 0.42, ry * 0.2, -0.18, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255, 255, 245, 0.62)';
      g.fill();

      // Subtle rim definition
      g.strokeStyle = 'rgba(84, 34, 4, 0.45)';
      g.lineWidth = 1.2;
      g.stroke();

      sprites.push(c);
    }
    return sprites;
  }

  /**
   * Builds 8 distinct realistic 3D-shaded organic "butterfly" popped popcorn sprites!
   * Unified bumpy starch cloud silhouette (zero interior circle outlines!) with
   * creamy sunlit puffy crowns, warm golden buttered crevices, and toasted hull speck.
   */
  function buildPopcornSprites() {
    const sprites = [];
    const sz = 144;

    let seed = 7331;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }

    for (let k = 0; k < 8; k++) {
      const c = document.createElement('canvas');
      c.width = sz;
      c.height = sz;
      const g = c.getContext('2d');
      g.translate(sz * 0.5, sz * 0.5);

      // Build asymmetric natural "butterfly" popcorn shape: 3–4 main chunky wings + 4–5 small crunchy nubs
      const lobes = [];
      const wingCount = 3 + (k % 2);
      for (let i = 0; i < wingCount; i++) {
        const a = (i / wingCount) * Math.PI * 2 + (rand() - 0.5) * 0.65;
        const dist = 16 + rand() * 14;
        const rad = 18 + rand() * 11;
        lobes.push({ x: Math.cos(a) * dist, y: Math.sin(a) * dist, r: rad, wing: true });
        // Sub-bump on the wing tip for authentic craggy exploded-starch silhouette
        const sa = a + (rand() - 0.5) * 0.7;
        lobes.push({
          x: Math.cos(a) * dist + Math.cos(sa) * rad * 0.62,
          y: Math.sin(a) * dist + Math.sin(sa) * rad * 0.62,
          r: rad * (0.48 + rand() * 0.22),
          wing: false,
        });
      }
      // Dense golden-creamy center core
      lobes.push({ x: (rand() - 0.5) * 6, y: (rand() - 0.5) * 6, r: 19 + rand() * 5, core: true });

      // 1. Unified outer soft shadow/crust rim (drawn underneath all lobes -> zero interior lines!)
      g.fillStyle = '#c89b4b';
      for (let i = 0; i < lobes.length; i++) {
        const l = lobes[i];
        g.beginPath();
        g.arc(l.x + 1.5, l.y + 2.2, l.r + 1.8, 0, Math.PI * 2);
        g.fill();
      }

      // 2. Unified warm cream-yellow base fill merging all lobes seamlessly
      g.fillStyle = '#f2dfa8';
      for (let i = 0; i < lobes.length; i++) {
        const l = lobes[i];
        g.beginPath();
        g.arc(l.x, l.y, l.r, 0, Math.PI * 2);
        g.fill();
      }

      // 3. Soft 3D spherical lighting on each puffy starch bump (blended smoothly, no hard lines!)
      for (let i = 0; i < lobes.length; i++) {
        const l = lobes[i];
        const grad = g.createRadialGradient(
          l.x - l.r * 0.34,
          l.y - l.r * 0.34,
          l.r * 0.08,
          l.x + l.r * 0.14,
          l.y + l.r * 0.18,
          l.r * 1.08
        );
        grad.addColorStop(0, '#fffffb');
        grad.addColorStop(0.55, '#fcf6e6');
        grad.addColorStop(0.88, '#ebd39b');
        grad.addColorStop(1, 'rgba(205, 158, 72, 0)');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(l.x, l.y, l.r * 1.02, 0, Math.PI * 2);
        g.fill();
      }

      // 4. Warm golden melted-butter cleft glow tucked into the burst center
      const cleft = g.createRadialGradient(0, 1, 1, 0, 1, 22);
      cleft.addColorStop(0, 'rgba(216, 146, 36, 0.72)');
      cleft.addColorStop(0.5, 'rgba(242, 192, 78, 0.34)');
      cleft.addColorStop(1, 'rgba(242, 192, 78, 0)');
      g.fillStyle = cleft;
      g.beginPath();
      g.arc(0, 1, 22, 0, Math.PI * 2);
      g.fill();

      // 5. Tiny authentic toasted caramel-amber kernel hull fleck in center cleft
      g.save();
      g.rotate(rand() * Math.PI * 2);
      g.beginPath();
      g.moveTo(-8, -2);
      g.quadraticCurveTo(0, 8, 9, -1);
      g.quadraticCurveTo(1, 2, -8, -2);
      g.fillStyle = '#9c4e0e';
      g.fill();
      g.restore();

      // 6. Soft sunlit powdery white starch highlights on upper-left crowns
      for (let i = 0; i < lobes.length; i++) {
        const l = lobes[i];
        if (!l.wing && !l.core) continue;
        const hi = g.createRadialGradient(
          l.x - l.r * 0.32,
          l.y - l.r * 0.32,
          1,
          l.x - l.r * 0.28,
          l.y - l.r * 0.28,
          l.r * 0.56
        );
        hi.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
        hi.addColorStop(1, 'rgba(255, 255, 255, 0)');
        g.fillStyle = hi;
        g.beginPath();
        g.arc(l.x - l.r * 0.28, l.y - l.r * 0.28, l.r * 0.56, 0, Math.PI * 2);
        g.fill();
      }

      sprites.push(c);
    }

    return sprites;
  }

  /**
   * Draws the cold yellow pat of real butter shrinking smoothly as it melts on the hot iron.
   */
  function drawButterPat(ctx, pat, scale, time, heatLevel) {
    if (pat.mass <= 0.04) return;
    const s = Math.sqrt(pat.mass) * scale;
    const w = 52 * s;
    const h = 38 * s;

    ctx.save();
    ctx.translate(pat.x, pat.y);
    ctx.rotate(pat.rot);

    // Fizzing sizzling butter-foam collar around the melting base!
    const fizzAlpha = Math.min(0.85, 0.22 + heatLevel * 0.72);
    ctx.fillStyle = `rgba(255, 244, 186, ${fizzAlpha * 0.55})`;
    ctx.beginPath();
    ctx.roundRect(-w * 0.62, -h * 0.62, w * 1.24, h * 1.24, 14 * s);
    ctx.fill();

    // Dancing sizzle micro-bubbles around perimeter
    const bubbleCount = 10;
    for (let i = 0; i < bubbleCount; i++) {
      const a = (i / bubbleCount) * Math.PI * 2 + time * 0.7;
      const distX = w * 0.56 + Math.sin(time * 9 + i * 2.1) * 3.5 * scale;
      const distY = h * 0.56 + Math.cos(time * 8 + i * 1.7) * 3.5 * scale;
      const br = (2.2 + Math.sin(time * 14 + i * 3.3) * 1.2) * scale;
      ctx.fillStyle = `rgba(255, 252, 224, ${fizzAlpha * 0.78})`;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * distX, Math.sin(a) * distY, Math.max(0.6, br), 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft cast shadow under butter block
    ctx.fillStyle = 'rgba(20, 12, 4, 0.34)';
    ctx.beginPath();
    ctx.roundRect(-w * 0.48 + 3 * scale, -h * 0.48 + 4 * scale, w, h, 8 * s);
    ctx.fill();

    // Creamy beveled butter block body
    const grad = gGradButter(ctx, w, h);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 8 * s);
    ctx.fill();

    // Glossy melted butter top highlight
    ctx.fillStyle = 'rgba(255, 255, 238, 0.52)';
    ctx.beginPath();
    ctx.roundRect(-w * 0.42, -h * 0.42, w * 0.64, h * 0.34, 5 * s);
    ctx.fill();

    ctx.strokeStyle = 'rgba(204, 156, 36, 0.45)';
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 8 * s);
    ctx.stroke();

    ctx.restore();
  }

  function gGradButter(ctx, w, h) {
    const grad = ctx.createLinearGradient(-w * 0.5, -h * 0.5, w * 0.5, h * 0.5);
    grad.addColorStop(0, '#fff2a6');
    grad.addColorStop(0.45, '#fae078');
    grad.addColorStop(1, '#e6b83e');
    return grad;
  }

  S.Materials = {
    createCastIronPattern,
    buildCountertopCanvas,
    buildSkilletCanvas,
    buildKernelSprites,
    buildPopcornSprites,
    drawButterPat,
  };
})(window.SkilletGame);
