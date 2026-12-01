// Sunlit Home Kitchen Stage, Real Everyday Props, Gas Stove, Flames & Particles
(function (global) {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  class KitchenScene {
    constructor(textures) {
      this.textures = textures;
      this.time = 0;

      // Key stage anchors (in 1280x860 virtual coordinates)
      this.grill = { cx: 640, cy: 588, rx: 228, ry: 56 };
      this.lever = { x1: 470, x2: 810, y: 808 };
      this.cuttingBoard = { x: 56, y: 556, w: 256, h: 146 };
      this.spareMochiCenter = { x: 184, y: 616 };
      this.plate = { cx: 1054, cy: 646, rx: 94, ry: 34 };
      this.soyBottle = { x: 1168, y: 536 };

      // Interactive ambient props physics
      this.ladle = { x: 288, y: 112, angle: 0, angVel: 0 };
      this.whisk = { x: 382, y: 112, angle: 0, angVel: 0 };
      this.basil = { x: 1018, y: 158, sway: 0, swayVel: 0 };
      this.spareHop = { y: 0, vy: 0 };
      this.soyTilt = 0;      // 0..1 tipping animation
      this.soyTipping = false;
      this.servedCount = 0;  // toasted mochi resting on right plate after swaps

      // Particles
      this.steam = [];
      this.soyDrops = [];
      this.dust = [];
      for (let i = 0; i < 24; i++) {
        this.dust.push({
          x: Math.random() * 900,
          y: Math.random() * 520,
          r: 1.2 + Math.random() * 2.2,
          vx: 4 + Math.random() * 8,
          vy: -1.5 + Math.random() * 3,
          phase: Math.random() * Math.PI * 2,
        });
      }

      // Ceramic thermal glow (smoothly follows flame + mochi heat)
      this.thermalGlow = 0.22;
      this.steamTimer = 0;
    }

    spawnSteam(x, y, count = 1, boost = 1.0) {
      for (let i = 0; i < count; i++) {
        this.steam.push({
          x: x + (Math.random() - 0.5) * 28,
          y: y + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 22,
          vy: -(38 + Math.random() * 44) * boost,
          r: (10 + Math.random() * 14) * boost,
          grow: 24 + Math.random() * 22,
          alpha: (0.28 + Math.random() * 0.2) * Math.min(1.4, boost),
          life: 0,
          maxLife: 1.5 + Math.random() * 1.4,
          swayPhase: Math.random() * Math.PI * 2,
        });
      }
      if (this.steam.length > 90) {
        this.steam.splice(0, this.steam.length - 90);
      }
    }

    triggerSoyPour(targetX, targetY) {
      if (this.soyTipping) return false;
      this.soyTipping = true;
      this.soyTilt = 0.001;

      // Launch 2 glossy amber drops arcing onto the mochi
      for (let i = 0; i < 2; i++) {
        const startX = this.soyBottle.x - 42;
        const startY = this.soyBottle.y - 36;
        const destX = targetX + (Math.random() - 0.5) * 70;
        const destY = targetY + (Math.random() - 0.5) * 24;
        this.soyDrops.push({
          sx: startX,
          sy: startY,
          dx: destX,
          dy: destY,
          t: -i * 0.14,
          duration: 0.44 + i * 0.06,
          landed: false,
        });
      }
      return true;
    }

    bumpLadle() {
      this.ladle.angVel += (Math.random() > 0.5 ? 1 : -1) * 3.8;
    }

    bumpWhisk() {
      this.whisk.angVel += (Math.random() > 0.5 ? 1 : -1) * 4.4;
    }

    bumpBasil() {
      this.basil.swayVel += 5.5;
    }

    bumpSpareMochi() {
      this.spareHop.vy = -210;
    }

    update(dt, flameLevel, mochi, onSoyLand) {
      this.time += dt;

      // Thermal glow of the ceramic diffuser responds smoothly to flame & heat
      const targetGlow = clamp(0.18 + flameLevel * 0.58 + mochi.heat * 0.34, 0.15, 1.0);
      this.thermalGlow += (targetGlow - this.thermalGlow) * Math.min(1, dt * 1.4);

      // Pendulum physics for hanging ladle & whisk
      [this.ladle, this.whisk].forEach((u, idx) => {
        const k = idx === 0 ? 18 : 24;
        u.angVel += (-k * u.angle - u.angVel * 1.4) * dt;
        u.angle += u.angVel * dt;
      });

      // Potted basil sway spring
      this.basil.swayVel += (-26 * this.basil.sway - this.basil.swayVel * 3.2) * dt;
      this.basil.sway += this.basil.swayVel * dt;

      // Spare mochi hop spring
      if (this.spareHop.y < 0 || this.spareHop.vy !== 0) {
        this.spareHop.vy += 1400 * dt;
        this.spareHop.y += this.spareHop.vy * dt;
        if (this.spareHop.y >= 0) {
          this.spareHop.y = 0;
          this.spareHop.vy = 0;
        }
      }

      // Soy bottle tip animation
      if (this.soyTipping) {
        this.soyTilt += dt * 1.9;
        if (this.soyTilt >= 1) {
          this.soyTilt = 0;
          this.soyTipping = false;
        }
      }

      // Update flying soy drops
      for (let i = this.soyDrops.length - 1; i >= 0; i--) {
        const d = this.soyDrops[i];
        d.t += dt;
        if (d.t >= d.duration && !d.landed) {
          d.landed = true;
          if (onSoyLand) onSoyLand(d.dx, d.dy);
          this.spawnSteam(d.dx, d.dy - 6, 4, 1.0);
          this.soyDrops.splice(i, 1);
        }
      }

      // Ambient steam from heating/inflated mochi
      const steamRate = mochi.inflate > 0.15
        ? lerp(3.5, 6.5, mochi.inflate)
        : mochi.heat > 0.35
          ? (mochi.heat - 0.35) * 4.5
          : 0.4;

      this.steamTimer += dt * steamRate;
      if (this.steamTimer >= 1) {
        this.steamTimer -= 1;
        const fissures = mochi.getSteamFissures();
        const pt = fissures[Math.floor(Math.random() * fissures.length)];
        this.spawnSteam(pt.x, pt.y, 1, lerp(0.65, 1.35, mochi.inflate));
      }

      // Update steam particles
      for (let i = this.steam.length - 1; i >= 0; i--) {
        const s = this.steam[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          this.steam.splice(i, 1);
          continue;
        }
        s.x += (s.vx + Math.sin(this.time * 2.2 + s.swayPhase) * 14) * dt;
        s.y += s.vy * dt;
        s.r += s.grow * dt;
        s.vy *= Math.pow(0.86, dt);
      }

      // Update morning sunlight dust motes
      for (let i = 0; i < this.dust.length; i++) {
        const p = this.dust[i];
        p.x += p.vx * dt;
        p.y += (p.vy + Math.sin(this.time * 0.9 + p.phase) * 3) * dt;
        if (p.x > 940) p.x = -20;
        if (p.y < -10) p.y = 510;
        if (p.y > 520) p.y = 0;
      }
    }

    // Draw everything BEHIND the hero mochi
    drawBackdrop(ctx, flameLevel, canSwapFresh, mochi) {
      this._drawTileWall(ctx);
      this._drawWindowLight(ctx);
      this._drawWallRailAndUtensils(ctx);
      this._drawWoodenShelfAndProps(ctx);
      this._drawSteelCounter(ctx, flameLevel);
      this._drawCuttingBoardAndSpareMochi(ctx, canSwapFresh);
      this._drawCeramicPlateAndSoyBottle(ctx);
      this._drawGasStoveAndGrill(ctx, flameLevel);
      this._drawHeatShimmer(ctx, flameLevel, mochi);
    }

    // Draw everything IN FRONT of the hero mochi (steam, soy drops, front stove panel & flame lever)
    drawForeground(ctx, flameLevel, draggingLever) {
      this._drawSteam(ctx);
      this._drawSoyDrops(ctx);
      this._drawStoveControlPanel(ctx, flameLevel, draggingLever);
    }

    _drawTileWall(ctx) {
      const wallH = 492;
      if (this.textures && this.textures.tiles) {
        const pat = ctx.createPattern(this.textures.tiles, 'repeat');
        ctx.fillStyle = pat;
        ctx.fillRect(-200, -100, 1680, wallH + 100);
      } else {
        ctx.fillStyle = '#efe7da';
        ctx.fillRect(-200, -100, 1680, wallH + 100);
      }

      // Directional warm kitchen lighting gradient (bright sunlit left, cozy shaded right)
      const shade = ctx.createLinearGradient(0, 0, 1280, wallH);
      shade.addColorStop(0, 'rgba(255, 249, 232, 0.28)');
      shade.addColorStop(0.55, 'rgba(255, 244, 224, 0.04)');
      shade.addColorStop(1, 'rgba(110, 92, 72, 0.24)');
      ctx.fillStyle = shade;
      ctx.fillRect(-200, -100, 1680, wallH + 100);

      // Subtle warm bounce glow on tiles behind the stove
      const bounce = ctx.createRadialGradient(640, 490, 40, 640, 450, 360);
      bounce.addColorStop(0, `rgba(255, 168, 92, ${0.14 * this.thermalGlow})`);
      bounce.addColorStop(1, 'rgba(255, 168, 92, 0)');
      ctx.fillStyle = bounce;
      ctx.fillRect(220, 80, 840, 420);
    }

    _drawWindowLight(ctx) {
      // Wooden sunlit kitchen window edge on far top-left
      ctx.save();
      const winGrad = ctx.createLinearGradient(0, 0, 130, 290);
      winGrad.addColorStop(0, '#fffdf4');
      winGrad.addColorStop(0.7, '#f7f1de');
      winGrad.addColorStop(1, '#e6ece8');
      ctx.fillStyle = winGrad;
      ctx.fillRect(-140, -60, 248, 360);

      // Soft warm wooden window frame casing
      ctx.fillStyle = '#c9a679';
      ctx.fillRect(102, -60, 18, 372);
      ctx.fillRect(-140, 298, 260, 20);
      ctx.fillStyle = '#a88358';
      ctx.fillRect(120, -60, 6, 378);
      ctx.fillRect(-140, 316, 266, 6);

      // Soft diagonal morning sunbeams across the kitchen tiles
      const beam1 = ctx.createLinearGradient(60, 40, 740, 470);
      beam1.addColorStop(0, 'rgba(255, 250, 226, 0.30)');
      beam1.addColorStop(0.55, 'rgba(255, 247, 218, 0.11)');
      beam1.addColorStop(1, 'rgba(255, 247, 218, 0)');
      ctx.fillStyle = beam1;
      ctx.beginPath();
      ctx.moveTo(118, 12);
      ctx.lineTo(118, 295);
      ctx.lineTo(860, 520);
      ctx.lineTo(600, 180);
      ctx.closePath();
      ctx.fill();

      // Floating sunlit dust motes
      for (let i = 0; i < this.dust.length; i++) {
        const p = this.dust[i];
        const a = 0.22 + 0.18 * Math.sin(this.time * 1.4 + p.phase);
        ctx.fillStyle = `rgba(255, 252, 236, ${a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawWallRailAndUtensils(ctx) {
      // Stainless hanging rail bar
      ctx.save();
      ctx.fillStyle = 'rgba(70, 56, 42, 0.18)';
      ctx.fillRect(216, 114, 244, 7);
      const railGrad = ctx.createLinearGradient(0, 106, 0, 116);
      railGrad.addColorStop(0, '#eceae6');
      railGrad.addColorStop(0.5, '#b6b4b0');
      railGrad.addColorStop(1, '#7a7875');
      ctx.fillStyle = railGrad;
      ctx.beginPath();
      ctx.roundRect(212, 106, 244, 8, 4);
      ctx.fill();

      // Wall mounts
      [226, 442].forEach((mx) => {
        ctx.fillStyle = '#8b8883';
        ctx.beginPath();
        ctx.arc(mx, 110, 7, 0, Math.PI * 2);
        ctx.fill();
      });

      // 1) Hanging stainless ladle (お玉)
      ctx.save();
      ctx.translate(this.ladle.x, this.ladle.y);
      ctx.rotate(this.ladle.angle);
      // Soft wall shadow
      ctx.save();
      ctx.translate(7, 8);
      ctx.fillStyle = 'rgba(72, 58, 44, 0.14)';
      ctx.fillRect(-3.5, 8, 7, 136);
      ctx.beginPath();
      ctx.ellipse(0, 152, 26, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Hook & handle
      ctx.strokeStyle = '#9c9a96';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 2, 7, Math.PI, 0);
      ctx.stroke();

      const hGrad = ctx.createLinearGradient(-5, 0, 5, 0);
      hGrad.addColorStop(0, '#c8c6c2');
      hGrad.addColorStop(0.45, '#f2f1ee');
      hGrad.addColorStop(1, '#8c8a86');
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.roundRect(-4.5, 8, 9, 138, 4);
      ctx.fill();

      // Ladle cup
      const cupGrad = ctx.createRadialGradient(-8, 144, 3, 0, 152, 28);
      cupGrad.addColorStop(0, '#f8f7f4');
      cupGrad.addColorStop(0.55, '#c2c0bc');
      cupGrad.addColorStop(1, '#7e7c78');
      ctx.fillStyle = cupGrad;
      ctx.beginPath();
      ctx.ellipse(0, 152, 26, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-5, 147, 15, Math.PI * 1.05, Math.PI * 1.68);
      ctx.stroke();
      ctx.restore();

      // 2) Hanging stainless wire whisk (泡立て器)
      ctx.save();
      ctx.translate(this.whisk.x, this.whisk.y);
      ctx.rotate(this.whisk.angle);
      // Handle
      const wGrad = ctx.createLinearGradient(-5, 0, 5, 0);
      wGrad.addColorStop(0, '#c2c0bc');
      wGrad.addColorStop(0.45, '#f2f1ee');
      wGrad.addColorStop(1, '#84827e');
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.roundRect(-5.5, 8, 11, 86, 5);
      ctx.fill();
      // Wire loops
      ctx.strokeStyle = '#979590';
      ctx.lineWidth = 2.0;
      [-14, -7, 0, 7, 14].forEach((spread) => {
        ctx.beginPath();
        ctx.moveTo(0, 92);
        ctx.bezierCurveTo(spread * 1.8, 118, spread * 1.7, 162, 0, 170);
        ctx.stroke();
      });
      ctx.restore();

      ctx.restore();
    }

    _drawWoodenShelfAndProps(ctx) {
      ctx.save();
      // Wooden wall shelf on upper right
      ctx.fillStyle = 'rgba(65, 50, 35, 0.16)';
      ctx.fillRect(916, 174, 344, 14);

      const shelfGrad = ctx.createLinearGradient(0, 156, 0, 174);
      shelfGrad.addColorStop(0, '#d8b484');
      shelfGrad.addColorStop(0.6, '#be9360');
      shelfGrad.addColorStop(1, '#9e7545');
      ctx.fillStyle = shelfGrad;
      ctx.beginPath();
      ctx.roundRect(910, 156, 360, 18, 3);
      ctx.fill();

      // 1) Potted real green basil herb on the shelf
      ctx.save();
      ctx.translate(this.basil.x, this.basil.y);
      // Leaves swaying gently
      ctx.save();
      ctx.rotate(this.basil.sway * 0.16);
      const leaves = [
        { x: -16, y: -62, rx: 16, ry: 9, rot: -0.65, col: '#5a8d46' },
        { x: 18, y: -60, rx: 16, ry: 9, rot: 0.62, col: '#4f7f3c' },
        { x: -24, y: -44, rx: 15, ry: 8.5, rot: -0.95, col: '#4a7a38' },
        { x: 24, y: -42, rx: 15, ry: 8.5, rot: 0.9, col: '#62984c' },
        { x: -4, y: -78, rx: 14, ry: 9, rot: -0.18, col: '#6da555' },
        { x: 10, y: -72, rx: 13, ry: 8, rot: 0.25, col: '#568842' },
      ];
      // Stems
      ctx.strokeStyle = '#4c7539';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.quadraticCurveTo(-8, -56, -12, -74);
      ctx.moveTo(0, -34);
      ctx.quadraticCurveTo(10, -54, 14, -70);
      ctx.stroke();

      leaves.forEach((lf) => {
        ctx.save();
        ctx.translate(lf.x, lf.y);
        ctx.rotate(lf.rot);
        ctx.fillStyle = lf.col;
        ctx.beginPath();
        ctx.ellipse(0, 0, lf.rx, lf.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(215, 240, 180, 0.35)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-lf.rx * 0.7, 0);
        ctx.lineTo(lf.rx * 0.7, 0);
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();

      // Terracotta pot
      const potGrad = ctx.createLinearGradient(-26, 0, 26, 0);
      potGrad.addColorStop(0, '#c8754b');
      potGrad.addColorStop(0.35, '#da895c');
      potGrad.addColorStop(1, '#984f2c');
      ctx.fillStyle = potGrad;
      ctx.beginPath();
      ctx.moveTo(-25, -42);
      ctx.lineTo(25, -42);
      ctx.lineTo(19, 0);
      ctx.lineTo(-19, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cf7d52';
      ctx.beginPath();
      ctx.roundRect(-28, -48, 56, 10, 3);
      ctx.fill();
      ctx.restore();

      // 2) Small clear glass jar of white rice/salt on shelf
      ctx.save();
      ctx.translate(1134, 156);
      // Contents
      ctx.fillStyle = 'rgba(247, 244, 236, 0.9)';
      ctx.beginPath();
      ctx.roundRect(-20, -48, 40, 46, 5);
      ctx.fill();
      // Glass walls & highlight
      ctx.strokeStyle = 'rgba(180, 195, 195, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-22, -68, 44, 68, 7);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(-16, -64, 6, 58);
      // Wooden jar lid
      ctx.fillStyle = '#bd9260';
      ctx.beginPath();
      ctx.roundRect(-20, -78, 40, 12, 4);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    _drawSteelCounter(ctx, flameLevel) {
      const counterY = 492;
      ctx.save();

      // Brushed stainless steel countertop surface
      if (this.textures && this.textures.steel) {
        const pat = ctx.createPattern(this.textures.steel, 'repeat');
        ctx.fillStyle = pat;
        ctx.fillRect(-200, counterY, 1680, 460);
      } else {
        ctx.fillStyle = '#c8c6c2';
        ctx.fillRect(-200, counterY, 1680, 460);
      }

      // Depth lighting gradient across the counter
      const depthGrad = ctx.createLinearGradient(0, counterY, 0, 760);
      depthGrad.addColorStop(0, 'rgba(90, 86, 80, 0.25)');
      depthGrad.addColorStop(0.14, 'rgba(255, 255, 255, 0.14)');
      depthGrad.addColorStop(0.65, 'rgba(255, 252, 245, 0.04)');
      depthGrad.addColorStop(1, 'rgba(72, 68, 64, 0.22)');
      ctx.fillStyle = depthGrad;
      ctx.fillRect(-200, counterY, 1680, 290);

      // Soft warm window reflection on left side of brushed steel
      const winRef = ctx.createLinearGradient(0, counterY, 440, 720);
      winRef.addColorStop(0, 'rgba(255, 250, 232, 0.28)');
      winRef.addColorStop(1, 'rgba(255, 250, 232, 0)');
      ctx.fillStyle = winRef;
      ctx.fillRect(-200, counterY, 640, 280);

      // Backsplash silicone trim strip
      ctx.fillStyle = '#a8a299';
      ctx.fillRect(-200, counterY - 3, 1680, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-200, counterY + 2, 1680, 2);

      // Warm blue-orange subtle glow reflected onto stainless stove top around burner
      const stoveGlow = ctx.createRadialGradient(640, 622, 60, 640, 622, 310);
      stoveGlow.addColorStop(0, `rgba(255, 130, 50, ${0.18 * this.thermalGlow})`);
      stoveGlow.addColorStop(0.55, `rgba(80, 165, 255, ${0.10 * flameLevel})`);
      stoveGlow.addColorStop(1, 'rgba(80, 165, 255, 0)');
      ctx.fillStyle = stoveGlow;
      ctx.beginPath();
      ctx.ellipse(640, 622, 310, 105, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _drawCuttingBoardAndSpareMochi(ctx, canSwapFresh) {
      const b = this.cuttingBoard;
      ctx.save();

      // Contact shadow on stainless counter
      ctx.fillStyle = 'rgba(42, 34, 26, 0.28)';
      ctx.beginPath();
      ctx.roundRect(b.x + 8, b.y + 18, b.w, b.h, 14);
      ctx.fill();

      // Cutting board side thickness
      ctx.fillStyle = '#a87d4b';
      ctx.beginPath();
      ctx.roundRect(b.x, b.y + 10, b.w, b.h, 12);
      ctx.fill();

      // Cutting board top wood face
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 12);
      ctx.clip();
      if (this.textures && this.textures.wood) {
        ctx.drawImage(this.textures.wood, b.x, b.y, b.w, b.h);
      } else {
        ctx.fillStyle = '#d8b27f';
        ctx.fillRect(b.x, b.y, b.w, b.h);
      }
      // Subtle top-left bevel sheen
      ctx.strokeStyle = 'rgba(255, 245, 224, 0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
      ctx.restore();

      // TWO SPARE COLD WHITE KIRIMOCHI SQUARES resting on the wooden board!
      // Gives an instant, unmistakable BEFORE/AFTER scale reference next to the giant inflated mochi!
      const bob = canSwapFresh ? Math.sin(this.time * 3.4) * 3.2 : 0;

      // Back spare mochi
      this._drawSmallColdMochi(ctx, b.x + 92, b.y + 62, 92, 38, -0.05);
      // Front spare mochi (interactive — hops on tap, swaps fresh mochi when giant!)
      this._drawSmallColdMochi(
        ctx,
        b.x + 152,
        b.y + 92 + this.spareHop.y * 0.4 + bob,
        104,
        42,
        0.04,
        canSwapFresh
      );

      ctx.restore();
    }

    _drawSmallColdMochi(ctx, cx, cy, w, h, rot, subtlePulse = false) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      // Shadow on cutting board
      ctx.fillStyle = 'rgba(65, 42, 20, 0.24)';
      ctx.beginPath();
      ctx.roundRect(-w * 0.48 + 3, -h * 0.36 + 8, w * 0.96, h * 0.85, 8);
      ctx.fill();

      // Bottom edge thickness of rigid cold kirimochi block
      ctx.fillStyle = '#dbd2c1';
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -h * 0.38, w, h * 0.88, 9);
      ctx.fill();

      // Top face
      const g = ctx.createLinearGradient(-w * 0.5, -h * 0.5, w * 0.5, h * 0.4);
      g.addColorStop(0, '#fcfaf4');
      g.addColorStop(0.65, '#f4efe3');
      g.addColorStop(1, '#e4dbc9');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -h * 0.5, w, h * 0.78, 8);
      ctx.fill();

      // Factory kirikomi score line
      ctx.strokeStyle = 'rgba(170, 155, 134, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-w * 0.36, h * 0.08);
      ctx.lineTo(w * 0.36, h * 0.08);
      ctx.stroke();

      // Gentle soft sunlight glint when ready to swap fresh mochi (purely natural, zero text!)
      if (subtlePulse) {
        const pulseA = 0.16 + 0.16 * Math.sin(this.time * 3.4);
        ctx.strokeStyle = `rgba(255, 250, 228, ${pulseA + 0.3})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-w * 0.53, -h * 0.54, w * 1.06, h * 1.08, 11);
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawCeramicPlateAndSoyBottle(ctx) {
      const p = this.plate;
      ctx.save();

      // 1) Handmade ceramic saucer with blue rim & small mound of golden kinako
      ctx.fillStyle = 'rgba(42, 34, 26, 0.24)';
      ctx.beginPath();
      ctx.ellipse(p.cx + 5, p.cy + 10, p.rx * 1.02, p.ry * 1.04, 0, 0, Math.PI * 2);
      ctx.fill();

      const plateGrad = ctx.createRadialGradient(p.cx - 24, p.cy - 10, 10, p.cx, p.cy, p.rx);
      plateGrad.addColorStop(0, '#f8f5ee');
      plateGrad.addColorStop(0.75, '#ebe5d8');
      plateGrad.addColorStop(1, '#d2c9b8');
      ctx.fillStyle = plateGrad;
      ctx.beginPath();
      ctx.ellipse(p.cx, p.cy, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle indigo-blue Japanese ceramic rim line
      ctx.strokeStyle = 'rgba(58, 88, 128, 0.58)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(p.cx, p.cy, p.rx * 0.89, p.ry * 0.84, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Inner well
      ctx.strokeStyle = 'rgba(160, 148, 130, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(p.cx, p.cy + 2, p.rx * 0.62, p.ry * 0.54, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Little warm mound of golden kinako (きなこ) on the left side of the plate
      const kGrad = ctx.createRadialGradient(p.cx - 28, p.cy - 6, 3, p.cx - 24, p.cy + 2, 34);
      kGrad.addColorStop(0, '#dfb86a');
      kGrad.addColorStop(0.65, '#c69848');
      kGrad.addColorStop(1, '#9e722e');
      ctx.fillStyle = kGrad;
      ctx.beginPath();
      ctx.moveTo(p.cx - 56, p.cy + 6);
      ctx.quadraticCurveTo(p.cx - 24, p.cy - 22, p.cx + 8, p.cy + 6);
      ctx.quadraticCurveTo(p.cx - 24, p.cy + 15, p.cx - 56, p.cy + 6);
      ctx.fill();

      // If player already swapped/served a toasted mochi, show a cozy toasted golden mochi on the plate!
      if (this.servedCount > 0) {
        ctx.save();
        ctx.translate(p.cx + 26, p.cy - 2);
        ctx.fillStyle = '#f6efe0';
        ctx.beginPath();
        ctx.ellipse(0, 0, 32, 16, 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(176, 102, 38, 0.58)';
        ctx.beginPath();
        ctx.ellipse(-2, -3, 18, 8, -0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2) Classic Japanese tapered glass soy-sauce dispenser bottle (醤油差し)
      const sb = this.soyBottle;
      const tipAngle = this.soyTipping
        ? -Math.sin(this.soyTilt * Math.PI) * 0.72
        : 0;
      const liftY = this.soyTipping ? -Math.sin(this.soyTilt * Math.PI) * 32 : 0;
      const shiftX = this.soyTipping ? -Math.sin(this.soyTilt * Math.PI) * 48 : 0;

      // Ground shadow under bottle
      ctx.fillStyle = 'rgba(42, 34, 26, 0.26)';
      ctx.beginPath();
      ctx.ellipse(sb.x + 4, sb.y + 82, 32, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(sb.x + shiftX, sb.y + liftY);
      ctx.rotate(tipAngle);

      // Bottle silhouette (tapered glass body)
      ctx.beginPath();
      ctx.moveTo(-14, -36);
      ctx.lineTo(14, -36);
      ctx.quadraticCurveTo(28, 18, 30, 72);
      ctx.quadraticCurveTo(30, 82, 18, 82);
      ctx.lineTo(-18, 82);
      ctx.quadraticCurveTo(-30, 82, -30, 72);
      ctx.quadraticCurveTo(-28, 18, -14, -36);
      ctx.closePath();

      // Rich dark amber soy sauce inside bottom 70%
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(235, 240, 238, 0.42)';
      ctx.fillRect(-35, -42, 70, 130);
      const soyGrad = ctx.createLinearGradient(-28, 0, 28, 0);
      soyGrad.addColorStop(0, '#361306');
      soyGrad.addColorStop(0.32, '#6e280a');
      soyGrad.addColorStop(0.75, '#3e1506');
      soyGrad.addColorStop(1, '#1e0902');
      ctx.fillStyle = soyGrad;
      ctx.fillRect(-35, 4, 70, 82);
      // Warm glowing amber edge light through glass
      ctx.fillStyle = 'rgba(218, 112, 36, 0.35)';
      ctx.fillRect(-20, 8, 8, 68);
      ctx.restore();

      // Glass outline & crisp vertical specular reflection
      ctx.strokeStyle = 'rgba(215, 222, 220, 0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -22);
      ctx.quadraticCurveTo(-21, 22, -21, 66);
      ctx.stroke();

      // Classic crimson Japanese soy-dispenser cap & pouring spout
      ctx.fillStyle = '#b42b22';
      ctx.beginPath();
      ctx.roundRect(-16, -54, 32, 20, 5);
      ctx.fill();
      ctx.fillStyle = '#922019';
      ctx.beginPath();
      ctx.moveTo(-14, -50);
      ctx.lineTo(-27, -58);
      ctx.lineTo(-24, -48);
      ctx.lineTo(-14, -44);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 215, 205, 0.42)';
      ctx.fillRect(-10, -51, 8, 13);

      ctx.restore();
      ctx.restore();
    }

    _drawGasStoveAndGrill(ctx, flameLevel) {
      const g = this.grill;
      ctx.save();

      // 1) Recessed stainless-and-dark-enamel built-in gas burner basin
      ctx.fillStyle = '#474542';
      ctx.beginPath();
      ctx.ellipse(g.cx, g.cy + 40, 272, 74, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9b9892';
      ctx.lineWidth = 4;
      ctx.stroke();

      const wellGrad = ctx.createRadialGradient(g.cx, g.cy + 44, 35, g.cx, g.cy + 44, 250);
      wellGrad.addColorStop(0, '#1f1e1d');
      wellGrad.addColorStop(0.65, '#33312f');
      wellGrad.addColorStop(1, '#55524e');
      ctx.fillStyle = wellGrad;
      ctx.beginPath();
      ctx.ellipse(g.cx, g.cy + 44, 256, 65, 0, 0, Math.PI * 2);
      ctx.fill();

      // Circular burner crown metal ring inside well
      ctx.fillStyle = '#5a5652';
      ctx.beginPath();
      ctx.ellipse(g.cx, g.cy + 48, 118, 28, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2) REAL MULTI-PORT ANIMATED BLUE GAS FLAMES!
      this._drawBlueGasFlames(ctx, g.cx, g.cy + 42, flameLevel);

      // 3) Matte cast-iron 6-prong trivet (五徳)
      ctx.strokeStyle = '#292827';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.25;
        const ox = g.cx + Math.cos(a) * 246;
        const oy = g.cy + 36 + Math.sin(a) * 62;
        const ix = g.cx + Math.cos(a) * 140;
        const iy = g.cy + 14 + Math.sin(a) * 34;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ix, iy);
        ctx.stroke();

        // Subtle metallic specular rim on cast-iron prongs
        ctx.strokeStyle = 'rgba(170, 168, 164, 0.25)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(ox, oy - 3);
        ctx.lineTo(ix, iy - 3);
        ctx.stroke();
        ctx.strokeStyle = '#292827';
        ctx.lineWidth = 11;
      }

      // 4) ROUND CERAMIC-LINED METAL WIRE GRILL (セラミック焼き網)
      // Grill handle extending cleanly to lower-left of the stove
      ctx.save();
      ctx.strokeStyle = '#7b7873';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(g.cx - g.rx + 18, g.cy + 18);
      ctx.lineTo(g.cx - g.rx - 78, g.cy + 58);
      ctx.stroke();
      ctx.strokeStyle = '#d4d2ce';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(g.cx - g.rx + 18, g.cy + 16);
      ctx.lineTo(g.cx - g.rx - 78, g.cy + 56);
      ctx.stroke();
      ctx.restore();

      // Porous ceramic heat diffuser plate underneath the wire mesh
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(g.cx, g.cy + 4, g.rx - 10, g.ry - 4, 0, 0, Math.PI * 2);
      ctx.clip();

      if (this.textures && this.textures.ceramic) {
        ctx.drawImage(this.textures.ceramic, g.cx - g.rx, g.cy - g.ry, g.rx * 2, g.ry * 2 + 12);
      } else {
        ctx.fillStyle = '#dbd5ca';
        ctx.fillRect(g.cx - g.rx, g.cy - g.ry, g.rx * 2, g.ry * 2 + 12);
      }

      // Authentic blackbody thermal incandescent glow radiating from the burner center!
      const glow = this.thermalGlow;
      const thermalGrad = ctx.createRadialGradient(
        g.cx, g.cy + 6, 12,
        g.cx, g.cy + 6, g.rx * 0.92
      );
      thermalGrad.addColorStop(0, `rgba(255, 110, 32, ${0.86 * glow})`);
      thermalGrad.addColorStop(0.45, `rgba(244, 134, 48, ${0.65 * glow})`);
      thermalGrad.addColorStop(0.78, `rgba(210, 102, 42, ${0.32 * glow})`);
      thermalGrad.addColorStop(1, 'rgba(130, 75, 40, 0.14)');
      ctx.fillStyle = thermalGrad;
      ctx.fillRect(g.cx - g.rx, g.cy - g.ry, g.rx * 2, g.ry * 2 + 12);

      // Subtle dark outer bevel shadow inside grill ring
      const innerRimShadow = ctx.createRadialGradient(g.cx, g.cy + 4, g.rx * 0.65, g.cx, g.cy + 4, g.rx);
      innerRimShadow.addColorStop(0, 'rgba(40, 26, 18, 0)');
      innerRimShadow.addColorStop(1, 'rgba(35, 25, 18, 0.36)');
      ctx.fillStyle = innerRimShadow;
      ctx.fillRect(g.cx - g.rx, g.cy - g.ry, g.rx * 2, g.ry * 2 + 12);

      // Crisp woven stainless steel wire mesh grid!
      ctx.strokeStyle = 'rgba(72, 68, 64, 0.68)';
      ctx.lineWidth = 2.0;
      const stepX = 24;
      for (let x = g.cx - g.rx; x <= g.cx + g.rx; x += stepX) {
        ctx.beginPath();
        ctx.moveTo(x, g.cy - g.ry - 4);
        ctx.lineTo(x, g.cy + g.ry + 8);
        ctx.stroke();
      }
      const stepY = 12;
      for (let y = g.cy - g.ry; y <= g.cy + g.ry + 8; y += stepY) {
        ctx.beginPath();
        ctx.moveTo(g.cx - g.rx, y);
        ctx.lineTo(g.cx + g.rx, y);
        ctx.stroke();
      }
      // Bright metallic wire glint offset by 1px
      ctx.strokeStyle = 'rgba(240, 236, 230, 0.36)';
      ctx.lineWidth = 0.9;
      for (let x = g.cx - g.rx + 1; x <= g.cx + g.rx; x += stepX) {
        ctx.beginPath();
        ctx.moveTo(x, g.cy - g.ry - 4);
        ctx.lineTo(x, g.cy + g.ry + 8);
        ctx.stroke();
      }

      ctx.restore();

      // Rolled stainless steel outer rim of the circular wire grill
      ctx.strokeStyle = '#625e59';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(g.cx, g.cy + 3, g.rx - 4, g.ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#dbd8d2';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.ellipse(g.cx, g.cy + 1, g.rx - 4, g.ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }

    _drawBlueGasFlames(ctx, cx, cy, flameLevel) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const numJets = 20;
      const rx = 128 + flameLevel * 18;
      const ry = 31 + flameLevel * 6;

      // Soft ambient blue gas halo
      const halo = ctx.createRadialGradient(cx, cy, 20, cx, cy, 185);
      halo.addColorStop(0, `rgba(45, 145, 255, ${0.24 + flameLevel * 0.25})`);
      halo.addColorStop(0.7, `rgba(30, 95, 255, ${0.12 + flameLevel * 0.14})`);
      halo.addColorStop(1, 'rgba(20, 60, 220, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 195, 52, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < numJets; i++) {
        const angle = (i / numJets) * Math.PI * 2;
        const bx = cx + Math.cos(angle) * rx;
        const by = cy + Math.sin(angle) * ry;
        const flick = 0.85 + 0.15 * Math.sin(this.time * 19 + i * 2.3) + 0.08 * Math.cos(this.time * 31 + i * 1.1);
        const h = (14 + flameLevel * 24) * flick;
        const w = (7 + flameLevel * 6) * flick;
        const leanX = Math.cos(angle) * (6 + flameLevel * 10);

        // Outer cobalt flame
        const fGrad = ctx.createLinearGradient(bx, by + 4, bx + leanX, by - h);
        fGrad.addColorStop(0, 'rgba(30, 110, 255, 0.92)');
        fGrad.addColorStop(0.55, 'rgba(72, 195, 255, 0.78)');
        fGrad.addColorStop(1, 'rgba(130, 235, 255, 0)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.moveTo(bx - w, by + 2);
        ctx.quadraticCurveTo(bx + leanX * 0.6, by - h * 1.15, bx + leanX, by - h);
        ctx.quadraticCurveTo(bx + w + leanX * 0.3, by - h * 0.4, bx + w, by + 2);
        ctx.closePath();
        ctx.fill();

        // Bright cyan inner core
        ctx.fillStyle = 'rgba(185, 245, 255, 0.72)';
        ctx.beginPath();
        ctx.ellipse(bx + leanX * 0.2, by - h * 0.25, w * 0.42, h * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawHeatShimmer(ctx, flameLevel, mochi) {
      // Subtle rising warm air shimmer ribbons above the hot wire grill
      ctx.save();
      const alpha = (0.04 + flameLevel * 0.06 + mochi.heat * 0.05);
      ctx.strokeStyle = `rgba(255, 248, 235, ${alpha})`;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const bx = this.grill.cx + i * 76;
        const baseY = this.grill.cy - 18;
        ctx.beginPath();
        for (let step = 0; step <= 6; step++) {
          const y = baseY - step * 26;
          const x = bx + Math.sin(this.time * 4.2 - step * 0.9 + i * 1.7) * 9;
          if (step === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawSteam(ctx) {
      ctx.save();
      for (let i = 0; i < this.steam.length; i++) {
        const s = this.steam[i];
        const p = s.life / s.maxLife;
        const fade = Math.sin(p * Math.PI);
        const a = s.alpha * fade;
        if (a <= 0.005) continue;

        const g = ctx.createRadialGradient(s.x, s.y, s.r * 0.1, s.x, s.y, s.r);
        g.addColorStop(0, `rgba(255, 253, 248, ${a})`);
        g.addColorStop(0.55, `rgba(255, 252, 246, ${a * 0.45})`);
        g.addColorStop(1, 'rgba(255, 252, 246, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawSoyDrops(ctx) {
      ctx.save();
      for (let i = 0; i < this.soyDrops.length; i++) {
        const d = this.soyDrops[i];
        if (d.t < 0) continue;
        const u = clamp(d.t / d.duration, 0, 1);
        const x = lerp(d.sx, d.dx, u);
        const arc = -Math.sin(u * Math.PI) * 90;
        const y = lerp(d.sy, d.dy, u) + arc;

        ctx.fillStyle = '#5a1e08';
        ctx.beginPath();
        ctx.ellipse(x, y, 6.5, 8.5, -0.35 + u * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 224, 185, 0.65)';
        ctx.beginPath();
        ctx.arc(x - 2, y - 2.5, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawStoveControlPanel(ctx, flameLevel, draggingLever) {
      const panelY = 754;
      ctx.save();

      // Front beveled brushed-metal stove fascia panel
      const pGrad = ctx.createLinearGradient(0, panelY, 0, 880);
      pGrad.addColorStop(0, '#c2bfb9');
      pGrad.addColorStop(0.08, '#dad7d2');
      pGrad.addColorStop(0.5, '#c6c3bd');
      pGrad.addColorStop(1, '#9e9b95');
      ctx.fillStyle = pGrad;
      ctx.fillRect(-200, panelY, 1680, 180);

      // Top chamfer highlight line
      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.fillRect(-200, panelY, 1680, 2.5);
      ctx.fillStyle = 'rgba(65, 60, 54, 0.25)';
      ctx.fillRect(-200, panelY - 2, 1680, 2);

      // Tactile horizontal gas flame lever track (zero text, pure physical flame icons!)
      const { x1, x2, y } = this.lever;
      const trackW = x2 - x1;

      // Recessed dark steel slot
      ctx.fillStyle = '#4a4845';
      ctx.beginPath();
      ctx.roundRect(x1 - 16, y - 9, trackW + 32, 18, 9);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x1 - 16, y - 9, trackW + 32, 18, 9);
      ctx.stroke();

      // Subtle glowing blue track progress fill (visual feedback of flame level)
      const norm = clamp((flameLevel - 0.35) / 0.65, 0, 1);
      const knobX = x1 + norm * trackW;
      const fillGrad = ctx.createLinearGradient(x1, y, knobX, y);
      fillGrad.addColorStop(0, 'rgba(65, 165, 255, 0.55)');
      fillGrad.addColorStop(1, 'rgba(90, 210, 255, 0.92)');
      ctx.fillStyle = fillGrad;
      ctx.beginPath();
      ctx.roundRect(x1 - 12, y - 5, Math.max(14, knobX - x1 + 12), 10, 5);
      ctx.fill();

      // Tactile dot notches along track
      for (let i = 0; i <= 4; i++) {
        const nx = x1 + (i / 4) * trackW;
        ctx.fillStyle = i / 4 <= norm + 0.05 ? '#55b4ff' : '#7b7873';
        ctx.beginPath();
        ctx.arc(nx, y + 25, 2.4 + i * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }

      // Small blue flame icon on left, big blue flame icon on right (no text!)
      this._drawFlameIcon(ctx, x1 - 46, y + 2, 0.65, false);
      this._drawFlameIcon(ctx, x2 + 48, y + 4, 1.25, norm > 0.72);

      // Machined stainless steel slider lever knob
      ctx.save();
      ctx.translate(knobX, y);
      // Drop shadow
      ctx.fillStyle = 'rgba(30, 28, 25, 0.36)';
      ctx.beginPath();
      ctx.roundRect(-36, -21 + 5, 72, 46, 12);
      ctx.fill();

      const kGrad = ctx.createLinearGradient(0, -24, 0, 24);
      kGrad.addColorStop(0, draggingLever ? '#ffffff' : '#f2f0ec');
      kGrad.addColorStop(0.5, '#d4d1cb');
      kGrad.addColorStop(1, '#9d9a94');
      ctx.fillStyle = kGrad;
      ctx.beginPath();
      ctx.roundRect(-36, -23, 72, 46, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Tactile vertical grip ridges on the knob
      for (let r = -12; r <= 12; r += 8) {
        ctx.fillStyle = 'rgba(72, 68, 64, 0.42)';
        ctx.fillRect(r - 1.2, -12, 2.4, 24);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fillRect(r + 1.0, -12, 1.2, 24);
      }
      ctx.restore();

      ctx.restore();
    }

    _drawFlameIcon(ctx, x, y, scale, glowing) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = glowing ? '#33a8ff' : '#4a8fd0';
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.bezierCurveTo(10, -4, 11, 8, 0, 12);
      ctx.bezierCurveTo(-11, 8, -10, -4, 0, -16);
      ctx.fill();
      ctx.fillStyle = '#c4ecff';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.bezierCurveTo(4.5, 0, 5, 6, 0, 9);
      ctx.bezierCurveTo(-5, 6, -4.5, 0, 0, -6);
      ctx.fill();
      ctx.restore();
    }
  }

  global.KitchenScene = KitchenScene;
})(window);
