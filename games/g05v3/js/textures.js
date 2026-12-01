// Photographic procedural textures: sunlit walnut/oak dining table, heavy matte dark-iron
// baking tray with brushed micro-texture & bevelled metallic rim, and carved wooden spoon.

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

export class TableTextures {
  constructor(width, height, layout) {
    this.width = width;
    this.height = height;
    this.layout = layout;

    this.stageBg = null;
    this.spoonSprite = null;
    this.sunOverlay = null;

    this.buildAll();
  }

  buildAll() {
    this.buildStageBackground();
    this.buildWoodenSpoonSprite();
    this.buildSunOverlay();
  }

  buildStageBackground() {
    const W = this.width;
    const H = this.height;
    const T = this.layout.tray;
    const G = this.layout.glass;
    const rand = mulberry32(202612023);

    const c = createCanvas(W, H);
    const ctx = c.getContext('2d');

    // 1. Rich warm natural walnut/oak dining table surface
    const woodGrad = ctx.createLinearGradient(0, 0, W, H);
    woodGrad.addColorStop(0, '#c69e6e');
    woodGrad.addColorStop(0.38, '#b88d5d');
    woodGrad.addColorStop(0.76, '#a5794b');
    woodGrad.addColorStop(1, '#8f643a');
    ctx.fillStyle = woodGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle multi-plank dining table tone bands
    const plankCount = 5;
    const plankH = H / plankCount;
    for (let p = 0; p < plankCount; p++) {
      const py = p * plankH;
      const shade = (rand() - 0.5) * 18;
      ctx.fillStyle = shade > 0 ? `rgba(255, 232, 198, ${shade / 240})` : `rgba(54, 30, 12, ${-shade / 200})`;
      ctx.fillRect(0, py, W, plankH);

      if (p > 0) {
        ctx.strokeStyle = 'rgba(58, 34, 14, 0.34)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(W, py);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 236, 206, 0.16)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, py + 2);
        ctx.lineTo(W, py + 2);
        ctx.stroke();
      }
    }

    // Fine organic wood grain fibers across table
    for (let i = 0; i < 420; i++) {
      const y = rand() * H;
      const wave = (rand() - 0.5) * 18;
      const dark = rand() > 0.38;
      ctx.strokeStyle = dark ? 'rgba(72, 42, 16, 0.11)' : 'rgba(255, 232, 194, 0.1)';
      ctx.lineWidth = 0.7 + rand() * 2.2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(W * 0.32, y + wave, W * 0.68, y - wave, W, y + wave * 0.4);
      ctx.stroke();
    }

    // Subtle wood pore texture specks
    for (let i = 0; i < 2400; i++) {
      const x = rand() * W;
      const y = rand() * H;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(64, 38, 16, 0.08)' : 'rgba(252, 234, 204, 0.07)';
      ctx.fillRect(x, y, 2 + rand() * 7, 1);
    }

    // 2. Woven natural linen/cork coaster under the water glass (upper-left)
    ctx.save();
    ctx.fillStyle = 'rgba(42, 24, 10, 0.24)';
    ctx.beginPath();
    ctx.arc(G.cx + 4, G.cy + 6, G.r + 16, 0, Math.PI * 2);
    ctx.fill();

    const coGrad = ctx.createRadialGradient(G.cx - 14, G.cy - 14, 6, G.cx, G.cy, G.r + 16);
    coGrad.addColorStop(0, '#e3ceb0');
    coGrad.addColorStop(0.72, '#c9ae88');
    coGrad.addColorStop(1, '#a98c64');
    ctx.fillStyle = coGrad;
    ctx.beginPath();
    ctx.arc(G.cx, G.cy, G.r + 15, 0, Math.PI * 2);
    ctx.fill();

    // Subtle cork grain specks
    for (let i = 0; i < 95; i++) {
      const a = rand() * Math.PI * 2;
      const rr = Math.sqrt(rand()) * (G.r + 12);
      ctx.fillStyle = rand() > 0.5 ? 'rgba(98, 70, 42, 0.24)' : 'rgba(255, 244, 224, 0.22)';
      ctx.fillRect(G.cx + Math.cos(a) * rr, G.cy + Math.sin(a) * rr, 2.2, 1.8);
    }
    ctx.strokeStyle = 'rgba(96, 68, 40, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // 3. Heavy Matte Cast-Iron / Black-Enamel Baking Tray (main resonance surface!)
    const rim = T.rim;
    const outerX = T.left - rim;
    const outerY = T.top - rim;
    const outerW = T.w + rim * 2;
    const outerH = T.h + rim * 2;

    // Grounded soft ambient-occlusion + directional afternoon shadow on dining table
    ctx.save();
    ctx.shadowColor = 'rgba(28, 16, 6, 0.48)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetX = 14;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = '#181a1d';
    ctx.beginPath();
    ctx.roundRect(outerX, outerY, outerW, outerH, T.cornerR + rim);
    ctx.fill();
    ctx.restore();

    // Outer bevelled dark cast-iron rim
    const rimGrad = ctx.createLinearGradient(outerX, outerY, outerX + outerW, outerY + outerH);
    rimGrad.addColorStop(0, '#4a4e54');
    rimGrad.addColorStop(0.22, '#34383e');
    rimGrad.addColorStop(0.55, '#25282d');
    rimGrad.addColorStop(0.86, '#1a1c20');
    rimGrad.addColorStop(1, '#121417');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.roundRect(outerX, outerY, outerW, outerH, T.cornerR + rim);
    ctx.fill();

    // Crisp metallic specular lip along upper-left rim edge
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.34)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(outerX + 2.5, outerY + 2.5, outerW - 5, outerH - 5, T.cornerR + rim - 2);
    ctx.stroke();

