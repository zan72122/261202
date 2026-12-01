(function () {
  window.SandboxRiver = window.SandboxRiver || {};

  class SandboxProps {
    constructor() {
      this.W = 1194;
      this.H = 834;
      this.framePad = 24;
      this.frameCanvas = document.createElement('canvas');

      this.boats = [];
      this.acorns = [];
      this.pebbles = [];
      this.shells = [];
      this.ripples = [];
      this.faucetDrops = [];

      this.faucet = {
        x: 0.035,
        y: 0.48,
        spoutX: 0.095,
        spoutY: 0.48,
        handleAngle: 0.25,
        targetHandleAngle: 0.25,
        flowVisual: 0.35
      };

      this.reset();
    }

    resize(W, H, framePad) {
      this.W = W;
      this.H = H;
      this.framePad = framePad;
      this._buildWoodenFrame();
    }

    reset() {
      this.ripples = [];
      this.faucetDrops = [];
      this.faucet.handleAngle = 0.25;
      this.faucet.targetHandleAngle = 0.25;
      this.faucet.flowVisual = 0.35;

      // 3 handmade green bamboo leaf-boats (笹舟):
      // 2 already floating in the upper sand reservoir ready to launch through the breach, 1 waiting on the dry sand!
      this.boats = [
        { x: 0.155, y: 0.40, vx: 0, vy: 0, angle: 0.22, spin: 0, bob: 0.4, scale: 1.04, floating: true },
        { x: 0.145, y: 0.56, vx: 0, vy: 0, angle: -0.18, spin: 0, bob: 2.1, scale: 0.96, floating: true },
        { x: 0.52,  y: 0.50, vx: 0, vy: 0, angle: 0.35, spin: 0, bob: 4.0, scale: 1.00, floating: false }
      ];

      // 4 real glossy brown acorns (どんぐり) — buoyant in flowing water!
      this.acorns = [
        { x: 0.175, y: 0.48, vx: 0, vy: 0, angle: 0.4, spin: 0, r: 0.014, floating: true },
        { x: 0.38,  y: 0.43, vx: 0, vy: 0, angle: -0.8, spin: 0, r: 0.013, floating: false },
        { x: 0.62,  y: 0.37, vx: 0, vy: 0, angle: 1.1, spin: 0, r: 0.014, floating: false },
        { x: 0.68,  y: 0.66, vx: 0, vy: 0, angle: -0.3, spin: 0, r: 0.013, floating: false }
      ];

      // 6 smooth river pebbles (丸い小石) resting naturally in the sand
      this.pebbles = [
        { x: 0.35, y: 0.26, rx: 16, ry: 12, angle: 0.3, c1: '#8e887f', c2: '#5f5a53' },
        { x: 0.44, y: 0.72, rx: 14, ry: 10, angle: -0.4, c1: '#757c82', c2: '#4d5359' },
        { x: 0.56, y: 0.23, rx: 18, ry: 13, angle: 0.7, c1: '#a2917d', c2: '#6e5f4e' },
        { x: 0.74, y: 0.32, rx: 15, ry: 11, angle: -0.2, c1: '#7e817c', c2: '#535652' },
        { x: 0.85, y: 0.52, rx: 17, ry: 12, angle: 0.5, c1: '#958777', c2: '#64594c' },
        { x: 0.80, y: 0.76, rx: 14, ry: 11, angle: -0.6, c1: '#6e767c', c2: '#484f54' }
      ];

      // 4 pale ribbed park-sandbox seashells (貝がら)
      this.shells = [
        { x: 0.47, y: 0.34, r: 15, angle: -0.5, tint: '#f2e6d8' },
        { x: 0.65, y: 0.55, r: 16, angle: 0.8,  tint: '#eedcd2' },
        { x: 0.77, y: 0.66, r: 14, angle: -1.1, tint: '#f4ebe0' },
        { x: 0.36, y: 0.63, r: 15, angle: 0.4,  tint: '#ece0d4' }
      ];
    }

    hitTestFaucet(nx, ny) {
      return nx < 0.14 && Math.abs(ny - this.faucet.y) < 0.12;
    }

    addRipple(nx, ny, maxR = 44) {
      this.ripples.push({ x: nx, y: ny, r: 4, maxR, alpha: 0.65 });
      if (this.ripples.length > 28) this.ripples.shift();
    }

    nudgeNear(nx, ny, dvx, dvy, sound) {
      const pushR = 0.058;
      // Nudge boats & acorns gently with finger
      for (const b of this.boats) {
        const d = Math.hypot(b.x - nx, b.y - ny);
        if (d < pushR * 1.25) {
          b.vx += dvx * 0.45 + (b.x - nx) * 0.6;
          b.vy += dvy * 0.45 + (b.y - ny) * 0.6;
          b.spin += (Math.random() - 0.5) * 3;
        }
      }
      for (const a of this.acorns) {
        const d = Math.hypot(a.x - nx, a.y - ny);
        if (d < pushR) {
          a.vx += dvx * 0.55 + (a.x - nx) * 0.8;
          a.vy += dvy * 0.55 + (a.y - ny) * 0.8;
          a.spin += (Math.random() - 0.5) * 4;
          if (sound) sound.playPebbleClick(0.5);
        }
      }
      // Gently roll pebbles & shells slightly out of the way when digging right on them
      for (const p of [...this.pebbles, ...this.shells]) {
        const d = Math.hypot(p.x - nx, p.y - ny);
        if (d < 0.042 && d > 0.0001) {
          p.x = Math.max(0.06, Math.min(0.94, p.x + ((p.x - nx) / d) * 0.008));
          p.y = Math.max(0.08, Math.min(0.92, p.y + ((p.y - ny) / d) * 0.008));
          p.angle += (Math.random() - 0.5) * 0.18;
          if (sound) sound.playPebbleClick(0.65);
        }
      }
    }

    update(dt, time, sim, flowStrength) {
      this.faucet.flowVisual += (flowStrength - this.faucet.flowVisual) * Math.min(1, dt * 6);
      this.faucet.targetHandleAngle = 0.2 + this.faucet.flowVisual * 1.45;
      this.faucet.handleAngle += (this.faucet.targetHandleAngle - this.faucet.handleAngle) * Math.min(1, dt * 7);

      // Animated sparkling water stream drops falling from faucet spout into reservoir
      const dropRate = 18 + this.faucet.flowVisual * 42;
      if (Math.random() < dropRate * dt) {
        this.faucetDrops.push({
          x: this.faucet.spoutX + (Math.random() - 0.5) * 0.006,
          y: this.faucet.spoutY + (Math.random() - 0.5) * 0.008,
          vx: 0.055 + this.faucet.flowVisual * 0.095 + Math.random() * 0.03,
          vy: (Math.random() - 0.5) * (0.03 + this.faucet.flowVisual * 0.045),
          life: 0.22 + Math.random() * 0.14,
          age: 0,
          r: 2.4 + this.faucet.flowVisual * 3.0
        });
      }
      for (let i = this.faucetDrops.length - 1; i >= 0; i--) {
        const d = this.faucetDrops[i];
        d.age += dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.age >= d.life) {
          if (Math.random() < 0.38) this.addRipple(d.x, d.y, 26 + this.faucet.flowVisual * 26);
          this.faucetDrops.splice(i, 1);
        }
      }

      // Update floating ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += dt * 42;
        rp.alpha -= dt * 0.92;
        if (rp.alpha <= 0 || rp.r > rp.maxR) this.ripples.splice(i, 1);
      }

      // Hydrodynamic physics for floating bamboo leaf-boats (笹舟) & buoyant acorns (どんぐり)!
      const updateFloater = (obj, isBoat) => {
        const s = sim.sampleAt(obj.x, obj.y);
        obj.floating = s.water > 0.014;

        if (obj.floating) {
          // Advect smoothly along real shallow-water fluid current!
          const currentScale = isBoat ? 0.36 : 0.42;
          obj.vx += (s.vx * currentScale - obj.vx) * Math.min(1, dt * 4.5);
          obj.vy += (s.vy * currentScale - obj.vy) * Math.min(1, dt * 4.5);

          // Gentle hydrodynamic pull toward deeper channel center so boats sail gracefully down winding rivers!
          const eps = 0.024;
          const wL = sim.sampleAt(obj.x - eps, obj.y).water;
          const wR = sim.sampleAt(obj.x + eps, obj.y).water;
          const wT = sim.sampleAt(obj.x, obj.y - eps).water;
          const wB = sim.sampleAt(obj.x, obj.y + eps).water;
          obj.vx += (wR - wL) * 0.35 * dt;
          obj.vy += (wB - wT) * 0.35 * dt;

          // Align boat bow smoothly toward direction of river current!
          const spd = Math.hypot(obj.vx, obj.vy);
          if (isBoat && spd > 0.015) {
            const targetA = Math.atan2(obj.vy, obj.vx);
            let diff = targetA - obj.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            obj.angle += diff * Math.min(1, dt * 3.8);
          } else {
            obj.angle += obj.spin * dt;
          }
          obj.spin *= Math.pow(0.2, dt);
        } else {
          // Grounded on sand: high dry sand friction
          obj.vx *= Math.pow(0.008, dt);
          obj.vy *= Math.pow(0.008, dt);
          obj.spin *= Math.pow(0.02, dt);
        }

        // Prevent floating into high dry walls
        const nextX = obj.x + obj.vx * dt;
        const nextY = obj.y + obj.vy * dt;
        const nextS = sim.sampleAt(nextX, nextY);
        if (obj.floating && nextS.water < 0.014 && nextS.sand > s.sand + 0.14) {
          obj.vx *= -0.35;
          obj.vy *= -0.35;
        } else {
          obj.x = Math.max(0.06, Math.min(0.94, nextX));
          obj.y = Math.max(0.08, Math.min(0.92, nextY));
        }
      };

      for (const b of this.boats) updateFloater(b, true);
      for (const a of this.acorns) updateFloater(a, false);

      // Soft boat-to-boat separation so leaf-boats bob around each other naturally
      for (let i = 0; i < this.boats.length; i++) {
        for (let j = i + 1; j < this.boats.length; j++) {
          const a = this.boats[i], b = this.boats[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d < 0.055 && d > 0.0001) {
            const push = (0.055 - d) * 0.6;
            a.vx -= (dx / d) * push;
            a.vy -= (dy / d) * push;
            b.vx += (dx / d) * push;
            b.vy += (dy / d) * push;
          }
        }
      }
    }

    _buildWoodenFrame() {
      const W = this.W, H = this.H, pad = this.framePad;
      const rand = window.SandboxRiver.mulberry32(77312);
      this.frameCanvas.width = W;
      this.frameCanvas.height = H;
      const ctx = this.frameCanvas.getContext('2d');
      ctx.clearRect(0, 0, W, H);

      // Soft sunlight shadow cast by wooden sandbox rim onto sand (sun from upper-left!)
      const shTop = ctx.createLinearGradient(0, pad, 0, pad + 24);
      shTop.addColorStop(0, 'rgba(68, 48, 28, 0.36)');
      shTop.addColorStop(1, 'rgba(68, 48, 28, 0)');
      ctx.fillStyle = shTop;
      ctx.fillRect(pad, pad, W - pad * 2, 24);

      const shLeft = ctx.createLinearGradient(pad, 0, pad + 24, 0);
      shLeft.addColorStop(0, 'rgba(68, 48, 28, 0.34)');
      shLeft.addColorStop(1, 'rgba(68, 48, 28, 0)');
      ctx.fillStyle = shLeft;
      ctx.fillRect(pad, pad, 24, H - pad * 2);

      // Sun-weathered natural cedar park sandbox wooden beams
      const drawBeam = (x, y, w, h, horiz) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();

        const g = horiz
          ? ctx.createLinearGradient(0, y, 0, y + h)
          : ctx.createLinearGradient(x, 0, x + w, 0);
        g.addColorStop(0, '#a6825c');
        g.addColorStop(0.35, '#96714c');
        g.addColorStop(0.8, '#7d5c3b');
        g.addColorStop(1, '#63472c');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);

        // Weathered timber grain lines
        ctx.strokeStyle = 'rgba(48, 30, 16, 0.16)';
        ctx.lineWidth = 1.1;
        if (horiz) {
          for (let yy = y + 2; yy < y + h; yy += 3) {
            ctx.beginPath();
            ctx.moveTo(x, yy);
            ctx.lineTo(x + w, yy + (rand() - 0.5) * 3);
            ctx.stroke();
          }
        } else {
          for (let xx = x + 2; xx < x + w; xx += 3) {
            ctx.beginPath();
            ctx.moveTo(xx, y);
            ctx.lineTo(xx + (rand() - 0.5) * 3, y + h);
            ctx.stroke();
          }
        }
        ctx.restore();
      };

      drawBeam(0, 0, W, pad, true);
      drawBeam(0, H - pad, W, pad, true);
      drawBeam(0, pad, pad, H - pad * 2, false);
      drawBeam(W - pad, pad, pad, H - pad * 2, false);

      // Sunlit timber inner highlight on right & bottom edges
      ctx.strokeStyle = 'rgba(255, 240, 212, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad, H - pad + 1); ctx.lineTo(W - pad, H - pad + 1);
      ctx.moveTo(W - pad + 1, pad); ctx.lineTo(W - pad + 1, H - pad);
      ctx.stroke();
    }

    draw(ctx, time) {
      const W = this.W, H = this.H;

      // 1. Concentric sunlit water ripples
      ctx.save();
      for (const rp of this.ripples) {
        ctx.strokeStyle = `rgba(255, 254, 248, ${rp.alpha * 0.72})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rp.x * W, rp.y * H, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 2. Smooth river pebbles
      for (const p of this.pebbles) {
        const x = p.x * W, y = p.y * H;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.angle);
        ctx.fillStyle = 'rgba(54, 40, 24, 0.34)';
        ctx.beginPath();
        ctx.ellipse(4, 4.5, p.rx * 1.04, p.ry * 1.04, 0, 0, Math.PI * 2);
        ctx.fill();

        const g = ctx.createRadialGradient(-p.rx * 0.3, -p.ry * 0.3, 1, 0, 0, p.rx * 1.15);
        g.addColorStop(0, p.c1);
        g.addColorStop(1, p.c2);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 252, 244, 0.28)';
        ctx.beginPath();
        ctx.ellipse(-p.rx * 0.28, -p.ry * 0.28, p.rx * 0.34, p.ry * 0.22, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. Pale ribbed seashells (貝がら)
      for (const sh of this.shells) {
        const x = sh.x * W, y = sh.y * H;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(sh.angle);
        ctx.fillStyle = 'rgba(65, 48, 30, 0.30)';
        ctx.beginPath();
        ctx.arc(3.5, 4, sh.r * 0.92, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.lineTo(3.5, 4 + sh.r * 0.65);
        ctx.closePath();
        ctx.fill();

        const sg = ctx.createRadialGradient(-3, -4, 1, 0, 0, sh.r);
        sg.addColorStop(0, '#fffcf7');
        sg.addColorStop(0.7, sh.tint);
        sg.addColorStop(1, '#c8b29d');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(0, sh.r * 0.62);
        ctx.arc(0, 0, sh.r, -Math.PI * 0.86, -Math.PI * 0.14);
        ctx.closePath();
        ctx.fill();

        // Delicate scallop fan ribs
        ctx.strokeStyle = 'rgba(155, 130, 108, 0.42)';
        ctx.lineWidth = 1;
        for (let k = -3; k <= 3; k++) {
          const a = -Math.PI * 0.5 + k * 0.18;
          ctx.beginPath();
          ctx.moveTo(0, sh.r * 0.52);
          ctx.lineTo(Math.cos(a) * sh.r * 0.94, Math.sin(a) * sh.r * 0.94);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. Glossy real brown acorns (どんぐり)
      for (const a of this.acorns) {
        const x = a.x * W, y = a.y * H;
        const bob = a.floating ? Math.sin(time * 3.8 + a.x * 12) * 1.6 : 0;
        ctx.save();
        ctx.translate(x, y + bob);
        ctx.rotate(a.angle);

        ctx.fillStyle = a.floating ? 'rgba(28, 52, 64, 0.28)' : 'rgba(54, 38, 22, 0.34)';
        ctx.beginPath();
        ctx.ellipse(a.floating ? 6 : 3.5, a.floating ? 6 : 4, 13, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        // Glossy chestnut acorn body
        const ag = ctx.createRadialGradient(-2, -3, 1, 2, 0, 14);
        ag.addColorStop(0, '#b5743c');
        ag.addColorStop(0.55, '#7e481e');
        ag.addColorStop(1, '#4b270e');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.ellipse(2, 0, 11.5, 8.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Specular wood-nut sheen
        ctx.fillStyle = 'rgba(255, 240, 220, 0.52)';
        ctx.beginPath();
        ctx.ellipse(2, -3.5, 5.2, 2.0, -0.1, 0, Math.PI * 2);
        ctx.fill();

        // Textured acorn cap (殻斗)
        ctx.fillStyle = '#5a432d';
        ctx.beginPath();
        ctx.ellipse(-6.5, 0, 5.8, 8.6, 0, Math.PI * 0.45, Math.PI * 1.55);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#3d2c1c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-12, 0); ctx.lineTo(-15.5, -1);
        ctx.stroke();

        ctx.restore();
      }

      // 5. Handmade real green bamboo leaf-boats (笹舟)!
      for (const b of this.boats) {
        const x = b.x * W, y = b.y * H;
        const bob = b.floating ? Math.sin(time * 3.1 + b.bob) * 2.2 : 0;
        const s = b.scale;

        ctx.save();
        ctx.translate(x, y + bob);
        ctx.rotate(b.angle);
        ctx.scale(s, s);

        // Soft riverbed shadow underneath floating leaf-boat (offset deeper when floating!)
        ctx.fillStyle = b.floating ? 'rgba(22, 48, 58, 0.28)' : 'rgba(56, 40, 24, 0.32)';
        ctx.beginPath();
        ctx.ellipse(b.floating ? 8 : 4, b.floating ? 9 : 4.5, 27, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Wake ripple lines when sailing rapidly!
        const spd = Math.hypot(b.vx, b.vy);
        if (b.floating && spd > 0.025) {
          ctx.strokeStyle = `rgba(255, 255, 252, ${Math.min(0.6, spd * 4.5)})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(22, -4); ctx.lineTo(-18, -14);
          ctx.moveTo(22, 4); ctx.lineTo(-18, 14);
          ctx.stroke();
        }

        // Outer folded bamboo leaf hull
        const hullG = ctx.createLinearGradient(0, -11, 0, 11);
        hullG.addColorStop(0, '#5ea142');
        hullG.addColorStop(0.45, '#437e2e');
        hullG.addColorStop(1, '#2f6120');
        ctx.fillStyle = hullG;
        ctx.beginPath();
        ctx.moveTo(29, 0);
        ctx.quadraticCurveTo(10, -12.5, -29, 0);
        ctx.quadraticCurveTo(10, 12.5, 29, 0);
        ctx.closePath();
        ctx.fill();

        // Inner hollow sunlit bamboo leaf canoe interior
        const inG = ctx.createLinearGradient(-20, -6, 20, 6);
        inG.addColorStop(0, '#3a6e27');
        inG.addColorStop(0.5, '#68ad49');
        inG.addColorStop(1, '#4c8834');
        ctx.fillStyle = inG;
        ctx.beginPath();
        ctx.moveTo(21, 0);
        ctx.quadraticCurveTo(5, -7.2, -21, 0);
        ctx.quadraticCurveTo(5, 7.2, 21, 0);
        ctx.closePath();
        ctx.fill();

        // Crisp pale bamboo leaf midrib spine + folded bow/stern notches!
        ctx.strokeStyle = 'rgba(218, 245, 178, 0.72)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-25, 0); ctx.lineTo(25, 0);
        ctx.stroke();

        // Folded green leaf-boat end-tabs
        ctx.strokeStyle = '#2a561c';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(20, -4.5); ctx.lineTo(23, 4.5);
        ctx.moveTo(-20, -4.5); ctx.lineTo(-23, 4.5);
        ctx.stroke();

        ctx.restore();
      }

      // 6. Park wooden sandbox rim
      ctx.drawImage(this.frameCanvas, 0, 0, W, H);

      // 7. Brushed stainless-steel park water faucet & sparkling pouring water stream on left edge!
      this._drawParkFaucet(ctx, time);
    }

    _drawParkFaucet(ctx, time) {
      const W = this.W, H = this.H;
      const fx = this.faucet.x * W;
      const fy = this.faucet.y * H;
      const spoutX = this.faucet.spoutX * W;
      const flow = this.faucet.flowVisual;

      ctx.save();

      // Sparkling pouring water jet & splashes coming out of the chrome spout!
      const streamW = 5 + flow * 14;
      const jetLen = 36 + flow * 54;
      const jetG = ctx.createLinearGradient(spoutX, fy, spoutX + jetLen, fy);
      jetG.addColorStop(0, 'rgba(235, 250, 255, 0.92)');
      jetG.addColorStop(0.55, 'rgba(170, 224, 248, 0.78)');
      jetG.addColorStop(1, 'rgba(235, 250, 255, 0.08)');
      ctx.fillStyle = jetG;
      ctx.beginPath();
      ctx.moveTo(spoutX - 2, fy - streamW * 0.42);
      ctx.quadraticCurveTo(spoutX + jetLen * 0.5, fy - streamW * 0.65, spoutX + jetLen, fy - streamW * 0.9);
      ctx.lineTo(spoutX + jetLen, fy + streamW * 0.9);
      ctx.quadraticCurveTo(spoutX + jetLen * 0.5, fy + streamW * 0.65, spoutX - 2, fy + streamW * 0.42);
      ctx.closePath();
      ctx.fill();

      // Animated whitewater foam ribbons inside the water stream
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 2;
      for (let k = -1; k <= 1; k++) {
        const phase = (time * 9 + k * 2.1) % 1;
        const x0 = spoutX + phase * jetLen * 0.65;
        ctx.beginPath();
        ctx.moveTo(x0, fy + k * streamW * 0.25);
        ctx.lineTo(x0 + 14 + flow * 12, fy + k * streamW * 0.35);
        ctx.stroke();
      }

      // Flying spray droplets
      for (const d of this.faucetDrops) {
        const a = 1 - d.age / d.life;
        ctx.fillStyle = `rgba(242, 252, 255, ${a * 0.85})`;
        ctx.beginPath();
        ctx.arc(d.x * W, d.y * H, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cast shadow of metal faucet pipe
      ctx.fillStyle = 'rgba(42, 32, 22, 0.36)';
      ctx.beginPath();
      ctx.roundRect(fx - 26, fy - 8, spoutX - fx + 34, 26, 10);
      ctx.fill();

      // Brushed stainless-steel cylindrical faucet pipe body
      const pipeG = ctx.createLinearGradient(0, fy - 15, 0, fy + 15);
      pipeG.addColorStop(0, '#eef3f6');
      pipeG.addColorStop(0.32, '#c8d2d9');
      pipeG.addColorStop(0.68, '#87939c');
      pipeG.addColorStop(1, '#5d676f');
      ctx.fillStyle = pipeG;
      ctx.beginPath();
      ctx.roundRect(fx - 34, fy - 13, spoutX - fx + 36, 26, [0, 12, 12, 0]);
      ctx.fill();

      // Chrome nozzle collar
      ctx.fillStyle = '#aeb8c0';
      ctx.fillRect(spoutX - 8, fy - 14.5, 9, 29);
      ctx.fillStyle = '#edf2f5';
      ctx.fillRect(spoutX - 7, fy - 12, 4, 10);

      // Classic Japanese park faucet cross-handle (rotates smoothly as flow increases!)
      const hx = fx + 20;
      ctx.save();
      ctx.translate(hx, fy);
      ctx.rotate(this.faucet.handleAngle);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI * 0.5);
        const hg = ctx.createLinearGradient(0, -5, 0, 5);
        hg.addColorStop(0, '#f4f7f9');
        hg.addColorStop(0.5, '#b6c0c8');
        hg.addColorStop(1, '#717b84');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.roundRect(0, -4.5, 22, 9, 4);
        ctx.fill();
      }
      // Brass/chrome center cap screw
      ctx.fillStyle = '#dde4e8';
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7e8890';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }
  }

  window.SandboxRiver.SandboxProps = SandboxProps;
})();
