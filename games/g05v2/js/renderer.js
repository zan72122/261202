// Dimensional front-view kitchen renderer: sunlit tiles, oak table, tabletop induction warmer,
// borosilicate glass pot with specular reflections & steam, dynamic glass lid, ceramic bowl,
// and volumetric rigid-body popcorn & corn kernels.

export class KitchenRenderer {
  constructor(canvas, sim, textures) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sim = sim;
    this.textures = textures;
  }

  setTextures(textures) {
    this.textures = textures;
  }

  render() {
    const ctx = this.ctx;
    const sim = this.sim;
    const L = sim.layout;
    const P = L.pot;

    ctx.save();

    // 1. Sunlit home kitchen backsplash & honey-oak wooden table
    ctx.drawImage(this.textures.kitchenBg, 0, 0, sim.width, sim.height);

    // 2. Subtle floating golden dust motes in the kitchen window sunbeams
    this.drawDustMotes(ctx);

    // 3. Tabletop induction warmer with glowing amber ceramic heat ring & tactile rotary dial
    this.drawTabletopWarmer(ctx);

    // 4. White ceramic serving bowl (back interior hollow)
    this.drawCeramicBowlBack(ctx);

    // 5. Glass pot rear wall, back rim & shimmering melted golden butter pool
    this.drawGlassPotBack(ctx);

    // 6. Split rigid bodies cleanly: inside-pot vs outside/overflowing for true glass depth!
    const insidePot = [];
    const outsidePot = [];
    for (const b of sim.bodies) {
      if (!b.escapedPot || (b.x > P.left - 4 && b.x < P.right + 4 && b.y > P.topY - 8 && b.y < P.bottomY + 12)) {
        insidePot.push(b);
      } else {
        outsidePot.push(b);
      }
    }

    // 6a. Kernels & popcorn inside the glass pot (behind front glass sheen)
    this.drawBodies(ctx, insidePot, false);

    // 7. Front curved borosilicate glass pot wall, side handles, steam mist & glossy rim
    this.drawGlassPotFront(ctx);

    // 8. Overflowing / airborne / table / bowl popcorn (with grounded shadows on oak table!)
    this.drawBodies(ctx, outsidePot, true);

    // 9. White ceramic serving bowl (front glazed exterior rim so popcorn sits inside it!)
    this.drawCeramicBowlFront(ctx);

    // 10. Dynamic curved glass lid with round wooden knob
    this.drawGlassLid(ctx);

    // 11. Warm rising steam wisps & snappy pop-burst puffs
    this.drawPuffsAndSteam(ctx);

    ctx.restore();
  }

  drawDustMotes(ctx) {
    const sim = this.sim;
    ctx.save();
    for (const m of sim.dustMotes) {
      const a = 0.14 + 0.16 * Math.sin(m.phase * 1.4);
      ctx.fillStyle = `rgba(255, 250, 228, ${a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawTabletopWarmer(ctx) {
    const sim = this.sim;
    const W = sim.layout.warmer;
    const P = sim.layout.pot;

    ctx.save();

    // Grounded contact shadow on honey-oak table
    ctx.fillStyle = 'rgba(58, 36, 16, 0.32)';
    ctx.beginPath();
    ctx.ellipse(W.cx, W.bottomY + 5, W.w * 0.52, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm ceramic induction top surface (slight perspective trapezoid)
    const topGrad = ctx.createLinearGradient(W.left, W.topY, W.right, W.topY);
    topGrad.addColorStop(0, '#30343a');
    topGrad.addColorStop(0.5, '#42474f');
    topGrad.addColorStop(1, '#2a2e33');
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.moveTo(W.left + 16, W.topY - 8);
    ctx.lineTo(W.right - 16, W.topY - 8);
    ctx.lineTo(W.right, W.topY + 6);
    ctx.lineTo(W.left, W.topY + 6);
    ctx.closePath();
    ctx.fill();

    // Glowing warm amber-orange ceramic heat coil ring right under the glass pot!
    const heatGlow = Math.max(0.08, sim.heat + sim.heatPulse * 0.2);
    const glowG = ctx.createRadialGradient(P.cx, W.topY - 1, 14, P.cx, W.topY - 1, P.w * 0.48);
    glowG.addColorStop(0, `rgba(255, 168, 56, ${Math.min(0.85, heatGlow * 0.72)})`);
    glowG.addColorStop(0.62, `rgba(255, 108, 28, ${Math.min(0.75, heatGlow * 0.62)})`);
    glowG.addColorStop(1, 'rgba(255, 92, 20, 0)');
    ctx.fillStyle = glowG;
    ctx.beginPath();
    ctx.ellipse(P.cx, W.topY - 1, P.w * 0.48, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Front brushed charcoal housing body
    const bodyGrad = ctx.createLinearGradient(0, W.topY + 4, 0, W.bottomY);
    bodyGrad.addColorStop(0, '#464b54');
    bodyGrad.addColorStop(0.22, '#343840');
    bodyGrad.addColorStop(0.85, '#25282e');
    bodyGrad.addColorStop(1, '#1a1c20');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(W.left, W.topY + 4, W.w, W.h - 4, [6, 6, 12, 12]);
    ctx.fill();

    // Brushed metallic upper bezel highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(W.left + 8, W.topY + 5.5);
    ctx.lineTo(W.right - 8, W.topY + 5.5);
    ctx.stroke();

    // Warm subtle LED heat dots along front panel (purely visual heat progression, zero text!)
    const ledCount = 6;
    const ledStartX = W.left + 38;
    const ledY = W.topY + W.h * 0.56;
    for (let i = 0; i < ledCount; i++) {
      const thresh = (i + 1) / (ledCount + 0.5);
      const lit = sim.heat >= thresh * 0.88;
      const lx = ledStartX + i * 24;
      if (lit) {
        const lg = ctx.createRadialGradient(lx, ledY, 1, lx, ledY, 10);
        lg.addColorStop(0, '#ffcf6e');
        lg.addColorStop(0.45, '#ff7d24');
        lg.addColorStop(1, 'rgba(255, 110, 20, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ledY, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = lit ? '#ffe6a3' : 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.arc(lx, ledY, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tactile brushed-aluminum rotary temperature dial (right front bezel)
    ctx.save();
    ctx.translate(W.dialX, W.dialY);

    // Subtle glowing ring around dial before avalanche to invite touching
    if (sim.phase === 'warming') {
      const pulse = 0.25 + 0.2 * Math.sin(sim.elapsed * 3.0);
      ctx.strokeStyle = `rgba(255, 188, 92, ${pulse + sim.heatPulse * 0.4})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, W.dialR + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Dial base shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.arc(1.5, 2.5, W.dialR, 0, Math.PI * 2);
    ctx.fill();

    // Brushed metallic dial face
    const dGrad = ctx.createRadialGradient(-6, -6, 2, 0, 0, W.dialR);
    dGrad.addColorStop(0, '#e8e4dc');
    dGrad.addColorStop(0.65, '#b8b2a6');
    dGrad.addColorStop(1, '#7c776e');
    ctx.fillStyle = dGrad;
    ctx.beginPath();
    ctx.arc(0, 0, W.dialR, 0, Math.PI * 2);
    ctx.fill();

    // Rotating pointer ridge & amber indicator dot
    ctx.rotate(sim.dialAngle);
    ctx.fillStyle = '#33363c';
    ctx.beginPath();
    ctx.roundRect(-2.5, -W.dialR + 3, 5, 11, 2.5);
    ctx.fill();
    ctx.fillStyle = '#ff8e2b';
    ctx.beginPath();
    ctx.arc(0, -W.dialR + 6, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  drawCeramicBowlBack(ctx) {
    const B = this.sim.layout.bowl;
    ctx.save();

    // Grounded shadow beneath ceramic bowl on checkered kitchen cloth
    ctx.fillStyle = 'rgba(72, 46, 22, 0.24)';
    ctx.beginPath();
    ctx.ellipse(B.cx, B.bottomY + 3, B.botHalfW * 1.12, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bowl back interior hollow ellipse
    const inGrad = ctx.createLinearGradient(B.cx, B.topY - 14, B.cx, B.bottomY);
    inGrad.addColorStop(0, '#dcd4c6');
    inGrad.addColorStop(0.5, '#ede7db');
    inGrad.addColorStop(1, '#cfc6b6');
    ctx.fillStyle = inGrad;
    ctx.beginPath();
    ctx.ellipse(B.cx, B.topY, B.topHalfW, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Interior lower depth wall
    ctx.beginPath();
    ctx.moveTo(B.leftTopX, B.topY);
    ctx.quadraticCurveTo(B.leftBotX - 6, B.bottomY, B.cx, B.bottomY);
    ctx.quadraticCurveTo(B.rightBotX + 6, B.bottomY, B.rightTopX, B.topY);
    ctx.closePath();
    ctx.fillStyle = '#e5dfd2';
    ctx.fill();

    ctx.restore();
  }

  drawCeramicBowlFront(ctx) {
    const B = this.sim.layout.bowl;
    ctx.save();

    // Curved glazed cream-white ceramic exterior body
    const extGrad = ctx.createLinearGradient(B.leftTopX, B.topY, B.rightTopX, B.bottomY);
    extGrad.addColorStop(0, '#ffffff');
    extGrad.addColorStop(0.28, '#faf6ee');
    extGrad.addColorStop(0.7, '#e8e0d2');
    extGrad.addColorStop(1, '#cfc5b4');

    ctx.fillStyle = extGrad;
    ctx.beginPath();
    ctx.moveTo(B.leftTopX, B.topY);
    ctx.quadraticCurveTo(B.leftBotX - 10, B.bottomY + 2, B.leftBotX + 6, B.bottomY);
    ctx.lineTo(B.rightBotX - 6, B.bottomY);
    ctx.quadraticCurveTo(B.rightBotX + 10, B.bottomY + 2, B.rightTopX, B.topY);
    // Front curved rim arc dips downward slightly for perspective!
    ctx.quadraticCurveTo(B.cx, B.topY + 26, B.leftTopX, B.topY);
    ctx.closePath();
    ctx.fill();

    // Cozy ceramic dusty-blue rim accent line
    ctx.strokeStyle = 'rgba(104, 140, 174, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(B.leftTopX + 2, B.topY + 6);
    ctx.quadraticCurveTo(B.cx, B.topY + 32, B.rightTopX - 2, B.topY + 6);
    ctx.stroke();

    // Crisp glazed rim highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(B.leftTopX, B.topY);
    ctx.quadraticCurveTo(B.cx, B.topY + 24, B.rightTopX, B.topY);
    ctx.stroke();

    // Soft studio specular gleam on left curve of ceramic bowl
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.beginPath();
    ctx.ellipse(B.leftTopX + 34, B.topY + 52, 12, 30, -0.24, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawGlassPotBack(ctx) {
    const sim = this.sim;
    const P = sim.layout.pot;

    ctx.save();

    // Subtle cool borosilicate rear glass wall tint
    const backGrad = ctx.createLinearGradient(P.left, P.topY, P.right, P.bottomY);
    backGrad.addColorStop(0, 'rgba(222, 238, 246, 0.24)');
    backGrad.addColorStop(0.5, 'rgba(245, 250, 252, 0.14)');
    backGrad.addColorStop(1, 'rgba(212, 232, 242, 0.26)');

    ctx.fillStyle = backGrad;
    ctx.beginPath();
    ctx.roundRect(P.left - 5, P.topY, P.w + 10, P.h + 4, [6, 6, 26, 26]);
    ctx.fill();

    // Curved rear rim ellipse
    ctx.strokeStyle = 'rgba(202, 224, 236, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(P.cx, P.topY + 2, P.w * 0.5 + 4, 11, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Warm golden melted butter pool shimmering at the bottom of the glass pot!
    const butterH = 18;
    const bGrad = ctx.createLinearGradient(P.left, P.bottomY - butterH, P.right, P.bottomY);
    bGrad.addColorStop(0, 'rgba(246, 198, 66, 0.52)');
    bGrad.addColorStop(0.5, 'rgba(255, 222, 102, 0.68)');
    bGrad.addColorStop(1, 'rgba(235, 178, 48, 0.52)');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.roundRect(P.left + 4, P.bottomY - butterH, P.w - 8, butterH + 2, [4, 4, 20, 20]);
    ctx.fill();

    // Tiny sizzling butter shimmer bubbles along pot bottom when warming
    if (sim.heat > 0.22) {
      ctx.fillStyle = `rgba(255, 252, 224, ${0.35 + sim.heat * 0.35})`;
      for (let i = 0; i < 9; i++) {
        const bx = P.left + 26 + ((i * 39 + Math.sin(sim.elapsed * 4 + i) * 10) % (P.w - 52));
        const by = P.bottomY - 6 - Math.abs(Math.sin(sim.elapsed * 7 + i * 2.1)) * 7;
        ctx.beginPath();
        ctx.arc(bx, by, 2.2 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  drawGlassPotFront(ctx) {
    const sim = this.sim;
    const P = sim.layout.pot;

    ctx.save();

    // 1. Curved borosilicate glass side handles (left & right!)
    ctx.lineCap = 'round';
    const handleY = P.topY + 58;
    for (const side of [-1, 1]) {
      const hx = side === -1 ? P.left - 5 : P.right + 5;
      // Outer glass handle loop
      ctx.strokeStyle = 'rgba(176, 204, 220, 0.62)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(hx, handleY, 26, side === -1 ? Math.PI * 0.58 : -Math.PI * 0.42, side === -1 ? Math.PI * 1.42 : Math.PI * 0.42);
      ctx.stroke();

      // Inner bright specular highlight on glass handle
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(hx, handleY - 1, 26, side === -1 ? Math.PI * 0.68 : -Math.PI * 0.32, side === -1 ? Math.PI * 1.32 : Math.PI * 0.32);
      ctx.stroke();
    }

    // 2. Subtle warm steam condensation fog on upper inside of glass pot as heat rises
    if (sim.heat > 0.35 && sim.phase !== 'mountain') {
      const mistA = Math.min(0.22, (sim.heat - 0.35) * 0.32);
      const mistG = ctx.createLinearGradient(0, P.topY, 0, P.topY + P.h * 0.55);
      mistG.addColorStop(0, `rgba(255, 253, 248, ${mistA})`);
      mistG.addColorStop(1, 'rgba(255, 253, 248, 0)');
      ctx.fillStyle = mistG;
      ctx.beginPath();
      ctx.roundRect(P.left - 2, P.topY + 2, P.w + 4, P.h * 0.55, [4, 4, 0, 0]);
      ctx.fill();
    }

    // 3. Curved cylindrical glass specular window reflections (left primary gleam + right subtle bounce!)
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(P.left - 5, P.topY, P.w + 10, P.h + 4, [6, 6, 26, 26]);
    ctx.clip();

    // Primary broad vertical window highlight on left curve
    const leftGlint = ctx.createLinearGradient(P.left + 10, 0, P.left + 62, 0);
    leftGlint.addColorStop(0, 'rgba(255, 255, 255, 0)');
    leftGlint.addColorStop(0.32, 'rgba(255, 255, 255, 0.42)');
    leftGlint.addColorStop(0.58, 'rgba(255, 255, 255, 0.16)');
    leftGlint.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = leftGlint;
    ctx.fillRect(P.left + 10, P.topY + 12, 54, P.h - 28);

    // Narrow crisp specular rib on far left edge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.fillRect(P.left + 6, P.topY + 14, 5, P.h - 32);

    // Secondary soft cool reflection streak on right curve
    const rightGlint = ctx.createLinearGradient(P.right - 34, 0, P.right - 6, 0);
    rightGlint.addColorStop(0, 'rgba(255, 255, 255, 0)');
    rightGlint.addColorStop(0.55, 'rgba(244, 252, 255, 0.34)');
    rightGlint.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = rightGlint;
    ctx.fillRect(P.right - 34, P.topY + 14, 28, P.h - 30);

    // Subtle thickened refracted glass base
    const baseGlass = ctx.createLinearGradient(0, P.bottomY - 12, 0, P.bottomY + 6);
    baseGlass.addColorStop(0, 'rgba(255, 255, 255, 0)');
    baseGlass.addColorStop(0.55, 'rgba(218, 236, 245, 0.42)');
    baseGlass.addColorStop(1, 'rgba(130, 162, 180, 0.55)');
    ctx.fillStyle = baseGlass;
    ctx.fillRect(P.left - 6, P.bottomY - 12, P.w + 12, 18);
    ctx.restore();

    // 4. Crisp borosilicate glass outer wall outline & thickened wall refraction edges
    ctx.strokeStyle = 'rgba(150, 182, 200, 0.68)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.roundRect(P.left - 5, P.topY, P.w + 10, P.h + 4, [6, 6, 26, 26]);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(P.left - 2.5, P.topY + 2, P.w + 5, P.h, [4, 4, 23, 23]);
    ctx.stroke();

    // 5. Front curved glass lip rim
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(P.cx, P.topY + 2, P.w * 0.5 + 5, 11, 0, 0, Math.PI);
    ctx.stroke();

    ctx.restore();
  }

  drawGlassLid(ctx) {
    const sim = this.sim;
    const lid = sim.lid;
    const hw = lid.halfW;

    ctx.save();
    ctx.translate(lid.x, lid.y);
    ctx.rotate(lid.angle);

    // Subtle dome glass shadow on the pot rim (or oak table when detached)
    ctx.fillStyle = 'rgba(64, 48, 32, 0.16)';
    ctx.beginPath();
    ctx.ellipse(0, 6, hw * 0.96, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Curved borosilicate glass dome body
    const domeG = ctx.createLinearGradient(-hw, -42, hw, 4);
    domeG.addColorStop(0, 'rgba(235, 246, 252, 0.56)');
    domeG.addColorStop(0.35, 'rgba(255, 255, 255, 0.34)');
    domeG.addColorStop(0.75, 'rgba(216, 234, 245, 0.42)');
    domeG.addColorStop(1, 'rgba(180, 206, 222, 0.58)');
    ctx.fillStyle = domeG;

    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.quadraticCurveTo(-hw * 0.65, -44, 0, -46);
    ctx.quadraticCurveTo(hw * 0.65, -44, hw, 0);
    ctx.quadraticCurveTo(0, 12, -hw, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle warm steam condensation haze inside glass lid
    if (sim.heat > 0.3) {
      ctx.fillStyle = `rgba(255, 252, 244, ${Math.min(0.24, (sim.heat - 0.3) * 0.32)})`;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.88, -2);
      ctx.quadraticCurveTo(0, -40, hw * 0.88, -2);
      ctx.closePath();
      ctx.fill();
    }

    // Bright curved studio window reflection arc on left half of glass dome!
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-hw * 0.72, -10);
    ctx.quadraticCurveTo(-hw * 0.42, -34, -hw * 0.14, -38);
    ctx.stroke();

    // Thin brushed stainless-steel lid edge collar
    ctx.strokeStyle = 'rgba(148, 166, 178, 0.88)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.quadraticCurveTo(0, 11, hw, 0);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.84)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-hw + 3, -1);
    ctx.quadraticCurveTo(-hw * 0.65, -44, 0, -46);
    ctx.quadraticCurveTo(hw * 0.65, -44, hw - 3, -1);
    ctx.stroke();

    // Tactile smooth turned-oak wooden lid knob on top!
    // Metal washer neck
    ctx.fillStyle = '#9aa2aa';
    ctx.beginPath();
    ctx.roundRect(-9, -54, 18, 10, 3);
    ctx.fill();

    // Smooth round wooden handle
    const knobG = ctx.createRadialGradient(-7, -69, 3, 0, -64, 24);
    knobG.addColorStop(0, '#eac79a');
    knobG.addColorStop(0.55, '#c6935a');
    knobG.addColorStop(1, '#8c5d30');
    ctx.fillStyle = knobG;
    ctx.beginPath();
    ctx.ellipse(0, -64, 23, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft sunlit highlight on wooden knob
    ctx.fillStyle = 'rgba(255, 248, 232, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-7, -70, 9, 4.5, -0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawBodies(ctx, list, castTableShadows) {
    const L = this.sim.layout;
    const kernelSprites = this.textures.sprites.kernel;
    const popSprites = this.textures.sprites.popcorn;

    // 1. Optional grounded contact shadows for popcorn resting near the oak wooden table
    if (castTableShadows) {
      ctx.save();
      for (const b of list) {
        const distFromTable = L.tableSurfaceY + 6 - (b.y + b.r * 0.88);
        if (distFromTable < 48) {
          const alpha = Math.max(0, (1 - distFromTable / 48) * 0.24);
          ctx.fillStyle = `rgba(68, 42, 18, ${alpha})`;
          ctx.beginPath();
          ctx.ellipse(b.x + 2, L.tableSurfaceY + 5, b.r * 0.82, 6.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 2. Render each kernel & volumetric popcorn puff
    for (const b of list) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      if (b.kind === 'popcorn') {
        const sprite = popSprites[b.popVariant % popSprites.length];
        // Elastic bouncy pop-in squash/overshoot on fresh explosion!
        const bounce = 1 + Math.sin(b.popScaleAnim * Math.PI) * 0.24;
        const drawSize = b.r * 2.52 * bounce;
        ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
      } else {
        const sprite = kernelSprites[b.kernelVariant % kernelSprites.length];
        const swell = b.kind === 'swelling' ? 1.32 : 1.0;
        const drawSize = b.r * 3.1 * swell;
        ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
      }

      ctx.restore();
    }
  }

  drawPuffsAndSteam(ctx) {
    const sim = this.sim;

    // Snappy pop-burst starch puffs
    for (const p of sim.puffs) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 250, 232, ${p.alpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();

      const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r * 0.9);
      g.addColorStop(0, `rgba(255, 253, 240, ${p.alpha * 0.45})`);
      g.addColorStop(1, 'rgba(255, 253, 240, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Soft feathered rising warm butter steam curls
    for (const s of sim.steams) {
      const g = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.r);
      g.addColorStop(0, `rgba(255, 253, 246, ${s.alpha})`);
      g.addColorStop(0.55, `rgba(255, 252, 244, ${s.alpha * 0.48})`);
      g.addColorStop(1, 'rgba(255, 252, 244, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