    // Recessed inner slope edge (depth bevel)
    const innerStepGrad = ctx.createLinearGradient(T.left, T.top, T.left + T.w, T.top + T.h);
    innerStepGrad.addColorStop(0, '#101214');
    innerStepGrad.addColorStop(0.45, '#191c20');
    innerStepGrad.addColorStop(1, '#393d44');
    ctx.fillStyle = innerStepGrad;
    ctx.beginPath();
    ctx.roundRect(T.left - 5, T.top - 5, T.w + 10, T.h + 10, T.cornerR + 4);
    ctx.fill();

    // Main flat obsidian-charcoal matte cast-iron tray floor
    const floorGrad = ctx.createRadialGradient(
      T.left + T.w * 0.24,
      T.top + T.h * 0.2,
      30,
      T.cx,
      T.cy,
      Math.max(T.w, T.h) * 0.78
    );
    floorGrad.addColorStop(0, '#2a2d33');
    floorGrad.addColorStop(0.42, '#212429');
    floorGrad.addColorStop(0.82, '#1a1c20');
    floorGrad.addColorStop(1, '#15171a');
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.roundRect(T.left, T.top, T.w, T.h, T.cornerR);
    ctx.fill();

    // Subtle real cast-iron matte micro-grain texture inside the tray
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(T.left, T.top, T.w, T.h, T.cornerR);
    ctx.clip();
    for (let i = 0; i < 4200; i++) {
      const gx = T.left + rand() * T.w;
      const gy = T.top + rand() * T.h;
      const bright = rand() > 0.5;
      ctx.fillStyle = bright ? 'rgba(255, 252, 245, 0.025)' : 'rgba(0, 0, 0, 0.05)';
      ctx.fillRect(gx, gy, 1.8, 1.8);
    }

    // Subtle brushed circular steel polish sheen across tray center
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.014)';
    ctx.lineWidth = 1;
    for (let r = 30; r < T.w * 0.75; r += 8) {
      ctx.beginPath();
      ctx.arc(T.cx, T.cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Inner ambient shadow hugged right along the top-left inner wall of the tray
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(T.left - 1, T.top - 1, T.w + 2, T.h + 2, T.cornerR);
    ctx.stroke();
    ctx.restore();

    this.stageBg = c;
  }

  // Carved natural beechwood kitchen spoon resting on the dining table
  buildWoodenSpoonSprite() {
    const w = 96;
    const h = 320;
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.translate(w * 0.5, h * 0.5);

    // Handle shaft
    const handleG = ctx.createLinearGradient(-12, 0, 12, 0);
    handleG.addColorStop(0, '#ebd0aa');
    handleG.addColorStop(0.45, '#d5ac79');
    handleG.addColorStop(1, '#a97b49');
    ctx.fillStyle = handleG;
    ctx.beginPath();
    ctx.moveTo(-7, -38);
    ctx.lineTo(7, -38);
    ctx.lineTo(10, 134);
    ctx.quadraticCurveTo(0, 148, -10, 134);
    ctx.closePath();
    ctx.fill();

    // Oval spoon bowl
    const bowlG = ctx.createRadialGradient(-8, -94, 4, 0, -86, 52);
    bowlG.addColorStop(0, '#f0d7b2');
    bowlG.addColorStop(0.55, '#d7ae7b');
    bowlG.addColorStop(1, '#a87846');
    ctx.fillStyle = bowlG;
    ctx.beginPath();
    ctx.ellipse(0, -88, 34, 54, 0, 0, Math.PI * 2);
    ctx.fill();

    // Recessed hollow of wooden spoon bowl
    const dipG = ctx.createRadialGradient(6, -82, 4, -2, -88, 36);
    dipG.addColorStop(0, '#dfb987');
    dipG.addColorStop(0.6, '#bf905c');
    dipG.addColorStop(1, '#996a3b');
    ctx.fillStyle = dipG;
    ctx.beginPath();
    ctx.ellipse(0, -89, 25, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fine wood grain lines along spoon
    ctx.strokeStyle = 'rgba(116, 74, 34, 0.16)';
    ctx.lineWidth = 1.2;
    for (let x = -12; x <= 12; x += 5) {
      ctx.beginPath();
      ctx.moveTo(x * 0.5, -132);
      ctx.quadraticCurveTo(x * 0.9, -20, x * 0.5, 132);
      ctx.stroke();
    }

    // Crisp rim highlight on sunlit left side of spoon bowl
    ctx.strokeStyle = 'rgba(255, 246, 228, 0.52)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -88, 31, 51, 0, Math.PI * 0.72, Math.PI * 1.48);
    ctx.stroke();

    this.spoonSprite = c;
  }

  // Soft warm afternoon sunlight beam slanting gently across the upper-left corner of the table
  buildSunOverlay() {
    const W = this.width;
    const H = this.height;
    const c = createCanvas(W, H);
    const ctx = c.getContext('2d');

    const g = ctx.createLinearGradient(0, 0, W * 0.72, H * 0.78);
    g.addColorStop(0, 'rgba(255, 246, 214, 0.14)');
    g.addColorStop(0.42, 'rgba(255, 244, 206, 0.06)');
    g.addColorStop(1, 'rgba(255, 244, 206, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    this.sunOverlay = c;
  }
}
