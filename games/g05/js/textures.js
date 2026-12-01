// Procedural realistic park textures, sky-mirror reflection layers, and natural item sprites

function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// Deterministic fast PRNG for crisp repeatable mineral textures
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

export class ParkTextures {
  constructor(width, height, layout) {
    this.width = width;
    this.height = height;
    this.layout = layout;

    this.dryGround = null;
    this.wetGround = null;
    this.basinLayer = null;
    this.skyBase = null;
    this.canopyReflection = null;
    this.dappledShadow = null;
    this.sprites = {};

    this.buildAll();
  }

  buildAll() {
    this.buildGroundTextures();
    this.buildBasinLayer();
    this.buildSkyReflectionLayers();
    this.buildDappledShadow();
    this.buildSprites();
  }

  // Pre-rendered static terrazzo concrete basin & cast-iron drain grate (saves per-frame draw calls!)
  buildBasinLayer() {
    const W = this.width;
    const H = this.height;
    const L = this.layout;
    const B = L.basin;
    const D = L.drain;

    const c = createCanvas(W, H);
    const ctx = c.getContext('2d');

    // Soft cast shadow of the raised concrete basin rim on the sunlit park concrete apron
    ctx.fillStyle = 'rgba(64, 56, 46, 0.24)';
    ctx.beginPath();
    ctx.ellipse(B.cx + 9, B.cy + 11, B.rx + B.rimWidth, B.ry + B.rimWidth, 0, 0, Math.PI * 2);
    ctx.fill();

    // Outer bevelled speckled terrazzo concrete rim
    const rimGrad = ctx.createLinearGradient(
      B.cx - B.rx - B.rimWidth,
      B.cy - B.ry - B.rimWidth,
      B.cx + B.rx + B.rimWidth,
      B.cy + B.ry + B.rimWidth
    );
    rimGrad.addColorStop(0, '#e3ddd2');
    rimGrad.addColorStop(0.45, '#ccc5b8');
    rimGrad.addColorStop(0.85, '#b1aa9d');
    rimGrad.addColorStop(1, '#9d9688');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.ellipse(B.cx, B.cy, B.rx + B.rimWidth, B.ry + B.rimWidth, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit top bevel highlight & subtle outer rim edge
    ctx.strokeStyle = 'rgba(255, 252, 244, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(B.cx - 1, B.cy - 1, B.rx + B.rimWidth - 2, B.ry + B.rimWidth - 2, 0, Math.PI * 0.9, Math.PI * 1.95);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(92, 84, 74, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(B.cx, B.cy, B.rx + B.rimWidth, B.ry + B.rimWidth, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner sloped concrete basin bowl
    const innerGrad = ctx.createRadialGradient(
      B.cx + B.rx * 0.14,
      B.cy + B.ry * 0.16,
      B.rx * 0.12,
      B.cx,
      B.cy,
      B.rx * 1.05
    );
    innerGrad.addColorStop(0, '#a6a095');
    innerGrad.addColorStop(0.55, '#b8b2a6');
    innerGrad.addColorStop(0.86, '#969084');
    innerGrad.addColorStop(1, '#7d776c');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.ellipse(B.cx, B.cy, B.rx, B.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner lip shadow (real depth of the concrete basin)
    ctx.strokeStyle = 'rgba(56, 50, 42, 0.42)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(B.cx, B.cy, B.rx - 1, B.ry - 1, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Terrazzo aggregate speckles on the concrete rim
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(B.cx, B.cy, B.rx + B.rimWidth - 2, B.ry + B.rimWidth - 2, 0, 0, Math.PI * 2);
    ctx.ellipse(B.cx, B.cy, B.rx + 1, B.ry + 1, 0, 0, Math.PI * 2, true);
    ctx.clip('evenodd');
    for (let i = 0; i < 160; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const radMix = 0.08 + ((i * 37) % 100) / 115;
      const sx = B.cx + Math.cos(a) * (B.rx + B.rimWidth * radMix);
      const sy = B.cy + Math.sin(a) * (B.ry + B.rimWidth * radMix);
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(92, 86, 78, 0.34)'
          : i % 3 === 1
            ? 'rgba(248, 244, 236, 0.42)'
            : 'rgba(138, 128, 112, 0.3)';
      ctx.fillRect(sx, sy, 2.5, 2.2);
    }
    ctx.restore();

    // Recessed circular cast-iron drain grate in the center of the basin
    ctx.fillStyle = '#333638';
    ctx.beginPath();
    ctx.arc(D.x, D.y, D.r + 3, 0, Math.PI * 2);
    ctx.fill();

    const holeGrad = ctx.createRadialGradient(D.x, D.y, 2, D.x, D.y, D.r);
    holeGrad.addColorStop(0, '#14171a');
    holeGrad.addColorStop(0.75, '#252a2e');
    holeGrad.addColorStop(1, '#444a4f');
    ctx.fillStyle = holeGrad;
    ctx.beginPath();
    ctx.arc(D.x, D.y, D.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(D.x, D.y, D.r - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = '#7b8085';
    ctx.lineWidth = 3.2;
    for (let offset = -D.r + 6; offset <= D.r - 6; offset += 8.5) {
      ctx.beginPath();
      ctx.moveTo(D.x - D.r, D.y + offset);
      ctx.lineTo(D.x + D.r, D.y + offset);
      ctx.stroke();
    }
    ctx.strokeStyle = '#8b9096';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(D.x, D.y - D.r);
    ctx.lineTo(D.x, D.y + D.r);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#9aa0a6';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(D.x, D.y, D.r, 0, Math.PI * 2);
    ctx.stroke();

    this.basinLayer = c;
  }

  // 1. Dry sunlit neighborhood park ground (compacted masatsuchi gravel + concrete apron + grass border)
  //    AND Wet darkened ground underneath water
  buildGroundTextures() {
    const W = this.width;
    const H = this.height;
    const rand = mulberry32(20261202);

    const dry = createCanvas(W, H);
    const ctx = dry.getContext('2d');

    // Warm sunlit compacted park dirt / masatsuchi base gradient
    const baseGrad = ctx.createLinearGradient(0, 0, W, H);
    baseGrad.addColorStop(0, '#d8cab4');
    baseGrad.addColorStop(0.45, '#d1c1a8');
    baseGrad.addColorStop(1, '#c5b49a');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle soft soil color patches (sun-bleached dry sand vs slightly richer earth)
    for (let i = 0; i < 110; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const r = 45 + rand() * 140;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      const warm = rand() > 0.5;
      g.addColorStop(0, warm ? 'rgba(226, 212, 188, 0.22)' : 'rgba(165, 146, 121, 0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Concrete paving apron around the drinking fountain (left side)
    const apronW = Math.round(W * 0.44);
    const apronGrad = ctx.createLinearGradient(0, 0, apronW, H);
    apronGrad.addColorStop(0, '#cfc9be');
    apronGrad.addColorStop(0.6, '#c8c2b7');
    apronGrad.addColorStop(1, '#bfb8ac');
    ctx.fillStyle = apronGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(apronW + 24, 0);
    ctx.quadraticCurveTo(apronW + 38, H * 0.5, apronW - 12, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Concrete slab expansion joints
    ctx.strokeStyle = 'rgba(110, 102, 92, 0.34)';
    ctx.lineWidth = 2.2;
    const jointYs = [H * 0.21, H * 0.84];
    for (const jy of jointYs) {
      ctx.beginPath();
      ctx.moveTo(0, jy);
      ctx.lineTo(apronW + 18, jy + 6);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, jy + 2.2);
      ctx.lineTo(apronW + 18, jy + 8.2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(110, 102, 92, 0.34)';
      ctx.lineWidth = 2.2;
    }

    // Concrete stone curb dividing concrete apron & masatsuchi gravel
    ctx.save();
    ctx.strokeStyle = 'rgba(98, 90, 78, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(apronW + 24, 0);
    ctx.quadraticCurveTo(apronW + 38, H * 0.5, apronW - 12, H);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(248, 243, 232, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(apronW + 21, 0);
    ctx.quadraticCurveTo(apronW + 35, H * 0.5, apronW - 15, H);
    ctx.stroke();
    ctx.restore();

    // Fine mineral grain & tiny park gravel specks across entire ground
    for (let i = 0; i < 6500; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const inConcrete = x < apronW + 16;
      const size = inConcrete ? 0.8 + rand() * 1.6 : 1.0 + rand() * 2.5;
      const pick = rand();
      if (pick < 0.38) {
        ctx.fillStyle = inConcrete ? 'rgba(130, 124, 114, 0.25)' : 'rgba(122, 105, 84, 0.32)';
      } else if (pick < 0.72) {
        ctx.fillStyle = inConcrete ? 'rgba(246, 242, 234, 0.26)' : 'rgba(244, 236, 220, 0.34)';
      } else {
        ctx.fillStyle = inConcrete ? 'rgba(96, 92, 86, 0.2)' : 'rgba(156, 132, 104, 0.28)';
      }
      ctx.fillRect(x, y, size, size * (0.7 + rand() * 0.6));
    }

    // Embedded tiny pebbles in the gravel area
    for (let i = 0; i < 240; i++) {
      const x = apronW + 25 + rand() * (W - apronW - 35);
      const y = rand() * H;
      const rx = 2.2 + rand() * 4.2;
      const ry = rx * (0.62 + rand() * 0.35);
      const ang = rand() * Math.PI;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(85, 72, 58, 0.22)';
      ctx.beginPath();
      ctx.ellipse(1.2, 1.4, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      const tone = 148 + Math.floor(rand() * 58);
      ctx.fillStyle = `rgb(${tone}, ${tone - 8}, ${tone - 20})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Natural lawn / clover border along the top-right corner (park flowerbed/turf curb)
    this.drawParkLawnBorder(ctx, W, H, rand);

    // Subtle sunlit directional warmth across the park floor
    const sunGrad = ctx.createRadialGradient(W * 0.76, H * 0.14, 30, W * 0.65, H * 0.35, W * 0.85);
    sunGrad.addColorStop(0, 'rgba(255, 248, 224, 0.22)');
    sunGrad.addColorStop(0.55, 'rgba(255, 244, 215, 0.05)');
    sunGrad.addColorStop(1, 'rgba(95, 86, 76, 0.1)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, W, H);

    this.dryGround = dry;

    // Build Wet-darkened ground (real optical darkening of wet gravel & wet concrete)
    const wet = createCanvas(W, H);
    const wctx = wet.getContext('2d');
    wctx.drawImage(dry, 0, 0);
    wctx.globalCompositeOperation = 'multiply';
    wctx.fillStyle = '#8b8378';
    wctx.fillRect(0, 0, W, H);
    wctx.globalCompositeOperation = 'source-over';
    wctx.fillStyle = 'rgba(42, 68, 92, 0.14)';
    wctx.fillRect(0, 0, W, H);
    this.wetGround = wet;
  }

  drawParkLawnBorder(ctx, W, H, rand) {
    // Weathered concrete garden edge at upper-right & lower-right corner
    // Gives a dry natural park sanctuary for the sparrow and anchors the "neighborhood park" vibe
    ctx.save();

    // Top-right corner curb + sunlit grass & clover patch
    ctx.beginPath();
    ctx.moveTo(W * 0.76, 0);
    ctx.quadraticCurveTo(W * 0.85, H * 0.11, W, H * 0.22);
    ctx.lineTo(W, 0);
    ctx.closePath();
    ctx.fillStyle = '#6f8e48';
    ctx.fill();

    // Curb stone along the grass edge
    ctx.strokeStyle = '#bcb5a6';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(W * 0.755, -4);
    ctx.quadraticCurveTo(W * 0.845, H * 0.115, W + 4, H * 0.225);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(84, 76, 66, 0.42)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(W * 0.745, -2);
    ctx.quadraticCurveTo(W * 0.836, H * 0.125, W + 2, H * 0.236);
    ctx.stroke();

    // Grass blades in the top-right patch
    for (let i = 0; i < 320; i++) {
      const t = rand();
      const bx = W * 0.77 + t * (W * 0.23);
      const maxY = (bx - W * 0.76) * (H * 0.22) / (W * 0.24);
      const by = rand() * Math.max(4, maxY - 4);
      const h = 8 + rand() * 16;
      const lean = (rand() - 0.5) * 10;
      ctx.strokeStyle = rand() > 0.45 ? '#5b7e37' : '#80a34c';
      ctx.lineWidth = 1.6 + rand() * 1.2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + lean * 0.5, by - h * 0.5, bx + lean, by - h);
      ctx.stroke();
    }

    // Little white clover dots in the lawn corner
    for (let i = 0; i < 14; i++) {
      const bx = W * 0.83 + rand() * (W * 0.15);
      const maxY = (bx - W * 0.77) * (H * 0.19) / (W * 0.23);
      const by = 8 + rand() * Math.max(8, maxY - 12);
      ctx.fillStyle = 'rgba(255, 253, 245, 0.92)';
      ctx.beginPath();
      ctx.arc(bx, by, 3.2 + rand() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle wooden park bench shadow slats falling across the bottom-right edge
    ctx.fillStyle = 'rgba(78, 69, 58, 0.13)';
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(W * 0.86, H * 0.84 + i * 28);
      ctx.rotate(-0.18);
      ctx.fillRect(-130, 0, 290, 16);
      ctx.restore();
    }

    ctx.restore();
  }

  // 2. Sky-Mirror Reflection Layers (seen inside the giant puddle!)
  buildSkyReflectionLayers() {
    const W = this.width;
    const H = this.height;
    const rand = mulberry32(998877);

    // Base luminous afternoon blue sky gradient (inverted perspective)
    const sky = createCanvas(W, H);
    const sctx = sky.getContext('2d');
    const skyGrad = sctx.createLinearGradient(W * 0.15, H, W * 0.82, 0);
    skyGrad.addColorStop(0, '#3a84cc');
    skyGrad.addColorStop(0.38, '#5ea7e3');
    skyGrad.addColorStop(0.72, '#92caf2');
    skyGrad.addColorStop(0.92, '#cde6f7');
    skyGrad.addColorStop(1, '#eef5f7');
    sctx.fillStyle = skyGrad;
    sctx.fillRect(0, 0, W, H);

    // Warm afternoon sun halo reflected in the upper-right sky
    const sunHalo = sctx.createRadialGradient(W * 0.79, H * 0.22, 12, W * 0.79, H * 0.22, W * 0.42);
    sunHalo.addColorStop(0, 'rgba(255, 253, 236, 0.92)');
    sunHalo.addColorStop(0.16, 'rgba(255, 249, 218, 0.56)');
    sunHalo.addColorStop(0.45, 'rgba(255, 245, 214, 0.18)');
    sunHalo.addColorStop(1, 'rgba(255, 245, 214, 0)');
    sctx.fillStyle = sunHalo;
    sctx.fillRect(0, 0, W, H);

    this.skyBase = sky;

    // Inverted park treetops + iconic red park swing/slide silhouette layer (drawn with gentle sway)
    const canopy = createCanvas(W, H);
    const cctx = canopy.getContext('2d');

    // Subtle reflected neighborhood park red metal swing-set frame (upper-right distance)
    cctx.save();
    cctx.globalAlpha = 0.46;
    cctx.strokeStyle = '#c84b3c';
    cctx.lineCap = 'round';
    cctx.lineJoin = 'round';
    // Top crossbar (inverted, hanging from bottom-right edge upward into reflection)
    cctx.lineWidth = 11;
    cctx.beginPath();
    cctx.moveTo(W * 0.66, H * 0.84);
    cctx.lineTo(W * 0.92, H * 0.72);
    cctx.stroke();
    // A-frame legs
    cctx.lineWidth = 8;
    cctx.beginPath();
    cctx.moveTo(W * 0.68, H * 0.83);
    cctx.lineTo(W * 0.63, H * 1.04);
    cctx.moveTo(W * 0.68, H * 0.83);
    cctx.lineTo(W * 0.74, H * 1.04);
    cctx.moveTo(W * 0.90, H * 0.73);
    cctx.lineTo(W * 0.85, H * 1.02);
    cctx.moveTo(W * 0.90, H * 0.73);
    cctx.lineTo(W * 0.97, H * 1.02);
    cctx.stroke();
    // Swing chains & wooden seats hanging inverted
    cctx.strokeStyle = 'rgba(72, 78, 86, 0.55)';
    cctx.lineWidth = 2.2;
    const swings = [
      [W * 0.74, H * 0.80, W * 0.76, H * 0.92],
      [W * 0.78, H * 0.78, W * 0.80, H * 0.90],
      [W * 0.83, H * 0.76, W * 0.84, H * 0.89],
      [W * 0.87, H * 0.74, W * 0.88, H * 0.87],
    ];
    for (const [x1, y1, x2, y2] of swings) {
      cctx.beginPath();
      cctx.moveTo(x1, y1);
      cctx.lineTo(x2, y2);
      cctx.stroke();
    }
    cctx.strokeStyle = '#9c683f';
    cctx.lineWidth = 7;
    cctx.beginPath();
    cctx.moveTo(W * 0.755, H * 0.92);
    cctx.lineTo(W * 0.805, H * 0.90);
    cctx.moveTo(W * 0.835, H * 0.89);
    cctx.lineTo(W * 0.885, H * 0.87);
    cctx.stroke();
    cctx.restore();

    // Lush overhead park tree branches & sunlit leaves framing top-left, bottom-left, and upper edges
    const drawBranchCluster = (ox, oy, angle, length, depth) => {
      if (depth <= 0 || length < 14) return;
      const ex = ox + Math.cos(angle) * length;
      const ey = oy + Math.sin(angle) * length;

      cctx.strokeStyle = depth > 2 ? 'rgba(66, 54, 42, 0.62)' : 'rgba(76, 63, 48, 0.45)';
      cctx.lineWidth = depth * 3.1;
      cctx.lineCap = 'round';
      cctx.beginPath();
      cctx.moveTo(ox, oy);
      cctx.quadraticCurveTo(
        (ox + ex) * 0.5 + (rand() - 0.5) * 16,
        (oy + ey) * 0.5 + (rand() - 0.5) * 16,
        ex,
        ey
      );
      cctx.stroke();

      // Leaf clusters along smaller twigs (zelkova green + autumn ginkgo gold!)
      if (depth <= 2) {
        const leafCount = 12 + Math.floor(rand() * 14);
        for (let i = 0; i < leafCount; i++) {
          const lx = ex + (rand() - 0.5) * 76;
          const ly = ey + (rand() - 0.5) * 68;
          const lr = 7 + rand() * 13;
          const isGold = rand() < 0.32;
          if (isGold) {
            cctx.fillStyle = rand() > 0.4 ? 'rgba(232, 186, 56, 0.72)' : 'rgba(246, 212, 92, 0.78)';
          } else {
            const gPick = rand();
            cctx.fillStyle =
              gPick < 0.35
                ? 'rgba(56, 114, 52, 0.68)'
                : gPick < 0.72
                  ? 'rgba(84, 146, 62, 0.66)'
                  : 'rgba(132, 178, 76, 0.62)';
          }
          cctx.save();
          cctx.translate(lx, ly);
          cctx.rotate(rand() * Math.PI);
          cctx.beginPath();
          cctx.ellipse(0, 0, lr, lr * 0.58, 0, 0, Math.PI * 2);
          cctx.fill();
          cctx.restore();
        }
      }

      const splits = depth > 2 ? 2 : 2;
      for (let s = 0; s < splits; s++) {
        const spread = (s === 0 ? -1 : 1) * (0.28 + rand() * 0.34);
        drawBranchCluster(ex, ey, angle + spread, length * (0.68 + rand() * 0.14), depth - 1);
      }
    };

    // Frame the sky mirror naturally so the center remains bright open blue sky & clouds!
    drawBranchCluster(-20, H * 0.06, 0.38, 125, 4);
    drawBranchCluster(W * 0.18, -25, 1.18, 115, 4);
    drawBranchCluster(W * 0.50, -30, 1.48, 95, 3);
    drawBranchCluster(-20, H * 0.94, -0.42, 125, 4);
    drawBranchCluster(W * 0.34, H + 25, -1.25, 108, 3);

    this.canopyReflection = canopy;
  }

  // 3. Soft dappled afternoon sunlight shadow overlay (木漏れ日)
  buildDappledShadow() {
    const W = this.width;
    const H = this.height;
    const rand = mulberry32(445566);

    const c = createCanvas(W, H);
    const ctx = c.getContext('2d');

    // Light cool canopy shadow pockets along the upper-left and bottom edges
    for (let i = 0; i < 65; i++) {
      const edgeBias = rand();
      let x, y;
      if (edgeBias < 0.45) {
        x = rand() * W * 0.52;
        y = rand() * H * 0.36;
      } else if (edgeBias < 0.78) {
        x = rand() * W * 0.42;
        y = H * 0.68 + rand() * H * 0.34;
      } else {
        x = W * 0.45 + rand() * W * 0.55;
        y = rand() * H * 0.24;
      }
      const rx = 28 + rand() * 68;
      const ry = 18 + rand() * 44;
      const g = ctx.createRadialGradient(x, y, 4, x, y, rx);
      g.addColorStop(0, 'rgba(42, 54, 68, 0.13)');
      g.addColorStop(0.65, 'rgba(42, 54, 68, 0.06)');
      g.addColorStop(1, 'rgba(42, 54, 68, 0)');
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * Math.PI);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    this.dappledShadow = c;
  }

  // 4. High-detail procedural natural object sprites
  buildSprites() {
    this.sprites.ginkgo = [
      this.makeGinkgoSprite('#f3ca40', '#df9f1f', '#b47812'),
      this.makeGinkgoSprite('#f8dc65', '#e7b932', '#be8a1c'),
      this.makeGinkgoSprite('#e0cc4f', '#bcc036', '#8d8b21'),
    ];

    this.sprites.zelkova = [
      this.makeZelkovaSprite('#d96832', '#b3421a', '#7c2b10'),
      this.makeZelkovaSprite('#c67b36', '#9b5520', '#693814'),
      this.makeZelkovaSprite('#7fa344', '#597a29', '#3b5418'),
    ];

    this.sprites.clover = [this.makeCloverSprite()];
    this.sprites.petal = [
      this.makePetalSprite('#fde2e8', '#f5b8c8'),
      this.makePetalSprite('#fff0f4', '#f8cad6'),
    ];
    this.sprites.acorn = [this.makeAcornSprite()];
    this.sprites.pebble = [
      this.makePebbleSprite('#99958d', '#6e6a63'),
      this.makePebbleSprite('#b9a792', '#8a7864'),
      this.makePebbleSprite('#7d8489', '#565d63'),
      this.makePebbleSprite('#c9bfb0', '#9c9284'),
    ];
    this.sprites.boat = [this.makeBambooBoatSprite()];
    this.sprites.cloud = [
      this.makeCloudSprite(101),
      this.makeCloudSprite(202),
      this.makeCloudSprite(303),
    ];
  }

  // Realistic soft billowing afternoon cumulus cloud sprite (no overlapping hard circle seams!)
  makeCloudSprite(seed) {
    const rand = mulberry32(seed);
    const w = 420;
    const h = 230;
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d');

    // Step 1: Paint unified soft cumulus silhouette onto an offscreen mask so circles merge seamlessly
    const puffs = [];
    const count = 11;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1) - 0.5; // -0.5 .. 0.5
      const arch = 1 - Math.abs(t) * 1.45;
      puffs.push({
        x: w * 0.5 + t * 235 + (rand() - 0.5) * 28,
        y: h * 0.58 - Math.max(0, arch) * 44 + (rand() - 0.5) * 22,
        r: 42 + Math.max(0, arch) * 40 + rand() * 18,
      });
    }

    // Soft cool blue-grey lower underside shadow
    for (const p of puffs) {
      const g = ctx.createRadialGradient(p.x, p.y + 16, p.r * 0.12, p.x, p.y + 16, p.r * 1.12);
      g.addColorStop(0, 'rgba(176, 202, 226, 0.34)');
      g.addColorStop(0.55, 'rgba(186, 210, 232, 0.2)');
      g.addColorStop(1, 'rgba(186, 210, 232, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y + 16, p.r * 1.12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft feathered cream-white sunlit cumulus puffs
    for (const p of puffs) {
      const g = ctx.createRadialGradient(p.x - p.r * 0.14, p.y - p.r * 0.22, p.r * 0.08, p.x, p.y, p.r * 1.05);
      g.addColorStop(0, 'rgba(255, 255, 252, 0.72)');
      g.addColorStop(0.45, 'rgba(252, 253, 250, 0.44)');
      g.addColorStop(0.78, 'rgba(244, 249, 254, 0.16)');
      g.addColorStop(1, 'rgba(244, 249, 254, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 1.05, 0, Math.PI * 2);
      ctx.fill();
    }

    return c;
  }

  makeGinkgoSprite(light, mid, vein) {
    const s = 96;
    const c = createCanvas(s, s);
    const ctx = c.getContext('2d');
    ctx.translate(s * 0.5, s * 0.74);

    // Slim curved petiole stem
    ctx.strokeStyle = vein;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.quadraticCurveTo(1.5, 11, 4, 21);
    ctx.stroke();

    // Authentic wide Japanese ginkgo fan silhouette with shallow central cleft
    const grad = ctx.createRadialGradient(0, -10, 4, 0, -24, 44);
    grad.addColorStop(0, mid);
    grad.addColorStop(0.58, light);
    grad.addColorStop(1, mid);
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(0, 2);
    // Straightish diverging fan sides flaring wide
    ctx.bezierCurveTo(-12, -10, -28, -22, -37, -36);
    // Gentle wavy upper-left fan arc
    ctx.bezierCurveTo(-34, -49, -18, -53, -4, -47);
    // Shallow authentic central notch
    ctx.lineTo(0, -37);
    ctx.lineTo(4, -47);
    // Gentle wavy upper-right fan arc
    ctx.bezierCurveTo(18, -53, 34, -49, 37, -36);
    ctx.bezierCurveTo(28, -22, 12, -10, 0, 2);
    ctx.closePath();
    ctx.fill();

    // Subtle crisp edge & fine radiating fan veins
    ctx.strokeStyle = vein;
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    for (let a = -0.82; a <= 0.82; a += 0.13) {
      if (Math.abs(a) < 0.06) continue;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.sin(a) * 44, -Math.cos(a) * 47);
      ctx.stroke();
    }

    // Soft sunlit highlight
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.ellipse(-14, -34, 11, 4.5, -0.3, 0, Math.PI * 2);
    ctx.fill();

    return c;
  }

  makeZelkovaSprite(light, mid, vein) {
    const s = 96;
    const c = createCanvas(s, s);
    const ctx = c.getContext('2d');
    ctx.translate(s * 0.5, s * 0.52);

    // Stem
    ctx.strokeStyle = vein;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.lineTo(2, 37);
    ctx.stroke();

    // Tapered oval leaf body
    const grad = ctx.createLinearGradient(-20, -30, 20, 26);
    grad.addColorStop(0, light);
    grad.addColorStop(0.65, mid);
    grad.addColorStop(1, vein);
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.bezierCurveTo(22, -22, 26, 8, 0, 28);
    ctx.bezierCurveTo(-26, 8, -22, -22, 0, -36);
    ctx.closePath();
    ctx.fill();

    // Midrib and lateral veins
    ctx.strokeStyle = 'rgba(255, 240, 210, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.lineTo(0, -31);
    ctx.stroke();

    ctx.lineWidth = 1.05;
    for (let y = 14; y >= -20; y -= 8.5) {
      const span = 14 - Math.abs(y) * 0.38;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(span, y - 6);
      ctx.moveTo(0, y);
      ctx.lineTo(-span, y - 6);
      ctx.stroke();
    }

    return c;
  }

  makeCloverSprite() {
    const s = 72;
    const c = createCanvas(s, s);
    const ctx = c.getContext('2d');
    ctx.translate(s * 0.5, s * 0.5);

    // Tiny green base stem/calyx peeking slightly
    ctx.strokeStyle = '#6c9142';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(7, 22);
    ctx.stroke();

    ctx.fillStyle = '#739848';
    ctx.beginPath();
    ctx.arc(0, 5, 9, 0, Math.PI * 2);
    ctx.fill();

    // White clover florets radiating in a plump round pom-pom
    const rings = [
      { count: 12, r: 12, len: 9, col: '#f2efe4' },
      { count: 10, r: 7.5, len: 8, col: '#faf8f0' },
      { count: 6, r: 3.5, len: 6.5, col: '#ffffff' },
    ];
    for (const ring of rings) {
      for (let i = 0; i < ring.count; i++) {
        const a = (i / ring.count) * Math.PI * 2 + ring.r * 0.2;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = ring.col;
        ctx.beginPath();
        ctx.ellipse(ring.r * 0.65, 0, ring.len * 0.55, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Subtle warm center tint
    const cg = ctx.createRadialGradient(0, -1, 1, 0, 0, 10);
    cg.addColorStop(0, 'rgba(246, 232, 186, 0.55)');
    cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();

    return c;
  }

  makePetalSprite(light, edge) {
    const s = 48;
    const c = createCanvas(s, s);
    const ctx = c.getContext('2d');
    ctx.translate(s * 0.5, s * 0.55);

    const g = ctx.createLinearGradient(0, -18, 0, 14);
    g.addColorStop(0, edge);
    g.addColorStop(0.55, light);
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;

    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.bezierCurveTo(-12, 4, -14, -10, -5, -16);
    ctx.lineTo(0, -11);
    ctx.lineTo(5, -16);
    ctx.bezierCurveTo(14, -10, 12, 4, 0, 12);
    ctx.closePath();
    ctx.fill();

    return c;
  }

  makeAcornSprite() {
    const s = 64;
    const c = createCanvas(s, s);
    const ctx = c.getContext('2d');
    ctx.translate(s * 0.5, s * 0.5);

    // Glossy chestnut nut
    const nutGrad = ctx.createRadialGradient(-4, -3, 2, 0, 2, 18);
    nutGrad.addColorStop(0, '#c67d3b');
    nutGrad.addColorStop(0.5, '#8e4d1e');
    nutGrad.addColorStop(1, '#582c0e');
    ctx.fillStyle = nutGrad;
    ctx.beginPath();
    ctx.ellipse(0, 5, 11.5, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tiny pointed tip at bottom
    ctx.fillStyle = '#4a240b';
    ctx.beginPath();
    ctx.moveTo(-2.5, 18.5);
    ctx.lineTo(0, 22.5);
    ctx.lineTo(2.5, 18.5);
    ctx.closePath();
    ctx.fill();

    // Glossy specular reflection on nut
    ctx.fillStyle = 'rgba(255, 240, 212, 0.52)';
    ctx.beginPath();
    ctx.ellipse(-4.5, 3, 2.8, 6.2, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Textured matte acorn cap (cupule)
    const capGrad = ctx.createLinearGradient(-12, -14, 12, 0);
    capGrad.addColorStop(0, '#9e886c');
    capGrad.addColorStop(0.55, '#766149');
    capGrad.addColorStop(1, '#534332');
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.arc(0, -4, 12.6, Math.PI, 0, false);
    ctx.quadraticCurveTo(12, 1, 0, 1.5);
    ctx.quadraticCurveTo(-12, 1, -12.6, -4);
    ctx.closePath();
    ctx.fill();

    // Cap cross-hatch texture
    ctx.strokeStyle = 'rgba(42, 32, 22, 0.35)';
    ctx.lineWidth = 1;
    for (let x = -9; x <= 9; x += 4.5) {
      ctx.beginPath();
      ctx.moveTo(x, -13);
      ctx.lineTo(x + 4, -1);
      ctx.moveTo(x + 4, -13);
      ctx.lineTo(x, -1);
      ctx.stroke();
    }

    // Little stem on top of cap
    ctx.strokeStyle = '#634f3a';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(1.5, -21);
    ctx.stroke();

    return c;
  }

  makePebbleSprite(light, dark) {
    const s = 56;
    const c = createCanvas(s, s);
    const ctx = c.getContext('2d');
    ctx.translate(s * 0.5, s * 0.5);

    const g = ctx.createRadialGradient(-5, -5, 2, 0, 0, 19);
    g.addColorStop(0, light);
    g.addColorStop(0.7, dark);
    g.addColorStop(1, '#44413c');
    ctx.fillStyle = g;

    ctx.beginPath();
    ctx.moveTo(-14, -3);
    ctx.bezierCurveTo(-15, -13, 3, -15, 13, -8);
    ctx.bezierCurveTo(18, -1, 15, 11, 4, 13);
    ctx.bezierCurveTo(-9, 15, -14, 7, -14, -3);
    ctx.closePath();
    ctx.fill();

    // Soft mineral sheen
    ctx.fillStyle = 'rgba(255, 252, 245, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-4, -5, 6, 3.2, -0.35, 0, Math.PI * 2);
    ctx.fill();

    return c;
  }

  makeBambooBoatSprite() {
    const w = 128;
    const h = 64;
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.translate(w * 0.5, h * 0.5);

    // Outer folded fresh green sasa bamboo leaf hull
    const outerGrad = ctx.createLinearGradient(0, -18, 0, 20);
    outerGrad.addColorStop(0, '#6aa646');
    outerGrad.addColorStop(0.45, '#4b8632');
    outerGrad.addColorStop(1, '#366524');
    ctx.fillStyle = outerGrad;

    ctx.beginPath();
    ctx.moveTo(-54, 0);
    ctx.quadraticCurveTo(-24, -22, 0, -21);
    ctx.quadraticCurveTo(24, -22, 54, 0);
    ctx.quadraticCurveTo(24, 22, 0, 21);
    ctx.quadraticCurveTo(-24, 22, -54, 0);
    ctx.closePath();
    ctx.fill();

    // Recessed inner hollow of the bamboo-leaf boat
    const innerGrad = ctx.createLinearGradient(0, -14, 0, 14);
    innerGrad.addColorStop(0, '#3a6c27');
    innerGrad.addColorStop(0.55, '#59953b');
    innerGrad.addColorStop(1, '#79b854');
    ctx.fillStyle = innerGrad;

    ctx.beginPath();
    ctx.moveTo(-36, 0);
    ctx.quadraticCurveTo(-16, -13, 0, -13);
    ctx.quadraticCurveTo(16, -13, 36, 0);
    ctx.quadraticCurveTo(16, 13, 0, 13);
    ctx.quadraticCurveTo(-16, 13, -36, 0);
    ctx.closePath();
    ctx.fill();

    // Central bamboo leaf rib & folded bow/stern creases
    ctx.strokeStyle = 'rgba(215, 240, 178, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-50, 0);
    ctx.lineTo(50, 0);
    ctx.stroke();

    // Folded bow & stern slits
    ctx.strokeStyle = 'rgba(28, 56, 18, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-38, -7);
    ctx.lineTo(-32, 0);
    ctx.lineTo(-38, 7);
    ctx.moveTo(38, -7);
    ctx.lineTo(32, 0);
    ctx.lineTo(38, 7);
    ctx.stroke();

    // Crisp rim highlight
    ctx.strokeStyle = 'rgba(220, 245, 182, 0.5)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-46, -2);
    ctx.quadraticCurveTo(0, -19, 46, -2);
    ctx.stroke();

    return c;
  }
}
