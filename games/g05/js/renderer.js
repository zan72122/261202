// Layered realistic 2D Canvas renderer for the neighborhood park drinking fountain
// and giant sky-mirror puddle transformation.

export class ParkRenderer {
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
    const W = sim.width;
    const H = sim.height;

    ctx.save();

    // 1. Dry sunlit neighborhood park ground (gravel, concrete apron, lawn corner)
    ctx.drawImage(this.textures.dryGround, 0, 0, W, H);

    // 2. Damp splash spots around fountain before overflow
    if (sim.overflowState === 'before' && sim.wetSpots.length > 0) {
      for (const ws of sim.wetSpots) {
        const g = ctx.createRadialGradient(ws.x, ws.y, 1, ws.x, ws.y, ws.r);
        g.addColorStop(0, `rgba(74, 68, 60, ${ws.alpha * 0.45})`);
        g.addColorStop(0.7, `rgba(74, 68, 60, ${ws.alpha * 0.25})`);
        g.addColorStop(1, 'rgba(74, 68, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ws.x, ws.y, ws.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Concrete drinking fountain basin base & iron drain grate
    this.drawBasinStructure(ctx);

    // 4. Submerged pebbles inside basin (before overflow)
    if (sim.overflowState === 'before') {
      for (const item of sim.items) {
        if (item.submerged && item.inWater) {
          this.drawItem(ctx, item, true);
        }
      }
    }

    // 5. Pinned leaves resting on the iron drain grate (visible under shallow/rising water)
    for (const item of sim.items) {
      if (item.pinnedOnDrain && item.draggedBy === null) {
        this.drawItem(ctx, item, false);
      }
    }

    // 6. Basin water layer (rising meniscus, sky glint, ripples, faucet impact foam)
    this.drawBasinWater(ctx);

    // 7. THE ONE BIG CHANGE: Expanding / Full Giant Sky-Mirror Puddle!
    if (sim.overflowState !== 'before') {
      this.drawSkyMirrorPuddle(ctx);
    }

    // 8. Non-pinned, non-submerged, non-airborne items (resting on dry ground or floating on mirror!)
    for (const item of sim.items) {
      if (item.pinnedOnDrain || item.submerged || item.draggedBy !== null || item.z > 2) continue;
      this.drawItem(ctx, item, false);
    }

    // 9. Concrete water pillar, brushed-brass faucet, and sparkling water stream
    this.drawFountainPillarAndFaucet(ctx);

    // 10. Subtle swaying dappled park canopy shadow (木漏れ日)
    this.drawDappledSunlight(ctx);

    // 11. Airborne / dragged items (floating above shadows!)
    for (const item of sim.items) {
      if (item.draggedBy === null && item.z <= 2) continue;
      this.drawItem(ctx, item, false);
    }

    // 12. Cute real park sparrow (スズメ)
    this.drawSparrow(ctx);

    // 13. Splash droplets & gentle breeze puffs
    this.drawDropletsAndPuffs(ctx);

    ctx.restore();
  }

  drawBasinStructure(ctx) {
    ctx.drawImage(this.textures.basinLayer, 0, 0, this.sim.width, this.sim.height);
  }

  drawBasinWater(ctx) {
    const sim = this.sim;
    const L = sim.layout;
    const B = L.basin;
    const lvl = sim.waterLevel; // 0.12 .. 1.0

    ctx.save();

    // As water level rises from 0.12 to 1.0, the visible water surface expands to fill the sloped basin bowl!
    const fillScale = 0.62 + lvl * 0.42; // reaches >1.0 right at the concrete rim lip!
    const wrx = Math.min(B.rx + 4, B.rx * fillScale);
    const wry = Math.min(B.ry + 4, B.ry * fillScale);

    ctx.beginPath();
    ctx.ellipse(B.cx, B.cy, wrx, wry, 0, 0, Math.PI * 2);
    ctx.clip();

    // Water body tint — deepens & becomes more reflective of the sky as the basin fills up!
    const waterGrad = ctx.createRadialGradient(
      B.cx + wrx * 0.2,
      B.cy - wry * 0.25,
      10,
      B.cx,
      B.cy,
      wrx * 1.1
    );
    const skyAlpha = 0.22 + lvl * 0.44;
    waterGrad.addColorStop(0, `rgba(176, 224, 248, ${skyAlpha})`);
    waterGrad.addColorStop(0.55, `rgba(110, 178, 220, ${skyAlpha * 0.92})`);
    waterGrad.addColorStop(1, `rgba(74, 134, 176, ${skyAlpha * 0.95})`);
    ctx.fillStyle = waterGrad;
    ctx.fillRect(B.cx - wrx - 4, B.cy - wry - 4, wrx * 2 + 8, wry * 2 + 8);

    // Hint of sky reflection inside the rising basin (foreshadows the giant mirror!)
    if (lvl > 0.3 && sim.overflowState === 'before') {
      ctx.save();
      ctx.globalAlpha = Math.max(0, (lvl - 0.28) * 0.52);
      ctx.drawImage(this.textures.skyBase, 0, 0, sim.width, sim.height);
      ctx.restore();
    }

    // Basin water ripples
    for (const r of sim.ripples) {
      if (Math.hypot(r.x - B.cx, r.y - B.cy) > B.rx * 1.4) continue;
      ctx.strokeStyle = `rgba(255, 255, 255, ${r.alpha * 0.65})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Sparkling white splash foam where the faucet stream hits the basin water
    const foamR = 11 + sim.faucetFlow * 16 + Math.sin(sim.elapsed * 18) * 2.5;
    const foamGrad = ctx.createRadialGradient(L.impact.x, L.impact.y, 1, L.impact.x, L.impact.y, foamR);
    foamGrad.addColorStop(0, `rgba(255, 255, 255, ${0.58 + sim.faucetFlow * 0.35})`);
    foamGrad.addColorStop(0.5, `rgba(235, 248, 255, ${0.28 + sim.faucetFlow * 0.24})`);
    foamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = foamGrad;
    ctx.beginPath();
    ctx.arc(L.impact.x, L.impact.y, foamR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Swelling glistening meniscus ring as water nears the concrete rim lip!
    if (sim.overflowState === 'before') {
      ctx.save();
      ctx.strokeStyle = `rgba(240, 250, 255, ${0.24 + lvl * 0.56})`;
      ctx.lineWidth = 1.8 + lvl * 2.4;
      ctx.beginPath();
      ctx.ellipse(B.cx, B.cy, wrx - 1, wry - 1, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Build organic multi-lobe water perimeter path for the expanding giant puddle
  tracePuddlePath(ctx, radiusOffset = 0) {
    const sim = this.sim;
    const B = sim.layout.basin;
    const steps = 96;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const r = Math.max(10, sim.getPuddleEdgeRadiusAtAngle(a) + radiusOffset);
      const px = B.cx + Math.cos(a) * r;
      const py = B.cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  // Clip out the elevated upper-right park lawn sanctuary so the puddle pools realistically against the stone curb
  applyPuddleClip(ctx) {
    const W = this.sim.width;
    const H = this.sim.height;

    // 1. Intersect with expanding organic puddle perimeter
    this.tracePuddlePath(ctx, 0);
    ctx.clip();

    // 2. Exclude the elevated upper-right grass & stone curb corner
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W * 0.745, 0);
    ctx.quadraticCurveTo(W * 0.838, H * 0.125, W, H * 0.238);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.clip();
  }

  drawSkyMirrorPuddle(ctx) {
    const sim = this.sim;
    const W = sim.width;
    const H = sim.height;
    const prog = sim.overflowProgress;

    // 1. Subtle wet-darkened halo just ahead of the expanding water front (real capillary soaking!)
    if (prog < 0.99) {
      ctx.save();
      this.tracePuddlePath(ctx, 16);
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W * 0.745, 0);
      ctx.quadraticCurveTo(W * 0.838, H * 0.125, W, H * 0.238);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.clip();
      ctx.globalAlpha = 0.55;
      ctx.drawImage(this.textures.wetGround, 0, 0, W, H);
      ctx.restore();
    }

    // 2. Main Mirror Puddle interior
    ctx.save();
    this.applyPuddleClip(ctx);

    // 2a. Wet-darkened submerged park ground & concrete
    ctx.drawImage(this.textures.wetGround, 0, 0, W, H);

    // 2b. Submerged concrete basin rim faintly visible underneath the overflowing sheet!
    ctx.save();
    ctx.globalAlpha = 0.35;
    this.drawBasinStructure(ctx);
    ctx.restore();

    // 2c. Sunken smooth park pebbles gleaming faintly beneath the clear water
    for (const item of sim.items) {
      if (item.submerged) {
        this.drawItem(ctx, item, true);
      }
    }

    // 2d. CRYSTAL-CLEAR SKY-MIRROR OPTICAL REFLECTION (Fresnel sheen!)
    // Smoothly ramps in clarity as the water spreads flat across the park
    const mirrorOpacity = 0.62 + Math.min(1, prog * 1.25) * 0.19; // ~0.81 crisp sky mirror!
    ctx.save();
    ctx.globalAlpha = mirrorOpacity;
    ctx.drawImage(this.textures.skyBase, 0, 0, W, H);

    // Drifting sunlit white cumulus clouds reflected in the puddle!
    for (const cloud of sim.clouds) {
      this.drawReflectedCloud(ctx, cloud);
    }

    // Tiny distant birds gliding across the reflected sky
    ctx.strokeStyle = 'rgba(42, 68, 96, 0.42)';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    for (const b of sim.skyBirds) {
      const wingY = Math.sin(b.flap) * 5;
      ctx.beginPath();
      ctx.moveTo(b.x - 10, b.y + wingY);
      ctx.quadraticCurveTo(b.x - 4, b.y - 3, b.x, b.y);
      ctx.quadraticCurveTo(b.x + 4, b.y - 3, b.x + 10, b.y + wingY);
      ctx.stroke();
    }

    // Swaying overhead park tree branches & red swing-set reflection!
    const swayX = Math.sin(sim.windTime * 0.65) * 5.5;
    const swayY = Math.cos(sim.windTime * 0.48) * 3.0;
    ctx.drawImage(this.textures.canopyReflection, swayX, swayY, W, H);
    ctx.restore();

    // 2e. Real-time luminous water ripples bending light across the sky mirror!
    for (const r of sim.ripples) {
      // Soft dark refraction trough
      ctx.strokeStyle = `rgba(28, 78, 128, ${r.alpha * 0.42})`;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(r.x + 2, r.y + 2, r.r, 0, Math.PI * 2);
      ctx.stroke();

      // Crisp sunlit specular crest arc
      ctx.strokeStyle = `rgba(255, 255, 255, ${r.alpha * 0.88})`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();

      // Secondary delicate inner harmonic ring
      if (r.r > 20) {
        ctx.strokeStyle = `rgba(232, 248, 255, ${r.alpha * 0.54})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r * 0.74, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 2f. Subtle sparkling sun-glint caustics on the mirror surface
    ctx.fillStyle = 'rgba(255, 253, 240, 0.35)';
    for (let i = 0; i < 6; i++) {
      const gx = W * (0.62 + 0.24 * Math.sin(i * 1.9 + 0.5));
      const gy = H * (0.18 + 0.28 * Math.cos(i * 2.3 + 0.2));
      const twinkle = 0.5 + 0.5 * Math.sin(sim.elapsed * 2.6 + i * 1.7);
      if (twinkle > 0.65) {
        const s = (twinkle - 0.65) * 18;
        ctx.beginPath();
        ctx.ellipse(gx, gy, s * 1.8, s * 0.45, -0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    // 3. Crisp glistening liquid surface-tension edge highlight along the expanding puddle boundary
    if (prog < 0.995) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W * 0.745, 0);
      ctx.quadraticCurveTo(W * 0.838, H * 0.125, W, H * 0.238);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.clip();

      this.tracePuddlePath(ctx, -1.5);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.76)';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      this.tracePuddlePath(ctx, 1.5);
      ctx.strokeStyle = 'rgba(58, 92, 122, 0.28)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }

    // 4. Clean wet meniscus gleam along the curved upper-right stone garden curb!
    if (prog > 0.65) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (prog - 0.65) * 3);
      ctx.strokeStyle = 'rgba(245, 252, 255, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(W * 0.745, 0);
      ctx.quadraticCurveTo(W * 0.838, H * 0.125, W, H * 0.238);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawReflectedCloud(ctx, cloud) {
    const cloudSprites = this.textures.sprites.cloud;
    if (!cloudSprites || cloudSprites.length === 0) return;
    const sprite = cloudSprites[cloud.variant % cloudSprites.length];
    ctx.save();
    ctx.translate(cloud.x, cloud.y);
    ctx.scale(cloud.scale, cloud.scale);
    ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);
    ctx.restore();
  }

  drawItem(ctx, item, isSubmergedPass) {
    const sprites = this.textures.sprites[item.type];
    if (!sprites) return;
    const sprite = sprites[item.variant % sprites.length];

    const bob = item.inWater && !item.submerged && item.draggedBy === null && item.z <= 1
      ? Math.sin(item.bobPhase) * 1.8
      : 0;
    const liftScale = 1 + Math.min(0.32, item.z * 0.0055);
    const s = item.scale * liftScale;

    ctx.save();
    ctx.translate(item.x, item.y + bob);

    if (isSubmergedPass) {
      // Sunken smooth pebbles visible beneath clear water with wet-gloss & aquatic refraction tint
      ctx.rotate(item.angle);
      ctx.scale(s, s);
      ctx.globalAlpha = 0.68;
      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);
      ctx.restore();
      return;
    }

    // Floating mirror reflection / contact shadow
    if (item.inWater && item.z <= 2 && item.draggedBy === null) {
      // Soft dark reflection & delicate water meniscus halo beneath floating leaves & bamboo boat!
      ctx.save();
      ctx.translate(2, 5);
      ctx.rotate(item.angle);
      ctx.scale(s * 0.98, -s * 0.85);
      ctx.globalAlpha = 0.22;
      ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);
      ctx.restore();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 2, item.radius * s * 0.88, item.radius * s * 0.65, item.angle, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Ground or airborne sunlight drop shadow
      const shOffX = 4 + item.z * 0.45;
      const shOffY = 5 + item.z * 0.55;
      const shAlpha = Math.max(0.08, 0.26 - item.z * 0.002);
      ctx.save();
      ctx.translate(shOffX, shOffY);
      ctx.rotate(item.angle);
      ctx.scale(s * 0.96, s * 0.92);
      ctx.fillStyle = `rgba(48, 40, 32, ${shAlpha})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, item.radius * 0.88, item.radius * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Actual item sprite (slightly wet-tinted if pinned under rising water)
    ctx.rotate(item.angle);
    ctx.scale(s, s);
    if (item.pinnedOnDrain && this.sim.waterLevel > 0.35) {
      ctx.globalAlpha = 0.86;
    }
    ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);

    ctx.restore();
  }

  drawFountainPillarAndFaucet(ctx) {
    const sim = this.sim;
    const L = sim.layout;
    const P = L.pillar;
    const F = L.faucet;
    const I = L.impact;

    ctx.save();

    // 1. Concrete fountain pillar cast shadow
    ctx.fillStyle = 'rgba(48, 42, 34, 0.28)';
    ctx.beginPath();
    ctx.ellipse(P.x + 12, P.y + 14, P.r * 1.04, P.r * 0.98, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Cylindrical speckled terrazzo concrete water pillar (top-down oblique view)
    const pilGrad = ctx.createRadialGradient(P.x - P.r * 0.32, P.y - P.r * 0.32, 6, P.x, P.y, P.r);
    pilGrad.addColorStop(0, '#ebe5da');
    pilGrad.addColorStop(0.55, '#d2cbc0');
    pilGrad.addColorStop(0.88, '#ada69a');
    pilGrad.addColorStop(1, '#8d867a');
    ctx.fillStyle = pilGrad;
    ctx.beginPath();
    ctx.arc(P.x, P.y, P.r, 0, Math.PI * 2);
    ctx.fill();

    // Inner circular recess on top of drinking pillar
    ctx.strokeStyle = 'rgba(92, 84, 74, 0.36)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(P.x, P.y, P.r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 252, 245, 0.52)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(P.x, P.y, P.r * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    // 3. Sparkling flowing water arc from brass faucet spout into the basin!
    const flow = sim.faucetFlow;
    const streamW = 3.5 + flow * 9.5;
    const wobble = Math.sin(sim.elapsed * 26) * (0.8 + flow * 1.6);

    // Water stream shadow on basin water
    ctx.strokeStyle = 'rgba(42, 82, 114, 0.22)';
    ctx.lineWidth = streamW * 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(F.spoutX + 4, F.spoutY + 12);
    ctx.quadraticCurveTo((F.spoutX + I.x) * 0.5 + 8, F.spoutY + 16, I.x + 2, I.y + 4);
    ctx.stroke();

    // Main crystal-clear water stream
    const strGrad = ctx.createLinearGradient(F.spoutX, F.spoutY, I.x, I.y);
    strGrad.addColorStop(0, 'rgba(235, 249, 255, 0.92)');
    strGrad.addColorStop(0.5, 'rgba(182, 228, 252, 0.78)');
    strGrad.addColorStop(1, 'rgba(255, 255, 255, 0.88)');
    ctx.strokeStyle = strGrad;
    ctx.lineWidth = streamW;
    ctx.beginPath();
    ctx.moveTo(F.spoutX, F.spoutY);
    ctx.quadraticCurveTo(
      (F.spoutX + I.x) * 0.52,
      F.spoutY - 12 - flow * 14 + wobble,
      I.x,
      I.y
    );
    ctx.stroke();

    // Bright moving specular highlight thread along the water stream
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = Math.max(1.5, streamW * 0.34);
    ctx.setLineDash([12, 10]);
    ctx.lineDashOffset = -sim.elapsed * (120 + flow * 180);
    ctx.beginPath();
    ctx.moveTo(F.spoutX, F.spoutY - 1);
    ctx.quadraticCurveTo(
      (F.spoutX + I.x) * 0.52,
      F.spoutY - 13 - flow * 14 + wobble,
      I.x,
      I.y - 1
    );
    ctx.stroke();
    ctx.setLineDash([]);

    // 4. Brushed-brass park faucet body & curved spout overhanging the basin
    // Shadow beneath spout
    ctx.strokeStyle = 'rgba(42, 34, 24, 0.28)';
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(F.x - 10, F.y + 9);
    ctx.lineTo(F.spoutX + 4, F.spoutY + 9);
    ctx.stroke();

    // Brass collar attached to pillar
    const brassGrad = ctx.createLinearGradient(F.x, F.y - 14, F.x, F.y + 14);
    brassGrad.addColorStop(0, '#f4de94');
    brassGrad.addColorStop(0.32, '#d5af54');
    brassGrad.addColorStop(0.75, '#a67f2f');
    brassGrad.addColorStop(1, '#75571c');

    ctx.strokeStyle = brassGrad;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(F.x - 16, F.y);
    ctx.lineTo(F.spoutX, F.spoutY);
    ctx.stroke();

    // Specular metallic highlight streak along brass pipe
    ctx.strokeStyle = 'rgba(255, 250, 224, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(F.x - 12, F.y - 4.5);
    ctx.lineTo(F.spoutX - 4, F.spoutY - 4.5);
    ctx.stroke();

    // Brass nozzle tip ring
    ctx.fillStyle = '#927029';
    ctx.beginPath();
    ctx.ellipse(F.spoutX + 2, F.spoutY, 6, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 5. Tactile cross/push valve handle on top of faucet (rotates/depresses when tapped!)
    const handleX = F.x + 8;
    const handleY = F.y - 2;
    const pressScale = 1 - sim.faucetHandleAnim * 0.14;
    const handleRot = sim.faucetBoost * 1.15;

    ctx.save();
    ctx.translate(handleX, handleY);
    ctx.scale(pressScale, pressScale);

    // Handle drop shadow
    ctx.fillStyle = 'rgba(42, 34, 24, 0.3)';
    ctx.beginPath();
    ctx.arc(3, 5, 20, 0, Math.PI * 2);
    ctx.fill();

    // Classic park cross-handle arms in gleaming brass/chrome
    ctx.rotate(handleRot);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      const armG = ctx.createLinearGradient(0, -6, 0, 6);
      armG.addColorStop(0, '#f8e6a8');
      armG.addColorStop(0.5, '#cfa84c');
      armG.addColorStop(1, '#8c6922');
      ctx.fillStyle = armG;
      ctx.beginPath();
      ctx.roundRect(4, -5, 19, 10, 5);
      ctx.fill();
    }

    // Center brass/blue cold-water cap button (authentic Japanese park tap!)
    const capGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 11);
    capGrad.addColorStop(0, '#72c5f0');
    capGrad.addColorStop(0.65, '#2b88c4');
    capGrad.addColorStop(1, '#1c5a8a');
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f5e2a4';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Subtle sunlit invitation glint on the faucet handle before first tap (wordless affordance!)
    if (sim.faucetBoost < 0.05 && sim.overflowState === 'before') {
      const glint = Math.max(0, Math.sin(sim.elapsed * 2.4));
      if (glint > 0.4) {
        const gA = (glint - 0.4) * 0.9;
        ctx.strokeStyle = `rgba(255, 252, 224, ${gA})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(14, 0);
        ctx.moveTo(0, -14);
        ctx.lineTo(0, 14);
        ctx.stroke();
      }
    }

    ctx.restore();
    ctx.restore();
  }

