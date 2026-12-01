// Realistic Japanese home bathroom environment & interactive fixtures:
// Ceramic tiled wall with condensation, frosted sunlit window, porcelain bathtub rim,
// chrome faucet with flowing water, draggable showerhead on ribbed silver hose,
// hinoki wooden bath bucket, ceramic soap dish + soap bar, and porcelain tea-ball saucer.

(function () {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function computeLayout(W, H) {
    const unit = Math.min(W / 1200, H / 840);
    const wallBottom = Math.round(H * 0.35);
    const rimTop = wallBottom;
    const rimBottom = Math.round(H * 0.425);
    const waterTop = rimBottom - 2;
    const frontRimTop = Math.round(H * 0.945);
    const waterBottom = frontRimTop + 2;
    const tubLeft = Math.round(W * 0.042);
    const tubRight = Math.round(W * 0.958);

    const windowRect = {
      x: Math.round(W * 0.055),
      y: Math.round(H * 0.038),
      w: Math.round(W * 0.215),
      h: Math.round(H * 0.255),
    };

    const faucet = {
      x: Math.round(W * 0.49),
      y: Math.round(wallBottom - 62 * unit),
      spoutX: Math.round(W * 0.49),
      spoutY: Math.round(wallBottom - 22 * unit),
      hitX: Math.round(W * 0.49),
      hitY: Math.round(waterTop + (waterBottom - waterTop) * 0.14),
      leverX: Math.round(W * 0.49 + 46 * unit),
      leverY: Math.round(wallBottom - 64 * unit),
      scale: unit,
    };

    const showerHome = {
      x: Math.round(W * 0.345),
      y: Math.round(wallBottom - 102 * unit),
      outletX: Math.round(W * 0.415),
      outletY: Math.round(wallBottom - 44 * unit),
      scale: unit,
    };

    const bucketHome = {
      x: Math.round(W * 0.675),
      y: Math.round(rimTop + 12 * unit),
      w: Math.round(108 * unit),
      h: Math.round(62 * unit),
      scale: unit,
    };

    const saucer = {
      x: Math.round(W * 0.855),
      y: Math.round(rimTop + 24 * unit),
      rx: Math.round(78 * unit),
      ry: Math.round(25 * unit),
      scale: unit,
    };

    const shelf = {
      x: Math.round(W * 0.745),
      y: Math.round(wallBottom - 118 * unit),
      w: Math.round(W * 0.21),
      h: Math.round(14 * unit),
      soapX: Math.round(W * 0.805),
      soapY: Math.round(wallBottom - 134 * unit),
      towelX: Math.round(W * 0.90),
      towelY: Math.round(wallBottom - 138 * unit),
      scale: unit,
    };

    return {
      W, H, unit,
      wallBottom, rimTop, rimBottom,
      waterTop, waterBottom, frontRimTop,
      tubLeft, tubRight,
      windowRect, faucet, showerHome, bucketHome, saucer, shelf,
    };
  }

  class BathroomScene {
    constructor() {
      this.bgCanvas = document.createElement('canvas');
      this.bgCtx = this.bgCanvas.getContext('2d');
      this.cachedW = 0;
      this.cachedH = 0;

      // Interactive fixture states
      this.faucetHigh = false;
      this.faucetFlow = 0.36; // 0.36 gentle trickle -> 1.0 full warm flow
      this.faucetLeverAngle = 0;

      this.shower = {
        x: 0, y: 0,
        vx: 0, vy: 0,
        dragging: false,
        pointerId: null,
        spraying: false,
        autoSprayTimer: 0,
        tilt: 0.42, // radians
        emitAccum: 0,
      };

      this.bucket = {
        x: 0, y: 0,
        dragging: false,
        pointerId: null,
        pourTimer: 0,
        tilt: 0,
        emitAccum: 0,
        wobble: 0,
      };

      this.soap = {
        wobble: 0,
        wobbleVel: 0,
      };

      this.time = 0;
      this.streamRippleAccum = 0;
    }

    resetPositions(layout) {
      this.shower.x = layout.showerHome.x;
      this.shower.y = layout.showerHome.y;
      this.bucket.x = layout.bucketHome.x;
      this.bucket.y = layout.bucketHome.y;
    }

    ensureBackdrop(layout, dpr) {
      const pw = Math.round(layout.W * dpr);
      const ph = Math.round(layout.H * dpr);
      if (this.cachedW === pw && this.cachedH === ph) return;
      this.cachedW = pw;
      this.cachedH = ph;
      this.bgCanvas.width = pw;
      this.bgCanvas.height = ph;

      const ctx = this.bgCtx;
      ctx.save();
      ctx.scale(dpr, dpr);
      this.renderStaticBathroom(ctx, layout);
      ctx.restore();
    }

    renderStaticBathroom(ctx, layout) {
      const { W, H, unit, wallBottom, rimTop, rimBottom, tubLeft, tubRight, windowRect, shelf, saucer } = layout;

      // 1. Ceramic square tiled bathroom wall
      ctx.fillStyle = '#e4dfd5';
      ctx.fillRect(0, 0, W, wallBottom + 6);

      const tileSize = Math.max(38, Math.round(52 * unit));
      const grout = Math.max(2, Math.round(2.4 * unit));

      // Deterministic pseudo-random for natural tile glaze variation
      let seed = 1337;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      for (let ty = -tileSize * 0.25; ty < wallBottom + tileSize; ty += tileSize) {
        for (let tx = 0; tx < W + tileSize; tx += tileSize) {
          const v = (rand() - 0.5) * 7;
          const r = Math.round(244 + v);
          const g = Math.round(241 + v * 0.95);
          const b = Math.round(234 + v * 0.8);
          const x = tx + grout * 0.5;
          const y = ty + grout * 0.5;
          const s = tileSize - grout;

          // Tile glaze fill with subtle top-to-bottom glossy sheen
          const tg = ctx.createLinearGradient(x, y, x + s, y + s);
          tg.addColorStop(0, `rgb(${Math.min(255, r + 5)},${Math.min(255, g + 5)},${Math.min(255, b + 4)})`);
          tg.addColorStop(0.55, `rgb(${r},${g},${b})`);
          tg.addColorStop(1, `rgb(${r - 7},${g - 7},${b - 8})`);
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.roundRect(x, y, s, s, 2.5 * unit);
          ctx.fill();

          // Subtle glossy ceramic bevel highlight on top & left edges
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + 2, y + s - 2);
          ctx.lineTo(x + 2, y + 2);
          ctx.lineTo(x + s - 2, y + 2);
          ctx.stroke();
        }
      }

      // Warm bathroom overhead lighting vignette + subtle damp shine near tub rim
      const overheadGrad = ctx.createRadialGradient(W * 0.5, -H * 0.08, 30, W * 0.5, wallBottom * 0.45, W * 0.65);
      overheadGrad.addColorStop(0, 'rgba(255, 251, 240, 0.36)');
      overheadGrad.addColorStop(0.6, 'rgba(255, 248, 236, 0.05)');
      overheadGrad.addColorStop(1, 'rgba(130, 124, 114, 0.16)');
      ctx.fillStyle = overheadGrad;
      ctx.fillRect(0, 0, W, wallBottom);

      // Subtle glossy horizontal damp reflection band just above bathtub rim
      const dampGrad = ctx.createLinearGradient(0, wallBottom - 44 * unit, 0, wallBottom);
      dampGrad.addColorStop(0, 'rgba(180, 195, 200, 0)');
      dampGrad.addColorStop(0.82, 'rgba(165, 185, 192, 0.14)');
      dampGrad.addColorStop(1, 'rgba(118, 122, 124, 0.28)');
      ctx.fillStyle = dampGrad;
      ctx.fillRect(0, wallBottom - 44 * unit, W, 44 * unit);

      // Delicate glistening condensation droplets on lower bathroom tiles
      for (let i = 0; i < 42; i++) {
        const dx = rand() * W;
        const dy = lerp(wallBottom * 0.25, wallBottom - 10 * unit, rand());
        if (dx > windowRect.x - 10 && dx < windowRect.x + windowRect.w + 10 && dy < windowRect.y + windowRect.h + 10) continue;
        const dr = (1.1 + rand() * 2.1) * unit;
        ctx.fillStyle = 'rgba(140, 152, 158, 0.22)';
        ctx.beginPath();
        ctx.ellipse(dx + 0.8, dy + 1.2, dr, dr * 1.25, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        ctx.arc(dx - dr * 0.2, dy - dr * 0.2, dr * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Frosted glass Japanese bathroom window (upper left) with outdoor greenery silhouette
      this.drawBathroomWindow(ctx, windowRect, unit);

      // Soft warm diagonal sunlight shaft from window onto tiled wall
      ctx.save();
      const beamGrad = ctx.createLinearGradient(
        windowRect.x + windowRect.w * 0.4, windowRect.y + windowRect.h * 0.4,
        windowRect.x + windowRect.w * 1.9, wallBottom + 30
      );
      beamGrad.addColorStop(0, 'rgba(255, 250, 228, 0.25)');
      beamGrad.addColorStop(0.6, 'rgba(255, 248, 224, 0.08)');
      beamGrad.addColorStop(1, 'rgba(255, 248, 224, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(windowRect.x, windowRect.y + windowRect.h);
      ctx.lineTo(windowRect.x + windowRect.w, windowRect.y);
      ctx.lineTo(windowRect.x + windowRect.w * 2.15, wallBottom + 20);
      ctx.lineTo(windowRect.x + windowRect.w * 0.75, wallBottom + 20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 3. Wall shelf on upper right + folded cotton towel (soap bar is drawn live so it can wobble)
      this.drawShelfAndTowel(ctx, shelf, unit);

      // 4. Glossy ivory porcelain bathtub body & rims (side walls + back rim)
      // Outer surround sides
      ctx.fillStyle = '#ddd7cc';
      ctx.fillRect(0, rimTop, W, H - rimTop);

      // Back bathtub rim (glossy rounded porcelain)
      const rimGrad = ctx.createLinearGradient(0, rimTop, 0, rimBottom + 8);
      rimGrad.addColorStop(0, '#ffffff');
      rimGrad.addColorStop(0.28, '#f8f5ef');
      rimGrad.addColorStop(0.75, '#ece6dc');
      rimGrad.addColorStop(1, '#cfc8bc');
      ctx.fillStyle = rimGrad;
      ctx.fillRect(0, rimTop, W, rimBottom - rimTop + 6);

      // Silicone caulk seam between wall and tub rim
      ctx.strokeStyle = 'rgba(182, 176, 166, 0.65)';
      ctx.lineWidth = 2 * unit;
      ctx.beginPath();
      ctx.moveTo(0, rimTop);
      ctx.lineTo(W, rimTop);
      ctx.stroke();

      // Side rims framing the tub interior
      const sideGradL = ctx.createLinearGradient(0, 0, tubLeft + 6, 0);
      sideGradL.addColorStop(0, '#ebe5db');
      sideGradL.addColorStop(0.7, '#faf7f1');
      sideGradL.addColorStop(1, '#cfc9be');
      ctx.fillStyle = sideGradL;
      ctx.fillRect(0, rimBottom - 6, tubLeft + 4, H - rimBottom + 6);

      const sideGradR = ctx.createLinearGradient(tubRight - 6, 0, W, 0);
      sideGradR.addColorStop(0, '#cfc9be');
      sideGradR.addColorStop(0.3, '#faf7f1');
      sideGradR.addColorStop(1, '#e7e0d4');
      ctx.fillStyle = sideGradR;
      ctx.fillRect(tubRight - 4, rimBottom - 6, W - tubRight + 4, H - rimBottom + 6);

      // 5. White porcelain saucer on right back rim (for spare dry tea balls)
      this.drawSaucer(ctx, saucer, unit);
    }

    drawBathroomWindow(ctx, wr, unit) {
      ctx.save();
      // Recessed tiled windowsill shadow
      ctx.fillStyle = 'rgba(115, 112, 106, 0.35)';
      ctx.beginPath();
      ctx.roundRect(wr.x - 6 * unit, wr.y - 5 * unit, wr.w + 12 * unit, wr.h + 12 * unit, 6 * unit);
      ctx.fill();

      // Brushed aluminum outer frame
      const frameGrad = ctx.createLinearGradient(wr.x, wr.y, wr.x + wr.w, wr.y + wr.h);
      frameGrad.addColorStop(0, '#eef1f3');
      frameGrad.addColorStop(0.45, '#c7cdd2');
      frameGrad.addColorStop(1, '#a9b0b6');
      ctx.fillStyle = frameGrad;
      ctx.beginPath();
      ctx.roundRect(wr.x, wr.y, wr.w, wr.h, 4 * unit);
      ctx.fill();

      const pad = 9 * unit;
      const gx = wr.x + pad;
      const gy = wr.y + pad;
      const gw = wr.w - pad * 2;
      const gh = wr.h - pad * 2;

      // Frosted sunlit glass panes
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(gx, gy, gw, gh, 2 * unit);
      ctx.clip();

      const skyGrad = ctx.createLinearGradient(gx, gy, gx + gw * 0.4, gy + gh);
      skyGrad.addColorStop(0, '#fffdf4');
      skyGrad.addColorStop(0.45, '#eff7f8');
      skyGrad.addColorStop(1, '#d7e8ea');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(gx, gy, gw, gh);

      // Soft blurred silhouette of real garden foliage outside the frosted glass
      const leafClusters = [
        [0.18, 0.72, 34], [0.34, 0.80, 28], [0.24, 0.56, 24],
        [0.78, 0.25, 32], [0.88, 0.42, 26], [0.66, 0.18, 22],
      ];
      for (const [fx, fy, fr] of leafClusters) {
        const cx = gx + gw * fx;
        const cy = gy + gh * fy;
        const rad = fr * unit;
        const lg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
        lg.addColorStop(0, 'rgba(116, 152, 114, 0.30)');
        lg.addColorStop(0.6, 'rgba(132, 166, 128, 0.14)');
        lg.addColorStop(1, 'rgba(132, 166, 128, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Frosted glass diagonal specular sheen
      const sheen = ctx.createLinearGradient(gx, gy, gx + gw, gy + gh * 0.6);
      sheen.addColorStop(0, 'rgba(255,255,255,0.45)');
      sheen.addColorStop(0.4, 'rgba(255,255,255,0.08)');
      sheen.addColorStop(0.65, 'rgba(255,255,255,0.3)');
      sheen.addColorStop(1, 'rgba(255,255,255,0.04)');
      ctx.fillStyle = sheen;
      ctx.fillRect(gx, gy, gw, gh);

      // Sliding window center aluminum bar + small chrome latch
      const midX = gx + gw * 0.52;
      ctx.fillStyle = '#bcc3c9';
      ctx.fillRect(midX - 4 * unit, gy, 8 * unit, gh);
      ctx.fillStyle = '#e7ecef';
      ctx.fillRect(midX - 2 * unit, gy, 2.5 * unit, gh);

      // Tiny crescent lock
      ctx.fillStyle = '#8b939a';
      ctx.beginPath();
      ctx.roundRect(midX - 2 * unit, gy + gh * 0.46, 5 * unit, 16 * unit, 2 * unit);
      ctx.fill();

      ctx.restore();

      // Inner window sill ledge highlight
      ctx.fillStyle = '#f9f6f0';
      ctx.fillRect(wr.x - 4 * unit, wr.y + wr.h - 2 * unit, wr.w + 8 * unit, 6 * unit);
      ctx.restore();
    }

    drawShelfAndTowel(ctx, shelf, unit) {
      ctx.save();
      // Shelf cast shadow
      ctx.fillStyle = 'rgba(105, 100, 92, 0.22)';
      ctx.beginPath();
      ctx.roundRect(shelf.x + 2 * unit, shelf.y + 8 * unit, shelf.w, shelf.h + 4 * unit, 5 * unit);
      ctx.fill();

      // White glossy ceramic bathroom shelf
      const sg = ctx.createLinearGradient(0, shelf.y, 0, shelf.y + shelf.h);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.55, '#f2eee7');
      sg.addColorStop(1, '#d7d1c6');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.roundRect(shelf.x, shelf.y, shelf.w, shelf.h, 4 * unit);
      ctx.fill();

      // Folded soft cotton bath washcloth on right side of shelf
      const tx = shelf.towelX;
      const ty = shelf.y;
      const tw = 68 * unit;
      const th = 26 * unit;
      ctx.fillStyle = 'rgba(110, 96, 86, 0.16)';
      ctx.beginPath();
      ctx.ellipse(tx, ty + 1 * unit, tw * 0.52, 5 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      // Lower fold
      ctx.fillStyle = '#ead8cb';
      ctx.beginPath();
      ctx.roundRect(tx - tw * 0.5, ty - th * 0.55, tw, th * 0.58, 7 * unit);
      ctx.fill();
      // Upper fold
      const towelG = ctx.createLinearGradient(tx - tw * 0.5, ty - th, tx + tw * 0.5, ty - th * 0.35);
      towelG.addColorStop(0, '#f8ece3');
      towelG.addColorStop(0.6, '#f1dfd3');
      towelG.addColorStop(1, '#e1cab9');
      ctx.fillStyle = towelG;
      ctx.beginPath();
      ctx.roundRect(tx - tw * 0.48, ty - th, tw * 0.96, th * 0.62, 7 * unit);
      ctx.fill();

      // Subtle woven cotton stripe
      ctx.strokeStyle = 'rgba(202, 174, 156, 0.55)';
      ctx.lineWidth = 2 * unit;
      ctx.beginPath();
      ctx.moveTo(tx - tw * 0.44, ty - th * 0.68);
      ctx.lineTo(tx + tw * 0.44, ty - th * 0.68);
      ctx.stroke();

      // Ceramic fluted soap dish (soap bar itself drawn live for wobble)
      const sx = shelf.soapX;
      ctx.fillStyle = 'rgba(95, 92, 86, 0.18)';
      ctx.beginPath();
      ctx.ellipse(sx, ty + 1 * unit, 36 * unit, 5 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      const dishG = ctx.createLinearGradient(sx - 34 * unit, ty - 11 * unit, sx + 34 * unit, ty);
      dishG.addColorStop(0, '#ffffff');
      dishG.addColorStop(0.65, '#ece8e1');
      dishG.addColorStop(1, '#d1cbc1');
      ctx.fillStyle = dishG;
      ctx.beginPath();
      ctx.ellipse(sx, ty - 4 * unit, 34 * unit, 9 * unit, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawSaucer(ctx, saucer, unit) {
      ctx.save();
      // Cast shadow on tub rim
      ctx.fillStyle = 'rgba(92, 88, 82, 0.22)';
      ctx.beginPath();
      ctx.ellipse(saucer.x + 3 * unit, saucer.y + 6 * unit, saucer.rx * 1.02, saucer.ry * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();

      // Porcelain saucer rim
      const pg = ctx.createLinearGradient(saucer.x - saucer.rx, saucer.y - saucer.ry, saucer.x + saucer.rx, saucer.y + saucer.ry);
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.55, '#f4f1ea');
      pg.addColorStop(1, '#d8d2c7');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(saucer.x, saucer.y, saucer.rx, saucer.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Inner depression of saucer
      const innerG = ctx.createRadialGradient(
        saucer.x - saucer.rx * 0.15, saucer.y - saucer.ry * 0.2, 4,
        saucer.x, saucer.y, saucer.rx * 0.72
      );
      innerG.addColorStop(0, '#eae5dc');
      innerG.addColorStop(0.75, '#f6f3ed');
      innerG.addColorStop(1, '#dfdad0');
      ctx.fillStyle = innerG;
      ctx.beginPath();
      ctx.ellipse(saucer.x, saucer.y + 1 * unit, saucer.rx * 0.72, saucer.ry * 0.64, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fine celadon rim line
      ctx.strokeStyle = 'rgba(148, 168, 156, 0.45)';
      ctx.lineWidth = 1.4 * unit;
      ctx.beginPath();
      ctx.ellipse(saucer.x, saucer.y, saucer.rx * 0.9, saucer.ry * 0.86, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawBackdrop(ctx, layout, dpr) {
      this.ensureBackdrop(layout, dpr);
      ctx.drawImage(this.bgCanvas, 0, 0, layout.W, layout.H);
    }

    drawFrontRim(ctx, layout) {
      const { W, H, frontRimTop, unit } = layout;
      ctx.save();
      const fg = ctx.createLinearGradient(0, frontRimTop - 4, 0, H);
      fg.addColorStop(0, 'rgba(255,255,255,0.65)');
      fg.addColorStop(0.16, '#fbf8f3');
      fg.addColorStop(0.58, '#eee8de');
      fg.addColorStop(1, '#d9d2c6');
      ctx.fillStyle = fg;
      ctx.fillRect(0, frontRimTop, W, H - frontRimTop);

      // Specular edge line along front inner rim
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2 * unit;
      ctx.beginPath();
      ctx.moveTo(0, frontRimTop + 1);
      ctx.lineTo(W, frontRimTop + 1);
      ctx.stroke();
      ctx.restore();
    }

    drawLiveWallFixtures(ctx, layout) {
      this.drawSoapBar(ctx, layout);
      this.drawChromeFaucet(ctx, layout);
    }

    drawSoapBar(ctx, layout) {
      const { shelf, unit } = layout;
      const sx = shelf.soapX;
      const sy = shelf.y - 12 * unit;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(this.soap.wobble);

      const sg = ctx.createLinearGradient(-22 * unit, -10 * unit, 20 * unit, 10 * unit);
      sg.addColorStop(0, '#fffdf9');
      sg.addColorStop(0.5, '#f7f1e5');
      sg.addColorStop(1, '#e1d7c5');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 23 * unit, 10.5 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glossy damp soap sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-7 * unit, -4 * unit, 9 * unit, 3.2 * unit, -0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawChromeFaucet(ctx, layout) {
      const { faucet, unit } = layout;
      const fx = faucet.x;
      const fy = faucet.y;

      ctx.save();

      // Soft drop shadow on tiles
      ctx.fillStyle = 'rgba(80, 84, 88, 0.24)';
      ctx.beginPath();
      ctx.roundRect(fx - 56 * unit, fy - 12 * unit, 114 * unit, 32 * unit, 14 * unit);
      ctx.fill();

      // Left & right chrome wall escutcheons (mixer taps)
      for (const ox of [-42 * unit, 42 * unit]) {
        const eg = ctx.createLinearGradient(fx + ox, fy - 18 * unit, fx + ox, fy + 18 * unit);
        eg.addColorStop(0, '#f8fafc');
        eg.addColorStop(0.28, '#c6cdd4');
        eg.addColorStop(0.55, '#ffffff');
        eg.addColorStop(0.82, '#808890');
        eg.addColorStop(1, '#bcc3ca');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(fx + ox, fy, 16 * unit, 0, Math.PI * 2);
        ctx.fill();
      }

      // Main horizontal chrome mixer bar
      const barG = ctx.createLinearGradient(0, fy - 13 * unit, 0, fy + 13 * unit);
      barG.addColorStop(0, '#eef2f5');
      barG.addColorStop(0.22, '#ffffff');
      barG.addColorStop(0.48, '#a4adb6');
      barG.addColorStop(0.75, '#68717a');
      barG.addColorStop(1, '#cfd5db');
      ctx.fillStyle = barG;
      ctx.beginPath();
      ctx.roundRect(fx - 46 * unit, fy - 12 * unit, 92 * unit, 24 * unit, 11 * unit);
      ctx.fill();

      // Temperature indicator dots (red warm on left, blue cool on right — purely visual!)
      ctx.fillStyle = '#d96459';
      ctx.beginPath();
      ctx.arc(fx - 36 * unit, fy, 3.2 * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5a94c7';
      ctx.beginPath();
      ctx.arc(fx + 36 * unit, fy, 3.2 * unit, 0, Math.PI * 2);
      ctx.fill();

      // Curved downward chrome spout
      const spoutG = ctx.createLinearGradient(fx - 13 * unit, 0, fx + 13 * unit, 0);
      spoutG.addColorStop(0, '#8d969f');
      spoutG.addColorStop(0.32, '#ffffff');
      spoutG.addColorStop(0.65, '#aeb6be');
      spoutG.addColorStop(1, '#6c757e');
      ctx.fillStyle = spoutG;
      ctx.beginPath();
      ctx.roundRect(fx - 11 * unit, fy + 4 * unit, 22 * unit, 34 * unit, [6 * unit, 6 * unit, 8 * unit, 8 * unit]);
      ctx.fill();

      // Aerator nozzle rim
      ctx.fillStyle = '#5d666e';
      ctx.beginPath();
      ctx.ellipse(fx, fy + 38 * unit, 9.5 * unit, 3.6 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      // Interactive chrome water lever on right side
      ctx.save();
      ctx.translate(fx + 42 * unit, fy);
      ctx.rotate(-0.22 - this.faucetLeverAngle * 0.65);
      const levG = ctx.createLinearGradient(0, -6 * unit, 0, 6 * unit);
      levG.addColorStop(0, '#ffffff');
      levG.addColorStop(0.45, '#b6bec6');
      levG.addColorStop(1, '#717a83');
      ctx.fillStyle = levG;
      ctx.beginPath();
      ctx.roundRect(-5 * unit, -5.5 * unit, 36 * unit, 11 * unit, 5.5 * unit);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    drawFaucetStream(ctx, layout) {
      const { faucet, unit } = layout;
      const sx = faucet.spoutX;
      const sy = faucet.y + 39 * unit;
      const ty = faucet.hitY;
      const flow = this.faucetFlow;
      const halfW = (2.6 + flow * 5.2) * unit;

      ctx.save();
      // Translucent shimmering glass-like column of warm water
      const streamG = ctx.createLinearGradient(sx - halfW, sy, sx + halfW, sy);
      streamG.addColorStop(0, 'rgba(215, 240, 248, 0.35)');
      streamG.addColorStop(0.32, 'rgba(255, 255, 255, 0.85)');
      streamG.addColorStop(0.62, 'rgba(210, 238, 246, 0.52)');
      streamG.addColorStop(1, 'rgba(255, 255, 255, 0.28)');

      ctx.fillStyle = streamG;
      ctx.beginPath();
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = lerp(sy, ty, t);
        const wobble = Math.sin(t * 14 - this.time * 18) * (0.8 + flow * 1.1) * unit * t;
        const w = halfW * lerp(1.0, 0.78 + flow * 0.25, t);
        if (i === 0) ctx.moveTo(sx - w + wobble, y);
        else ctx.lineTo(sx - w + wobble, y);
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const y = lerp(sy, ty, t);
        const wobble = Math.sin(t * 14 - this.time * 18 + 1.2) * (0.8 + flow * 1.1) * unit * t;
        const w = halfW * lerp(1.0, 0.78 + flow * 0.25, t);
        ctx.lineTo(sx + w + wobble, y);
      }
      ctx.closePath();
      ctx.fill();

      // Bright falling highlight streak inside water column
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = Math.max(1.2, halfW * 0.35);
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const y = lerp(sy, ty, t);
        const x = sx - halfW * 0.25 + Math.sin(t * 16 - this.time * 22) * 1.0 * unit;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Foamy white impact ring where faucet stream hits the water surface
      const splashR = (8 + flow * 11 + Math.sin(this.time * 16) * 2.2) * unit;
      const foamG = ctx.createRadialGradient(sx, ty, 1, sx, ty, splashR);
      foamG.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      foamG.addColorStop(0.55, 'rgba(255, 255, 255, 0.35)');
      foamG.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = foamG;
      ctx.beginPath();
      ctx.ellipse(sx, ty, splashR * 1.25, splashR * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawShowerheadAndHose(ctx, layout) {
      const { showerHome, unit } = layout;
      const sx = this.shower.x;
      const sy = this.shower.y;

      ctx.save();

      // Wall-mounted chrome showerhead bracket (always on the tiled wall)
      const hx = showerHome.x;
      const hy = showerHome.y + 18 * unit;
      ctx.fillStyle = 'rgba(82, 86, 90, 0.24)';
      ctx.beginPath();
      ctx.arc(hx + 2 * unit, hy + 4 * unit, 13 * unit, 0, Math.PI * 2);
      ctx.fill();
      const bhG = ctx.createLinearGradient(hx - 12 * unit, hy - 12 * unit, hx + 12 * unit, hy + 12 * unit);
      bhG.addColorStop(0, '#ffffff');
      bhG.addColorStop(0.45, '#b6bec6');
      bhG.addColorStop(1, '#747d86');
      ctx.fillStyle = bhG;
      ctx.beginPath();
      ctx.arc(hx, hy, 12 * unit, 0, Math.PI * 2);
      ctx.fill();

      // Wall outlet for hose
      const ox = showerHome.outletX;
      const oy = showerHome.outletY;
      ctx.fillStyle = '#aeb6be';
      ctx.beginPath();
      ctx.arc(ox, oy, 8.5 * unit, 0, Math.PI * 2);
      ctx.fill();

      // Flexible ribbed silver metal shower hose (natural drooping catenary curve)
      const handleBaseX = sx - Math.sin(this.shower.tilt) * 44 * unit;
      const handleBaseY = sy + Math.cos(this.shower.tilt) * 44 * unit;
      const sag = Math.max(55 * unit, 120 * unit - Math.hypot(handleBaseX - ox, handleBaseY - oy) * 0.28);
      const cp1x = lerp(ox, handleBaseX, 0.32);
      const cp1y = Math.max(oy, handleBaseY) + sag;
      const cp2x = lerp(ox, handleBaseX, 0.72);
      const cp2y = Math.max(oy, handleBaseY) + sag * 0.85;

      // Hose shadow
      ctx.strokeStyle = 'rgba(70, 76, 82, 0.22)';
      ctx.lineWidth = 10 * unit;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ox + 3, oy + 4);
      ctx.bezierCurveTo(cp1x + 3, cp1y + 4, cp2x + 3, cp2y + 4, handleBaseX + 3, handleBaseY + 4);
      ctx.stroke();

      // Metallic hose body
      ctx.strokeStyle = '#9aa3ac';
      ctx.lineWidth = 8.5 * unit;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, handleBaseX, handleBaseY);
      ctx.stroke();

      // Bright metallic ribbing highlight along hose
      ctx.strokeStyle = '#e8edf2';
      ctx.lineWidth = 3.2 * unit;
      ctx.setLineDash([4 * unit, 4 * unit]);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, handleBaseX, handleBaseY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Showerhead body & nozzle face
      ctx.translate(sx, sy);
      ctx.rotate(this.shower.tilt);

      // Soft shadow when lifted
      ctx.fillStyle = 'rgba(65, 72, 78, 0.2)';
      ctx.beginPath();
      ctx.roundRect(-8 * unit + 4, -6 * unit + 5, 16 * unit, 52 * unit, 8 * unit);
      ctx.fill();

      // Ergonomic chrome handle
      const hGrad = ctx.createLinearGradient(-9 * unit, 0, 9 * unit, 0);
      hGrad.addColorStop(0, '#8d969e');
      hGrad.addColorStop(0.35, '#ffffff');
      hGrad.addColorStop(0.7, '#b5bdc4');
      hGrad.addColorStop(1, '#6f7881');
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.roundRect(-7.5 * unit, -4 * unit, 15 * unit, 48 * unit, 7 * unit);
      ctx.fill();

      // Rounded chrome & white shower head
      const headG = ctx.createLinearGradient(-14 * unit, -28 * unit, 26 * unit, 4 * unit);
      headG.addColorStop(0, '#ffffff');
      headG.addColorStop(0.45, '#d5dce2');
      headG.addColorStop(1, '#848d96');
      ctx.fillStyle = headG;
      ctx.beginPath();
      ctx.ellipse(9 * unit, -12 * unit, 22 * unit, 15 * unit, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // White spray face with realistic micro-nozzle dots
      ctx.fillStyle = '#f4f6f8';
      ctx.beginPath();
      ctx.ellipse(15 * unit, -7 * unit, 15 * unit, 10 * unit, 0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#9aa4ad';
      for (let r = -1; r <= 1; r++) {
        for (let c = -2; c <= 2; c++) {
          ctx.beginPath();
          ctx.arc((15 + c * 4.2) * unit, (-7 + r * 3.8) * unit, 1.15 * unit, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    drawHinokiBucket(ctx, layout) {
      const { bucketHome, unit } = layout;
      const bx = this.bucket.x;
      const by = this.bucket.y;
      const w = bucketHome.w;
      const h = bucketHome.h;

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(this.bucket.tilt + this.bucket.wobble);

      // Soft cast shadow when sitting on rim
      if (!this.bucket.dragging && Math.abs(this.bucket.tilt) < 0.1) {
        ctx.fillStyle = 'rgba(84, 72, 58, 0.24)';
        ctx.beginPath();
        ctx.ellipse(2 * unit, h * 0.45, w * 0.48, 10 * unit, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pouring glassy ribbon of water when tilted!
      if (this.bucket.tilt < -0.25) {
        const pourStrength = clamp((-this.bucket.tilt - 0.25) / 0.55, 0, 1);
        ctx.save();
        ctx.rotate(-(this.bucket.tilt + this.bucket.wobble)); // world vertical ribbon
        const lipX = -w * 0.44 * Math.cos(this.bucket.tilt);
        const lipY = -h * 0.25 - w * 0.44 * Math.sin(this.bucket.tilt);
        const ribbonG = ctx.createLinearGradient(lipX - 18 * unit, lipY, lipX + 8 * unit, lipY + 120 * unit);
        ribbonG.addColorStop(0, `rgba(242, 252, 255, ${0.78 * pourStrength})`);
        ribbonG.addColorStop(0.5, `rgba(220, 244, 252, ${0.52 * pourStrength})`);
        ribbonG.addColorStop(1, 'rgba(220, 244, 252, 0)');
        ctx.fillStyle = ribbonG;
        ctx.beginPath();
        ctx.moveTo(lipX - 8 * unit, lipY);
        ctx.quadraticCurveTo(lipX - 24 * unit, lipY + 42 * unit, lipX - 26 * unit, lipY + 108 * unit);
        ctx.lineTo(lipX - 8 * unit, lipY + 108 * unit);
        ctx.quadraticCurveTo(lipX - 8 * unit, lipY + 42 * unit, lipX + 6 * unit, lipY + 4 * unit);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Hinoki cypress tapered wooden bucket body
      const topHalf = w * 0.5;
      const botHalf = w * 0.42;
      const woodG = ctx.createLinearGradient(-topHalf, 0, topHalf, 0);
      woodG.addColorStop(0, '#c89b62');
      woodG.addColorStop(0.24, '#e6c18b');
      woodG.addColorStop(0.48, '#f1d3a2');
      woodG.addColorStop(0.76, '#d9ae74');
      woodG.addColorStop(1, '#b5844e');

      ctx.fillStyle = woodG;
      ctx.beginPath();
      ctx.moveTo(-topHalf, -h * 0.38);
      ctx.lineTo(-botHalf, h * 0.4);
      ctx.ellipse(0, h * 0.4, botHalf, 10 * unit, 0, Math.PI, 0, true);
      ctx.lineTo(topHalf, -h * 0.38);
      ctx.closePath();
      ctx.fill();

      // Subtle vertical wooden stave seams
      ctx.strokeStyle = 'rgba(138, 94, 48, 0.32)';
      ctx.lineWidth = 1.1 * unit;
      for (let i = -3; i <= 3; i++) {
        const f = i / 4;
        ctx.beginPath();
        ctx.moveTo(topHalf * f, -h * 0.32);
        ctx.lineTo(botHalf * f, h * 0.44);
        ctx.stroke();
      }

      // Two gleaming copper/brass binding hoops
      for (const hy of [-h * 0.14, h * 0.2]) {
        const half = lerp(topHalf, botHalf, (hy + h * 0.38) / (h * 0.78));
        const hoopG = ctx.createLinearGradient(-half, 0, half, 0);
        hoopG.addColorStop(0, '#965a34');
        hoopG.addColorStop(0.32, '#eab17e');
        hoopG.addColorStop(0.55, '#ffd7ae');
        hoopG.addColorStop(0.85, '#b67445');
        hoopG.addColorStop(1, '#844b28');
        ctx.strokeStyle = hoopG;
        ctx.lineWidth = 5 * unit;
        ctx.beginPath();
        ctx.ellipse(0, hy, half, 9 * unit, 0, 0.08 * Math.PI, 0.92 * Math.PI);
        ctx.stroke();
      }

      // Top rim & interior warm water glinting inside the wooden bucket
      ctx.fillStyle = '#d3a56b';
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.38, topHalf, 12.5 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#c29258';
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.37, topHalf * 0.87, 9.5 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      // Shimmering water inside bucket
      const bwG = ctx.createRadialGradient(-topHalf * 0.2, -h * 0.37, 2, 0, -h * 0.35, topHalf * 0.8);
      bwG.addColorStop(0, 'rgba(240, 252, 255, 0.72)');
      bwG.addColorStop(0.65, 'rgba(176, 222, 232, 0.62)');
      bwG.addColorStop(1, 'rgba(148, 198, 210, 0.45)');
      ctx.fillStyle = bwG;
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.35, topHalf * 0.82, 8 * unit, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    toggleFaucet() {
      this.faucetHigh = !this.faucetHigh;
      return this.faucetHigh;
    }

    triggerShowerBurst() {
      this.shower.autoSprayTimer = 2.6;
    }

    triggerBucketPour() {
      this.bucket.pourTimer = 1.6;
    }

    triggerSoapTap(water, layout) {
      this.soap.wobbleVel = (Math.random() < 0.5 ? -1 : 1) * 4.2;
      const sx = layout.shelf.soapX;
      const sy = layout.shelf.y - 18 * layout.unit;
      for (let i = 0; i < 3; i++) {
        water.addSoapBubble(sx, sy);
      }
    }

    update(dt, layout, water, audio, onWarmWaterAdded) {
      this.time += dt;

      // Smooth faucet flow & lever animation
      const targetFlow = this.faucetHigh ? 1.0 : 0.36;
      this.faucetFlow = lerp(this.faucetFlow, targetFlow, Math.min(1, dt * 6));
      this.faucetLeverAngle = lerp(this.faucetLeverAngle, this.faucetHigh ? 1 : 0, Math.min(1, dt * 8));

      // Continuous faucet stream ripples & gentle outward fluid push
      this.streamRippleAccum += dt * (2.6 + this.faucetFlow * 4.5);
      while (this.streamRippleAccum >= 1) {
        this.streamRippleAccum -= 1;
        const hx = layout.faucet.hitX + (Math.random() - 0.5) * 6;
        const hy = layout.faucet.hitY + (Math.random() - 0.5) * 4;
        water.addRipple(hx, hy, 45 + this.faucetFlow * 45, 0.35 + this.faucetFlow * 0.35);
        water.addRadialImpulse(hx, hy, 18 + this.faucetFlow * 34, 85, layout);
        if (Math.random() < 0.35 + this.faucetFlow * 0.4) {
          water.addBubble(hx + (Math.random() - 0.5) * 14, hy + 8, 1.8 + Math.random() * 2.2);
        }
      }

      // Soap bar spring wobble
      const soapAcc = -55 * this.soap.wobble - 7 * this.soap.wobbleVel;
      this.soap.wobbleVel += soapAcc * dt;
      this.soap.wobble += this.soap.wobbleVel * dt;

      // Showerhead position & spray logic
      if (!this.shower.dragging) {
        const targetX = layout.showerHome.x + (this.shower.autoSprayTimer > 0 ? 48 * layout.unit : 0);
        const targetY = layout.showerHome.y + (this.shower.autoSprayTimer > 0 ? 46 * layout.unit : 0);
        this.shower.x = lerp(this.shower.x, targetX, Math.min(1, dt * 7));
        this.shower.y = lerp(this.shower.y, targetY, Math.min(1, dt * 7));
      }

      if (this.shower.autoSprayTimer > 0) {
        this.shower.autoSprayTimer = Math.max(0, this.shower.autoSprayTimer - dt);
      }

      const isShowerSpraying = this.shower.dragging || this.shower.autoSprayTimer > 0;
      this.shower.spraying = isShowerSpraying;
      const targetTilt = isShowerSpraying ? 0.92 : 0.42;
      this.shower.tilt = lerp(this.shower.tilt, targetTilt, Math.min(1, dt * 9));

      if (isShowerSpraying) {
        const nozzleX = this.shower.x + Math.cos(this.shower.tilt) * 18 * layout.unit;
        const nozzleY = this.shower.y + Math.sin(this.shower.tilt) * 18 * layout.unit;
        this.shower.emitAccum += dt * 78;
        while (this.shower.emitAccum >= 1) {
          this.shower.emitAccum -= 1;
          const spread = (Math.random() - 0.5) * 0.46;
          const angle = this.shower.tilt + 0.55 + spread;
          const speed = 220 + Math.random() * 140;
          const targetY = lerp(
            Math.max(layout.waterTop + 24, nozzleY + 75),
            layout.waterBottom - 26,
            0.22 + Math.random() * 0.58
          );
          water.addFallingDroplet(
            nozzleX + (Math.random() - 0.5) * 14,
            nozzleY + (Math.random() - 0.5) * 8,
            Math.cos(angle) * speed * 0.65,
            Math.abs(Math.sin(angle)) * speed * 0.45 + 60,
            targetY,
            2.1 + Math.random() * 1.1,
            'shower'
          );
        }
        if (onWarmWaterAdded) onWarmWaterAdded(0.072 * dt);
      }

      // Hinoki bucket pour & return animation
      if (!this.bucket.dragging) {
        if (this.bucket.pourTimer > 0) {
          this.bucket.pourTimer = Math.max(0, this.bucket.pourTimer - dt);
          const liftX = layout.bucketHome.x - 36 * layout.unit;
          const liftY = layout.bucketHome.y + 30 * layout.unit;
          this.bucket.x = lerp(this.bucket.x, liftX, Math.min(1, dt * 8));
          this.bucket.y = lerp(this.bucket.y, liftY, Math.min(1, dt * 8));
          const tiltTarget = this.bucket.pourTimer > 0.35 ? -0.78 : 0;
          this.bucket.tilt = lerp(this.bucket.tilt, tiltTarget, Math.min(1, dt * 8));
        } else {
          this.bucket.x = lerp(this.bucket.x, layout.bucketHome.x, Math.min(1, dt * 7));
          this.bucket.y = lerp(this.bucket.y, layout.bucketHome.y, Math.min(1, dt * 7));
          this.bucket.tilt = lerp(this.bucket.tilt, 0, Math.min(1, dt * 8));
        }
      } else {
        // When dragged over the bathtub, tilt naturally to pour!
        const overTub = this.bucket.y > layout.rimTop + 18 * layout.unit;
        this.bucket.tilt = lerp(this.bucket.tilt, overTub ? -0.74 : -0.12, Math.min(1, dt * 9));
      }

      this.bucket.wobble = Math.sin(this.time * 4) * 0.015;

      const isBucketPouring = this.bucket.tilt < -0.35;
      if (isBucketPouring) {
        this.bucket.emitAccum += dt * 42;
        const lipX = this.bucket.x - layout.bucketHome.w * 0.45;
        const lipY = this.bucket.y + 8 * layout.unit;
        while (this.bucket.emitAccum >= 1) {
          this.bucket.emitAccum -= 1;
          const targetY = clamp(
            Math.max(layout.waterTop + 32, lipY + 95 * layout.unit),
            layout.waterTop + 26,
            layout.waterBottom - 26
          );
          water.addFallingDroplet(
            lipX + (Math.random() - 0.5) * 16,
            lipY,
            -35 + (Math.random() - 0.5) * 32,
            120 + Math.random() * 40,
            targetY,
            3.1 + Math.random() * 1.2,
            'bucket'
          );
        }
        if (onWarmWaterAdded) onWarmWaterAdded(0.085 * dt);
      }

      if (audio) {
        audio.setWaterLevels(this.faucetFlow, isShowerSpraying ? 1 : 0, isBucketPouring ? 1 : 0);
      }
    }
  }

  window.computeLayout = computeLayout;
  window.BathroomScene = BathroomScene;
})();
