// High-craft painterly-realistic Japanese Tree Sparrow (Passer montanus) Retina sprite atlas
// Pre-bakes 6 anatomical poses x 3 natural plumage variants for silky 60fps rendering of 110+ birds
(function () {
  const SPRITE_W = 160;
  const SPRITE_H = 140;
  const FOOT_X = 80;
  const FOOT_Y = 114;

  const VARIANTS = [
    {
      crownHi: '#9d5634',
      crownLo: '#6e381f',
      back: '#9c714b',
      backDark: '#5b3d26',
      bellyHi: '#f4eee2',
      bellyLo: '#cbbca6',
      wingBase: '#8a5f3c',
      wingEdge: '#d7be98',
      tail: '#6c5340'
    },
    {
      crownHi: '#8f4d2e',
      crownLo: '#62311b',
      back: '#8f6948',
      backDark: '#4f3522',
      bellyHi: '#efe8db',
      bellyLo: '#c0b19c',
      wingBase: '#7d583a',
      wingEdge: '#cdb492',
      tail: '#604b3a'
    },
    {
      crownHi: '#a65f3a',
      crownLo: '#774024',
      back: '#a67b54',
      backDark: '#64442b',
      bellyHi: '#f7f1e6',
      bellyLo: '#d2c4af',
      wingBase: '#946844',
      wingEdge: '#dfc8a4',
      tail: '#745b47'
    }
  ];

  // Draw one realistic sparrow facing RIGHT, anchored at (FOOT_X, FOOT_Y)
  function paintSparrowPose(ctx, pose, pal) {
    ctx.save();
    ctx.translate(FOOT_X, FOOT_Y);

    const isFlying = pose === 'fly_up' || pose === 'fly_down';
    const isPeck = pose === 'peck';
    const isHop = pose === 'hop';
    const isPuff = pose === 'puff';

    // 1. Slender realistic sparrow legs & delicate toes (tucked during flight)
    if (!isFlying) {
      const legLen = isHop ? 15 : isPuff ? 11 : 17;
      const drawLeg = (lx, ly, tilt, back) => {
        ctx.save();
        ctx.strokeStyle = back ? '#7d604a' : '#9c785c';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(lx, ly - legLen);
        ctx.lineTo(lx - 4 + tilt, ly - legLen * 0.45);
        ctx.lineTo(lx + tilt, ly);
        ctx.stroke();

        // Delicate sparrow toes (3 front + 1 hind claw)
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(lx + tilt, ly);
        ctx.lineTo(lx + tilt + 10, ly + 1);
        ctx.moveTo(lx + tilt, ly);
        ctx.lineTo(lx + tilt + 7, ly + 3.5);
        ctx.moveTo(lx + tilt, ly);
        ctx.lineTo(lx + tilt - 7, ly + 1.5);
        ctx.stroke();
        ctx.restore();
      };
      drawLeg(-4, -1, isHop ? -3 : 0, true);
      drawLeg(4, 1, isHop ? -1 : 1, false);
    } else {
      // Tucked tiny feet underneath belly in flight
      ctx.strokeStyle = '#8b6a52';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -18);
      ctx.lineTo(-10, -12);
      ctx.moveTo(2, -17);
      ctx.lineTo(-4, -11);
      ctx.stroke();
    }

    // Body pivot & posture transform
    ctx.save();
    if (isPeck) {
      ctx.translate(5, -24);
      ctx.rotate(0.62);
    } else if (isHop) {
      ctx.translate(2, -31);
      ctx.rotate(-0.18);
    } else if (isPuff) {
      ctx.translate(0, -25);
      ctx.rotate(-0.06);
    } else if (isFlying) {
      ctx.translate(0, -34);
      ctx.rotate(-0.12);
    } else {
      // Alert standing idle posture
      ctx.translate(0, -28);
      ctx.rotate(-0.12);
    }

    // 2. Back wing (visible behind body during flight!)
    if (isFlying) {
      ctx.save();
      const up = pose === 'fly_up';
      ctx.translate(2, -6);
      ctx.rotate(up ? -0.95 : 0.45);
      drawOpenWing(ctx, pal, true, up);
      ctx.restore();
    }

    // 3. Forked sparrow tail (fanned wide in flight, perky on ground!)
    ctx.save();
    ctx.translate(-22, 4);
    ctx.rotate(isFlying ? -0.18 : isPeck ? -0.35 : -0.28);
    const tailSpread = isFlying ? 11 : 5;
    ctx.fillStyle = pal.tail;
    ctx.beginPath();
    ctx.moveTo(4, -4);
    ctx.lineTo(-32, -tailSpread);
    ctx.lineTo(-27, 0);
    ctx.lineTo(-32, tailSpread * 0.7);
    ctx.lineTo(4, 5);
    ctx.closePath();
    ctx.fill();
    // Tail feather shafts
    ctx.strokeStyle = 'rgba(42, 30, 20, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(-29, -tailSpread * 0.65);
    ctx.moveTo(0, 1);
    ctx.lineTo(-29, tailSpread * 0.4);
    ctx.stroke();
    ctx.restore();

    // 4. Plump rounded sparrow torso (extra round for "ふくらすずめ" puff!)
    const bodyRx = isPuff ? 29 : 26;
    const bodyRy = isPuff ? 23 : 18.5;
    const bellyG = ctx.createRadialGradient(8, 2, 4, -2, 4, bodyRx * 1.2);
    bellyG.addColorStop(0, pal.bellyHi);
    bellyG.addColorStop(0.65, pal.bellyLo);
    bellyG.addColorStop(1, '#a99982');
    ctx.fillStyle = bellyG;
    ctx.beginPath();
    ctx.ellipse(-1, 2, bodyRx, bodyRy, -0.08, 0, Math.PI * 2);
    ctx.fill();

    // Warm streaked chestnut-brown back mantle
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(-1, 2, bodyRx, bodyRy, -0.08, 0, Math.PI * 2);
    ctx.clip();
    const backG = ctx.createLinearGradient(-22, -18, 12, 8);
    backG.addColorStop(0, pal.back);
    backG.addColorStop(1, pal.wingBase);
    ctx.fillStyle = backG;
    ctx.beginPath();
    ctx.ellipse(-5, -10, bodyRx * 0.96, bodyRy * 0.72, -0.12, 0, Math.PI * 2);
    ctx.fill();

    // Fine realistic dark streaks across back feathers
    ctx.strokeStyle = pal.backDark;
    ctx.lineWidth = 1.6;
    for (let s = 0; s < 5; s++) {
      ctx.beginPath();
      ctx.moveTo(-16 + s * 6, -12 + (s % 2) * 2);
      ctx.lineTo(-24 + s * 6, -5 + (s % 2) * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 5. Folded layered wing (on ground) OR dynamic spread wing (in flight)
    if (!isFlying) {
      ctx.save();
      ctx.translate(-4, -1);
      ctx.rotate(-0.14);

      // Wing silhouette
      const wg = ctx.createLinearGradient(-18, -10, 14, 12);
      wg.addColorStop(0, pal.wingBase);
      wg.addColorStop(0.6, pal.back);
      wg.addColorStop(1, pal.backDark);
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(15, -4);
      ctx.bezierCurveTo(6, -13, -15, -10, -25, 3);
      ctx.bezierCurveTo(-12, 10, 6, 9, 15, -4);
      ctx.closePath();
      ctx.fill();

      // Layered individual wing feathers (coverts + primaries)
      ctx.strokeStyle = pal.backDark;
      ctx.lineWidth = 1.5;
      for (let f = 0; f < 5; f++) {
        ctx.beginPath();
        ctx.moveTo(8 - f * 5.2, -5 + f * 1.1);
        ctx.quadraticCurveTo(-2 - f * 4.5, -1 + f * 1.3, -14 - f * 2.5, 3.5 + f * 0.6);
        ctx.stroke();
      }
      // Pale buff wingbar (real Passer montanus field mark!)
      ctx.strokeStyle = pal.wingEdge;
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(10, -4.5);
      ctx.quadraticCurveTo(2, 0.5, -6, 2.5);
      ctx.stroke();

      // Delicate pale feather edging on folded tertials
      ctx.strokeStyle = 'rgba(242, 226, 198, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(1, -6);
      ctx.lineTo(-12, 1.5);
      ctx.moveTo(-5, -5);
      ctx.lineTo(-18, 2.2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Head & iconic Japanese Tree Sparrow markings!
    const hx = isPuff ? 16 : 19;
    const hy = isPuff ? -11 : -14;
    const hr = isPuff ? 16.5 : 15;

    // White collar & snowy cheek base
    ctx.fillStyle = '#f5efe4';
    ctx.beginPath();
    ctx.ellipse(hx - 1, hy + 2.5, hr * 0.96, hr * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich rufous-chestnut cap/crown & nape
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(hx - 1, hy + 2, hr * 0.98, hr * 0.9, 0, 0, Math.PI * 2);
    ctx.clip();
    const capG = ctx.createLinearGradient(hx - 14, hy - 14, hx + 12, hy + 2);
    capG.addColorStop(0, pal.crownHi);
    capG.addColorStop(1, pal.crownLo);
    ctx.fillStyle = capG;
    ctx.beginPath();
    ctx.ellipse(hx - 3, hy - 6.5, hr * 1.15, hr * 0.72, -0.06, 0, Math.PI * 2);
    ctx.fill();

    // Tiny black throat bib right under beak!
    ctx.fillStyle = '#2a2420';
    ctx.beginPath();
    ctx.ellipse(hx + 9, hy + 10, 6.2, 5.2, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // ICONIC black cheek spot (ほっぺの黒い斑点 — signature of Japanese sparrows!)
    ctx.fillStyle = '#2d2622';
    ctx.beginPath();
    ctx.ellipse(hx - 2.5, hy + 5.2, 4.1, 3.2, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Short sturdy conical seed-eating sparrow beak
    ctx.fillStyle = '#3d342d';
    ctx.beginPath();
    ctx.moveTo(hx + 12, hy - 1.5);
    ctx.lineTo(hx + 23.5, hy + 2.5);
    ctx.lineTo(hx + 12, hy + 5.2);
    ctx.closePath();
    ctx.fill();
    // Subtle sunlit upper culmen ridge on beak
    ctx.strokeStyle = 'rgba(210, 195, 178, 0.48)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(hx + 12.5, hy - 0.8);
    ctx.lineTo(hx + 22, hy + 2.2);
    ctx.stroke();

    // Expressive glossy dark bird eye with tiny bright sky catchlight!
    ctx.fillStyle = '#181412';
    ctx.beginPath();
    ctx.arc(hx + 5.6, hy - 0.8, 3.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(hx + 6.5, hy - 1.7, 1.05, 0, Math.PI * 2);
    ctx.fill();

    // 7. Foreground spread flapping wing (in flight!)
    if (isFlying) {
      ctx.save();
      const up = pose === 'fly_up';
      ctx.translate(-2, -3);
      ctx.rotate(up ? -0.68 : 0.72);
      drawOpenWing(ctx, pal, false, up);
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  function drawOpenWing(ctx, pal, isBack, isUp) {
    ctx.save();
    if (isBack) ctx.scale(0.88, 0.88);
    const dir = isUp ? -1 : 1;

    // Dramatic wide fanned sparrow wing in flight (58px span with spread primary feathers!)
    const wg = ctx.createLinearGradient(8, 0, -52, dir * 48);
    wg.addColorStop(0, isBack ? pal.backDark : pal.wingBase);
    wg.addColorStop(0.5, pal.back);
    wg.addColorStop(1, pal.backDark);
    ctx.fillStyle = wg;

    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.bezierCurveTo(6, dir * 32, -18, dir * 56, -54, dir * 34);
    ctx.quadraticCurveTo(-42, dir * 12, -18, -3);
    ctx.closePath();
    ctx.fill();

    // Pale buff wingbar across outstretched wing
    ctx.strokeStyle = pal.wingEdge;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, dir * 10);
    ctx.quadraticCurveTo(-14, dir * 20, -34, dir * 16);
    ctx.stroke();

    // Spread individual primary flight feathers catching the afternoon sunlight
    ctx.strokeStyle = 'rgba(244, 228, 200, 0.72)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      ctx.beginPath();
      ctx.moveTo(4 - t * 18, dir * 7);
      ctx.lineTo(-16 - t * 35, dir * (44 - t * 12));
      ctx.stroke();
    }
    ctx.restore();
  }

  class SparrowAtlas {
    constructor() {
      this.poses = ['idle', 'hop', 'peck', 'puff', 'fly_up', 'fly_down'];
      this.variants = [];
      this.spriteW = SPRITE_W;
      this.spriteH = SPRITE_H;
      this.footX = FOOT_X;
      this.footY = FOOT_Y;

      for (let v = 0; v < VARIANTS.length; v++) {
        const set = {};
        for (let p = 0; p < this.poses.length; p++) {
          const pose = this.poses[p];
          const c = document.createElement('canvas');
          c.width = SPRITE_W;
          c.height = SPRITE_H;
          const ctx = c.getContext('2d');
          paintSparrowPose(ctx, pose, VARIANTS[v]);
          set[pose] = c;
        }
        this.variants.push(set);
      }
    }

    draw(ctx, variantIdx, pose, x, y, z, scale, facing, tilt = 0) {
      const img = this.variants[variantIdx % this.variants.length][pose];
      ctx.save();
      ctx.translate(x, y - z);
      ctx.scale(facing * scale, scale);
      if (tilt !== 0) ctx.rotate(tilt);
      ctx.drawImage(img, -FOOT_X, -FOOT_Y, SPRITE_W, SPRITE_H);
      ctx.restore();
    }
  }

  window.SparrowAtlas = SparrowAtlas;
})();