  drawDappledSunlight(ctx) {
    const sim = this.sim;
    ctx.save();
    // Softly sway overhead tree shadows across the park ground
    const ox = Math.sin(sim.windTime * 0.55) * 9;
    const oy = Math.cos(sim.windTime * 0.42) * 6;
    ctx.globalAlpha = sim.overflowState === 'before' ? 0.9 : 0.35;
    ctx.drawImage(this.textures.dappledShadow, ox, oy, sim.width, sim.height);
    ctx.restore();
  }

  // Realistic Japanese tree sparrow (スズメ) — warm, charming, grounded in reality
  drawSparrow(ctx) {
    const s = this.sim.sparrow;
    ctx.save();
    ctx.translate(s.x, s.y);

    // Ground shadow
    const shScale = Math.max(0.55, 1 - s.hopHeight * 0.009);
    ctx.fillStyle = 'rgba(42, 36, 28, 0.24)';
    ctx.beginPath();
    ctx.ellipse(2, 12, 16 * shScale, 7.5 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lift body when hopping/fluttering
    ctx.translate(0, -s.hopHeight);
    ctx.scale(s.facing, 1);

    // Pecking nod tilt
    const peckRot = s.state === 'pecking' ? Math.max(0, Math.sin(s.peckPhase)) * 0.48 : 0;
    ctx.rotate(peckRot);

    // Slender little bird legs
    ctx.strokeStyle = '#8b6f5c';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3, 7);
    ctx.lineTo(-4, 14);
    ctx.moveTo(3, 7);
    ctx.lineTo(4, 14);
    ctx.stroke();

    // Tail feathers
    ctx.fillStyle = '#6c513d';
    ctx.beginPath();
    ctx.moveTo(-12, 1);
    ctx.lineTo(-27, -5);
    ctx.lineTo(-25, 3);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();

    // Plump soft cream-buff sparrow body
    const bodyGrad = ctx.createRadialGradient(2, 2, 2, 0, 0, 17);
    bodyGrad.addColorStop(0, '#f4ede2');
    bodyGrad.addColorStop(0.65, '#dcd1c0');
    bodyGrad.addColorStop(1, '#b6a58e');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(-1, 1, 15, 11.5, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Warm streaked brown back & wing (flaps when fluttering!)
    ctx.save();
    if (s.state === 'fluttering') {
      const flap = Math.sin(s.wingPhase) * 0.85;
      ctx.translate(-2, -2);
      ctx.rotate(-0.6 + flap);
      ctx.fillStyle = '#8d6241';
      ctx.beginPath();
      ctx.ellipse(-4, -8, 14, 6.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5c3c24';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-13, -7);
      ctx.lineTo(4, -9);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#8b603f';
      ctx.beginPath();
      ctx.ellipse(-4, -1, 12.5, 7.2, -0.22, 0, Math.PI * 2);
      ctx.fill();
      // Subtle pale wing bar & dark feather streaks
      ctx.strokeStyle = '#e8dcc8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-7, -4);
      ctx.lineTo(1, -2);
      ctx.stroke();
      ctx.strokeStyle = '#4e331f';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-12, -1);
      ctx.lineTo(-2, -3);
      ctx.moveTo(-10, 2);
      ctx.lineTo(0, 0);
      ctx.stroke();
    }
    ctx.restore();

    // Head (with gentle curious head-tilt)
    ctx.save();
    ctx.translate(10, -7);
    ctx.rotate(s.headTilt * 0.35);

    // White cheek base
    ctx.fillStyle = '#f8f5ee';
    ctx.beginPath();
    ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
    ctx.fill();

    // Authentic Japanese sparrow chestnut-brown cap (crown)
    ctx.fillStyle = '#7e462a';
    ctx.beginPath();
    ctx.arc(0, -1, 8.9, Math.PI * 1.05, Math.PI * 1.98);
    ctx.quadraticCurveTo(3, -3, -8.5, -2);
    ctx.closePath();
    ctx.fill();

    // Iconic tiny black cheek spot & bib!
    ctx.fillStyle = '#25211e';
    ctx.beginPath();
    ctx.arc(0.5, 2.2, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(5.5, 5.2, 2.6, 1.8, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Bright little dark eye with specular catchlight
    ctx.fillStyle = '#141210';
    ctx.beginPath();
    ctx.arc(3.8, -1.6, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(4.3, -2.1, 0.6, 0, Math.PI * 2);
    ctx.fill();

    // Little conical beak
    ctx.fillStyle = '#3c342e';
    ctx.beginPath();
    ctx.moveTo(8, -2);
    ctx.lineTo(14.5, 0.2);
    ctx.lineTo(8, 2.4);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  drawDropletsAndPuffs(ctx) {
    const sim = this.sim;

    // Sparkling airborne splash droplets
    for (const d of sim.droplets) {
      ctx.fillStyle = `rgba(240, 250, 255, ${d.alpha})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y - d.z * 0.45, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle soft breeze puffs on dry ground taps
    for (const p of sim.breezePuffs) {
      ctx.strokeStyle = `rgba(255, 250, 236, ${p.alpha * 0.6})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 1.4);
      ctx.stroke();
    }
  }
}
