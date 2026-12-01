(function () {
  'use strict';

  // Deterministic pseudo-random helper so wood grain & wall texture stay rock-steady across resizes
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

  class KidsRoom {
    constructor() {
      this.w = 1200;
      this.h = 800;
      this.dpr = 1;
      this.bgCanvas = document.createElement('canvas');
      this.bgCtx = this.bgCanvas.getContext('2d');

      // Dynamic prop states
      this.curtainPhase = 0;
      this.curtainWind = 0;
      this.curtainVel = 0;

      this.pinwheelAngle = 0;
      this.pinwheelVel = 0.6;

      // Xylophone bounce per bar
      this.xyloBounce = [0, 0, 0, 0, 0, 0];

      // Wooden block subtle wobble
      this.blockWobble = 0;
      this.blockWobbleVel = 0;

      // Glass bottle subtle clink shake
      this.bottleShake = 0;
      this.bottleShakeVel = 0;

      // Cat state (real ginger-cream tabby cat on the rug)
      this.cat = {
        awake: 0, // 0 = sleeping, 1 = wide awake curious
        targetAwake: 0,
        breathPhase: 0,
        earTwitch: 0,
        tailPhase: 0,
        pawLift: 0,
        pawTargetX: 0,
        pawTargetY: 0,
        lookX: 0,
        lookY: -1,
        noseFluff: 0, // 0..1 fluff tuft stuck on nose/head
        headFluff: 0,
        sneezeTimer: 0,
        blinkTimer: 3.5,
        blinking: 0
      };

      // Ambient real dust motes in the sunbeam
      this.dustMotes = [];
      this._initDust();

      // Layout metrics computed on resize
      this.layout = {};
    }

    _initDust() {
      this.dustMotes = [];
      for (let i = 0; i < 42; i++) {
        this.dustMotes.push({
          x: Math.random(),
          y: Math.random(),
          r: 0.9 + Math.random() * 1.6,
          vx: (Math.random() - 0.5) * 0.004,
          vy: (Math.random() - 0.5) * 0.003,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    reset() {
      this.cat.awake = 0;
      this.cat.targetAwake = 0;
      this.cat.noseFluff = 0;
      this.cat.headFluff = 0;
      this.cat.pawLift = 0;
      this.cat.sneezeTimer = 0;
      this.pinwheelVel = 0.55;
      this.curtainWind = 0;
    }

    resize(w, h, dpr) {
      this.w = w;
      this.h = h;
      this.dpr = dpr;
      this._computeLayout();
      this.bgCanvas.width = Math.max(1, Math.floor(w * dpr));
      this.bgCanvas.height = Math.max(1, Math.floor(h * dpr));
      this.bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this._renderStaticRoom(this.bgCtx);
    }

    _computeLayout() {
      const w = this.w;
      const h = this.h;
      const wallBottom = h * 0.675;

      // Desk geometry
      const deskLeft = w * 0.36;
      const deskRight = w * 0.74;
      const deskTop = h * 0.615;
      const deskThick = Math.max(14, h * 0.024);

      // Glass milk bottle on desk (focal point)
      const bottleX = w * 0.565;
      const bottleBottomY = deskTop + 2;
      const bottleW = Math.min(w * 0.072, h * 0.105);
      const bottleH = Math.min(h * 0.175, w * 0.13);

      // Window geometry
      const winLeft = w * 0.03;
      const winRight = w * 0.275;
      const winTop = h * 0.055;
      const winBottom = h * 0.535;

      // Pinwheel on windowsill
      const pinX = w * 0.228;
      const pinBaseY = winBottom + h * 0.008;
      const pinHeadY = winBottom - h * 0.095;
      const pinRadius = Math.min(w, h) * 0.044;

      // Rug & Cat
      const rugX = w * 0.255;
      const rugY = h * 0.855;
      const rugRx = w * 0.21;
      const rugRy = h * 0.092;

      const catX = w * 0.235;
      const catY = h * 0.822;
      const catScale = Math.min(w / 1200, h / 820) * 1.05;

      // Xylophone on floor right-center
      const xyloX = w * 0.585;
      const xyloY = h * 0.875;
      const xyloW = w * 0.175;
      const xyloH = h * 0.068;

      // Wooden blocks on floor right
      const blocksX = w * 0.825;
      const blocksY = h * 0.845;

      // Bookshelf on far right
      const shelfLeft = w * 0.79;
      const shelfRight = w * 0.975;
      const shelfTop = h * 0.155;
      const shelfBottom = wallBottom + h * 0.022;

      this.layout = {
        wallBottom,
        desk: { left: deskLeft, right: deskRight, top: deskTop, thick: deskThick, legBottom: h * 0.795 },
        bottle: {
          x: bottleX,
          bottomY: bottleBottomY,
          topY: bottleBottomY - bottleH,
          w: bottleW,
          h: bottleH,
          neckW: bottleW * 0.52,
          waterY: bottleBottomY - bottleH * 0.52
        },
        window: { left: winLeft, right: winRight, top: winTop, bottom: winBottom },
        pinwheel: { x: pinX, baseY: pinBaseY, headY: pinHeadY, r: pinRadius },
        rug: { x: rugX, y: rugY, rx: rugRx, ry: rugRy },
        cat: { x: catX, y: catY, scale: catScale },
        xylo: { x: xyloX, y: xyloY, w: xyloW, h: xyloH },
        blocks: { x: blocksX, y: blocksY, size: Math.min(w, h) * 0.048 },
        shelf: { left: shelfLeft, right: shelfRight, top: shelfTop, bottom: shelfBottom }
      };
    }

    // Returns surfaces where fluff can settle & pile up
    getSurfaces() {
      const L = this.layout;
      return [
        { id: 'desk', x1: L.desk.left + 8, x2: L.desk.right - 8, y: L.desk.top + 1, priority: 1.0 },
        { id: 'sill', x1: L.window.left + 10, x2: L.window.right + 12, y: L.window.bottom + 4, priority: 0.7 },
        { id: 'floorLeft', x1: 8, x2: this.w * 0.48, y: this.h * 0.915, priority: 0.85 },
        { id: 'floorRight', x1: this.w * 0.48, x2: this.w - 8, y: this.h * 0.935, priority: 0.85 },
        { id: 'floorMid', x1: this.w * 0.06, x2: this.w * 0.94, y: this.h * 0.765, priority: 0.55 }
      ];
    }

    // Computes how strongly a point (x, y) is illuminated by the afternoon sunbeam from the window
    sunbeamIntensity(x, y) {
      const w = this.w;
      const h = this.h;
      // Diagonal beam going from top-left window toward bottom-right across the cattails & desk
      const nx = x / w;
      const ny = y / h;
      // Beam axis: from (0.14, 0.16) to (0.78, 0.96)
      const dx = 0.64;
      const dy = 0.80;
      const lenSq = dx * dx + dy * dy;
      const t = ((nx - 0.14) * dx + (ny - 0.16) * dy) / lenSq;
      if (t < -0.15 || t > 1.25) return 0;
      const projX = 0.14 + t * dx;
      const projY = 0.16 + t * dy;
      const dist = Math.hypot(nx - projX, ny - projY);
      const beamHalfWidth = 0.16 + Math.max(0, t) * 0.14;
      const edge = 1 - dist / beamHalfWidth;
      if (edge <= 0) return 0;
      return Math.min(1, edge * edge * 1.35);
    }

    _renderStaticRoom(ctx) {
      const w = this.w;
      const h = this.h;
      const L = this.layout;
      const rand = mulberry32(70707);

      // 1. Warm plaster wall
      const wallGrad = ctx.createLinearGradient(0, 0, w, L.wallBottom);
      wallGrad.addColorStop(0, '#f4e7d3');
      wallGrad.addColorStop(0.45, '#ecdbc3');
      wallGrad.addColorStop(1, '#d8c3a8');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, w, L.wallBottom);

      // Subtle plaster grain speckles
      ctx.save();
      for (let i = 0; i < 650; i++) {
        const gx = rand() * w;
        const gy = rand() * L.wallBottom;
        const r = 0.6 + rand() * 1.8;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,240,0.14)' : 'rgba(142,114,84,0.06)';
        ctx.fillRect(gx, gy, r, r);
      }
      ctx.restore();

      // Warm sunlit window patches projected onto the wall
      ctx.save();
      const wallLightGrad = ctx.createLinearGradient(w * 0.25, h * 0.1, w * 0.72, h * 0.65);
      wallLightGrad.addColorStop(0, 'rgba(255, 244, 210, 0.34)');
      wallLightGrad.addColorStop(0.65, 'rgba(255, 238, 194, 0.20)');
      wallLightGrad.addColorStop(1, 'rgba(255, 236, 188, 0.04)');
      ctx.fillStyle = wallLightGrad;
      // Upper-left pane cast
      ctx.beginPath();
      ctx.moveTo(w * 0.30, h * 0.16);
      ctx.lineTo(w * 0.54, h * 0.18);
      ctx.lineTo(w * 0.66, h * 0.42);
      ctx.lineTo(w * 0.38, h * 0.40);
      ctx.closePath();
      ctx.fill();
      // Lower pane cast
      ctx.beginPath();
      ctx.moveTo(w * 0.39, h * 0.43);
      ctx.lineTo(w * 0.67, h * 0.45);
      ctx.lineTo(w * 0.76, L.wallBottom);
      ctx.lineTo(w * 0.46, L.wallBottom);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Subtle ceiling vignette & right corner shadow
      const ceilShade = ctx.createLinearGradient(0, 0, 0, h * 0.16);
      ceilShade.addColorStop(0, 'rgba(108, 84, 62, 0.16)');
      ceilShade.addColorStop(1, 'rgba(108, 84, 62, 0)');
      ctx.fillStyle = ceilShade;
      ctx.fillRect(0, 0, w, h * 0.16);

      // Framed botanical / sun watercolor print on wall (wordless real decor)
      this._drawWallFrame(ctx, w * 0.44, h * 0.13, w * 0.11, h * 0.175);

      // 2. Wooden baseboard
      const baseH = Math.max(12, h * 0.022);
      const baseGrad = ctx.createLinearGradient(0, L.wallBottom - baseH, 0, L.wallBottom);
      baseGrad.addColorStop(0, '#f3eadb');
      baseGrad.addColorStop(0.25, '#e6d8c3');
      baseGrad.addColorStop(1, '#c6b196');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, L.wallBottom - baseH, w, baseH);
      ctx.strokeStyle = 'rgba(120, 92, 66, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, L.wallBottom - baseH);
      ctx.lineTo(w, L.wallBottom - baseH);
      ctx.stroke();

      // 3. Honey-oak wooden floor planks
      const floorGrad = ctx.createLinearGradient(0, L.wallBottom, 0, h);
      floorGrad.addColorStop(0, '#cfa679');
      floorGrad.addColorStop(0.35, '#c89b6a');
      floorGrad.addColorStop(1, '#ad7e4f');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, L.wallBottom, w, h - L.wallBottom);

      // Individual horizontal perspective planks + wood grain
      const plankRows = 9;
      let prevY = L.wallBottom;
      for (let r = 1; r <= plankRows; r++) {
        const t = Math.pow(r / plankRows, 1.32);
        const y = L.wallBottom + t * (h - L.wallBottom);
        const rowH = y - prevY;

        // Slight per-plank warm tone variation
        const tone = (rand() - 0.5) * 14;
        ctx.fillStyle = tone > 0
          ? `rgba(255, 232, 195, ${tone * 0.008})`
          : `rgba(88, 52, 24, ${-tone * 0.008})`;
        ctx.fillRect(0, prevY, w, rowH);

        // Wood grain streaks
        ctx.save();
        ctx.strokeStyle = 'rgba(110, 68, 34, 0.11)';
        ctx.lineWidth = 1;
        for (let g = 0; g < 6; g++) {
          const gy = prevY + rowH * (0.15 + rand() * 0.72);
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(
            w * 0.33, gy + (rand() - 0.5) * 4,
            w * 0.66, gy + (rand() - 0.5) * 4,
            w, gy
          );
          ctx.stroke();
        }
        ctx.restore();

        // Plank horizontal seam
        ctx.strokeStyle = 'rgba(84, 52, 26, 0.24)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();

        // Vertical plank joints
        const joints = 3 + (r % 2);
        for (let j = 0; j < joints; j++) {
          const jx = ((j + 0.35 + (r * 0.27) % 0.6) / joints) * w;
          ctx.beginPath();
          ctx.moveTo(jx, prevY);
          ctx.lineTo(jx + (jx - w * 0.5) * 0.04, y);
          ctx.stroke();
        }
        prevY = y;
      }

      // Warm golden sunlight pool on the oak floor
      ctx.save();
      const floorSun = ctx.createRadialGradient(
        w * 0.45, h * 0.84, w * 0.04,
        w * 0.45, h * 0.84, w * 0.36
      );
      floorSun.addColorStop(0, 'rgba(255, 242, 196, 0.36)');
      floorSun.addColorStop(0.6, 'rgba(255, 232, 172, 0.16)');
      floorSun.addColorStop(1, 'rgba(255, 232, 172, 0)');
      ctx.fillStyle = floorSun;
      ctx.fillRect(0, L.wallBottom, w, h - L.wallBottom);
      ctx.restore();

      // 4. Left sunlit window with real sky & trees outside
      this._drawWindow(ctx, L.window, rand);

      // 5. Right wooden bookshelf with real books & woven basket
      this._drawBookshelf(ctx, L.shelf, rand);

      // 6. Round braided cotton rug on left floor
      this._drawRug(ctx, L.rug, rand);

      // 7. Beechwood kids' desk (hero centerpiece)
      this._drawDesk(ctx, L.desk, L.bottle, rand);
    }

    _drawWallFrame(ctx, x, y, fw, fh) {
      ctx.save();
      // Drop shadow
      ctx.fillStyle = 'rgba(86, 62, 42, 0.14)';
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 6, fw, fh, 4);
      ctx.fill();

      // Natural oak frame
      ctx.fillStyle = '#c49664';
      ctx.beginPath();
      ctx.roundRect(x, y, fw, fh, 4);
      ctx.fill();
      ctx.strokeStyle = '#9a6e42';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Cream mat
      const m = Math.max(6, fw * 0.09);
      ctx.fillStyle = '#faf5ea';
      ctx.fillRect(x + m, y + m, fw - m * 2, fh - m * 2);

      // Gentle botanical leaf watercolor inside frame (wordless)
      const cx = x + fw * 0.5;
      const cy = y + fh * 0.55;
      ctx.strokeStyle = '#6f8764';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, y + fh - m * 2.2);
      ctx.quadraticCurveTo(cx - fw * 0.05, cy, cx + fw * 0.03, y + m * 2.2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(128, 156, 112, 0.72)';
      const leaves = [
        [-0.14, 0.1, -0.5],
        [0.14, 0.04, 0.5],
        [-0.12, -0.09, -0.45],
        [0.12, -0.14, 0.4]
      ];
      for (const [ox, oy, ang] of leaves) {
        ctx.save();
        ctx.translate(cx + fw * ox, cy + fh * oy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, 0, fw * 0.13, fh * 0.042, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    _drawWindow(ctx, win, rand) {
      const { left, right, top, bottom } = win;
      const ww = right - left;
      const wh = bottom - top;

      ctx.save();
      // Sky outside (warm late-afternoon clear blue-gold sky)
      const skyGrad = ctx.createLinearGradient(left, top, left, bottom);
      skyGrad.addColorStop(0, '#9ec9e6');
      skyGrad.addColorStop(0.58, '#cbe2ee');
      skyGrad.addColorStop(1, '#f8e9c6');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(left, top, ww, wh);

      // Soft afternoon clouds
      ctx.fillStyle = 'rgba(255, 252, 244, 0.72)';
      ctx.beginPath();
      ctx.arc(left + ww * 0.32, top + wh * 0.25, ww * 0.18, 0, Math.PI * 2);
      ctx.arc(left + ww * 0.48, top + wh * 0.23, ww * 0.22, 0, Math.PI * 2);
      ctx.arc(left + ww * 0.66, top + wh * 0.27, ww * 0.16, 0, Math.PI * 2);
      ctx.fill();

      // Distant soft green garden trees outside the window
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, ww, wh);
      ctx.clip();
      const treeCols = ['#7fa171', '#698d5d', '#8fb07a'];
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = treeCols[i % treeCols.length];
        const tx = left + (i / 8) * ww;
        const ty = bottom - wh * (0.12 + rand() * 0.18);
        const tr = ww * (0.14 + rand() * 0.1);
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Sunlit golden foliage highlights
      ctx.fillStyle = 'rgba(255, 238, 176, 0.28)';
      ctx.beginPath();
      ctx.arc(left + ww * 0.72, bottom - wh * 0.22, ww * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Window glass subtle sheen
      const sheen = ctx.createLinearGradient(left, top, right, bottom);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
      sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.03)');
      sheen.addColorStop(1, 'rgba(255, 245, 210, 0.18)');
      ctx.fillStyle = sheen;
      ctx.fillRect(left, top, ww, wh);

      // Wooden mullions (window crossbars)
      const frameW = Math.max(10, ww * 0.055);
      ctx.fillStyle = '#e7d5bc';
      // Vertical divider
      ctx.fillRect(left + ww * 0.52 - frameW * 0.35, top, frameW * 0.7, wh);
      // Horizontal divider
      ctx.fillRect(left, top + wh * 0.48 - frameW * 0.35, ww, frameW * 0.7);

      // Outer wooden window frame
      ctx.strokeStyle = '#d9c2a2';
      ctx.lineWidth = frameW;
      ctx.strokeRect(left, top, ww, wh);
      ctx.strokeStyle = 'rgba(130, 98, 66, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(left - frameW * 0.5, top - frameW * 0.5, ww + frameW, wh + frameW);

      // Deep wooden windowsill
      const sillGrad = ctx.createLinearGradient(left - 12, bottom, left - 12, bottom + 22);
      sillGrad.addColorStop(0, '#f4e6d0');
      sillGrad.addColorStop(0.55, '#dfc8a8');
      sillGrad.addColorStop(1, '#ba9c77');
      ctx.fillStyle = sillGrad;
      ctx.beginPath();
      ctx.roundRect(left - 14, bottom - 2, ww + 34, 22, 4);
      ctx.fill();
      // Shadow under sill
      ctx.fillStyle = 'rgba(92, 66, 44, 0.18)';
      ctx.fillRect(left - 10, bottom + 20, ww + 26, 8);

      // Real smooth river pebbles on windowsill
      ctx.fillStyle = '#a89f94';
      ctx.beginPath();
      ctx.ellipse(left + ww * 0.56, bottom - 2, 13, 7, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c5beb4';
      ctx.beginPath();
      ctx.ellipse(left + ww * 0.55, bottom - 4, 8, 3.5, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b8379';
      ctx.beginPath();
      ctx.ellipse(left + ww * 0.65, bottom - 1, 9, 5, 0.12, 0, Math.PI * 2);
      ctx.fill();

      // Curtain rod above window
      ctx.fillStyle = '#8f6944';
      ctx.beginPath();
      ctx.roundRect(left - 22, top - 24, ww + 46, 8, 4);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(right + 24, top - 20, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawBookshelf(ctx, shelf, rand) {
      const { left, right, top, bottom } = shelf;
      const sw = right - left;
      const sh = bottom - top;

      ctx.save();
      // Wall contact shadow
      ctx.fillStyle = 'rgba(72, 50, 32, 0.16)';
      ctx.fillRect(left - 10, top + 6, sw + 10, sh);

      // Back panel
      ctx.fillStyle = '#b98f61';
      ctx.fillRect(left, top, sw, sh);

      // Interior shaded cubbies
      const rows = 3;
      const pad = 11;
      const rowH = (sh - pad * (rows + 1)) / rows;
      const bookColors = ['#c96f5b', '#6d8f75', '#d9a74a', '#5f7d99', '#b87d8a', '#7c6b8e', '#cc8a56'];

      for (let r = 0; r < rows; r++) {
        const ry = top + pad + r * (rowH + pad);
        const rx = left + pad;
        const rw = sw - pad * 2;

        // Recessed shadow
        const recGrad = ctx.createLinearGradient(rx, ry, rx, ry + rowH);
        recGrad.addColorStop(0, '#8d6640');
        recGrad.addColorStop(0.22, '#a77e53');
        recGrad.addColorStop(1, '#9d744a');
        ctx.fillStyle = recGrad;
        ctx.fillRect(rx, ry, rw, rowH);

        if (r === 0) {
          // Picture books on top shelf
          let bx = rx + 6;
          for (let b = 0; b < 7 && bx < rx + rw - 16; b++) {
            const bw = 11 + Math.floor(rand() * 9);
            const bh = rowH * (0.64 + rand() * 0.25);
            const by = ry + rowH - bh;
            ctx.fillStyle = bookColors[(b + r * 3) % bookColors.length];
            ctx.beginPath();
            ctx.roundRect(bx, by, bw, bh, [2, 2, 0, 0]);
            ctx.fill();
            // Spine highlight
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            ctx.fillRect(bx + 2, by + 3, 2.5, bh - 6);
            bx += bw + 2;
          }
        } else if (r === 1) {
          // Leaning books + small terracotta potted ivy
          let bx = rx + 6;
          for (let b = 0; b < 4; b++) {
            const bw = 12 + Math.floor(rand() * 7);
            const bh = rowH * (0.68 + rand() * 0.2);
            ctx.fillStyle = bookColors[(b + 2) % bookColors.length];
            ctx.fillRect(bx, ry + rowH - bh, bw, bh);
            bx += bw + 2;
          }
          // Small real green potted plant on middle shelf
          const px = rx + rw * 0.74;
          const py = ry + rowH;
          ctx.fillStyle = '#c57756';
          ctx.beginPath();
          ctx.moveTo(px - 17, py - 24);
          ctx.lineTo(px + 17, py - 24);
          ctx.lineTo(px + 12, py);
          ctx.lineTo(px - 12, py);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#d48766';
          ctx.fillRect(px - 19, py - 28, 38, 6);
          // Trailing ivy leaves
          ctx.fillStyle = '#5f8754';
          for (let l = 0; l < 6; l++) {
            const ang = -2.4 + l * 0.45;
            ctx.beginPath();
            ctx.ellipse(
              px + Math.cos(ang) * (12 + (l % 2) * 7),
              py - 31 + Math.sin(ang) * 9,
              9, 5, ang, 0, Math.PI * 2
            );
            ctx.fill();
          }
        } else {
          // Bottom shelf: natural woven storage basket
          const bskX = rx + 10;
          const bskW = rw - 20;
          const bskH = rowH * 0.76;
          const bskY = ry + rowH - bskH;
          ctx.fillStyle = '#d4b282';
          ctx.beginPath();
          ctx.roundRect(bskX, bskY, bskW, bskH, 6);
          ctx.fill();
          ctx.strokeStyle = 'rgba(130, 94, 52, 0.35)';
          ctx.lineWidth = 1.5;
          for (let wy = bskY + 9; wy < bskY + bskH - 4; wy += 9) {
            ctx.beginPath();
            ctx.moveTo(bskX + 3, wy);
            ctx.lineTo(bskX + bskW - 3, wy);
            ctx.stroke();
          }
        }
      }

      // Outer pine frame highlights
      ctx.strokeStyle = '#d8b282';
      ctx.lineWidth = pad;
      ctx.strokeRect(left + pad * 0.5, top + pad * 0.5, sw - pad, sh - pad);
      ctx.strokeStyle = 'rgba(104, 72, 42, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(left, top, sw, sh);
      ctx.restore();
    }

    _drawRug(ctx, rug, rand) {
      const { x, y, rx, ry } = rug;
      ctx.save();
      // Soft floor shadow under rug
      ctx.fillStyle = 'rgba(72, 46, 22, 0.22)';
      ctx.beginPath();
      ctx.ellipse(x + 3, y + 6, rx * 1.01, ry * 1.02, 0, 0, Math.PI * 2);
      ctx.fill();

      // Concentric braided rings
      const rings = [
        { scale: 1.0, col: '#cfb69a' },
        { scale: 0.91, col: '#e3d4be' },
        { scale: 0.80, col: '#d5a898' },
        { scale: 0.68, col: '#e8dcc8' },
        { scale: 0.54, col: '#d4be9f' },
        { scale: 0.38, col: '#ebe0ce' },
        { scale: 0.22, col: '#d6ac9c' }
      ];
      for (const ring of rings) {
        ctx.fillStyle = ring.col;
        ctx.beginPath();
        ctx.ellipse(x, y, rx * ring.scale, ry * ring.scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(128, 96, 70, 0.2)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Woven fiber stitch marks
      ctx.strokeStyle = 'rgba(116, 86, 62, 0.15)';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 85; i++) {
        const a = rand() * Math.PI * 2;
        const s = 0.2 + rand() * 0.78;
        const px = x + Math.cos(a) * rx * s;
        const py = y + Math.sin(a) * ry * s;
        ctx.beginPath();
        ctx.moveTo(px - 3, py);
        ctx.lineTo(px + 3, py + (rand() - 0.5) * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawDesk(ctx, desk, bottle, rand) {
      const { left, right, top, thick, legBottom } = desk;
      const dw = right - left;

      ctx.save();
      // Floor shadow beneath desk
      ctx.fillStyle = 'rgba(66, 42, 20, 0.24)';
      ctx.beginPath();
      ctx.ellipse((left + right) * 0.5, legBottom + 6, dw * 0.49, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Back wooden legs (slightly darker for depth)
      ctx.fillStyle = '#a4794e';
      ctx.fillRect(left + dw * 0.11, top + thick, 13, legBottom - top - thick - 18);
      ctx.fillRect(right - dw * 0.11 - 13, top + thick, 13, legBottom - top - thick - 18);

      // Front tapered beechwood legs
      const legW = Math.max(14, dw * 0.036);
      const legGrad = ctx.createLinearGradient(0, top, 0, legBottom);
      legGrad.addColorStop(0, '#c29668');
      legGrad.addColorStop(1, '#aa7e51');
      ctx.fillStyle = legGrad;

      // Left leg
      ctx.beginPath();
      ctx.moveTo(left + 16, top + thick);
      ctx.lineTo(left + 16 + legW, top + thick);
      ctx.lineTo(left + 14 + legW * 0.78, legBottom);
      ctx.lineTo(left + 12, legBottom);
      ctx.closePath();
      ctx.fill();

      // Right leg
      ctx.beginPath();
      ctx.moveTo(right - 16 - legW, top + thick);
      ctx.lineTo(right - 16, top + thick);
      ctx.lineTo(right - 12, legBottom);
      ctx.lineTo(right - 14 - legW * 0.78, legBottom);
      ctx.closePath();
      ctx.fill();

      // Desk apron & drawer under tabletop
      const apronH = Math.max(26, this.h * 0.044);
      ctx.fillStyle = '#bd9062';
      ctx.fillRect(left + 18, top + thick, dw - 36, apronH);
      ctx.strokeStyle = 'rgba(92, 60, 32, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(left + 18, top + thick, dw - 36, apronH);

      // Two subtle drawer outlines with round wooden knobs
      const drawerPad = 8;
      const drawerW = (dw - 36 - drawerPad * 3) / 2;
      for (let d = 0; d < 2; d++) {
        const dx = left + 18 + drawerPad + d * (drawerW + drawerPad);
        const dy = top + thick + 5;
        ctx.fillStyle = '#c89b6e';
        ctx.beginPath();
        ctx.roundRect(dx, dy, drawerW, apronH - 10, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(90, 58, 30, 0.24)';
        ctx.stroke();
        // Wooden knob
        ctx.fillStyle = '#e2be94';
        ctx.beginPath();
        ctx.arc(dx + drawerW * 0.5, dy + (apronH - 10) * 0.5, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(90, 58, 30, 0.35)';
        ctx.stroke();
      }

      // Beechwood tabletop (with sunlit top edge)
      const topGrad = ctx.createLinearGradient(left, top, right, top + thick);
      topGrad.addColorStop(0, '#e8cba2');
      topGrad.addColorStop(0.55, '#dfb98a');
      topGrad.addColorStop(1, '#c89f70');
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.roundRect(left, top, dw, thick, 5);
      ctx.fill();

      // Warm top surface bevel highlight
      ctx.fillStyle = 'rgba(255, 248, 232, 0.45)';
      ctx.fillRect(left + 4, top + 1, dw - 8, 3.5);

      // Wood grain on front desk edge
      ctx.strokeStyle = 'rgba(120, 82, 46, 0.16)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const gy = top + 5 + i * (thick * 0.22);
        ctx.beginPath();
        ctx.moveTo(left + 4, gy);
        ctx.lineTo(right - 4, gy + (rand() - 0.5) * 2);
        ctx.stroke();
      }

      // Open cream sketchbook on left side of desk
      const bookX = left + dw * 0.17;
      const bookW = dw * 0.26;
      ctx.fillStyle = 'rgba(72, 48, 24, 0.16)';
      ctx.fillRect(bookX + 2, top - 2, bookW, 5);
      ctx.fillStyle = '#faf4e6';
      ctx.beginPath();
      ctx.moveTo(bookX, top);
      ctx.lineTo(bookX + bookW * 0.5, top - 6);
      ctx.lineTo(bookX + bookW, top);
      ctx.lineTo(bookX + bookW, top + 2);
      ctx.lineTo(bookX, top + 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 108, 86, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Ceramic pencil cup with colored pencils on far left of desk
      const cupX = left + dw * 0.085;
      const cupW = 28;
      const cupH = 38;
      // Pencils peeking out
      const pencils = [
        { ox: -7, ang: -0.22, col: '#d46d57', len: 56 },
        { ox: 1, ang: 0.04, col: '#5c8a6c', len: 62 },
        { ox: 8, ang: 0.24, col: '#e0a943', len: 52 }
      ];
      for (const p of pencils) {
        ctx.save();
        ctx.translate(cupX + p.ox, top - 16);
        ctx.rotate(p.ang);
        ctx.fillStyle = p.col;
        ctx.fillRect(-3, -p.len + 16, 6, p.len - 16);
        // Wood tip
        ctx.fillStyle = '#e8cfa9';
        ctx.beginPath();
        ctx.moveTo(-3, -p.len + 16);
        ctx.lineTo(3, -p.len + 16);
        ctx.lineTo(0, -p.len + 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = p.col;
        ctx.beginPath();
        ctx.moveTo(-1.2, -p.len + 10);
        ctx.lineTo(1.2, -p.len + 10);
        ctx.lineTo(0, -p.len + 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Ceramic cup body
      const cupGrad = ctx.createLinearGradient(cupX - cupW * 0.5, top, cupX + cupW * 0.5, top);
      cupGrad.addColorStop(0, '#f3ece0');
      cupGrad.addColorStop(0.65, '#e2d7c5');
      cupGrad.addColorStop(1, '#c8baa4');
      ctx.fillStyle = cupGrad;
      ctx.beginPath();
      ctx.roundRect(cupX - cupW * 0.5, top - cupH, cupW, cupH + 1, [3, 3, 6, 6]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 92, 72, 0.25)';
      ctx.stroke();

      // Refracted sunlight caustic patch beside glass milk bottle on desk
      const caustic = ctx.createRadialGradient(
        bottle.x + bottle.w * 0.72, top + 1, 2,
        bottle.x + bottle.w * 0.72, top + 1, bottle.w * 0.9
      );
      caustic.addColorStop(0, 'rgba(255, 252, 224, 0.55)');
      caustic.addColorStop(0.5, 'rgba(255, 240, 190, 0.22)');
      caustic.addColorStop(1, 'rgba(255, 240, 190, 0)');
      ctx.fillStyle = caustic;
      ctx.beginPath();
      ctx.ellipse(bottle.x + bottle.w * 0.72, top + 2, bottle.w * 0.85, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Update dynamic room elements every frame
    update(dt, time, windAtFn, fluffSystem, isBurstDone) {
      // Curtain gentle breeze physics
      const winWind = windAtFn(this.layout.window.left + 45, this.layout.window.top + 140);
      const ambientBreeze = Math.sin(time * 0.85) * 0.35 + Math.sin(time * 1.9) * 0.15;
      const targetCurtain = ambientBreeze + winWind.vx * 0.06;
      const cForce = (targetCurtain - this.curtainWind) * 14;
      this.curtainVel = (this.curtainVel + cForce * dt) * Math.exp(-3.2 * dt);
      this.curtainWind += this.curtainVel * dt;
      this.curtainPhase += dt * (1.2 + Math.abs(this.curtainWind) * 0.6);

      // Pinwheel wind physics
      const pin = this.layout.pinwheel;
      const pinWind = windAtFn(pin.x, pin.headY);
      const windMag = Math.hypot(pinWind.vx, pinWind.vy);
      if (windMag > 1.5) {
        this.pinwheelVel += Math.min(18, windMag * 0.38) * dt * 6;
      }
      // Subtle ambient window draft keeps it lazily turning
      this.pinwheelVel = Math.max(0.35, this.pinwheelVel * Math.exp(-0.75 * dt));
      this.pinwheelVel = Math.min(22, this.pinwheelVel);
      this.pinwheelAngle += this.pinwheelVel * dt;

      // Xylophone bounce decay
      for (let i = 0; i < this.xyloBounce.length; i++) {
        this.xyloBounce[i] *= Math.exp(-12 * dt);
      }

      // Blocks wobble decay
      this.blockWobbleVel += -this.blockWobble * 90 * dt;
      this.blockWobbleVel *= Math.exp(-6 * dt);
      this.blockWobble += this.blockWobbleVel * dt;

      // Bottle subtle shake decay
      this.bottleShakeVel += -this.bottleShake * 110 * dt;
      this.bottleShakeVel *= Math.exp(-8 * dt);
      this.bottleShake += this.bottleShakeVel * dt;

      // Dust motes
      for (const m of this.dustMotes) {
        m.phase += dt * 0.9;
        const mw = windAtFn(m.x * this.w, m.y * this.h);
        m.x += (m.vx + mw.vx * 0.00018 + Math.sin(m.phase) * 0.0018) * dt;
        m.y += (m.vy + mw.vy * 0.00018 + Math.cos(m.phase * 0.8) * 0.0014) * dt;
        if (m.x < 0) m.x += 1;
        if (m.x > 1) m.x -= 1;
        if (m.y < 0) m.y += 1;
        if (m.y > 1) m.y -= 1;
      }

      // Cat update
      this._updateCat(dt, time, fluffSystem, isBurstDone);
    }

    _updateCat(dt, time, fluffSystem, isBurstDone) {
      const cat = this.cat;
      cat.breathPhase += dt * (1.8 + cat.awake * 0.7);
      cat.tailPhase += dt * (1.1 + cat.awake * 2.2);
      cat.earTwitch *= Math.exp(-7 * dt);

      if (cat.sneezeTimer > 0) {
        cat.sneezeTimer = Math.max(0, cat.sneezeTimer - dt);
      }

      if (isBurstDone) {
        cat.targetAwake = 1;
      } else {
        cat.targetAwake = Math.max(0, cat.targetAwake - dt * 0.12);
      }
      cat.awake += (cat.targetAwake - cat.awake) * Math.min(1, dt * 2.4);

      // Blinking when awake
      cat.blinkTimer -= dt;
      if (cat.blinkTimer <= 0) {
        cat.blinking = 0.16;
        cat.blinkTimer = 2.6 + Math.random() * 3.4;
      }
      if (cat.blinking > 0) {
        cat.blinking = Math.max(0, cat.blinking - dt);
      }

      // Track nearest drifting fluff when awake & playfully bat at it
      const Lc = this.layout.cat;
      const headX = Lc.x + 34 * Lc.scale;
      const headY = Lc.y - 16 * Lc.scale;
      let nearest = null;
      let nearestDist = 220 * Lc.scale;
      if (fluffSystem && fluffSystem.particles) {
        const pts = fluffSystem.particles;
        const step = Math.max(1, Math.floor(pts.length / 80));
        for (let i = 0; i < pts.length; i += step) {
          const p = pts[i];
          if (p.settled) continue;
          const d = Math.hypot(p.x - headX, p.y - headY);
          if (d < nearestDist) {
            nearestDist = d;
            nearest = p;
          }
        }
      }

      if (nearest && cat.awake > 0.35) {
        const dx = nearest.x - headX;
        const dy = nearest.y - headY;
        const d = Math.max(1, Math.hypot(dx, dy));
        cat.lookX += ((dx / d) - cat.lookX) * Math.min(1, dt * 6);
        cat.lookY += ((dy / d) - cat.lookY) * Math.min(1, dt * 6);

        // If fluff comes close to nose/head, land a cute fluff tuft on head!
        if (d < 36 * Lc.scale && cat.headFluff < 1) {
          cat.headFluff = Math.min(1, cat.headFluff + dt * 1.4);
        }
        // Playful paw bat when fluff hovers in reach
        if (d < 95 * Lc.scale && cat.pawLift < 0.15 && Math.random() < dt * 2.5) {
          cat.pawLift = 1.0;
          cat.pawTargetX = dx;
          cat.pawTargetY = dy;
          // Push nearby fluff softly!
          nearest.vx += (Math.random() - 0.3) * 140;
          nearest.vy -= 90 + Math.random() * 80;
        }
      } else {
        cat.lookX += (0.3 - cat.lookX) * dt * 2;
        cat.lookY += (-0.3 - cat.lookY) * dt * 2;
      }

      cat.pawLift *= Math.exp(-5.5 * dt);
    }

    // Check tap/drag interactions with room props (returns prop name if hit)
    handleTap(x, y, audio, fluffSystem) {
      const L = this.layout;

      // 1. Pinwheel
      if (Math.hypot(x - L.pinwheel.x, y - L.pinwheel.headY) < L.pinwheel.r * 1.7) {
        this.pinwheelVel = Math.min(22, this.pinwheelVel + 10);
        audio.playPinwheelTick(this.pinwheelVel);
        return 'pinwheel';
      }

      // 2. Xylophone bars
      const xy = L.xylo;
      if (x >= xy.x - xy.w * 0.55 && x <= xy.x + xy.w * 0.55 &&
          y >= xy.y - xy.h * 0.8 && y <= xy.y + xy.h * 0.8) {
        const rel = (x - (xy.x - xy.w * 0.45)) / (xy.w * 0.9);
        const idx = Math.max(0, Math.min(5, Math.floor(rel * 6)));
        this.xyloBounce[idx] = 1.0;
        audio.playXylophone(idx);
        return 'xylophone';
      }

      // 3. Cat
      const c = L.cat;
      if (Math.hypot((x - c.x) * 0.85, (y - c.y) * 1.15) < 62 * c.scale) {
        this.cat.earTwitch = 1.0;
        this.cat.targetAwake = Math.min(1, this.cat.targetAwake + 0.65);
        if (this.cat.headFluff > 0.35 || this.cat.noseFluff > 0.35) {
          // Cute tiny fluff sneeze puffs the fluff off its head!
          this.cat.sneezeTimer = 0.45;
          this.cat.headFluff = 0;
          this.cat.noseFluff = 0;
          audio.playCatSound(true);
          if (fluffSystem) {
            fluffSystem.spawnBurst(c.x + 34 * c.scale, c.y - 26 * c.scale, 14, 150, -90);
          }
        } else {
          audio.playCatSound(false);
        }
        return 'cat';
      }

      // 4. Wooden blocks
      const b = L.blocks;
      if (Math.hypot(x - b.x, y - b.y) < b.size * 1.9) {
        this.blockWobbleVel += (x < b.x ? 1 : -1) * 9;
        audio.playXylophone(1);
        return 'blocks';
      }

      // 5. Glass bottle
      const bt = L.bottle;
      if (x >= bt.x - bt.w * 0.6 && x <= bt.x + bt.w * 0.6 &&
          y >= bt.topY && y <= bt.bottomY) {
        this.bottleShakeVel += (x < bt.x ? 1 : -1) * 14;
        audio.playGlassClink();
        return 'bottle';
      }

      return null;
    }

    handleDrag(x, y, vx, vy, audio) {
      const L = this.layout;
      const speed = Math.hypot(vx, vy);

      // Brushing past the pinwheel spins it!
      if (Math.hypot(x - L.pinwheel.x, y - L.pinwheel.headY) < L.pinwheel.r * 1.8 && speed > 4) {
        this.pinwheelVel = Math.min(22, this.pinwheelVel + speed * 0.25);
        audio.playPinwheelTick(this.pinwheelVel);
      }

      // Glissando across xylophone bars!
      const xy = L.xylo;
      if (x >= xy.x - xy.w * 0.48 && x <= xy.x + xy.w * 0.48 &&
          y >= xy.y - xy.h * 0.65 && y <= xy.y + xy.h * 0.65 && speed > 6) {
        const rel = (x - (xy.x - xy.w * 0.45)) / (xy.w * 0.9);
        const idx = Math.max(0, Math.min(5, Math.floor(rel * 6)));
        if (this.xyloBounce[idx] < 0.2) {
          this.xyloBounce[idx] = 1.0;
          audio.playXylophone(idx);
        }
      }
    }

    // Draw background layer (before cattails & fluff)
    drawBackground(ctx) {
      ctx.drawImage(this.bgCanvas, 0, 0, this.w, this.h);
      this._drawPinwheel(ctx);
      this._drawCurtain(ctx);
      this._drawXylophone(ctx);
      this._drawBlocks(ctx);
      this._drawCat(ctx);
      this._drawBottleBack(ctx);
    }

    // Draw foreground glass front & sunlit volumetric god-rays (after cattails, before/with fluff)
    drawBottleFront(ctx) {
      const bt = this.layout.bottle;
      const shakeX = Math.sin(this.bottleShake) * 1.5;

      ctx.save();
      ctx.translate(bt.x + shakeX, bt.bottomY);

      const hw = bt.w * 0.5;
      const nw = bt.neckW * 0.5;
      const h = bt.h;
      const shoulderY = -h * 0.66;
      const neckY = -h;

      // Water volume in front of submerged stems
      const waterH = bt.bottomY - bt.waterY;
      ctx.save();
      this._bottlePath(ctx, hw, nw, h, shoulderY, neckY);
      ctx.clip();

      const waterGrad = ctx.createLinearGradient(-hw, -waterH, hw, 0);
      waterGrad.addColorStop(0, 'rgba(218, 240, 245, 0.24)');
      waterGrad.addColorStop(0.5, 'rgba(232, 246, 244, 0.14)');
      waterGrad.addColorStop(1, 'rgba(182, 212, 218, 0.26)');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(-hw - 2, -waterH, hw * 2 + 4, waterH + 4);

      // Meniscus bright line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, -waterH, hw * 0.94, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Thick glass base refraction
      ctx.fillStyle = 'rgba(225, 242, 242, 0.38)';
      ctx.fillRect(-hw, -8, hw * 2, 10);
      ctx.restore();

      // Glass body specular sheen
      this._bottlePath(ctx, hw, nw, h, shoulderY, neckY);
      const glassGrad = ctx.createLinearGradient(-hw, 0, hw, 0);
      glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
      glassGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.08)');
      glassGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.04)');
      glassGrad.addColorStop(0.92, 'rgba(255, 252, 240, 0.34)');
      glassGrad.addColorStop(1, 'rgba(190, 215, 220, 0.35)');
      ctx.fillStyle = glassGrad;
      ctx.fill();

      // Crisp glass rim & outline
      ctx.strokeStyle = 'rgba(195, 214, 216, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Left bright sunlit glass reflection streak
      ctx.strokeStyle = 'rgba(255, 255, 250, 0.75)';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-hw * 0.72, -h * 0.14);
      ctx.lineTo(-hw * 0.72, shoulderY + 6);
      ctx.stroke();

      // Thick glass milk-bottle lip
      ctx.fillStyle = 'rgba(244, 250, 250, 0.52)';
      ctx.strokeStyle = 'rgba(182, 206, 210, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, neckY, nw + 4, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    _drawBottleBack(ctx) {
      const bt = this.layout.bottle;
      const shakeX = Math.sin(this.bottleShake) * 1.5;
      ctx.save();
      ctx.translate(bt.x + shakeX, bt.bottomY);
      const hw = bt.w * 0.5;
      const nw = bt.neckW * 0.5;
      const h = bt.h;

      // Desk contact shadow under milk bottle
      ctx.fillStyle = 'rgba(84, 58, 34, 0.25)';
      ctx.beginPath();
      ctx.ellipse(3, 2, hw * 1.08, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Back wall of glass
      this._bottlePath(ctx, hw, nw, h, -h * 0.66, -h);
      ctx.fillStyle = 'rgba(220, 236, 238, 0.18)';
      ctx.fill();
      ctx.restore();
    }

    _bottlePath(ctx, hw, nw, h, shoulderY, neckY) {
      ctx.beginPath();
      ctx.moveTo(-hw + 6, 0);
      ctx.quadraticCurveTo(-hw, 0, -hw, -8);
      ctx.lineTo(-hw, shoulderY + 12);
      ctx.quadraticCurveTo(-hw, shoulderY - 8, -nw, shoulderY - 22);
      ctx.lineTo(-nw, neckY);
      ctx.lineTo(nw, neckY);
      ctx.lineTo(nw, shoulderY - 22);
      ctx.quadraticCurveTo(hw, shoulderY - 8, hw, shoulderY + 12);
      ctx.lineTo(hw, -8);
      ctx.quadraticCurveTo(hw, 0, hw - 6, 0);
      ctx.closePath();
    }

    _drawCurtain(ctx) {
      const win = this.layout.window;
      const top = win.top - 22;
      const bottom = win.bottom + 88;
      const left = win.left - 18;
      const baseW = (win.right - win.left) * 0.34;
      const sway = this.curtainWind * 14;

      ctx.save();
      // Sheer linen translucent curtain panel
      const grad = ctx.createLinearGradient(left, top, left + baseW + 30, bottom);
      grad.addColorStop(0, 'rgba(252, 246, 234, 0.86)');
      grad.addColorStop(0.55, 'rgba(248, 240, 224, 0.68)');
      grad.addColorStop(1, 'rgba(255, 249, 236, 0.56)');
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(left, top);
      ctx.lineTo(left + baseW, top);
      ctx.bezierCurveTo(
        left + baseW * 0.92 + sway * 0.45, top + (bottom - top) * 0.35,
        left + baseW * 1.15 + sway * 0.95 + Math.sin(this.curtainPhase) * 6, top + (bottom - top) * 0.7,
        left + baseW * 0.85 + sway * 1.15 + Math.sin(this.curtainPhase * 1.15) * 9, bottom
      );
      ctx.lineTo(left, bottom - 4);
      ctx.closePath();
      ctx.fill();

      // Soft vertical linen folds
      ctx.strokeStyle = 'rgba(196, 174, 146, 0.32)';
      ctx.lineWidth = 1.5;
      for (let f = 1; f <= 3; f++) {
        const fx = left + baseW * (f / 4);
        ctx.beginPath();
        ctx.moveTo(fx, top + 4);
        ctx.quadraticCurveTo(
          fx + sway * 0.5 * (f / 3), top + (bottom - top) * 0.5,
          fx + sway * 0.8 * (f / 3) + Math.sin(this.curtainPhase + f) * 4, bottom - 2
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawPinwheel(ctx) {
      const p = this.layout.pinwheel;
      ctx.save();
      // Wooden spool base on windowsill
      ctx.fillStyle = '#c89b6a';
      ctx.beginPath();
      ctx.roundRect(p.x - 10, p.baseY - 14, 20, 14, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(105, 72, 40, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Bamboo dowel stick
      ctx.strokeStyle = '#c29b68';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.baseY - 12);
      ctx.lineTo(p.x, p.headY);
      ctx.stroke();

      // Rotating origami paper pinwheel vanes
      ctx.translate(p.x, p.headY);
      ctx.rotate(this.pinwheelAngle);
      const cols = ['#e68873', '#f2cf78', '#83b59b', '#87acc7'];
      const r = p.r;
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        // Back folded corner
        ctx.fillStyle = 'rgba(250, 245, 235, 0.92)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r * 0.55, -r * 0.38);
        ctx.lineTo(r * 0.98, 0);
        ctx.closePath();
        ctx.fill();
        // Colored front paper vane
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r * 0.98, 0);
        ctx.lineTo(r * 0.64, r * 0.64);
        ctx.quadraticCurveTo(r * 0.25, r * 0.42, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(90, 68, 52, 0.2)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
      // Brass center pin
      ctx.fillStyle = '#e6c278';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#997538';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    _drawXylophone(ctx) {
      const xy = this.layout.xylo;
      const left = xy.x - xy.w * 0.5;
      const top = xy.y - xy.h * 0.5;

      ctx.save();
      // Floor shadow
      ctx.fillStyle = 'rgba(68, 42, 18, 0.22)';
      ctx.beginPath();
      ctx.roundRect(left + 4, top + 8, xy.w, xy.h, 8);
      ctx.fill();

      // Natural beechwood frame rails
      ctx.strokeStyle = '#c89b6a';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(left + 6, top + xy.h * 0.25);
      ctx.lineTo(left + xy.w - 6, top + xy.h * 0.34);
      ctx.moveTo(left + 6, top + xy.h * 0.82);
      ctx.lineTo(left + xy.w - 6, top + xy.h * 0.72);
      ctx.stroke();

      // 6 natural-dyed wooden keys
      const barCols = ['#d97b66', '#e3ad5b', '#93b37d', '#76a5b5', '#878ab8', '#cc8a9c'];
      const barW = (xy.w - 28) / 6;
      for (let i = 0; i < 6; i++) {
        const bx = left + 10 + i * (barW + 2.2);
        const shrink = i * 2.6;
        const bh = xy.h - shrink;
        const bounceY = -this.xyloBounce[i] * 5.5;
        const by = top + shrink * 0.5 + bounceY;

        ctx.fillStyle = barCols[i];
        ctx.beginPath();
        ctx.roundRect(bx, by, barW - 2, bh, 4);
        ctx.fill();

        // Wooden highlight & pegs
        ctx.fillStyle = 'rgba(255, 250, 240, 0.28)';
        ctx.fillRect(bx + 2, by + 2, barW - 6, 3);
        ctx.fillStyle = '#f3e7d2';
        ctx.beginPath();
        ctx.arc(bx + (barW - 2) * 0.5, by + bh * 0.24, 2.1, 0, Math.PI * 2);
        ctx.arc(bx + (barW - 2) * 0.5, by + bh * 0.76, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawBlocks(ctx) {
      const b = this.layout.blocks;
      const s = b.size;
      ctx.save();
      ctx.translate(b.x, b.y);

      // Floor contact shadow
      ctx.fillStyle = 'rgba(68, 42, 18, 0.22)';
      ctx.beginPath();
      ctx.ellipse(2, s * 0.45, s * 1.35, s * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bottom left beechwood cube
      this._drawWoodCube(ctx, -s * 0.55, 0, s * 0.92, '#e3c092', '#c89e6c', '#b38654');
      // Bottom right sage-tinted wooden cube
      this._drawWoodCube(ctx, s * 0.45, s * 0.08, s * 0.88, '#b9cbb0', '#96ad8b', '#7f9674');

      // Top natural triangular prism (wobbles when tapped)
      ctx.save();
      ctx.translate(-s * 0.08, -s * 0.78);
      ctx.rotate(this.blockWobble * 0.06);
      ctx.fillStyle = '#e5b79f';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.55);
      ctx.lineTo(s * 0.54, s * 0.32);
      ctx.lineTo(-s * 0.54, s * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(116, 76, 52, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }

    _drawWoodCube(ctx, cx, cy, sz, topCol, frontCol, sideCol) {
      const h = sz * 0.5;
      const d = sz * 0.22;
      ctx.save();
      ctx.translate(cx, cy);
      // Front face
      ctx.fillStyle = frontCol;
      ctx.fillRect(-h, -h, sz, sz);
      // Top face
      ctx.fillStyle = topCol;
      ctx.beginPath();
      ctx.moveTo(-h, -h);
      ctx.lineTo(-h + d, -h - d);
      ctx.lineTo(h + d, -h - d);
      ctx.lineTo(h, -h);
      ctx.closePath();
      ctx.fill();
      // Right side face
      ctx.fillStyle = sideCol;
      ctx.beginPath();
      ctx.moveTo(h, -h);
      ctx.lineTo(h + d, -h - d);
      ctx.lineTo(h + d, h - d);
      ctx.lineTo(h, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(105, 72, 40, 0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-h, -h, sz, sz);
      ctx.restore();
    }

    _drawCat(ctx) {
      const Lc = this.layout.cat;
      const cat = this.cat;
      const s = Lc.scale;
      const breath = Math.sin(cat.breathPhase) * 2.2;
      const sneezeShake = cat.sneezeTimer > 0 ? Math.sin(cat.sneezeTimer * 48) * 4 : 0;

      ctx.save();
      ctx.translate(Lc.x, Lc.y);
      ctx.scale(s, s);

      // Soft warm shadow on braided rug
      ctx.fillStyle = 'rgba(78, 52, 32, 0.22)';
      ctx.beginPath();
      ctx.ellipse(2, 22, 62, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tail curling naturally behind/around body
      ctx.save();
      const tailWag = Math.sin(cat.tailPhase) * (6 + cat.awake * 10);
      ctx.strokeStyle = '#cf8d52';
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-44, 12);
      ctx.bezierCurveTo(-72, 14, -74, -14 + tailWag * 0.4, -52, -22 + tailWag);
      ctx.stroke();
      // Tail cream tip
      ctx.strokeStyle = '#f2e0c7';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-58, -19 + tailWag * 0.85);
      ctx.lineTo(-50, -22 + tailWag);
      ctx.stroke();
      ctx.restore();

      // Curled warm ginger-cream torso
      const bodyGrad = ctx.createLinearGradient(-46, -24, 34, 24);
      bodyGrad.addColorStop(0, '#e3a567');
      bodyGrad.addColorStop(0.55, '#d89557');
      bodyGrad.addColorStop(1, '#c47e42');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(-6, 4 - breath * 0.4, 52, 26 + breath * 0.45, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Cream belly patch
      ctx.fillStyle = '#f3e3cc';
      ctx.beginPath();
      ctx.ellipse(8, 13, 30, 13, 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Soft realistic tabby stripes along back
      ctx.strokeStyle = 'rgba(148, 86, 38, 0.48)';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      for (let i = -2; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(i * 15 - 8, 8, 22, -Math.PI * 0.72, -Math.PI * 0.34);
        ctx.stroke();
      }

      // Front paws (one lifts playfully when batting at fluff!)
      ctx.fillStyle = '#f5e7d3';
      ctx.beginPath();
      ctx.ellipse(34, 20, 12, 7.5, 0.1, 0, Math.PI * 2);
      ctx.fill();

      if (cat.pawLift > 0.04) {
        const px = 22 + cat.pawLift * Math.max(-18, Math.min(28, cat.pawTargetX * 0.35));
        const py = 14 - cat.pawLift * 36;
        ctx.strokeStyle = '#e0a063';
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(20, 12);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.fillStyle = '#f6ead8';
        ctx.beginPath();
        ctx.arc(px, py, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cat Head (raises slightly as it wakes up)
      const headLift = cat.awake * 12;
      ctx.save();
      ctx.translate(34 + sneezeShake, -6 - headLift);
      ctx.rotate(-0.08 + cat.awake * 0.08 + cat.lookY * 0.08 * cat.awake);

      // Left & right triangular ears (twitch on tap!)
      const twitch = Math.sin(cat.earTwitch * 18) * 0.25 * cat.earTwitch;
      // Back ear
      ctx.save();
      ctx.translate(-12, -16);
      ctx.rotate(-0.28 + twitch);
      ctx.fillStyle = '#d38e50';
      ctx.beginPath();
      ctx.moveTo(-9, 6);
      ctx.lineTo(-2, -15);
      ctx.lineTo(9, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ebb8a8';
      ctx.beginPath();
      ctx.moveTo(-5, 3);
      ctx.lineTo(-1.5, -9);
      ctx.lineTo(4.5, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Front ear
      ctx.save();
      ctx.translate(12, -16);
      ctx.rotate(0.28 - twitch);
      ctx.fillStyle = '#de9c5e';
      ctx.beginPath();
      ctx.moveTo(-9, 4);
      ctx.lineTo(2, -15);
      ctx.lineTo(9, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#efbcaa';
      ctx.beginPath();
      ctx.moveTo(-4.5, 2);
      ctx.lineTo(1.5, -9);
      ctx.lineTo(5, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Head oval
      const headGrad = ctx.createRadialGradient(-4, -6, 4, 0, 0, 26);
      headGrad.addColorStop(0, '#ebaf72');
      headGrad.addColorStop(1, '#cf894c');
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cream muzzle cheeks
      ctx.fillStyle = '#f6e8d4';
      ctx.beginPath();
      ctx.ellipse(-6, 7, 9, 6.5, 0, 0, Math.PI * 2);
      ctx.ellipse(7, 7, 9, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Forehead tabby M-stripes
      ctx.strokeStyle = 'rgba(148, 86, 38, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-5, -15);
      ctx.lineTo(-3, -9);
      ctx.moveTo(0, -16);
      ctx.lineTo(0, -8);
      ctx.moveTo(5, -15);
      ctx.lineTo(3, -9);
      ctx.stroke();

      // Eyes: peaceful closed crescents when sleeping -> curious glowing amber-green eyes when awake!
      const eyeOpen = cat.blinking > 0 ? 0 : Math.max(0, (cat.awake - 0.25) / 0.75);
      if (eyeOpen < 0.25 || cat.sneezeTimer > 0.1) {
        ctx.strokeStyle = '#5c3c24';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-8, -1, 4.5, 0.2, Math.PI - 0.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(9, -1, 4.5, 0.2, Math.PI - 0.2);
        ctx.stroke();
      } else {
        const eyH = 4.6 * eyeOpen;
        for (const ex of [-8, 9]) {
          ctx.fillStyle = '#97ab5c';
          ctx.beginPath();
          ctx.ellipse(ex, -2, 4.8, eyH, 0, 0, Math.PI * 2);
          ctx.fill();
          // Pupil tracks floating fluff
          ctx.fillStyle = '#2a1d14';
          ctx.beginPath();
          ctx.ellipse(
            ex + cat.lookX * 1.6,
            -2 + cat.lookY * 1.2,
            2.4,
            Math.max(1.8, eyH * 0.78),
            0, 0, Math.PI * 2
          );
          ctx.fill();
          // Bright window reflection catchlight
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex - 1.3, -3.4, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Soft pink nose
      ctx.fillStyle = '#d98882';
      ctx.beginPath();
      ctx.moveTo(-3.2, 3.5);
      ctx.lineTo(3.8, 3.5);
      ctx.lineTo(0.3, 7.2);
      ctx.closePath();
      ctx.fill();

      // Fine whiskers
      ctx.strokeStyle = 'rgba(255, 250, 242, 0.78)';
      ctx.lineWidth = 1.1;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * 12, 6);
        ctx.lineTo(dir * 28, 4);
        ctx.moveTo(dir * 12, 9);
        ctx.lineTo(dir * 27, 11);
        ctx.stroke();
      }

      // Cute silky cattail fluff tuft perched on top of the cat's head after the burst!
      if (cat.headFluff > 0.05) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, cat.headFluff);
        ctx.fillStyle = '#fffdf7';
        ctx.beginPath();
        ctx.arc(-2, -21, 7.5, 0, Math.PI * 2);
        ctx.arc(5, -19, 6.2, 0, Math.PI * 2);
        ctx.arc(-7, -18, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
      ctx.restore();
    }

    // Volumetric golden sunbeams & floating dust motes overlaid across the room
    drawSunbeams(ctx, burstEnergy) {
      const w = this.w;
      const h = this.h;
      const win = this.layout.window;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const beamAlpha = 0.22 + burstEnergy * 0.08;
      const grad = ctx.createLinearGradient(win.left + 40, win.top + 30, w * 0.78, h * 0.96);
      grad.addColorStop(0, `rgba(255, 246, 210, ${beamAlpha})`);
      grad.addColorStop(0.55, `rgba(255, 236, 182, ${beamAlpha * 0.58})`);
      grad.addColorStop(1, 'rgba(255, 232, 168, 0)');

      ctx.fillStyle = grad;
      // Main diagonal light shaft sweeping directly over the cattails and desk
      ctx.beginPath();
      ctx.moveTo(win.left + 20, win.top + 10);
      ctx.lineTo(win.right - 8, win.top + 10);
      ctx.lineTo(w * 0.90, h);
      ctx.lineTo(w * 0.26, h);
      ctx.closePath();
      ctx.fill();

      // Secondary upper sun shaft
      const grad2 = ctx.createLinearGradient(win.left + 80, win.top + 80, w * 0.70, h * 0.72);
      grad2.addColorStop(0, `rgba(255, 250, 224, ${beamAlpha * 0.7})`);
      grad2.addColorStop(1, 'rgba(255, 245, 200, 0)');
      ctx.fillStyle = grad2;
      ctx.beginPath();
      ctx.moveTo(win.right - 16, win.top + 40);
      ctx.lineTo(win.right - 8, win.bottom - 10);
      ctx.lineTo(w * 0.74, h * 0.95);
      ctx.lineTo(w * 0.50, h * 0.48);
      ctx.closePath();
      ctx.fill();

      // Sunlit floating dust motes
      for (const m of this.dustMotes) {
        const px = m.x * w;
        const py = m.y * h;
        const sun = this.sunbeamIntensity(px, py);
        if (sun < 0.08) continue;
        const twinkle = 0.55 + 0.45 * Math.sin(m.phase * 2.2);
        ctx.fillStyle = `rgba(255, 248, 220, ${(sun * 0.48 * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  window.G07Room = KidsRoom;
})();
