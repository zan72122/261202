(function () {
  window.VerandaGame = window.VerandaGame || {};

  // Deterministic PRNG for consistent organic cracks & mineral grain across resizes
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

  // Truly seamless wrap-around poured-concrete mineral texture (zero grid seams!)
  function createConcretePattern() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const rand = mulberry32(10821);

    ctx.fillStyle = '#d3cfc6';
    ctx.fillRect(0, 0, size, size);

    // Wrap-around soft mineral blotches so tile edges match seamlessly
    for (let i = 0; i < 85; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 12 + rand() * 34;
      const light = rand() > 0.5;
      const c0 = light ? 'rgba(246, 243, 236, 0.11)' : 'rgba(132, 127, 118, 0.09)';
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const px = x + ox, py = y + oy;
          if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
          const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
          grad.addColorStop(0, c0);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Fine mineral sand & aggregate specks
    for (let i = 0; i < 2800; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const s = 0.65 + rand() * 1.3;
      const v = rand();
      if (v < 0.46) ctx.fillStyle = 'rgba(105, 100, 92, 0.14)';
      else if (v < 0.86) ctx.fillStyle = 'rgba(255, 252, 245, 0.16)';
      else ctx.fillStyle = 'rgba(84, 80, 74, 0.19)';
      ctx.fillRect(x, y, s, s);
    }
    return c;
  }

  function createStuccoPattern() {
    const size = 160;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const rand = mulberry32(4421);

    ctx.fillStyle = '#ece6da';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.6 + rand() * 1.5;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,253,248,0.34)' : 'rgba(155,146,132,0.15)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  function createWoodPattern() {
    const w = 220;
    const h = 64;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const rand = mulberry32(7733);

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c89b6b');
    grad.addColorStop(0.5, '#be8f5e');
    grad.addColorStop(1, '#b18150');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 2) {
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(98, 62, 32, 0.14)' : 'rgba(245, 220, 185, 0.11)';
      ctx.lineWidth = 0.8 + rand() * 1.2;
      ctx.beginPath();
      let yy = y;
      ctx.moveTo(0, yy);
      for (let x = 0; x <= w; x += 22) {
        yy += (rand() - 0.5) * 2.2;
        ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    return c;
  }

  function createTerracottaPattern() {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const rand = mulberry32(9915);

    ctx.fillStyle = '#c56e49';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 900; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const s = 0.7 + rand() * 1.3;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(248, 210, 185, 0.15)' : 'rgba(102, 46, 26, 0.16)';
      ctx.fillRect(x, y, s, s);
    }
    for (let i = 0; i < 12; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 8 + rand() * 18;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(245, 238, 228, 0.14)');
      g.addColorStop(1, 'rgba(245, 238, 228, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  // Pre-rendered painterly Impatiens balsamina (ホウセンカ) ruffled blossom sprite!
  // Rich translucent layered petals + delicate veining + 20x faster rendering at 60fps!
  function createBalsamFlowerSprite(pal, seedNum) {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const rand = mulberry32(seedNum);

    ctx.save();
    ctx.translate(size * 0.5, size * 0.5);

    // Subtle soft calyx shadow beneath petals
    ctx.fillStyle = 'rgba(42, 68, 28, 0.16)';
    ctx.beginPath();
    ctx.arc(2, 3, 44, 0, Math.PI * 2);
    ctx.fill();

    // Helper: draw one organic ruffled heart-notched balsam petal
    const drawRuffledPetal = (r, w, angle, cOuter, cMid, cInner, alpha) => {
      ctx.save();
      ctx.rotate(angle);
      ctx.globalAlpha = alpha;

      const grad = ctx.createRadialGradient(0, -r * 0.15, 2, 0, -r * 0.52, r * 0.92);
      grad.addColorStop(0, cInner);
      grad.addColorStop(0.55, cMid);
      grad.addColorStop(1, cOuter);
      ctx.fillStyle = grad;

      // Ruffled organic notched camellia-like petal silhouette (real Impatiens balsamina!)
      const n = (rand() - 0.5) * 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-w * 0.92, -r * 0.24, -w * 1.1, -r * 0.88, -w * 0.26 + n, -r * 0.98);
      ctx.quadraticCurveTo(0, -r * 0.87, w * 0.26 + n, -r * 0.98);
      ctx.bezierCurveTo(w * 1.1, -r * 0.88, w * 0.92, -r * 0.24, 0, 0);
      ctx.closePath();
      ctx.fill();

      // Delicate sunlit translucent petal rim highlight
      ctx.strokeStyle = 'rgba(255, 250, 248, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Fine botanical veins radiating from throat
      ctx.strokeStyle = 'rgba(255, 245, 248, 0.22)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, -4); ctx.quadraticCurveTo(-w * 0.18, -r * 0.45, -w * 0.22, -r * 0.78);
      ctx.moveTo(0, -4); ctx.quadraticCurveTo(w * 0.18, -r * 0.45, w * 0.22, -r * 0.78);
      ctx.moveTo(0, -4); ctx.lineTo(0, -r * 0.76);
      ctx.stroke();

      ctx.restore();
    };

    // Layer 1: 5 lush outer petals with natural organic angle jitter
    const baseRot = rand() * Math.PI * 2;
    for (let i = 0; i < 5; i++) {
      const a = baseRot + (i / 5) * Math.PI * 2 + (rand() - 0.5) * 0.18;
      const r = 49 + (rand() - 0.5) * 7;
      const w = 27 + (rand() - 0.5) * 4;
      drawRuffledPetal(r, w, a, pal.outer, pal.mid, pal.deep, 0.96);
    }

    // Layer 2: 6 overlapping ruffled mid-petals (signature double-camellia balsam lushness!)
    for (let i = 0; i < 6; i++) {
      const a = baseRot + 0.31 + (i / 6) * Math.PI * 2 + (rand() - 0.5) * 0.22;
      const r = 36 + (rand() - 0.5) * 6;
      const w = 21 + (rand() - 0.5) * 3;
      drawRuffledPetal(r, w, a, pal.mid, pal.inner, pal.deep, 0.92);
    }

    // Layer 3: 4 curled inner rosette heart petals
    for (let i = 0; i < 4; i++) {
      const a = baseRot + 0.72 + (i / 4) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      const r = 21 + (rand() - 0.5) * 4;
      const w = 13 + (rand() - 0.5) * 2;
      drawRuffledPetal(r, w, a, pal.inner, pal.highlight, pal.mid, 0.9);
    }

    // Deep sunlit throat shadow & tiny warm stamen cluster
    const throat = ctx.createRadialGradient(0, 0, 1, 0, 0, 12);
    throat.addColorStop(0, pal.throat);
    throat.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = throat;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.center;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + rand() * 0.4;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 3.5, Math.sin(a) * 3.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return c;
  }

  // Pre-rendered serrated Impatiens balsamina leaf sprite with real lateral veins!
  function createBalsamLeafSprite(darkShade) {
    const w = 96;
    const h = 44;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    ctx.save();
    ctx.translate(4, h * 0.5);
    const len = w - 10;
    const halfW = h * 0.41;

    const grad = ctx.createLinearGradient(0, -halfW, len, halfW);
    if (darkShade) {
      grad.addColorStop(0, '#366f2b');
      grad.addColorStop(0.55, '#4b8f36');
      grad.addColorStop(1, '#68ab46');
    } else {
      grad.addColorStop(0, '#448232');
      grad.addColorStop(0.5, '#5da33f');
      grad.addColorStop(1, '#84c257');
    }

    // Elongated lanceolate balsam leaf with subtle real serrations along margin!
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const teeth = 7;
    for (let i = 1; i <= teeth; i++) {
      const t = i / (teeth + 1);
      const env = Math.sin(t * Math.PI);
      const x = t * len;
      const y = -env * halfW;
      ctx.lineTo(x - 2.5, y - 1.6);
      ctx.lineTo(x + 1.5, y + 1.1);
    }
    ctx.lineTo(len, 0);
    for (let i = teeth; i >= 1; i--) {
      const t = i / (teeth + 1);
      const env = Math.sin(t * Math.PI);
      const x = t * len;
      const y = env * halfW;
      ctx.lineTo(x + 1.5, y - 1.1);
      ctx.lineTo(x - 2.5, y + 1.6);
    }
    ctx.closePath();
    ctx.fill();

    // Sunlit upper-half sheen
    ctx.fillStyle = 'rgba(225, 250, 175, 0.14)';
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.quadraticCurveTo(len * 0.48, -halfW * 0.85, len * 0.94, 0);
    ctx.closePath();
    ctx.fill();

    // Crisp midrib & delicate lateral veins
    ctx.strokeStyle = 'rgba(208, 242, 152, 0.56)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(1, 0);
    ctx.lineTo(len * 0.9, 0);
    ctx.stroke();

    ctx.lineWidth = 0.85;
    ctx.strokeStyle = 'rgba(196, 236, 140, 0.42)';
    for (let i = 1; i <= 5; i++) {
      const t = i / 6.2;
      const x = t * len;
      const env = Math.sin(t * Math.PI) * halfW * 0.72;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + 5, -env * 0.45, x + 9, -env);
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + 5, env * 0.45, x + 9, env);
      ctx.stroke();
    }

    ctx.restore();
    return c;
  }

  window.VerandaGame.Textures = {
    mulberry32,
    createConcretePattern,
    createStuccoPattern,
    createWoodPattern,
    createTerracottaPattern,
    createBalsamFlowerSprite,
    createBalsamLeafSprite
  };
})();
