window.GardenGame = window.GardenGame || {};

(function (G) {
  'use strict';

  /**
   * Represents a real everyday backyard item that can be tapped, dragged,
   * and climbed by morning glory vines.
   * Coordinates (x, y) denote the ground contact point at the bottom-center of the object.
   */
  class GardenObject {
    constructor(cfg) {
      this.id = cfg.id;
      this.kind = cfg.kind;
      this.nx = cfg.nx; // normalized x (0..1)
      this.ny = cfg.ny; // normalized ground y (0..1)
      this.x = 0;
      this.y = 0;
      this.width = cfg.width;
      this.height = cfg.height;
      this.scale = 1;

      // Physics / tactile state
      this.dragging = false;
      this.pointerId = null;
      this.dragOffsetX = 0;
      this.dragOffsetY = 0;
      this.lift = 0; // vertical lift while held (0..1)
      this.vy = 0;
      this.vx = 0;
      this.prevX = 0;
      this.tilt = 0;
      this.tiltVel = 0;
      this.wobble = 0;
      this.wobblePhase = 0;
      this.pourTimer = 0; // watering can tip-pour animation
      this.bellTimer = 0; // bicycle bell vibration

      // Local-space climbing waypoints relative to (0, 0) bottom-center, scaled by `scale`
      // Each path is an ordered list of {x, y} points vines love to climb along
      this.climbPaths = cfg.climbPaths;
      // Optional fixed anchor (e.g. terracotta morning-glory pot is stationary)
      this.draggable = cfg.draggable !== false;
    }

    resize(W, H, unit) {
      this.scale = unit;
      if (this.x === 0 && this.y === 0) {
        this.x = this.nx * W;
        this.y = this.ny * H;
        this.prevX = this.x;
      } else {
        this.x = this.nx * W;
        this.y = this.ny * H;
        this.prevX = this.x;
      }
    }

    syncNormalized(W, H) {
      this.nx = this.x / W;
      this.ny = this.y / H;
    }

    getWorldBounds() {
      const hw = (this.width * this.scale) * 0.5;
      const h = this.height * this.scale;
      const liftPx = this.lift * 26 * this.scale;
      return {
        left: this.x - hw,
        right: this.x + hw,
        top: this.y - h - liftPx,
        bottom: this.y - liftPx,
      };
    }

    hitTest(px, py) {
      const b = this.getWorldBounds();
      // Generous padding for 5-year-old fingers
      const pad = 24 * this.scale;
      return (
        px >= b.left - pad &&
        px <= b.right + pad &&
        py >= b.top - pad &&
        py <= b.bottom + pad
      );
    }

    /**
     * Transform a local point (lx, ly) into current world coordinates including lift & tilt.
     */
    localToWorld(lx, ly) {
      const s = this.scale;
      const liftPx = this.lift * 26 * s;
      const sx = lx * s;
      const sy = ly * s;
      const angle = this.tilt + Math.sin(this.wobblePhase) * this.wobble * 0.08 + (this.pourTimer > 0 ? -Math.sin(Math.min(1, this.pourTimer) * Math.PI) * 0.42 : 0);
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      return {
        x: this.x + sx * ca - sy * sa,
        y: this.y - liftPx + sx * sa + sy * ca,
      };
    }

    /**
     * Return flattened list of climbable world points for vines.
     */
    getWorldClimbPoints() {
      const pts = [];
      for (let p = 0; p < this.climbPaths.length; p++) {
        const path = this.climbPaths[p];
        for (let i = 0; i < path.length; i++) {
          const wp = this.localToWorld(path[i].x, path[i].y);
          pts.push({
            x: wp.x,
            y: wp.y,
            objectId: this.id,
            pathIdx: p,
            pointIdx: i,
            nextIdx: i + 1 < path.length ? i + 1 : -1,
            localX: path[i].x,
            localY: path[i].y,
          });
        }
      }
      return pts;
    }

    nudge(strength = 1.0) {
      this.wobble = Math.min(1.5, this.wobble + 0.85 * strength);
      this.wobblePhase = 0;
      if (this.kind === 'wateringCan') {
        this.pourTimer = 1.0;
      }
      if (this.kind === 'bicycle') {
        this.bellTimer = 0.65;
      }
    }

    update(dt, W, H, groundMinY, groundMaxY) {
      const targetLift = this.dragging ? 1 : 0;
      this.lift += (targetLift - this.lift) * Math.min(1, dt * 16);

      if (this.dragging) {
        const dx = this.x - this.prevX;
        const targetTilt = Math.max(-0.22, Math.min(0.22, dx * 0.014));
        this.tilt += (targetTilt - this.tilt) * Math.min(1, dt * 14);
        this.tiltVel = 0;
      } else {
        // Spring tilt back to upright
        const k = 120;
        const damp = 11;
        this.tiltVel += (-k * this.tilt - damp * this.tiltVel) * dt;
        this.tilt += this.tiltVel * dt;

        // Clamp within garden ground zone smoothly
        const margin = 58 * this.scale;
        if (this.x < margin) this.x += (margin - this.x) * Math.min(1, dt * 14);
        if (this.x > W - margin) this.x += (W - margin - this.x) * Math.min(1, dt * 14);
        if (this.y < groundMinY) this.y += (groundMinY - this.y) * Math.min(1, dt * 14);
        if (this.y > groundMaxY) this.y += (groundMaxY - this.y) * Math.min(1, dt * 14);
      }

      if (this.wobble > 0.005) {
        this.wobblePhase += dt * 18;
        this.wobble *= Math.exp(-dt * 4.5);
      } else {
        this.wobble = 0;
      }

      if (this.pourTimer > 0) {
        this.pourTimer = Math.max(0, this.pourTimer - dt * 1.15);
      }
      if (this.bellTimer > 0) {
        this.bellTimer = Math.max(0, this.bellTimer - dt * 1.4);
      }

      this.prevX = this.x;
    }

    drawShadow(ctx) {
      const s = this.scale;
      const liftSpread = 1 + this.lift * 0.25;
      const alpha = 0.23 * (1 - this.lift * 0.42);
      ctx.save();
      ctx.translate(this.x + 12 * s + this.lift * 10 * s, this.y + 4 * s);
      ctx.scale(liftSpread, 0.28 * liftSpread);
      const r = this.width * 0.56 * s;
      const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
      grad.addColorStop(0, `rgba(38, 48, 28, ${alpha})`);
      grad.addColorStop(0.7, `rgba(38, 48, 28, ${alpha * 0.55})`);
      grad.addColorStop(1, 'rgba(38, 48, 28, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    draw(ctx, textures, time) {
      const s = this.scale;
      const liftPx = this.lift * 26 * s;
      const pourAngle = this.pourTimer > 0 ? -Math.sin(Math.min(1, this.pourTimer) * Math.PI) * 0.42 : 0;
      const angle = this.tilt + Math.sin(this.wobblePhase) * this.wobble * 0.08 + pourAngle;

      ctx.save();
      ctx.translate(this.x, this.y - liftPx);
      ctx.rotate(angle);
      ctx.scale(s, s);

      switch (this.kind) {
        case 'pot':
          drawTerracottaPot(ctx, textures);
          break;
        case 'wateringCan':
          drawWateringCan(ctx, textures);
          break;
        case 'broom':
          drawStrawBroom(ctx, textures);
          break;
        case 'ladder':
          drawWoodenLadder(ctx, textures);
          break;
        case 'bicycle':
          drawChildBicycle(ctx, time, this.bellTimer);
          break;
        case 'boot':
          drawYellowBoot(ctx);
          break;
        case 'chair':
          drawWoodenChair(ctx, textures);
          break;
      }

      ctx.restore();
    }
  }

  /* ============================================================
     Realistic Procedural Renderers for Real Backyard Items
     ============================================================ */

  function drawTerracottaPot(ctx, textures) {
    // Rich dark damp soil mound inside pot rim
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -84, 52, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#473321';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -87, 42, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#5c432b';
    ctx.fill();

    // Pot body (tapered cylinder)
    ctx.beginPath();
    ctx.moveTo(-48, -76);
    ctx.lineTo(-34, 0);
    ctx.quadraticCurveTo(0, 8, 34, 0);
    ctx.lineTo(48, -76);
    ctx.closePath();
    ctx.fillStyle = textures.terracotta;
    ctx.fill();

    // Cylindrical directional daylight shading
    const bodyShade = ctx.createLinearGradient(-48, 0, 48, 0);
    bodyShade.addColorStop(0, 'rgba(255, 220, 185, 0.28)');
    bodyShade.addColorStop(0.28, 'rgba(255, 210, 175, 0.14)');
    bodyShade.addColorStop(0.68, 'rgba(70, 26, 10, 0.12)');
    bodyShade.addColorStop(1, 'rgba(55, 18, 6, 0.38)');
    ctx.fillStyle = bodyShade;
    ctx.fill();

    // Cast shadow beneath the thick rolled rim
    ctx.beginPath();
    ctx.moveTo(-49, -68);
    ctx.quadraticCurveTo(0, -61, 49, -68);
    ctx.lineTo(47, -58);
    ctx.quadraticCurveTo(0, -51, -47, -58);
    ctx.closePath();
    ctx.fillStyle = 'rgba(65, 22, 8, 0.25)';
    ctx.fill();

    // Rolled terracotta lip/rim
    ctx.beginPath();
    ctx.moveTo(-55, -86);
    ctx.quadraticCurveTo(0, -76, 55, -86);
    ctx.lineTo(52, -68);
    ctx.quadraticCurveTo(0, -60, -52, -68);
    ctx.closePath();
    ctx.fillStyle = textures.terracotta;
    ctx.fill();
    ctx.fillStyle = bodyShade;
    ctx.fill();

    // Crisp sun highlight on upper left rim
    ctx.beginPath();
    ctx.moveTo(-54, -85);
    ctx.quadraticCurveTo(-18, -79, 22, -81);
    ctx.strokeStyle = 'rgba(255, 236, 212, 0.45)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Subtle earthy rim outline
    ctx.strokeStyle = 'rgba(75, 32, 16, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-48, -76);
    ctx.lineTo(-34, 0);
    ctx.quadraticCurveTo(0, 8, 34, 0);
    ctx.lineTo(48, -76);
    ctx.stroke();
    ctx.restore();
  }

  function drawWateringCan(ctx, textures) {
    ctx.save();

    // Curved top carrying handle (behind spout)
    ctx.beginPath();
    ctx.moveTo(-36, -68);
    ctx.bezierCurveTo(-48, -118, 22, -118, 28, -74);
    ctx.strokeStyle = '#6f7c84';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = '#c9d5dc';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Rear D-handle
    ctx.beginPath();
    ctx.moveTo(32, -66);
    ctx.bezierCurveTo(64, -70, 62, -14, 30, -14);
    ctx.strokeStyle = '#6b7880';
    ctx.lineWidth = 6.5;
    ctx.stroke();
    ctx.strokeStyle = '#c5d1d8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Long tapering spout pointing left (toward the morning glory pot!)
    ctx.beginPath();
    ctx.moveTo(-30, -24);
    ctx.lineTo(-86, -84);
    ctx.lineTo(-78, -90);
    ctx.lineTo(-26, -42);
    ctx.closePath();
    ctx.fillStyle = textures.galvanized;
    ctx.fill();
    const spoutGrad = ctx.createLinearGradient(-86, -88, -30, -24);
    spoutGrad.addColorStop(0, 'rgba(255,255,255,0.28)');
    spoutGrad.addColorStop(1, 'rgba(40,52,60,0.26)');
    ctx.fillStyle = spoutGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(55, 68, 76, 0.4)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Brass sprinkler rose head
    ctx.save();
    ctx.translate(-86, -90);
    ctx.rotate(-0.72);
    ctx.beginPath();
    ctx.moveTo(-4, 6);
    ctx.lineTo(-14, -8);
    ctx.ellipse(0, -10, 14, 6, 0, Math.PI, 0, false);
    ctx.lineTo(4, 6);
    ctx.closePath();
    const brass = ctx.createLinearGradient(-14, -10, 14, -6);
    brass.addColorStop(0, '#e8c468');
    brass.addColorStop(0.5, '#c79b3b');
    brass.addColorStop(1, '#8c661c');
    ctx.fillStyle = brass;
    ctx.fill();
    // Rose face
    ctx.beginPath();
    ctx.ellipse(0, -10, 14, 5.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#dcb554';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 62, 16, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Cylindrical galvanized tin body
    ctx.beginPath();
    ctx.moveTo(-34, -74);
    ctx.lineTo(-34, -4);
    ctx.quadraticCurveTo(0, 6, 34, -4);
    ctx.lineTo(34, -74);
    ctx.closePath();
    ctx.fillStyle = textures.galvanized;
    ctx.fill();

    // Realistic metallic cylinder specular reflection
    const metalGrad = ctx.createLinearGradient(-34, 0, 34, 0);
    metalGrad.addColorStop(0, 'rgba(65, 76, 84, 0.22)');
    metalGrad.addColorStop(0.22, 'rgba(255, 255, 255, 0.48)');
    metalGrad.addColorStop(0.34, 'rgba(255, 255, 255, 0.12)');
    metalGrad.addColorStop(0.7, 'rgba(42, 54, 62, 0.16)');
    metalGrad.addColorStop(0.88, 'rgba(220, 232, 238, 0.2)');
    metalGrad.addColorStop(1, 'rgba(38, 48, 56, 0.36)');
    ctx.fillStyle = metalGrad;
    ctx.fill();

    // Embossed horizontal rib rings
    [-52, -26].forEach((ry) => {
      ctx.beginPath();
      ctx.moveTo(-34, ry);
      ctx.quadraticCurveTo(0, ry + 5, 34, ry);
      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-34, ry + 2);
      ctx.quadraticCurveTo(0, ry + 7, 34, ry + 2);
      ctx.strokeStyle = 'rgba(45, 58, 66, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });

    // Top opening rim & half-splash-guard
    ctx.beginPath();
    ctx.ellipse(0, -74, 34, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#586770';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -74, 34, 9, 0, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fillStyle = '#aebbc2';
    ctx.fill();
    ctx.strokeStyle = 'rgba(55, 66, 74, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  }

  function drawStrawBroom(ctx, textures) {
    ctx.save();
    // Slight natural jaunty lean angle baked in local drawing (handle leans slightly)
    // Bamboo/wood broom handle
    ctx.beginPath();
    ctx.moveTo(-6, -78);
    ctx.lineTo(14, -278);
    ctx.lineTo(24, -277);
    ctx.lineTo(4, -77);
    ctx.closePath();
    ctx.fillStyle = textures.warmWood;
    ctx.fill();

    const handleShade = ctx.createLinearGradient(0, -180, 24, -180);
    handleShade.addColorStop(0, 'rgba(255, 242, 215, 0.35)');
    handleShade.addColorStop(0.6, 'rgba(110, 72, 34, 0.08)');
    handleShade.addColorStop(1, 'rgba(70, 42, 16, 0.34)');
    ctx.fillStyle = handleShade;
    ctx.fill();

    // Bamboo node rings along handle
    for (let i = 0; i < 4; i++) {
      const t = 0.18 + i * 0.22;
      const nx = -1 + t * 20;
      const ny = -78 - t * 200;
      ctx.beginPath();
      ctx.moveTo(nx - 5.5, ny + 1);
      ctx.lineTo(nx + 5.5, ny - 0.5);
      ctx.strokeStyle = 'rgba(92, 58, 26, 0.45)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // Little red twine hanging loop at top
    ctx.beginPath();
    ctx.arc(20, -284, 7, -Math.PI * 0.85, Math.PI * 0.65);
    ctx.strokeStyle = '#b9483b';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Bundled straw/broomcorn bristles
    ctx.beginPath();
    ctx.moveTo(-11, -80);
    ctx.lineTo(-34, -2);
    ctx.quadraticCurveTo(-8, 6, 22, -4);
    ctx.lineTo(9, -80);
    ctx.closePath();
    const strawGrad = ctx.createLinearGradient(-32, -40, 22, -40);
    strawGrad.addColorStop(0, '#d9ba7b');
    strawGrad.addColorStop(0.45, '#c8a35f');
    strawGrad.addColorStop(1, '#98753c');
    ctx.fillStyle = strawGrad;
    ctx.fill();

    // Fine individual straw bristle lines
    for (let i = 0; i < 24; i++) {
      const f = i / 23;
      const tx = -9 + f * 16;
      const bx = -32 + f * 52;
      ctx.beginPath();
      ctx.moveTo(tx, -78);
      ctx.lineTo(bx, -2 + Math.sin(i * 1.9) * 2.5);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(115, 82, 32, 0.35)' : 'rgba(255, 240, 195, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Woven red & twine binding collar
    ctx.fillStyle = '#a83c32';
    ctx.beginPath();
    ctx.roundRect(-14, -84, 25, 16, 4);
    ctx.fill();
    // Stitched horizontal cord across mid-bristles
    ctx.beginPath();
    ctx.moveTo(-21, -46);
    ctx.quadraticCurveTo(-5, -42, 13, -47);
    ctx.strokeStyle = '#9c362c';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.restore();
  }

  function drawWoodenLadder(ctx, textures) {
    ctx.save();

    // Back A-frame support legs (slightly darker cedar in shadow)
    ctx.fillStyle = '#8b6844';
    // Rear right leg
    ctx.beginPath();
    ctx.moveTo(12, -196);
    ctx.lineTo(24, -196);
    ctx.lineTo(66, -4);
    ctx.lineTo(54, -4);
    ctx.closePath();
    ctx.fill();
    // Rear left leg
    ctx.beginPath();
    ctx.moveTo(-26, -196);
    ctx.lineTo(-15, -196);
    ctx.lineTo(14, -10);
    ctx.lineTo(4, -10);
    ctx.closePath();
    ctx.fill();

    // Horizontal rear brace
    ctx.fillStyle = '#7c5b39';
    ctx.fillRect(0, -108, 44, 8);

    // Front wooden treads / steps (3 rungs + top platform)
    const steps = [
      { y: -48, lx: -49, rx: 14 },
      { y: -98, lx: -41, rx: 10 },
      { y: -148, lx: -33, rx: 6 },
    ];
    steps.forEach((st) => {
      // Tread top surface
      ctx.fillStyle = '#deb47e';
      ctx.beginPath();
      ctx.moveTo(st.lx, st.y);
      ctx.lineTo(st.rx, st.y);
      ctx.lineTo(st.rx + 12, st.y - 6);
      ctx.lineTo(st.lx + 10, st.y - 6);
      ctx.closePath();
      ctx.fill();
      // Tread front face
      ctx.fillStyle = textures.warmWood;
      ctx.fillRect(st.lx, st.y, st.rx - st.lx, 11);
      ctx.fillStyle = 'rgba(72, 42, 18, 0.16)';
      ctx.fillRect(st.lx, st.y + 8, st.rx - st.lx, 3);
    });

    // Front left rail
    ctx.beginPath();
    ctx.moveTo(-32, -198);
    ctx.lineTo(-18, -198);
    ctx.lineTo(-46, 0);
    ctx.lineTo(-60, 0);
    ctx.closePath();
    ctx.fillStyle = textures.warmWood;
    ctx.fill();
    ctx.strokeStyle = 'rgba(85, 52, 24, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Front right rail
    ctx.beginPath();
    ctx.moveTo(2, -198);
    ctx.lineTo(16, -198);
    ctx.lineTo(26, 0);
    ctx.lineTo(12, 0);
    ctx.closePath();
    ctx.fillStyle = textures.warmWood;
    ctx.fill();
    ctx.stroke();

    // Top wooden platform cap
    ctx.beginPath();
    ctx.roundRect(-36, -206, 68, 12, 3);
    ctx.fillStyle = '#d7aa72';
    ctx.fill();
    ctx.strokeStyle = 'rgba(88, 54, 24, 0.35)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Small galvanized metal hinge bolts
    ctx.fillStyle = '#738088';
    [[-24, -190], [10, -190], [-40, -43], [16, -43], [-32, -93], [12, -93]].forEach(([bx, by]) => {
      ctx.beginPath();
      ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  function drawChildBicycle(ctx, time, bellTimer) {
    ctx.save();

    const wheelR = 38;
    const rearX = -56;
    const frontX = 56;
    const wheelY = -wheelR;

    // Helper for realistic spoked wheel
    const drawWheel = (cx, cy) => {
      // Spokes
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = 'rgba(185, 196, 202, 0.85)';
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (wheelR - 5), Math.sin(a) * (wheelR - 5));
        ctx.stroke();
      }
      // Alloy rim
      ctx.beginPath();
      ctx.arc(0, 0, wheelR - 4, 0, Math.PI * 2);
      ctx.strokeStyle = '#c8d2d8';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      // Cream sidewall + dark rubber tire
      ctx.beginPath();
      ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
      ctx.strokeStyle = '#3b3c3a';
      ctx.lineWidth = 6.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, wheelR - 2.2, 0, Math.PI * 2);
      ctx.strokeStyle = '#e7ddc6';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Hub
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#9aa6ae';
      ctx.fill();
      ctx.restore();
    };

    // Kickstand behind rear wheel
    ctx.beginPath();
    ctx.moveTo(-22, -32);
    ctx.lineTo(-34, 0);
    ctx.strokeStyle = '#6f7980';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();

    drawWheel(rearX, wheelY);
    drawWheel(frontX, wheelY);

    // Classic painted steel step-through frame (warm vintage coral-red)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const frameColor = '#cf5a48';
    const frameHighlight = '#e88270';

    // Rear stays & step-through down tube
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(rearX, wheelY);
    ctx.lineTo(-10, -34); // bottom bracket
    ctx.lineTo(38, -94); // head tube
    ctx.moveTo(rearX, wheelY);
    ctx.lineTo(-28, -92); // seat cluster
    ctx.lineTo(-10, -34); // seat tube
    ctx.moveTo(-24, -76);
    ctx.quadraticCurveTo(8, -58, 36, -84); // curved lower step-through bar
    ctx.moveTo(frontX, wheelY);
    ctx.lineTo(36, -104); // front fork
    ctx.stroke();

    // Gloss paint highlight on tubes
    ctx.strokeStyle = frameHighlight;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, -36);
    ctx.lineTo(37, -95);
    ctx.moveTo(frontX - 1, wheelY - 2);
    ctx.lineTo(35, -104);
    ctx.stroke();

    // Cream chain guard
    ctx.beginPath();
    ctx.moveTo(-54, -40);
    ctx.lineTo(-8, -42);
    ctx.arc(-10, -34, 11, -Math.PI * 0.4, Math.PI * 0.5);
    ctx.lineTo(-54, -32);
    ctx.closePath();
    ctx.fillStyle = '#f2e8d5';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 72, 55, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Pedal crank
    ctx.beginPath();
    ctx.moveTo(-10, -34);
    ctx.lineTo(3, -18);
    ctx.strokeStyle = '#9aa5ac';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.fillStyle = '#403b38';
    ctx.fillRect(-3, -20, 14, 5);

    // Chrome seatpost + warm tan leather saddle
    ctx.beginPath();
    ctx.moveTo(-28, -92);
    ctx.lineTo(-32, -112);
    ctx.strokeStyle = '#c5cfd6';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-49, -114);
    ctx.quadraticCurveTo(-30, -118, -14, -112);
    ctx.quadraticCurveTo(-18, -106, -34, -106);
    ctx.quadraticCurveTo(-48, -106, -49, -114);
    ctx.fillStyle = '#8b5732';
    ctx.fill();

    // Chrome handlebar stem & swept cruiser handlebars
    ctx.beginPath();
    ctx.moveTo(36, -104);
    ctx.lineTo(32, -124);
    ctx.quadraticCurveTo(28, -132, 16, -126);
    ctx.strokeStyle = '#cfd9df';
    ctx.lineWidth = 4.6;
    ctx.stroke();
    // Tan grip
    ctx.beginPath();
    ctx.moveTo(22, -129);
    ctx.lineTo(13, -124);
    ctx.strokeStyle = '#8c5935';
    ctx.lineWidth = 6.2;
    ctx.stroke();

    // Cute chrome bicycle bell (jiggles when tapped!)
    const bellShake = bellTimer > 0 ? Math.sin(time * 65) * 2.2 * bellTimer : 0;
    ctx.beginPath();
    ctx.arc(32 + bellShake, -130, 5.5, Math.PI, 0);
    ctx.fillStyle = '#dce5ea';
    ctx.fill();
    ctx.strokeStyle = '#78848c';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Front wire/wicker basket (vines LOVE weaving through this!)
    ctx.save();
    ctx.translate(58, -100);
    ctx.beginPath();
    ctx.moveTo(-16, -18);
    ctx.lineTo(20, -18);
    ctx.lineTo(15, 14);
    ctx.lineTo(-14, 14);
    ctx.closePath();
    ctx.fillStyle = 'rgba(222, 196, 152, 0.35)';
    ctx.fill();
    ctx.strokeStyle = '#7a6345';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Basket mesh wires
    ctx.lineWidth = 1.2;
    for (let x = -8; x <= 12; x += 6.5) {
      ctx.beginPath();
      ctx.moveTo(x, -18);
      ctx.lineTo(x * 0.85, 14);
      ctx.stroke();
    }
    for (let y = -10; y <= 6; y += 8) {
      ctx.beginPath();
      ctx.moveTo(-15, y);
      ctx.lineTo(18, y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }

  function drawYellowBoot(ctx) {
    ctx.save();

    // Rear boot (slightly tucked behind for cute real pair look)
    ctx.save();
    ctx.translate(16, -4);
    ctx.scale(0.94, 0.94);
    drawSingleBoot(ctx, true);
    ctx.restore();

    // Front yellow rain boot
    drawSingleBoot(ctx, false);

    ctx.restore();
  }

  function drawSingleBoot(ctx, back) {
    ctx.save();
    const baseA = back ? '#d9a92a' : '#f2c230';
    const baseB = back ? '#b5871b' : '#d69f1a';

    // Boot shaft + toe silhouette
    ctx.beginPath();
    ctx.moveTo(-19, -92);
    ctx.lineTo(15, -92);
    ctx.lineTo(17, -26);
    ctx.quadraticCurveTo(18, -18, 28, -16);
    ctx.quadraticCurveTo(44, -14, 44, -4);
    ctx.lineTo(-22, -4);
    ctx.quadraticCurveTo(-24, -18, -20, -32);
    ctx.closePath();

    const grad = ctx.createLinearGradient(-22, -50, 32, -50);
    grad.addColorStop(0, baseA);
    grad.addColorStop(0.35, back ? '#e3b83c' : '#fbd656');
    grad.addColorStop(0.75, baseA);
    grad.addColorStop(1, baseB);
    ctx.fillStyle = grad;
    ctx.fill();

    // Glossy rubber vertical specular reflection
    if (!back) {
      ctx.beginPath();
      ctx.moveTo(-11, -84);
      ctx.lineTo(-11, -24);
      ctx.strokeStyle = 'rgba(255, 252, 230, 0.55)';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(30, -10, 6, Math.PI * 1.1, Math.PI * 1.75);
      ctx.strokeStyle = 'rgba(255, 252, 230, 0.55)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    // Cream rubber sole
    ctx.beginPath();
    ctx.roundRect(-24, -7, 70, 8, 3);
    ctx.fillStyle = back ? '#cfc4ae' : '#ebe2cf';
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 95, 72, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Top boot opening & trim
    ctx.beginPath();
    ctx.ellipse(-2, -92, 17, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#5c4b37';
    ctx.fill();
    ctx.strokeStyle = '#ebe2cf';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.restore();
  }

  function drawWoodenChair(ctx, textures) {
    ctx.save();

    // Back legs & tall slatted backrest uprights
    ctx.fillStyle = '#9a744d';
    ctx.fillRect(-42, -168, 10, 166);
    ctx.fillRect(24, -168, 10, 166);

    // Slatted horizontal backrest rails (perfect trellis!)
    [-158, -132, -106].forEach((ry) => {
      ctx.fillStyle = textures.warmWood;
      ctx.fillRect(-36, ry, 64, 15);
      ctx.fillStyle = 'rgba(255, 238, 208, 0.22)';
      ctx.fillRect(-36, ry, 64, 3);
      ctx.strokeStyle = 'rgba(84, 52, 24, 0.3)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-36, ry, 64, 15);
    });

    // Front legs
    ctx.fillStyle = textures.warmWood;
    ctx.fillRect(-48, -74, 11, 74);
    ctx.fillRect(34, -74, 11, 74);

    // Side stretcher rung
    ctx.fillStyle = '#9e754c';
    ctx.fillRect(-42, -28, 82, 7);

    // Sunlit slatted seat plank
    ctx.beginPath();
    ctx.moveTo(-52, -74);
    ctx.lineTo(48, -74);
    ctx.lineTo(40, -86);
    ctx.lineTo(-44, -86);
    ctx.closePath();
    ctx.fillStyle = '#dfba86';
    ctx.fill();
    ctx.strokeStyle = 'rgba(85, 52, 24, 0.3)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Seat front apron
    ctx.fillStyle = textures.warmWood;
    ctx.fillRect(-52, -74, 100, 11);
    ctx.strokeRect(-52, -74, 100, 11);

    ctx.restore();
  }

  /**
   * Creates the initial backyard scene layout:
   * - Anchored Terracotta Morning-Glory Pot near lower-center-left
   * - 6 real everyday backyard items thoughtfully spaced across the sunny yard
   *   so vines can naturally climb nearby items even with minimal input, while
   *   inviting the child to drag any item closer or rearrange freely!
   */
  G.createGardenObjects = function () {
    return [
      new GardenObject({
        id: 'pot',
        kind: 'pot',
        nx: 0.44,
        ny: 0.87,
        width: 112,
        height: 92,
        draggable: false,
        climbPaths: [
          [{ x: -16, y: -86 }, { x: 0, y: -96 }, { x: 16, y: -86 }],
        ],
      }),
      new GardenObject({
        id: 'wateringCan',
        kind: 'wateringCan',
        nx: 0.56,
        ny: 0.84,
        width: 150,
        height: 116,
        climbPaths: [
          [{ x: -34, y: -28 }, { x: -58, y: -62 }, { x: -84, y: -88 }],
          [{ x: -32, y: -66 }, { x: -8, y: -110 }, { x: 24, y: -92 }, { x: 46, y: -56 }],
        ],
      }),
      new GardenObject({
        id: 'broom',
        kind: 'broom',
        nx: 0.34,
        ny: 0.81,
        width: 78,
        height: 288,
        climbPaths: [
          [
            { x: -4, y: -68 },
            { x: 0, y: -112 },
            { x: 5, y: -158 },
            { x: 11, y: -206 },
            { x: 16, y: -252 },
            { x: 19, y: -278 },
          ],
        ],
      }),
      new GardenObject({
        id: 'ladder',
        kind: 'ladder',
        nx: 0.21,
        ny: 0.78,
        width: 132,
        height: 210,
        climbPaths: [
          [{ x: -48, y: -28 }, { x: -42, y: -88 }, { x: -32, y: -148 }, { x: -24, y: -198 }, { x: 14, y: -198 }],
          [{ x: 18, y: -28 }, { x: 14, y: -92 }, { x: 10, y: -150 }, { x: -12, y: -150 }, { x: -34, y: -148 }],
          [{ x: -42, y: -98 }, { x: -14, y: -98 }, { x: 12, y: -98 }, { x: 36, y: -96 }],
        ],
      }),
      new GardenObject({
        id: 'bicycle',
        kind: 'bicycle',
        nx: 0.72,
        ny: 0.82,
        width: 196,
        height: 142,
        climbPaths: [
          [{ x: -56, y: -38 }, { x: -28, y: -92 }, { x: -32, y: -112 }],
          [{ x: -10, y: -38 }, { x: 14, y: -68 }, { x: 36, y: -96 }, { x: 26, y: -126 }],
          [{ x: 38, y: -98 }, { x: 56, y: -112 }, { x: 74, y: -106 }, { x: 64, y: -88 }],
          [{ x: 56, y: -72 }, { x: 84, y: -42 }, { x: 56, y: -14 }],
        ],
      }),
      new GardenObject({
        id: 'boot',
        kind: 'boot',
        nx: 0.49,
        ny: 0.75,
        width: 92,
        height: 98,
        climbPaths: [
          [{ x: -18, y: -24 }, { x: -14, y: -62 }, { x: -4, y: -92 }, { x: 16, y: -88 }, { x: 28, y: -24 }],
        ],
      }),
      new GardenObject({
        id: 'chair',
        kind: 'chair',
        nx: 0.86,
        ny: 0.77,
        width: 112,
        height: 172,
        climbPaths: [
          [{ x: -42, y: -30 }, { x: -42, y: -80 }, { x: -38, y: -130 }, { x: -36, y: -162 }, { x: 24, y: -162 }],
          [{ x: 34, y: -32 }, { x: 34, y: -82 }, { x: 28, y: -130 }, { x: -6, y: -130 }, { x: -36, y: -106 }],
        ],
      }),
    ];
  };

  G.GardenObject = GardenObject;
})(window.GardenGame);
