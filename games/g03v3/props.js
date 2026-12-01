window.SandboxGame = window.SandboxGame || {};

(function (G) {
  'use strict';

  /**
   * Builds the weathered cedar park-sandbox wooden timber border & soft inner rim shadows
   * onto a crisp cached canvas so the entire iPad screen feels like leaning right over a real park sandbox.
   */
  function buildTimberFrame(W, H, dpr, pad, scale) {
    const c = document.createElement('canvas');
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Soft sunlit cast shadow from the top and left sandbox beams onto the sand inside!
    const topShadow = g.createLinearGradient(0, pad, 0, pad + 24 * scale);
    topShadow.addColorStop(0, 'rgba(64, 46, 26, 0.34)');
    topShadow.addColorStop(1, 'rgba(64, 46, 26, 0)');
    g.fillStyle = topShadow;
    g.fillRect(pad, pad, W - pad * 2, 24 * scale);

    const leftShadow = g.createLinearGradient(pad, 0, pad + 22 * scale, 0);
    leftShadow.addColorStop(0, 'rgba(64, 46, 26, 0.28)');
    leftShadow.addColorStop(1, 'rgba(64, 46, 26, 0)');
    g.fillStyle = leftShadow;
    g.fillRect(pad, pad, 22 * scale, H - pad * 2);

    // Subtle ambient occlusion along bottom & right inner wood edges
    const botShadow = g.createLinearGradient(0, H - pad - 10 * scale, 0, H - pad);
    botShadow.addColorStop(0, 'rgba(64, 46, 26, 0)');
    botShadow.addColorStop(1, 'rgba(64, 46, 26, 0.22)');
    g.fillStyle = botShadow;
    g.fillRect(pad, H - pad - 10 * scale, W - pad * 2, 10 * scale);

    // Helper to draw a textured weathered cedar park beam
    function drawBeam(x, y, w, h, horiz) {
      g.save();
      const grad = horiz
        ? g.createLinearGradient(x, y, x, y + h)
        : g.createLinearGradient(x, y, x + w, y);
      grad.addColorStop(0, '#c6a57c');
      grad.addColorStop(0.2, '#b49065');
      grad.addColorStop(0.82, '#99754c');
      grad.addColorStop(1, '#7a5a38');
      g.fillStyle = grad;
      g.fillRect(x, y, w, h);

      // Subtle wood grain fibers
      g.strokeStyle = 'rgba(72, 46, 24, 0.14)';
      g.lineWidth = 1;
      const count = horiz ? 7 : 7;
      for (let i = 1; i < count; i++) {
        const f = i / count;
        g.beginPath();
        if (horiz) {
          g.moveTo(x, y + h * f);
          g.lineTo(x + w, y + h * f + (i % 2 === 0 ? 1.5 : -1.5));
        } else {
          g.moveTo(x + w * f, y);
          g.lineTo(x + w * f + (i % 2 === 0 ? 1.5 : -1.5), y + h);
        }
        g.stroke();
      }

      // Crisp inner beveled edge highlight
      g.strokeStyle = 'rgba(255, 242, 218, 0.28)';
      g.lineWidth = 1.4;
      g.strokeRect(x + 0.7, y + 0.7, w - 1.4, h - 1.4);
      g.restore();
    }

    // 4 heavy cedar sandbox border beams
    drawBeam(0, 0, W, pad, true);
    drawBeam(0, H - pad, W, pad, true);
    drawBeam(0, pad, pad, H - pad * 2, false);
    drawBeam(W - pad, pad, pad, H - pad * 2, false);

    // Galvanized hex corner bolts securing the park sandbox frame
    const bolts = [
      [pad * 0.5, pad * 0.5],
      [W - pad * 0.5, pad * 0.5],
      [pad * 0.5, H - pad * 0.5],
      [W - pad * 0.5, H - pad * 0.5],
    ];
    bolts.forEach(([bx, by]) => {
      g.fillStyle = 'rgba(42, 28, 16, 0.35)';
      g.beginPath();
      g.arc(bx + 1.5, by + 1.8, 5.2 * scale, 0, Math.PI * 2);
      g.fill();

      const bg = g.createRadialGradient(bx - 1.5, by - 1.5, 1, bx, by, 5 * scale);
      bg.addColorStop(0, '#dce2e6');
      bg.addColorStop(0.65, '#9ea8ae');
      bg.addColorStop(1, '#5d666c');
      g.fillStyle = bg;
      g.beginPath();
      g.arc(bx, by, 5 * scale, 0, Math.PI * 2);
      g.fill();
    });

    return c;
  }

  /**
   * Manages real park sandbox props: smooth wettable river pebbles, fallen leaves,
   * folded bamboo-leaf boats (笹舟), brass park faucet, and crisp water splash ripples!
   */
  class SandboxProps {
    constructor() {
      this.pebbles = [];
      this.floaters = [];
      this.ripples = [];
      this.spray = [];
      this.faucetTurn = 0;
    }

    reset() {
      this.ripples = [];
      this.spray = [];
      this.faucetTurn = 0;

      // 7 smooth natural river pebbles nestled across the dry park sand
      this.pebbles = [
        { nx: 0.31, ny: 0.25, rx: 14, ry: 10, rot: 0.3, col: '#928c84', wetCol: '#4a4640' },
        { nx: 0.56, ny: 0.22, rx: 12, ry: 9, rot: -0.4, col: '#b29b82', wetCol: '#69533c' },
        { nx: 0.24, ny: 0.74, rx: 16, ry: 11, rot: 0.7, col: '#84888a', wetCol: '#3f4548' },
        { nx: 0.48, ny: 0.58, rx: 11, ry: 8.5, rot: -0.2, col: '#a89f93', wetCol: '#595248' },
        { nx: 0.78, ny: 0.36, rx: 15, ry: 10, rot: 0.5, col: '#9a8b7c', wetCol: '#514438' },
        { nx: 0.67, ny: 0.78, rx: 13, ry: 9.5, rot: -0.8, col: '#8a8d86', wetCol: '#424741' },
        { nx: 0.86, ny: 0.62, rx: 12, ry: 8, rot: 0.2, col: '#b5a998', wetCol: '#685e50' },
      ];

      // Real fallen park leaves + 4 classic folded bamboo-leaf boats (笹舟)
      // Dry & motionless before the flood -> buoyantly lift & sail down the child's carved rivers!
      this.floaters = [
        // 4 folded green bamboo-leaf boats (笹舟) placed right along the basin & mid-sandbox!
        { kind: 'sasabune', nx: 0.14, ny: 0.21, vx: 0, vy: 0, rot: 0.55, size: 1.08, bobPhase: 0.2 },
        { kind: 'sasabune', nx: 0.36, ny: 0.42, vx: 0, vy: 0, rot: 0.35, size: 1.0, bobPhase: 1.7 },
        { kind: 'sasabune', nx: 0.55, ny: 0.50, vx: 0, vy: 0, rot: -0.2, size: 0.96, bobPhase: 3.1 },
        { kind: 'sasabune', nx: 0.69, ny: 0.64, vx: 0, vy: 0, rot: 0.8, size: 1.05, bobPhase: 4.5 },

        // Real fallen park leaves (fresh green, ginkgo gold, warm maple/cherry)
        { kind: 'leaf', hue: 'green', nx: 0.19, ny: 0.28, vx: 0, vy: 0, rot: 1.1, size: 0.92, bobPhase: 0.8 },
        { kind: 'leaf', hue: 'ginkgo', nx: 0.43, ny: 0.36, vx: 0, vy: 0, rot: -0.6, size: 0.98, bobPhase: 2.0 },
        { kind: 'leaf', hue: 'green', nx: 0.30, ny: 0.56, vx: 0, vy: 0, rot: 2.1, size: 0.88, bobPhase: 2.9 },
        { kind: 'leaf', hue: 'amber', nx: 0.50, ny: 0.68, vx: 0, vy: 0, rot: 0.4, size: 0.94, bobPhase: 3.7 },
        { kind: 'leaf', hue: 'ginkgo', nx: 0.62, ny: 0.40, vx: 0, vy: 0, rot: -1.3, size: 1.02, bobPhase: 4.9 },
        { kind: 'leaf', hue: 'green', nx: 0.74, ny: 0.54, vx: 0, vy: 0, rot: 1.7, size: 0.9, bobPhase: 5.5 },
        { kind: 'leaf', hue: 'amber', nx: 0.60, ny: 0.74, vx: 0, vy: 0, rot: -0.9, size: 0.86, bobPhase: 1.2 },
        { kind: 'leaf', hue: 'green', nx: 0.80, ny: 0.70, vx: 0, vy: 0, rot: 0.9, size: 0.95, bobPhase: 2.4 },
      ];
    }

    spawnRipple(nx, ny, maxR = 46, alpha = 0.55) {
      if (this.ripples.length > 28) this.ripples.shift();
      this.ripples.push({ nx, ny, r: 5, maxR, alpha });
    }

    spawnSpray(x, y, scale, count = 8) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (40 + Math.random() * 85) * scale;
        this.spray.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 32 * scale,
          r: (1.8 + Math.random() * 2.2) * scale,
          life: 1.0,
        });
      }
    }

    nudgeFloatersNear(nx, ny, dvx, dvy, isTap) {
      for (let i = 0; i < this.floaters.length; i++) {
        const fl = this.floaters[i];
        const d = Math.hypot(fl.nx - nx, fl.ny - ny);
        if (d < 0.095) {
          const f = 1 - d / 0.095;
          if (isTap) {
            const ang = d > 0.002 ? Math.atan2(fl.ny - ny, fl.nx - nx) : Math.random() * Math.PI * 2;
            fl.vx += Math.cos(ang) * 0.14 * f;
            fl.vy += Math.sin(ang) * 0.14 * f;
          } else {
            fl.vx += dvx * 1.4 * f;
            fl.vy += dvy * 1.4 * f;
          }
        }
      }
    }

    update(dt, sim, scale) {
      if (this.faucetTurn > 0) {
        this.faucetTurn = Math.max(0, this.faucetTurn - dt * 1.8);
      }

      // 1. Update floating leaves & bamboo-leaf boats (real shallow-water current advection!)
      for (let i = 0; i < this.floaters.length; i++) {
        const fl = this.floaters[i];
        const smp = sim.sampleAtNorm(fl.nx, fl.ny);
        const isFloating = smp.water > 0.022;
        fl.floating = isFloating;
        fl.depth = smp.water;

        if (isFloating) {
          // Advect smoothly along the real shallow-water current vector (vx, vy)!
          const flowPush = 1.65;
          fl.vx += (smp.vx * flowPush - fl.vx * 2.8) * dt;
          fl.vy += (smp.vy * flowPush - fl.vy * 2.8) * dt;

          // Gently align boat/leaf heading with water current direction
          const spd = Math.hypot(fl.vx, fl.vy);
          if (spd > 0.008) {
            const targetRot = Math.atan2(fl.vy, fl.vx);
            const diff = Math.atan2(Math.sin(targetRot - fl.rot), Math.cos(targetRot - fl.rot));
            fl.rot += diff * Math.min(1, dt * 4.5);
          } else {
            fl.rot += Math.sin(fl.bobPhase) * 0.12 * dt;
          }
          fl.bobPhase += dt * (2.6 + spd * 14);
        } else {
          // Dry sand friction keeps leaves resting gently in place
          fl.vx *= Math.exp(-dt * 8.0);
          fl.vy *= Math.exp(-dt * 8.0);
        }

        fl.nx += fl.vx * dt;
        fl.ny += fl.vy * dt;

        // Soft containment inside the wooden sandbox interior
        if (fl.nx < 0.045) { fl.nx = 0.045; fl.vx = Math.abs(fl.vx) * 0.4; }
        if (fl.nx > 0.955) { fl.nx = 0.955; fl.vx = -Math.abs(fl.vx) * 0.4; }
        if (fl.ny < 0.055) { fl.ny = 0.055; fl.vy = Math.abs(fl.vy) * 0.4; }
        if (fl.ny > 0.945) { fl.ny = 0.945; fl.vy = -Math.abs(fl.vy) * 0.4; }
      }

      // Gentle floater-floater separation so boats never stack identically on top of each other
      for (let i = 0; i < this.floaters.length; i++) {
        for (let j = i + 1; j < this.floaters.length; j++) {
          const a = this.floaters[i];
          const b = this.floaters[j];
          const dx = b.nx - a.nx;
          const dy = b.ny - a.ny;
          const d = Math.hypot(dx, dy);
          if (d < 0.042 && d > 0.0001) {
            const push = (0.042 - d) * 0.35;
            const nx = dx / d;
            const ny = dy / d;
            a.nx -= nx * push;
            a.ny -= ny * push;
            b.nx += nx * push;
            b.ny += ny * push;
          }
        }
      }

      // 2. Expanding water ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += 72 * scale * dt;
        rp.alpha -= dt * 0.85;
        if (rp.alpha <= 0 || rp.r >= rp.maxR * scale) {
          this.ripples.splice(i, 1);
        }
      }

      // 3. Sparkling splash spray droplets
      for (let i = this.spray.length - 1; i >= 0; i--) {
        const sp = this.spray[i];
        sp.vy += 320 * scale * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt * 2.1;
        if (sp.life <= 0) this.spray.splice(i, 1);
      }
    }

    drawAll(ctx, sim, pad, innerW, innerH, scale, time) {
      // 1. Smooth natural river pebbles (darken & glisten realistically when submerged!)
      for (let i = 0; i < this.pebbles.length; i++) {
        const p = this.pebbles[i];
        const px = pad + p.nx * innerW;
        const py = pad + p.ny * innerH;
        const smp = sim.sampleAtNorm(p.nx, p.ny);
        const wet = Math.min(1, smp.wet + (smp.water > 0.015 ? 1 : 0));

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.rot);
        ctx.scale(scale, scale);

        // Contact shadow
        ctx.fillStyle = 'rgba(42, 30, 16, 0.32)';
        ctx.beginPath();
        ctx.ellipse(2.5, 3, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pebble body (transitions smoothly from dry matte stone -> rich dark glossy wet stone!)
        ctx.fillStyle = wet > 0.4 ? p.wetCol : p.col;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Sunlit directional stone shading
        const g = ctx.createRadialGradient(-p.rx * 0.32, -p.ry * 0.32, 1, 0, 0, p.rx * 1.15);
        g.addColorStop(0, wet > 0.4 ? 'rgba(255, 255, 250, 0.42)' : 'rgba(255, 250, 238, 0.26)');
        g.addColorStop(0.55, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(20, 15, 10, 0.38)');
        ctx.fillStyle = g;
        ctx.fill();

        // Crisp glossy wet catchlight when water washes over the pebble!
        if (wet > 0.4) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
          ctx.beginPath();
          ctx.ellipse(-p.rx * 0.28, -p.ry * 0.3, p.rx * 0.28, p.ry * 0.16, -0.35, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Expanding crystalline water ripples
      for (let i = 0; i < this.ripples.length; i++) {
        const rp = this.ripples[i];
        const rx = pad + rp.nx * innerW;
        const ry = pad + rp.ny * innerH;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 255, 255, ${rp.alpha})`;
        ctx.lineWidth = 1.6 * scale;
        ctx.beginPath();
        ctx.arc(rx, ry, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Fallen park leaves & folded bamboo-leaf boats (笹舟) floating on the current!
      for (let i = 0; i < this.floaters.length; i++) {
        const fl = this.floaters[i];
        const fx = pad + fl.nx * innerW;
        const fy = pad + fl.ny * innerH;
        const bob = fl.floating ? Math.sin(fl.bobPhase) * 2.2 * scale : 0;
        const liftScale = fl.floating ? 1.07 + Math.sin(fl.bobPhase) * 0.03 : 1.0;

        ctx.save();
        ctx.translate(fx, fy + bob);
        ctx.rotate(fl.rot);
        ctx.scale(scale * fl.size * liftScale, scale * fl.size * liftScale);

        if (fl.kind === 'sasabune') {
          drawBambooLeafBoat(ctx, fl.floating);
        } else {
          drawParkLeaf(ctx, fl.hue, fl.floating);
        }
        ctx.restore();
      }

      // 4. Sparkling water spray droplets
      for (let i = 0; i < this.spray.length; i++) {
        const sp = this.spray[i];
        ctx.fillStyle = `rgba(232, 249, 255, ${sp.life * 0.85})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Real Brass Park Water Faucet at top-left wooden border + animated pouring water arc!
      this.drawParkFaucet(ctx, sim, pad, innerW, innerH, scale, time);
    }

    drawParkFaucet(ctx, sim, pad, innerW, innerH, scale, time) {
      const spoutX = pad + innerW * 0.088;
      const spoutY = pad + innerH * 0.145;
      const splashX = pad + innerW * 0.118;
      const splashY = pad + innerH * 0.185;
      const surging = sim.floodTriggered;

      ctx.save();

      // Animated crystal-clear pouring stream from the brass faucet into the sand basin!
      const streamW = (surging ? (sim.floodAge < 6.5 ? 11.5 : 8.0) : 4.6) * scale;
      const wobble = Math.sin(time * 22) * 1.6 * scale;

      // Splash foam ring where the stream strikes the pond surface
      const ringR = (surging ? 17 : 10) * scale + Math.sin(time * 16) * 2.5 * scale;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 2.2 * scale;
      ctx.beginPath();
      ctx.arc(splashX, splashY, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(240, 252, 255, 0.58)';
      ctx.beginPath();
      ctx.arc(splashX, splashY, ringR * 0.52, 0, Math.PI * 2);
      ctx.fill();

      // Translucent sunlit water column arc
      const streamGrad = ctx.createLinearGradient(spoutX, spoutY, splashX, splashY);
      streamGrad.addColorStop(0, 'rgba(225, 248, 255, 0.92)');
      streamGrad.addColorStop(0.5, 'rgba(130, 214, 238, 0.82)');
      streamGrad.addColorStop(1, 'rgba(245, 253, 255, 0.95)');
      ctx.strokeStyle = streamGrad;
      ctx.lineWidth = streamW;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(spoutX, spoutY);
      ctx.quadraticCurveTo(
        (spoutX + splashX) * 0.5 + 4 * scale + wobble,
        (spoutY + splashY) * 0.5 - 3 * scale,
        splashX,
        splashY
      );
      ctx.stroke();

      // Shimmering white core specular thread inside pouring stream
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = streamW * 0.34;
      ctx.stroke();

      // Real weathered brass/bronze Japanese park outdoor faucet body extending from upper-left beam!
      const baseX = pad * 0.35;
      const baseY = pad * 0.35;
      const ang = Math.atan2(spoutY - baseY, spoutX - baseX);
      const len = Math.hypot(spoutX - baseX, spoutY - baseY);

      ctx.save();
      ctx.translate(baseX, baseY);
      ctx.rotate(ang);

      // Soft cast shadow of faucet on sand/water
      ctx.fillStyle = 'rgba(32, 22, 12, 0.32)';
      ctx.beginPath();
      ctx.roundRect(4 * scale, -10 * scale + 10 * scale, len + 4 * scale, 22 * scale, 10 * scale);
      ctx.fill();

      // Brass flange base bolted to wooden corner
      const brassGrad = ctx.createLinearGradient(0, -14 * scale, 0, 14 * scale);
      brassGrad.addColorStop(0, '#f2d98a');
      brassGrad.addColorStop(0.35, '#d1aa4d');
      brassGrad.addColorStop(0.75, '#9b7426');
      brassGrad.addColorStop(1, '#684b14');

      ctx.fillStyle = brassGrad;
      ctx.beginPath();
      ctx.arc(10 * scale, 0, 19 * scale, 0, Math.PI * 2);
      ctx.fill();

      // Cylindrical brass pipe body
      ctx.beginPath();
      ctx.roundRect(10 * scale, -10 * scale, len - 6 * scale, 20 * scale, 8 * scale);
      ctx.fill();

      // Flared spout nozzle mouth
      ctx.beginPath();
      ctx.arc(len, 0, 12.5 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 246, 206, 0.52)';
      ctx.lineWidth = 1.6 * scale;
      ctx.stroke();

      // Classic brass T-handle tap (turns slightly when tapped or when flood opens!)
      const handleSpin = (surging ? 0.55 : 0) + Math.sin(this.faucetTurn * Math.PI) * 0.9;
      ctx.save();
      ctx.translate(len * 0.46, 0);
      ctx.rotate(handleSpin);
      ctx.fillStyle = '#c89e40';
      ctx.beginPath();
      ctx.roundRect(-7 * scale, -28 * scale, 14 * scale, 56 * scale, 6 * scale);
      ctx.fill();
      ctx.fillStyle = '#f5df96';
      ctx.beginPath();
      ctx.arc(0, 0, 8.5 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(92, 66, 18, 0.45)';
      ctx.lineWidth = 1.2 * scale;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      ctx.restore();
    }
  }

  /**
   * Classic Japanese park folded bamboo-leaf boat (笹舟 — Sasabune)!
   */
  function drawBambooLeafBoat(ctx, floating) {
    // Soft submerged shadow (offset slightly farther when floating buoyantly on water!)
    const shOff = floating ? 6 : 2.2;
    ctx.fillStyle = floating ? 'rgba(18, 42, 48, 0.28)' : 'rgba(54, 40, 22, 0.28)';
    ctx.beginPath();
    ctx.moveTo(-25 + shOff, shOff);
    ctx.quadraticCurveTo(0 + shOff, -12 + shOff, 26 + shOff, shOff);
    ctx.quadraticCurveTo(0 + shOff, 12 + shOff, -25 + shOff, shOff);
    ctx.fill();

    // Outer folded bamboo leaf hull
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.quadraticCurveTo(0, -13, 27, 0);
    ctx.quadraticCurveTo(0, 13, -26, 0);
    ctx.closePath();
    const hullGrad = ctx.createLinearGradient(0, -12, 0, 12);
    hullGrad.addColorStop(0, '#629e44');
    hullGrad.addColorStop(0.5, '#467d30');
    hullGrad.addColorStop(1, '#336222');
    ctx.fillStyle = hullGrad;
    ctx.fill();

    // Concave shadowed boat interior cavity
    ctx.beginPath();
    ctx.moveTo(-19, 0);
    ctx.quadraticCurveTo(0, -7.5, 20, 0);
    ctx.quadraticCurveTo(0, 7.5, -19, 0);
    ctx.closePath();
    const innerGrad = ctx.createLinearGradient(0, -7, 0, 7);
    innerGrad.addColorStop(0, '#2e591f');
    innerGrad.addColorStop(0.55, '#4d8735');
    innerGrad.addColorStop(1, '#7bb858');
    ctx.fillStyle = innerGrad;
    ctx.fill();

    // Crisp sunlit bamboo leaf rim & bow folds
    ctx.strokeStyle = 'rgba(218, 245, 178, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.quadraticCurveTo(0, -11.5, 25, 0);
    ctx.stroke();

    // Subtle delicate floating water wake ring around bow when riding the river!
    if (floating) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(14, -12);
      ctx.quadraticCurveTo(29, 0, 14, 12);
      ctx.stroke();
    }
  }

  /**
   * Real fallen park leaves (fresh camellia green, golden ginkgo fan, warm autumn amber).
   */
  function drawParkLeaf(ctx, hue, floating) {
    const shOff = floating ? 5.5 : 2.0;

    if (hue === 'ginkgo') {
      // Classic golden Japanese park ginkgo leaf (イチョウの葉)!
      ctx.fillStyle = floating ? 'rgba(18, 42, 48, 0.25)' : 'rgba(54, 40, 22, 0.26)';
      ctx.beginPath();
      ctx.moveTo(-10 + shOff, shOff);
      ctx.quadraticCurveTo(4 + shOff, -15 + shOff, 14 + shOff, -9 + shOff);
      ctx.quadraticCurveTo(10 + shOff, shOff, 14 + shOff, 9 + shOff);
      ctx.quadraticCurveTo(4 + shOff, 15 + shOff, -10 + shOff, shOff);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-4, 0);
      ctx.quadraticCurveTo(4, -15, 14, -9);
      ctx.quadraticCurveTo(10, -1, 12, 0);
      ctx.quadraticCurveTo(10, 1, 14, 9);
      ctx.quadraticCurveTo(4, 15, -4, 0);
      ctx.closePath();
      const gg = ctx.createLinearGradient(-4, -12, 14, 10);
      gg.addColorStop(0, '#f5d452');
      gg.addColorStop(1, '#d9a828');
      ctx.fillStyle = gg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 102, 16, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      return;
    }

    const cLight = hue === 'amber' ? '#e38742' : '#73ab4b';
    const cDark = hue === 'amber' ? '#b85a24' : '#4a7f31';

    // Shadow
    ctx.fillStyle = floating ? 'rgba(18, 42, 48, 0.25)' : 'rgba(54, 40, 22, 0.26)';
    ctx.beginPath();
    ctx.moveTo(-14 + shOff, shOff);
    ctx.quadraticCurveTo(0 + shOff, -11 + shOff, 16 + shOff, shOff);
    ctx.quadraticCurveTo(0 + shOff, 11 + shOff, -14 + shOff, shOff);
    ctx.fill();

    // Leaf blade
    ctx.beginPath();
    ctx.moveTo(-15, 0);
    ctx.quadraticCurveTo(0, -11, 16, 0);
    ctx.quadraticCurveTo(0, 11, -15, 0);
    ctx.closePath();
    const lg = ctx.createLinearGradient(-12, -9, 14, 9);
    lg.addColorStop(0, cLight);
    lg.addColorStop(1, cDark);
    ctx.fillStyle = lg;
    ctx.fill();

    // Midrib vein
    ctx.strokeStyle = 'rgba(255, 250, 224, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(13, 0);
    ctx.stroke();
  }

  G.buildTimberFrame = buildTimberFrame;
  G.SandboxProps = SandboxProps;
})(window.SandboxGame);
