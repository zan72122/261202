// High-craft procedural sunlit kitchen backdrop, oak table, glazed ceramic bowl,
// glossy dried corn kernels, and 8 volumetric real popcorn sprites.

function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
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

export class KitchenTextures {
  constructor(width, height, layout) {
    this.width = width;
    this.height = height;
    this.layout = layout;

    this.kitchenBg = null;
    this.sprites = {
      popcorn: [],
      kernel: [],
    };

    this.buildAll();
  }

  buildAll() {
    this.buildKitchenBackdrop();
    this.buildKernelSprites();
    this.buildPopcornSprites();
  }

  buildKitchenBackdrop() {
    const W = this.width;
    const H = this.height;
    const L = this.layout;
    const rand = mulberry32(20261202);

    const c = createCanvas(W, H);
    const ctx = c.getContext('2d');

    const wallBottom = L.tableTopY;

    // 1. Warm sunlit cream kitchen backsplash wall
    const wallGrad = ctx.createLinearGradient(0, 0, W, wallBottom);
    wallGrad.addColorStop(0, '#f8f2e6');
    wallGrad.addColorStop(0.5, '#f0e7d8');
    wallGrad.addColorStop(1, '#e5d9c6');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W, wallBottom + 6);

    // Subtle glazed ceramic subway tiles
    const tileW = 86;
    const tileH = 42;
    for (let row = 0; row * tileH < wallBottom + tileH; row++) {
      const y = row * tileH;
      const offsetX = (row % 2) * (tileW * 0.5);
      for (let x = -tileW + offsetX; x < W + tileW; x += tileW) {
        // Subtle per-tile ceramic tone variation
        const v = (rand() - 0.5) * 9;
        const r = Math.round(244 + v);
        const g = Math.round(237 + v);
        const b = Math.round(224 + v * 1.1);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x + 1.5, y + 1.5, tileW - 3, tileH - 3);

        // Soft ceramic glaze top-edge sheen
        const sheen = ctx.createLinearGradient(x, y, x, y + tileH);
        sheen.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
        sheen.addColorStop(0.28, 'rgba(255, 255, 255, 0.05)');
        sheen.addColorStop(1, 'rgba(182, 166, 145, 0.09)');
        ctx.fillStyle = sheen;
        ctx.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);
      }
    }

    // Soft recessed grout lines
    ctx.strokeStyle = 'rgba(196, 184, 166, 0.45)';
    ctx.lineWidth = 2;
    for (let row = 0; row * tileH <= wallBottom; row++) {
      const y = row * tileH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
      const offsetX = (row % 2) * (tileW * 0.5);
      for (let x = offsetX; x < W; x += tileW) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, Math.min(wallBottom, y + tileH));
        ctx.stroke();
      }
    }

    // 2. Soft sunlit wooden kitchen shelf in the background (grounds the space in a real home kitchen!)
    const shelfY = Math.round(H * 0.21);
    const shelfW = Math.round(W * 0.34);

    // Shelf shadow on tiles
    const shGrad = ctx.createLinearGradient(0, shelfY + 12, 0, shelfY + 52);
    shGrad.addColorStop(0, 'rgba(122, 98, 72, 0.16)');
    shGrad.addColorStop(1, 'rgba(122, 98, 72, 0)');
    ctx.fillStyle = shGrad;
    ctx.fillRect(0, shelfY + 12, shelfW + 18, 42);

    // Background kitchen props on shelf (soft, understated, warm everyday home items)
    // Ceramic cream mug
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = '#c89b74';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(shelfW * 0.32 + 24, shelfY - 26, 14, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    const mugG = ctx.createLinearGradient(shelfW * 0.32 - 22, shelfY - 56, shelfW * 0.32 + 24, shelfY - 56);
    mugG.addColorStop(0, '#f0d7be');
    mugG.addColorStop(0.55, '#d8ae88');
    mugG.addColorStop(1, '#b88b64');
    ctx.fillStyle = mugG;
    ctx.beginPath();
    ctx.roundRect(shelfW * 0.32 - 22, shelfY - 56, 46, 56, [4, 4, 10, 10]);
    ctx.fill();

    // Small glass spice jar with cork lid & golden herbs
    const jx = shelfW * 0.64;
    ctx.fillStyle = 'rgba(230, 240, 244, 0.55)';
    ctx.beginPath();
    ctx.roundRect(jx - 22, shelfY - 68, 44, 68, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(182, 134, 68, 0.55)';
    ctx.beginPath();
    ctx.roundRect(jx - 18, shelfY - 38, 36, 34, [2, 2, 7, 7]);
    ctx.fill();
    ctx.fillStyle = '#b4875a';
    ctx.beginPath();
    ctx.roundRect(jx - 14, shelfY - 82, 28, 16, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(jx - 14, shelfY - 62);
    ctx.lineTo(jx - 14, shelfY - 12);
    ctx.stroke();

    // Small potted kitchen herb (rosemary/basil) on the shelf edge
    const px = shelfW * 0.86;
    ctx.fillStyle = '#c47b54';
    ctx.beginPath();
    ctx.moveTo(px - 22, shelfY - 36);
    ctx.lineTo(px + 22, shelfY - 36);
    ctx.lineTo(px + 16, shelfY);
    ctx.lineTo(px - 16, shelfY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6f9652';
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.85 + (i / 6) * Math.PI * 0.7;
      ctx.save();
      ctx.translate(px + Math.cos(a) * 14, shelfY - 40 + Math.sin(a) * 14);
      ctx.rotate(a + Math.PI * 0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Wooden shelf plank
    const plankG = ctx.createLinearGradient(0, shelfY, 0, shelfY + 18);
    plankG.addColorStop(0, '#d8b487');
    plankG.addColorStop(0.5, '#c29764');
    plankG.addColorStop(1, '#9e7446');
    ctx.fillStyle = plankG;
    ctx.beginPath();
    ctx.roundRect(-8, shelfY, shelfW + 16, 17, [0, 6, 6, 0]);
    ctx.fill();

    // 3. Soft diagonal afternoon window sunlight beams slanting across kitchen wall
    ctx.save();
    const beamGrad = ctx.createLinearGradient(0, 0, W * 0.65, wallBottom);
    beamGrad.addColorStop(0, 'rgba(255, 248, 224, 0.42)');
    beamGrad.addColorStop(0.55, 'rgba(255, 246, 214, 0.16)');
    beamGrad.addColorStop(1, 'rgba(255, 246, 214, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(W * 0.08, 0);
    ctx.lineTo(W * 0.46, 0);
    ctx.lineTo(W * 0.78, wallBottom);
    ctx.lineTo(W * 0.24, wallBottom);
    ctx.closePath();
    ctx.fill();

    // Soft window pane sunlit patch on upper right wall
    const beam2 = ctx.createLinearGradient(W * 0.45, 0, W * 0.9, wallBottom);
    beam2.addColorStop(0, 'rgba(255, 250, 232, 0.26)');
    beam2.addColorStop(1, 'rgba(255, 250, 232, 0)');
    ctx.fillStyle = beam2;
    ctx.beginPath();
    ctx.moveTo(W * 0.56, 0);
    ctx.lineTo(W * 0.84, 0);
    ctx.lineTo(W, wallBottom * 0.78);
    ctx.lineTo(W * 0.82, wallBottom);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Subtle counter-to-wall backsplash shadow line
    const creaseG = ctx.createLinearGradient(0, wallBottom - 18, 0, wallBottom);
    creaseG.addColorStop(0, 'rgba(110, 88, 64, 0)');
    creaseG.addColorStop(1, 'rgba(110, 88, 64, 0.22)');
    ctx.fillStyle = creaseG;
    ctx.fillRect(0, wallBottom - 18, W, 18);

    // 4. Warm Honey-Oak Wooden Kitchen Table (rich horizontal wood grain + perspective surface sheen)
    const tableH = H - wallBottom;
    const tableGrad = ctx.createLinearGradient(0, wallBottom, 0, H);
    tableGrad.addColorStop(0, '#cfa26e');
    tableGrad.addColorStop(0.14, '#d9ae7a');
    tableGrad.addColorStop(0.72, '#c5945e');
    tableGrad.addColorStop(0.88, '#b3814c');
    tableGrad.addColorStop(0.91, '#8d5f33');
    tableGrad.addColorStop(1, '#714a26');
    ctx.fillStyle = tableGrad;
    ctx.fillRect(0, wallBottom, W, tableH);

    // Horizontal natural wood grain fibers
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, wallBottom, W, tableH * 0.89);
    ctx.clip();
    for (let i = 0; i < 150; i++) {
      const gy = wallBottom + rand() * (tableH * 0.89);
      const wave = (rand() - 0.5) * 10;
      ctx.strokeStyle = rand() > 0.45 ? 'rgba(118, 74, 34, 0.12)' : 'rgba(250, 224, 182, 0.13)';
      ctx.lineWidth = 0.8 + rand() * 2.2;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(W * 0.33, gy + wave, W * 0.66, gy - wave, W, gy + wave * 0.5);
      ctx.stroke();
    }

    // Subtle plank horizontal join lines
    const plankYs = [wallBottom + tableH * 0.32, wallBottom + tableH * 0.64];
    for (const py of plankYs) {
      ctx.strokeStyle = 'rgba(94, 58, 26, 0.22)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(W, py);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 236, 204, 0.18)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(0, py + 1.8);
      ctx.lineTo(W, py + 1.8);
      ctx.stroke();
    }

    // Warm sunlit glossy highlight across table top from the kitchen window
    const tblSun = ctx.createRadialGradient(W * 0.42, wallBottom + 24, 30, W * 0.48, wallBottom + 60, W * 0.58);
    tblSun.addColorStop(0, 'rgba(255, 248, 222, 0.24)');
    tblSun.addColorStop(0.55, 'rgba(255, 242, 206, 0.08)');
    tblSun.addColorStop(1, 'rgba(255, 242, 206, 0)');
    ctx.fillStyle = tblSun;
    ctx.fillRect(0, wallBottom, W, tableH * 0.89);
    ctx.restore();

    // Crisp sunlit bevel along front edge of wooden table
    const edgeY = wallBottom + tableH * 0.885;
    ctx.strokeStyle = 'rgba(255, 232, 196, 0.36)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, edgeY);
    ctx.lineTo(W, edgeY);
    ctx.stroke();

    // Subtle checkered cotton kitchen cloth resting neatly under the ceramic bowl on the right!
    this.drawKitchenCloth(ctx, L);

    this.kitchenBg = c;
  }

  drawKitchenCloth(ctx, L) {
    const cx = L.bowl.cx;
    const cy = L.bowl.bottomY + 8;
    const w = 230;
    const h = 58;

    ctx.save();
    ctx.translate(cx, cy);
    // Perspective flat trapezoid mat on table
    ctx.beginPath();
    ctx.moveTo(-w * 0.44, -h * 0.45);
    ctx.lineTo(w * 0.44, -h * 0.45);
    ctx.lineTo(w * 0.56, h * 0.52);
    ctx.lineTo(-w * 0.56, h * 0.52);
    ctx.closePath();

    // Soft drop shadow
    ctx.fillStyle = 'rgba(72, 46, 22, 0.18)';
    ctx.save();
    ctx.translate(2, 4);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#f8f1e4';
    ctx.fill();

    ctx.clip();
    // Classic cozy gingham/linen stripes in warm kitchen terracotta-rose
    ctx.fillStyle = 'rgba(214, 126, 102, 0.24)';
    for (let x = -w; x <= w; x += 26) {
      ctx.fillRect(x, -h, 12, h * 2);
    }
    for (let y = -h; y <= h; y += 22) {
      ctx.fillRect(-w, y, w * 2, 10);
    }
    ctx.restore();
  }

  // Glossy teardrop dried corn kernels (3 rich natural amber/gold variations)
  buildKernelSprites() {
    const palettes = [
      ['#ffcf4d', '#f09c16', '#b85c08'],
      ['#ffbe38', '#e3830e', '#9c4605'],
      ['#ffd966', '#f2ab22', '#c06d10'],
    ];
    for (const [hi, mid, dark] of palettes) {
      const s = 48;
      const c = createCanvas(s, s);
      const ctx = c.getContext('2d');
      ctx.translate(s * 0.5, s * 0.52);

      // Rounded teardrop corn kernel body
      const grad = ctx.createRadialGradient(-4, -5, 1.5, 0, 0, 15);
      grad.addColorStop(0, hi);
      grad.addColorStop(0.55, mid);
      grad.addColorStop(1, dark);
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.bezierCurveTo(-11, 10, -13, -6, -6, -12);
      ctx.bezierCurveTo(-2, -15, 2, -15, 6, -12);
      ctx.bezierCurveTo(13, -6, 11, 10, 0, 12);
      ctx.closePath();
      ctx.fill();

      // Pale creamy seed germ tip at narrow base
      ctx.fillStyle = 'rgba(255, 244, 212, 0.85)';
      ctx.beginPath();
      ctx.ellipse(0, 8.5, 3.6, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp glossy hard-shell specular highlight
      ctx.fillStyle = 'rgba(255, 254, 240, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-4.2, -4.5, 2.6, 5.2, -0.35, 0, Math.PI * 2);
      ctx.fill();

      this.sprites.kernel.push(c);
    }
  }

  // 8 distinct, super-tactile, volumetric real popcorn sprites (butterfly & mushroom shapes!)
  buildPopcornSprites() {
    for (let v = 0; v < 8; v++) {
      this.sprites.popcorn.push(this.makePopcornSprite(500 + v * 97));
    }
  }

  makePopcornSprite(seed) {
    const rand = mulberry32(seed);
    const s = 128;
    const c = createCanvas(s, s);
    const ctx = c.getContext('2d');
    const cx = s * 0.5;
    const cy = s * 0.5;

    // Generate 6-8 organic fluffy lobes around a warm buttery center
    const lobeCount = 6 + Math.floor(rand() * 3);
    const lobes = [];
    for (let i = 0; i < lobeCount; i++) {
      const a = (i / lobeCount) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const dist = 12 + rand() * 14;
      const r = 15 + rand() * 10;
      lobes.push({
        x: cx + Math.cos(a) * dist,
        y: cy + Math.sin(a) * dist,
        r,
        butterBias: rand(),
      });
    }
    // Add 2 plump top-center dome lobes for 3D volumetric thickness
    lobes.push({ x: cx - 5 + rand() * 10, y: cy - 6 + rand() * 8, r: 19 + rand() * 5, butterBias: 0.2 });
    lobes.push({ x: cx - 7 + rand() * 14, y: cy + 4 + rand() * 8, r: 16 + rand() * 5, butterBias: 0.75 });

    // 1. Warm toasted-butter underside silhouette (gives creamy depth & edge warmth)
    for (const l of lobes) {
      const bg = ctx.createRadialGradient(l.x, l.y + 4, l.r * 0.1, l.x, l.y + 2, l.r * 1.06);
      bg.addColorStop(0, '#f2cc72');
      bg.addColorStop(0.75, '#dfad48');
      bg.addColorStop(1, '#c48d30');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(l.x, l.y + 2.5, l.r * 1.04, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Crisp fluffy ivory-white & butter-kissed 3D-shaded lobes
    for (const l of lobes) {
      const lx = l.x - l.r * 0.28;
      const ly = l.y - l.r * 0.32;
      const g = ctx.createRadialGradient(lx, ly, l.r * 0.08, l.x, l.y, l.r * 1.08);
      if (l.butterBias > 0.62) {
        g.addColorStop(0, '#fffdf5');
        g.addColorStop(0.45, '#fff3cf');
        g.addColorStop(0.82, '#f5d78e');
        g.addColorStop(1, '#dba94a');
      } else {
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.52, '#fcf7ea');
        g.addColorStop(0.84, '#efe2c3');
        g.addColorStop(1, '#d8c295');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Soft warm golden crevice tint in the core where the kernel burst open
    const coreG = ctx.createRadialGradient(cx, cy + 2, 1, cx, cy + 2, 16);
    coreG.addColorStop(0, 'rgba(218, 152, 44, 0.56)');
    coreG.addColorStop(0.6, 'rgba(238, 186, 82, 0.25)');
    coreG.addColorStop(1, 'rgba(238, 186, 82, 0)');
    ctx.fillStyle = coreG;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 16, 0, Math.PI * 2);
    ctx.fill();

    // 4. Tiny authentic toasted-amber popped corn hull fleck tucked in center cleft!
    ctx.save();
    ctx.translate(cx + (rand() - 0.5) * 8, cy + (rand() - 0.5) * 8);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.fillStyle = 'rgba(164, 96, 26, 0.78)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 5. Tiny crisp sunlit starch highlights on upper-left puffs
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    for (let i = 0; i < 3; i++) {
      const l = lobes[i];
      ctx.beginPath();
      ctx.arc(l.x - l.r * 0.26, l.y - l.r * 0.28, l.r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }

    return c;
  }
}
