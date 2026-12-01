// High-speed pixel-lit 5,600-grain salt crystal renderer on a matte dark cast-iron tray,
// with live Faraday water-glass ripples, carved wooden spoon, and warm afternoon light.

export class ResonanceRenderer {
  constructor(canvas, sim, textures) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sim = sim;
    this.textures = textures;

    this.grainCanvas = document.createElement('canvas');
    this.grainCtx = null;
    this.grainImgData = null;
    this.grainBuf32 = null;

    this.allocateGrainBuffer();
  }

  setTextures(textures) {
    this.textures = textures;
    this.allocateGrainBuffer();
  }

  allocateGrainBuffer() {
    const T = this.sim.layout.tray;
    this.grainCanvas.width = Math.max(1, Math.round(T.w));
    this.grainCanvas.height = Math.max(1, Math.round(T.h));
    this.grainCtx = this.grainCanvas.getContext('2d');
    this.grainImgData = this.grainCtx.createImageData(this.grainCanvas.width, this.grainCanvas.height);
    this.grainBuf32 = new Uint32Array(this.grainImgData.data.buffer);
  }

  render() {
    const ctx = this.ctx;
    const sim = this.sim;
    const T = sim.layout.tray;

    ctx.save();

    // 1. Pre-rendered sunlit walnut dining table, cork coaster, and matte cast-iron baking tray
    ctx.drawImage(this.textures.stageBg, 0, 0, sim.width, sim.height);

    // 2. Subtle acoustic resonance sheen & expanding strike wave rings inside the dark iron tray
    this.drawTrayWaveRings(ctx);

    // 3. Render all 5,600 individual sunlit crystalline salt grains into pixel buffer & composite cleanly!
    this.renderSaltGrainBuffer();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(T.left, T.top, T.w, T.h, T.cornerR);
    ctx.clip();
    ctx.drawImage(this.grainCanvas, T.left, T.top);
    ctx.restore();

    // 4. Crystal glass of water on the cork coaster (with live Faraday standing-wave ripples!)
    this.drawWaterGlass(ctx);

    // 5. Carved beechwood kitchen spoon on the dining table (rocks playfully when tapped!)
    this.drawWoodenSpoon(ctx);

    // 6. Soft warm diagonal afternoon sunlight glow across upper-left corner
    ctx.drawImage(this.textures.sunOverlay, 0, 0, sim.width, sim.height);

    ctx.restore();
  }

  drawTrayWaveRings(ctx) {
    const sim = this.sim;
    const T = sim.layout.tray;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(T.left, T.top, T.w, T.h, T.cornerR);
    ctx.clip();

    // Subtle warm metallic shimmer when resonance blooms or morphs
    if (sim.plateGlow > 0.01) {
      const g = ctx.createRadialGradient(T.cx, T.cy, 20, T.cx, T.cy, T.w * 0.65);
      g.addColorStop(0, `rgba(255, 245, 220, ${sim.plateGlow * 0.08})`);
      g.addColorStop(1, 'rgba(255, 245, 220, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(T.left, T.top, T.w, T.h);
    }

    // Crisp faint acoustic tap shockwave rings on the dark iron plate
    for (const r of sim.waveRings) {
      ctx.strokeStyle = `rgba(255, 250, 236, ${r.alpha * 0.34})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Ultra-fast direct Uint32Array pixel splatting for 5,600 sparkling salt crystals!
  // Little-endian ABGR byte order: 0xAABBGGRR
  renderSaltGrainBuffer() {
    const sim = this.sim;
    const w = this.grainCanvas.width;
    const h = this.grainCanvas.height;
    const buf = this.grainBuf32;
    buf.fill(0);

    const gx = sim.gx;
    const gy = sim.gy;
    const gz = sim.gz;
    const gsize = sim.gsize;
    const gshade = sim.gshade;
    const count = sim.grainCount;

    const shadowColor = 0x66060708; // soft translucent dark micro-shadow on iron plate

    for (let i = 0; i < count; i++) {
      const z = gz[i];
      const baseX = gx[i] | 0;
      const baseY = gy[i] | 0;

      // Cast tiny dark micro-shadow beneath leaping airborne salt crystal!
      if (z > 1.2) {
        const sx = baseX + ((z * 0.35) | 0);
        const sy = baseY + ((z * 0.42) | 0);
        if (sx >= 1 && sx < w - 1 && sy >= 1 && sy < h - 1) {
          const si = sy * w + sx;
          if (buf[si] === 0) buf[si] = shadowColor;
          if (buf[si + 1] === 0) buf[si + 1] = shadowColor;
        }
      }

      const px = baseX;
      const py = baseY - ((z * 0.45) | 0);
      if (px < 2 || px >= w - 3 || py < 2 || py >= h - 3) continue;

      // Sunlight catchlight boost when leaping upward or piled on thick white nodal ridges!
      let lum = gshade[i] + (z > 1.5 ? 24 : 0);
      if (lum > 255) lum = 255;

      // Warm ivory-white crystalline salt hue (R slightly > G slightly > B for natural afternoon sunlight)
      const r = lum;
      const g = lum > 3 ? lum - 3 : lum;
      const b = lum > 10 ? lum - 10 : lum;
      const coreCol = (255 << 24) | (b << 16) | (g << 8) | r;

      // Slightly softer shaded bevel pixel on bottom-right edge of each crystal for 3D facet depth
      const sl = (lum * 0.78) | 0;
      const sb = sl > 8 ? sl - 8 : sl;
      const sg = sl > 3 ? sl - 3 : sl;
      const edgeCol = (218 << 24) | (sb << 16) | (sg << 8) | sl;

      const idx = py * w + px;
      const sz = gsize[i];

      // If another grain is already piled on this exact pixel, brighten to pure snow-white crest!
      const alreadyPiled = buf[idx] !== 0 && buf[idx] !== shadowColor;
      const finalCore = alreadyPiled ? 0xfff8fcff : coreCol;

      if (sz === 1) {
        // Fine salt grain (2x2 crisp crystal)
        buf[idx] = finalCore;
        buf[idx + 1] = edgeCol;
        buf[idx + w] = edgeCol;
        buf[idx + w + 1] = alreadyPiled ? coreCol : edgeCol;
      } else if (sz === 2) {
        // Medium kosher salt flake (2x3 / 3x2 faceted crystal)
        buf[idx] = finalCore;
        buf[idx + 1] = finalCore;
        buf[idx + w] = finalCore;
        buf[idx + w + 1] = edgeCol;
        buf[idx + 2] = edgeCol;
        buf[idx + w + 2] = edgeCol;
      } else {
        // Coarse sparkling sea-salt crystal (3x3 sunlit cluster)
        buf[idx] = finalCore;
        buf[idx + 1] = finalCore;
        buf[idx + 2] = edgeCol;
        buf[idx + w] = finalCore;
        buf[idx + w + 1] = finalCore;
        buf[idx + w + 2] = edgeCol;
        buf[idx + w * 2] = edgeCol;
        buf[idx + w * 2 + 1] = edgeCol;
      }
    }

    this.grainCtx.putImageData(this.grainImgData, 0, 0);
  }

  // Real clear drinking glass of water with live Faraday standing-wave ripples!
  drawWaterGlass(ctx) {
    const sim = this.sim;
    const G = sim.layout.glass;
    const cx = G.cx;
    const cy = G.cy;
    const r = G.r;

    ctx.save();

    // Soft glass refraction shadow + bright sunlit caustic crescent cast onto the coaster
    ctx.fillStyle = 'rgba(42, 26, 12, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx + 8, cy + 10, r * 1.02, r * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 248, 224, 0.34)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx + 12, cy + 13, r * 0.84, -0.35, 1.35);
    ctx.stroke();

    // Clear water interior inside the glass tumbler
    const waterG = ctx.createRadialGradient(cx - r * 0.24, cy - r * 0.24, 4, cx, cy, r);
    waterG.addColorStop(0, 'rgba(232, 246, 252, 0.72)');
    waterG.addColorStop(0.55, 'rgba(186, 218, 232, 0.56)');
    waterG.addColorStop(0.88, 'rgba(146, 184, 204, 0.64)');
    waterG.addColorStop(1, 'rgba(118, 156, 178, 0.74)');
    ctx.fillStyle = waterG;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
    ctx.fill();

    // LIVE FARADAY STANDING-WAVE RIPPLES inside the water glass (visually links acoustic vibration!)
    const vib = Math.min(1, sim.resonance * 0.9 + sim.glassPulse * 0.7);
    const ringCount = 5;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 5, 0, Math.PI * 2);
    ctx.clip();

    for (let i = 1; i <= ringCount; i++) {
      const baseR = (i / (ringCount + 0.4)) * (r - 8);
      const wobble = Math.sin(sim.glassRipplePhase - i * 1.35) * (1.2 + vib * 2.4);
      const alpha = (0.14 + vib * 0.48) * (1 - i / (ringCount + 2));

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 1.4 + vib * 1.1;
      ctx.beginPath();
      // When full resonance blooms, water shows delicate multi-petal Faraday star ripples!
      if (vib > 0.68) {
        const petals = 6 + (sim.modeIndex % 4) * 2;
        const steps = 48;
        for (let s = 0; s <= steps; s++) {
          const a = (s / steps) * Math.PI * 2;
          const rr = baseR + wobble + Math.cos(a * petals + sim.glassRipplePhase * 0.5) * (vib * 2.2);
          const px = cx + Math.cos(a) * rr;
          const py = cy + Math.sin(a) * rr;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else {
        ctx.arc(cx, cy, Math.max(2, baseR + wobble), 0, Math.PI * 2);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Thickened transparent glass tumbler rim
    ctx.strokeStyle = 'rgba(218, 236, 245, 0.78)';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(92, 118, 134, 0.46)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2.5, 0, Math.PI * 2);
    ctx.stroke();

    // Bright window specular reflection arcs on top glass rim
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r - 1.5, Math.PI * 0.98, Math.PI * 1.56);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 1.5, -0.1, 0.45);
    ctx.stroke();

    ctx.restore();
  }

  // Carved beechwood kitchen spoon resting on the table (rocks toward tray rim when tapped!)
  drawWoodenSpoon(ctx) {
    const sim = this.sim;
    const S = sim.layout.spoon;
    const sprite = this.textures.spoonSprite;
    if (!sprite) return;

    const knock = Math.sin(sim.spoonKnockAnim * Math.PI);
    const rot = S.angle + knock * 0.34;
    const shiftX = knock * 28;
    const shiftY = -knock * 8;

    ctx.save();
    ctx.translate(S.cx + shiftX, S.cy + shiftY);
    ctx.rotate(rot);

    // Directional afternoon contact shadow on wooden dining table
    ctx.save();
    ctx.translate(9 + knock * 6, 11 + knock * 4);
    ctx.fillStyle = 'rgba(38, 22, 8, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, -86, 33, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-8, -40, 16, 182, 8);
    ctx.fill();
    ctx.restore();

    ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);
    ctx.restore();
  }
}
