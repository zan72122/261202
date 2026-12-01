(function () {
  'use strict';

  const { Textures } = window.EngawaGame;

  class EngawaScene {
    constructor() {
      this.W = 1366;
      this.H = 960;

      // Pre-rendered static textures for silky 60fps performance on iPad
      this.woodCanvas = Textures.buildEngawaWoodTexture(1500, 440);
      this.woolCanvas = Textures.buildWoolBlanketTexture(420, 260);
      this.shojiCanvas = Textures.buildShojiTexture(420, 560);

      // Fixed geometric anchors in design space (1366 x 960)
      this.floorTopY = 548;
      this.woolRect = { x: 215, y: 655, w: 350, h: 205 };
      this.basketPos = { x: 138, y: 585 };
      this.catPos = { x: 1005, y: 695 };
      this.waterBowlPos = { x: 1245, y: 562, r: 52 };
      this.sweaterAnchor = { x: 548, y: 122 };

      // Ambient garden maple branches, bushes, garden moss & fallen leaves, dust motes
      this.branches = this._buildMapleBranches();
      this.gardenFoliage = this._buildGardenFoliage();
      this.gardenGroundDetails = this._buildGardenGroundDetails();
      this.dustMotes = this._buildDustMotes();
    }

    _buildMapleBranches() {
      const rand = Textures.mulberry32(31415);
      const clusters = [];
      const centers = [
        { x: 1290, y: 170, count: 16, r: 95 },
        { x: 1125, y: 155, count: 14, r: 85 },
        { x: 960, y: 175, count: 10, r: 70 },
        { x: 1235, y: 275, count: 12, r: 80 },
        { x: 845, y: 145, count: 7, r: 55 }
      ];
      const palette = [
        ['#c93c28', '#8f1f14'],
        ['#d95526', '#9e2e16'],
        ['#e07a2c', '#b4491b'],
        ['#e6a235', '#bd6c1d'],
        ['#b83024', '#7a1912']
      ];
      centers.forEach((c, ci) => {
        for (let i = 0; i < c.count; i++) {
          const ang = rand() * Math.PI * 2;
          const dist = Math.sqrt(rand()) * c.r;
          const pal = palette[Math.floor(rand() * palette.length)];
          clusters.push({
            x: c.x + Math.cos(ang) * dist,
            y: c.y + Math.sin(ang) * dist * 0.72,
            size: 16 + rand() * 14,
            rot: (rand() - 0.5) * 2.2,
            c1: pal[0],
            c2: pal[1],
            phase: rand() * Math.PI * 2 + ci
          });
        }
      });
      return clusters;
    }

    _buildGardenFoliage() {
      const rand = Textures.mulberry32(55123);
      const puffs = [];
      const bushColors = ['#5c7042', '#6a7f4b', '#7b8c52', '#8a9150', '#4f6239', '#998948'];
      const bands = [
        { x: 460, y: 360, spreadX: 90, spreadY: 36, count: 14 },
        { x: 640, y: 348, spreadX: 110, spreadY: 42, count: 18 },
        { x: 845, y: 356, spreadX: 120, spreadY: 38, count: 16 },
        { x: 1050, y: 344, spreadX: 125, spreadY: 46, count: 20 },
        { x: 1265, y: 350, spreadX: 115, spreadY: 44, count: 18 }
      ];
      bands.forEach((b) => {
        for (let i = 0; i < b.count; i++) {
          const ox = (rand() - 0.5) * b.spreadX * 2;
          const oy = (rand() - 0.5) * b.spreadY * 1.4;
          puffs.push({
            x: b.x + ox,
            y: b.y + oy,
            rx: 26 + rand() * 34,
            ry: 20 + rand() * 26,
            color: bushColors[Math.floor(rand() * bushColors.length)],
            sunlit: oy < -6 && rand() > 0.45
          });
        }
      });
      return puffs;
    }

    _buildGardenGroundDetails() {
      const rand = Textures.mulberry32(66341);
      const tufts = [];
      for (let i = 0; i < 48; i++) {
        tufts.push({
          x: 430 + rand() * 910,
          y: 472 + rand() * 68,
          h: 8 + rand() * 14,
          lean: (rand() - 0.5) * 6,
          color: rand() > 0.35 ? 'rgba(98, 118, 62, 0.72)' : 'rgba(136, 132, 68, 0.65)'
        });
      }
      const fallen = [];
      const fColors = ['#b83d25', '#cc622a', '#d68d34', '#9e321e'];
      for (let i = 0; i < 24; i++) {
        fallen.push({
          x: 450 + rand() * 880,
          y: 478 + rand() * 58,
          rx: 5 + rand() * 6,
          ry: 2.5 + rand() * 3,
          rot: rand() * Math.PI,
          color: fColors[Math.floor(rand() * fColors.length)]
        });
      }
      return { tufts, fallen };
    }

    _buildDustMotes() {
      const rand = Textures.mulberry32(8822);
      const motes = [];
      for (let i = 0; i < 42; i++) {
        motes.push({
          x: 240 + rand() * 1020,
          y: 120 + rand() * 680,
          r: 1.2 + rand() * 2.4,
          phase: rand() * Math.PI * 2,
          speed: 0.25 + rand() * 0.45
        });
      }
      return motes;
    }

    // Layer 1: Sky, sunlit garden, maple tree, sweater, shoji, engawa wood floor, stepping stone
    drawBackdropAndFloor(ctx, state, t) {
      const W = this.W;
      const wind = state.windStrength;

      // 1. Crisp sunlit late-autumn afternoon sky
      const sky = ctx.createLinearGradient(400, 0, W, 550);
      sky.addColorStop(0, '#96c5dc');
      sky.addColorStop(0.38, '#cde0df');
      sky.addColorStop(0.75, '#f2e4c7');
      sky.addColorStop(1, '#f7dfb2');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, this.floorTopY + 15);

      // Soft warm afternoon sun glow in upper-right garden sky
      const sunGlow = ctx.createRadialGradient(1180, 110, 20, 1180, 110, 480);
      sunGlow.addColorStop(0, 'rgba(255, 248, 220, 0.82)');
      sunGlow.addColorStop(0.45, 'rgba(255, 232, 178, 0.32)');
      sunGlow.addColorStop(1, 'rgba(255, 220, 160, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(420, 0, W - 420, 560);

      // 2. Lush organic garden shrubs behind wooden fence
      for (let i = 0; i < this.gardenFoliage.length; i++) {
        const p = this.gardenFoliage[i];
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        if (p.sunlit) {
          ctx.fillStyle = 'rgba(232, 224, 152, 0.26)';
          ctx.beginPath();
          ctx.ellipse(p.x + 4, p.y - p.ry * 0.35, p.rx * 0.68, p.ry * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Aged Japanese cedar garden fence (板塀) with warm weathered planks
      const fenceTop = 374;
      const fenceGrad = ctx.createLinearGradient(0, fenceTop, 0, fenceTop + 106);
      fenceGrad.addColorStop(0, '#8d7358');
      fenceGrad.addColorStop(0.7, '#7d634a');
      fenceGrad.addColorStop(1, '#614b37');
      ctx.fillStyle = fenceGrad;
      ctx.fillRect(410, fenceTop, W - 410, 108);

      ctx.strokeStyle = 'rgba(54, 36, 22, 0.28)';
      ctx.lineWidth = 2;
      for (let x = 420; x < W; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x, fenceTop);
        ctx.lineTo(x, fenceTop + 108);
        ctx.stroke();
      }
      // Horizontal crossbars & top cap
      ctx.fillStyle = '#6c543e';
      ctx.fillRect(410, fenceTop - 6, W - 410, 9);
      ctx.fillStyle = 'rgba(255, 232, 195, 0.14)';
      ctx.fillRect(410, fenceTop - 6, W - 410, 2);
      ctx.fillStyle = 'rgba(65, 45, 28, 0.35)';
      ctx.fillRect(410, fenceTop + 26, W - 410, 7);

      // 4. Natural autumn garden soil, soft moss, grass blades & fallen leaves
      const ground = ctx.createLinearGradient(0, 470, 0, this.floorTopY + 10);
      ground.addColorStop(0, '#8a8156');
      ground.addColorStop(0.5, '#76774a');
      ground.addColorStop(1, '#585337');
      ctx.fillStyle = ground;
      ctx.fillRect(410, 470, W - 410, this.floorTopY - 462);

      // Soft dappled sunlit lawn glow
      const lawnSun = ctx.createRadialGradient(960, 505, 30, 920, 505, 420);
      lawnSun.addColorStop(0, 'rgba(182, 186, 102, 0.36)');
      lawnSun.addColorStop(1, 'rgba(182, 186, 102, 0)');
      ctx.fillStyle = lawnSun;
      ctx.fillRect(420, 470, W - 420, 82);

      // Fallen maple leaves in garden
      for (let i = 0; i < this.gardenGroundDetails.fallen.length; i++) {
        const fl = this.gardenGroundDetails.fallen[i];
        ctx.save();
        ctx.translate(fl.x, fl.y);
        ctx.rotate(fl.rot);
        ctx.fillStyle = fl.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, fl.rx, fl.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Subtle grass tufts swaying lightly
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < this.gardenGroundDetails.tufts.length; i++) {
        const tf = this.gardenGroundDetails.tufts[i];
        const sw = Math.sin(t * 2 + tf.x * 0.05) * (1.5 + wind * 4);
        ctx.strokeStyle = tf.color;
        ctx.beginPath();
        ctx.moveTo(tf.x, tf.y);
        ctx.quadraticCurveTo(tf.x + tf.lean * 0.5, tf.y - tf.h * 0.5, tf.x + tf.lean + sw, tf.y - tf.h);
        ctx.stroke();
      }

      // 5. Overhanging Japanese maple branches (gentle autumn wind sway)
      this._drawGardenMapleTree(ctx, t, wind);

      // 6. Bamboo laundry pole (物干し竿) & swaying knitted wool sweater
      this._drawLaundryPoleAndSweater(ctx, state, t);

      // 7. Shoji sliding doors & cedar pillar on the left (自宅の縁側)
      this._drawHouseArchitecture(ctx);

      // 8. Wooden engawa veranda floor (自宅の縁側)
      this._drawEngawaFloor(ctx, state);

      // 9. Natural granite garden stepping stone (沓脱石) & stoneware water bowl (水鉢)
      this._drawSteppingStoneAndWaterBowl(ctx, state, t);
    }

    // Layer 3: Grounded tactile props on the engawa (drawn AFTER high-altitude floor shadows so shadows never stamp over the cat!)
    drawEngawaProps(ctx, state, t) {
      this._drawWoolBlanket(ctx, state, t);
      this._drawBambooBasket(ctx, state, t);
      this._drawFluffyCat(ctx, state, t);
    }

    _drawGardenMapleTree(ctx, t, wind) {
      const sway = Math.sin(t * 1.4) * (4 + wind * 14) + wind * 16;

      ctx.save();
      ctx.strokeStyle = '#4e3828';
      ctx.lineCap = 'round';

      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(1380, 130);
      ctx.quadraticCurveTo(1210, 155 + sway * 0.25, 1020 + sway * 0.3, 175 + sway * 0.35);
      ctx.stroke();

      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(1230, 150);
      ctx.quadraticCurveTo(1140, 220 + sway * 0.3, 1070 + sway * 0.45, 255 + sway * 0.4);
      ctx.stroke();

      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(1060, 170);
      ctx.quadraticCurveTo(950, 150 + sway * 0.35, 835 + sway * 0.5, 155 + sway * 0.45);
      ctx.stroke();

      for (let i = 0; i < this.branches.length; i++) {
        const lf = this.branches[i];
        const lx = lf.x + Math.sin(t * 2.1 + lf.phase) * (2.5 + wind * 8) + sway * 0.35;
        const ly = lf.y + Math.cos(t * 1.8 + lf.phase) * (1.8 + wind * 4) + sway * 0.2;
        const rot = lf.rot + Math.sin(t * 2.5 + lf.phase) * (0.08 + wind * 0.22);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        Textures.drawMapleLeaf(ctx, lf.size, lf.c1, lf.c2, 'rgba(95, 32, 12, 0.35)');
        ctx.restore();
      }
      ctx.restore();
    }

    _drawLaundryPoleAndSweater(ctx, state, t) {
      const wind = state.windStrength;
      const charge = state.charge;

      const poleY = 122;
      const poleGrad = ctx.createLinearGradient(0, poleY - 6, 0, poleY + 6);
      poleGrad.addColorStop(0, '#c6b078');
      poleGrad.addColorStop(0.5, '#a89056');
      poleGrad.addColorStop(1, '#786438');
      ctx.fillStyle = poleGrad;
      ctx.fillRect(390, poleY - 5, 980, 10);

      ctx.fillStyle = '#6c5830';
      for (let bx = 460; bx < 1340; bx += 155) {
        ctx.fillRect(bx, poleY - 6, 4, 12);
      }

      const ax = this.sweaterAnchor.x;
      const ay = poleY;
      const swayAng =
        Math.sin(t * 1.9) * (0.045 + wind * 0.14) +
        wind * 0.1 +
        (state.sweaterImpulse || 0);

      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(swayAng);

      // Wooden hanger
      ctx.strokeStyle = '#6e4e32';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, -1, 8, Math.PI, Math.PI * 2.1);
      ctx.stroke();

      ctx.strokeStyle = '#9c6e44';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-58, 32);
      ctx.lineTo(0, 14);
      ctx.lineTo(58, 32);
      ctx.stroke();

      // Sunlit knitted wool sweater shading
      const swGrad = ctx.createLinearGradient(-60, 20, 68, 180);
      swGrad.addColorStop(0, '#dfd0b8');
      swGrad.addColorStop(0.55, '#f2e5d0');
      swGrad.addColorStop(1, '#fbf2e2');
      ctx.fillStyle = swGrad;
      ctx.strokeStyle = '#c4ae8c';
      ctx.lineWidth = 2;

      // Left sleeve
      ctx.beginPath();
      ctx.moveTo(-56, 30);
      ctx.quadraticCurveTo(-84, 92, -74, 162);
      ctx.lineTo(-48, 162);
      ctx.quadraticCurveTo(-48, 108, -42, 68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right sleeve
      ctx.beginPath();
      ctx.moveTo(56, 30);
      ctx.quadraticCurveTo(84, 92, 74, 162);
      ctx.lineTo(48, 162);
      ctx.quadraticCurveTo(48, 108, 42, 68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sweater torso
      ctx.beginPath();
      ctx.moveTo(-54, 30);
      ctx.quadraticCurveTo(0, 18, 54, 30);
      ctx.lineTo(50, 178);
      ctx.quadraticCurveTo(0, 185, -50, 178);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Ribbed collar & bottom hem cuff
      ctx.fillStyle = '#e5d4ba';
      ctx.beginPath();
      ctx.ellipse(0, 27, 22, 8, 0, 0, Math.PI);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(182, 158, 126, 0.24)';
      ctx.fillRect(-50, 162, 100, 16);

      // Vertical cable-knit ribs
      ctx.strokeStyle = 'rgba(170, 146, 114, 0.42)';
      ctx.lineWidth = 2;
      for (let rx = -34; rx <= 34; rx += 17) {
        ctx.beginPath();
        ctx.moveTo(rx, 36);
        ctx.lineTo(rx * 0.94, 174);
        ctx.stroke();
      }

      // Fuzzy wool hairs lifting on sweater edges when charged
      if (charge > 0.22 || state.transformed) {
        const fuzz = state.transformed ? 1.0 : (charge - 0.22) / 0.78;
        ctx.strokeStyle = `rgba(255, 250, 238, ${0.38 + fuzz * 0.45})`;
        ctx.lineWidth = 1.25;
        for (let fy = 42; fy <= 170; fy += 12) {
          const flen = 5 + fuzz * 13;
          ctx.beginPath();
          ctx.moveTo(-50, fy);
          ctx.lineTo(-50 - flen, fy - flen * 0.35);
          ctx.moveTo(50, fy);
          ctx.lineTo(50 + flen, fy - flen * 0.35);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    _drawHouseArchitecture(ctx) {
      ctx.drawImage(this.shojiCanvas, -12, 86, 412, 470);
      ctx.fillStyle = 'rgba(120, 88, 56, 0.22)';
      ctx.fillRect(398, 86, 8, 470);

      // Cedar pillar (柱)
      const pillarX = 398;
      const pGrad = ctx.createLinearGradient(pillarX, 0, pillarX + 38, 0);
      pGrad.addColorStop(0, '#7c522c');
      pGrad.addColorStop(0.35, '#a67446');
      pGrad.addColorStop(0.78, '#8d5f35');
      pGrad.addColorStop(1, '#5e3c1e');
      ctx.fillStyle = pGrad;
      ctx.fillRect(pillarX, 0, 36, this.floorTopY + 12);

      // Overhead eaves & lintel beam (鴨居 / 軒)
      const beamGrad = ctx.createLinearGradient(0, 0, 0, 96);
      beamGrad.addColorStop(0, '#4a311c');
      beamGrad.addColorStop(0.65, '#6d4a2a');
      beamGrad.addColorStop(0.85, '#8a6039');
      beamGrad.addColorStop(1, '#593b20');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 0, this.W, 92);

      ctx.fillStyle = 'rgba(30, 18, 8, 0.32)';
      ctx.fillRect(0, 92, this.W, 12);

      // Wooden sliding door track (敷居)
      ctx.fillStyle = '#8b5e36';
      ctx.fillRect(0, this.floorTopY - 10, 434, 14);
      ctx.fillStyle = '#5a3a1e';
      ctx.fillRect(0, this.floorTopY - 6, 410, 3);
    }

    _drawEngawaFloor(ctx) {
      const topY = this.floorTopY;
      const floorH = this.H - topY;

      ctx.fillStyle = '#3f2814';
      ctx.fillRect(430, topY - 4, this.W - 430, 12);

      ctx.drawImage(this.woodCanvas, 0, topY, this.W, floorH);

      const leftShade = ctx.createLinearGradient(0, topY, 260, topY);
      leftShade.addColorStop(0, 'rgba(42, 24, 10, 0.34)');
      leftShade.addColorStop(1, 'rgba(42, 24, 10, 0)');
      ctx.fillStyle = leftShade;
      ctx.fillRect(0, topY, 260, floorH);

      // Crisp warm golden afternoon sunlight patches cast onto the floorboards
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const sunPatch = ctx.createLinearGradient(520, topY, 1180, this.H);
      sunPatch.addColorStop(0, 'rgba(255, 224, 152, 0.28)');
      sunPatch.addColorStop(0.55, 'rgba(255, 212, 134, 0.22)');
      sunPatch.addColorStop(1, 'rgba(255, 198, 118, 0.08)');
      ctx.fillStyle = sunPatch;
      ctx.beginPath();
      ctx.moveTo(435, topY);
      ctx.lineTo(1366, topY);
      ctx.lineTo(1366, this.H);
      ctx.lineTo(180, this.H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(255, 232, 186, 0.26)';
      ctx.fillRect(430, topY, this.W - 430, 3);
    }

    _drawSteppingStoneAndWaterBowl(ctx, state, t) {
      const wb = this.waterBowlPos;

      ctx.save();
      // Soft grounded shadow under organic granite stone
      ctx.fillStyle = 'rgba(45, 30, 16, 0.32)';
      ctx.beginPath();
      ctx.ellipse(wb.x + 8, wb.y + 34, 96, 30, -0.04, 0, Math.PI * 2);
      ctx.fill();

      // Natural irregular granite stepping stone (沓脱石)
      const stoneGrad = ctx.createLinearGradient(wb.x - 88, wb.y - 12, wb.x + 88, wb.y + 40);
      stoneGrad.addColorStop(0, '#a8a296');
      stoneGrad.addColorStop(0.5, '#8c867a');
      stoneGrad.addColorStop(1, '#686258');
      ctx.fillStyle = stoneGrad;
      ctx.beginPath();
      ctx.moveTo(wb.x - 92, wb.y + 18);
      ctx.bezierCurveTo(wb.x - 90, wb.y - 10, wb.x - 24, wb.y - 16, wb.x + 36, wb.y - 11);
      ctx.bezierCurveTo(wb.x + 88, wb.y - 6, wb.x + 100, wb.y + 14, wb.x + 84, wb.y + 32);
      ctx.bezierCurveTo(wb.x + 52, wb.y + 46, wb.x - 42, wb.y + 46, wb.x - 82, wb.y + 34);
      ctx.closePath();
      ctx.fill();

      // Subtle stone grain speckles & moss hint
      ctx.fillStyle = 'rgba(255, 248, 236, 0.24)';
      ctx.beginPath();
      ctx.ellipse(wb.x - 46, wb.y + 12, 16, 6, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(104, 124, 64, 0.38)';
      ctx.beginPath();
      ctx.ellipse(wb.x + 62, wb.y + 24, 14, 5, 0.25, 0, Math.PI * 2);
      ctx.fill();

      // Stoneware ceramic water bowl (水鉢)
      const bowlGrad = ctx.createLinearGradient(wb.x - 42, wb.y - 20, wb.x + 42, wb.y + 22);
      bowlGrad.addColorStop(0, '#62564b');
      bowlGrad.addColorStop(0.5, '#4b4138');
      bowlGrad.addColorStop(1, '#362e28');
      ctx.fillStyle = bowlGrad;
      ctx.beginPath();
      ctx.ellipse(wb.x, wb.y + 8, 44, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(wb.x, wb.y - 4, 44, 15, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#736558';
      ctx.fill();

      // Shimmering clear water surface
      const waterGrad = ctx.createRadialGradient(wb.x - 8, wb.y - 6, 3, wb.x, wb.y - 4, 38);
      waterGrad.addColorStop(0, '#c6e4ee');
      waterGrad.addColorStop(0.6, '#7cb0c4');
      waterGrad.addColorStop(1, '#4b798c');
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.ellipse(wb.x, wb.y - 4, 37, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const rip = (t * 0.9) % 1;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 * (1 - rip)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(wb.x, wb.y - 4, 10 + rip * 22, 3 + rip * 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 252, 240, 0.65)';
      ctx.beginPath();
      ctx.ellipse(wb.x - 13, wb.y - 7, 7, 2.2, -0.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _drawWoolBlanket(ctx, state, t) {
      const r = this.woolRect;
      const lift = state.transformed ? 1.0 : Math.min(1, state.charge * 1.15);

      ctx.save();
      ctx.fillStyle = 'rgba(54, 31, 14, 0.34)';
      ctx.beginPath();
      ctx.roundRect(r.x - 4, r.y + 10, r.w + 14, r.h + 4, 24);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 22);
      ctx.clip();
      ctx.drawImage(this.woolCanvas, r.x, r.y, r.w, r.h);

      const foldGrad = ctx.createLinearGradient(r.x, r.y + r.h * 0.4, r.x, r.y + r.h * 0.6);
      foldGrad.addColorStop(0, 'rgba(90, 56, 30, 0)');
      foldGrad.addColorStop(0.5, 'rgba(90, 56, 30, 0.14)');
      foldGrad.addColorStop(1, 'rgba(255, 248, 232, 0.16)');
      ctx.fillStyle = foldGrad;
      ctx.fillRect(r.x, r.y + r.h * 0.35, r.w, r.h * 0.3);
      ctx.restore();

      ctx.strokeStyle = 'rgba(255, 246, 230, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 22);
      ctx.stroke();

      // 22 realistic wool fringe tassels along right edge — visibly lift upward with static!
      const tasselCount = 22;
      for (let i = 0; i < tasselCount; i++) {
        const ty = r.y + 16 + (i / (tasselCount - 1)) * (r.h - 32);
        const tx = r.x + r.w - 1;
        const len = 24 + (i % 3) * 4;
        const baseAngle = 0.14 + Math.sin(i * 1.7) * 0.12;
        const staticLiftAngle = -lift * (1.28 + Math.sin(t * 4.2 + i * 0.8) * 0.14);
        const ang = baseAngle + staticLiftAngle;
        const ex = tx + Math.cos(ang) * len;
        const ey = ty + Math.sin(ang) * len;
        const cx = tx + Math.cos(ang * 0.6) * len * 0.52;
        const cy = ty + Math.sin(ang * 0.6) * len * 0.52 - lift * 6;

        ctx.strokeStyle = i % 4 === 0 ? '#c47458' : '#e6d6bc';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(cx, cy, ex, ey);
        ctx.stroke();
      }

      if (lift > 0.18) {
        ctx.strokeStyle = `rgba(255, 248, 234, ${0.22 + lift * 0.52})`;
        ctx.lineWidth = 1.25;
        for (let fx = r.x + 22; fx < r.x + r.w - 18; fx += 14) {
          const h = 4 + lift * 16 + Math.sin(t * 5 + fx) * 2.5;
          ctx.beginPath();
          ctx.moveTo(fx, r.y + 2);
          ctx.quadraticCurveTo(fx + Math.sin(t * 3 + fx) * 3, r.y - h * 0.5, fx + Math.cos(t * 4 + fx) * 4, r.y - h);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    _drawBambooBasket(ctx, state, t) {
      const bx = this.basketPos.x;
      const by = this.basketPos.y;
      const lift = state.transformed ? 1.0 : Math.min(1, state.charge * 1.1);

      ctx.save();
      ctx.fillStyle = 'rgba(48, 28, 12, 0.34)';
      ctx.beginPath();
      ctx.ellipse(bx + 6, by + 32, 82, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      const bGrad = ctx.createRadialGradient(bx - 16, by - 6, 8, bx, by + 8, 84);
      bGrad.addColorStop(0, '#dfc189');
      bGrad.addColorStop(0.65, '#c49d5d');
      bGrad.addColorStop(1, '#98723a');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.ellipse(bx, by + 10, 78, 28, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(bx, by + 10, 74, 24, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(116, 78, 34, 0.36)';
      ctx.lineWidth = 1.6;
      for (let i = -80; i <= 80; i += 10) {
        ctx.beginPath();
        ctx.moveTo(bx + i, by - 20);
        ctx.lineTo(bx + i + 26, by + 40);
        ctx.moveTo(bx + i + 26, by - 20);
        ctx.lineTo(bx + i, by + 40);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = '#a87d41';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(bx, by + 8, 78, 27, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Knitting yarn ball
      const yx = bx - 22;
      const yy = by + 2;
      const yarnGrad = ctx.createRadialGradient(yx - 8, yy - 8, 3, yx, yy, 28);
      yarnGrad.addColorStop(0, '#f3c5b2');
      yarnGrad.addColorStop(0.65, '#d9896c');
      yarnGrad.addColorStop(1, '#a65a42');
      ctx.fillStyle = yarnGrad;
      ctx.beginPath();
      ctx.arc(yx, yy, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 232, 220, 0.45)';
      ctx.lineWidth = 1.6;
      for (let a = -0.6; a <= 0.6; a += 0.3) {
        ctx.beginPath();
        ctx.ellipse(yx, yy, 25, 11, a, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Dandelion puffball in basket
      ctx.save();
      ctx.translate(bx + 26, by + 4);
      ctx.fillStyle = 'rgba(252, 249, 240, 0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b6f47';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 10 thin tissue paper strips: droop downward BEFORE -> rise straight UP AFTER!
      const stripColors = [
        'rgba(255, 252, 245, 0.92)',
        'rgba(255, 232, 236, 0.9)',
        'rgba(255, 246, 212, 0.9)',
        'rgba(226, 242, 252, 0.9)',
        'rgba(255, 252, 245, 0.92)'
      ];
      for (let i = 0; i < 10; i++) {
        const frac = i / 9;
        const sx = bx - 52 + frac * 108;
        const sy = by + 26 + Math.sin(frac * Math.PI) * 7;
        const len = 62 + (i % 3) * 16;

        const easeLift = lift * lift * (3 - 2 * lift);
        const downAngle = Math.PI * 0.46 + (frac - 0.5) * 0.45;
        const upAngle = -Math.PI * 0.5 + (frac - 0.5) * 0.42 + Math.sin(t * 2.8 + i * 0.9) * 0.14;
        const ang = downAngle + (upAngle - downAngle) * easeLift;

        const wave = Math.sin(t * (2.2 + easeLift * 2.6) + i * 1.1) * (2 + easeLift * 14);
        const mx = sx + Math.cos(ang) * len * 0.52 + wave * 0.5;
        const my = sy + Math.sin(ang) * len * 0.52;
        const ex = sx + Math.cos(ang) * len + wave;
        const ey = sy + Math.sin(ang) * len;

        ctx.strokeStyle = stripColors[i % stripColors.length];
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(mx, my, ex, ey);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(150, 124, 96, 0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawFluffyCat(ctx, state, t) {
      const cx = this.catPos.x;
      const cy = this.catPos.y;
      const puff = state.catPuff; // 0 = sleek sleeping cat, 1 = ultra-fluffy static dandelion puffball!
      const happy = state.catHappyTimer > 0;
      const breath = Math.sin(t * 2.1) * 3.0;

      ctx.save();
      ctx.translate(cx, cy);

      // Soft warm shadow on sunlit engawa planks
      ctx.fillStyle = 'rgba(64, 38, 16, 0.3)';
      ctx.beginPath();
      ctx.ellipse(6, 52, 118 + puff * 26, 36 + puff * 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Round woven straw cushion (円座)
      const matGrad = ctx.createRadialGradient(-10, 38, 10, 0, 46, 118);
      matGrad.addColorStop(0, '#e2ca94');
      matGrad.addColorStop(0.75, '#c7a76c');
      matGrad.addColorStop(1, '#9c7c46');
      ctx.fillStyle = matGrad;
      ctx.beginPath();
      ctx.ellipse(0, 44, 116, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(128, 94, 46, 0.35)';
      ctx.lineWidth = 1.6;
      for (let r = 24; r <= 108; r += 16) {
        ctx.beginPath();
        ctx.ellipse(0, 44, r, r * 0.31, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Plush long-haired tail -> bottlebrush fluff when statically charged!
      const tailWag = Math.sin(t * (1.8 + puff * 2.2)) * (6 + puff * 10);
      ctx.save();
      const tailBaseX = 76;
      const tailBaseY = 20;
      const tailTipX = 114 + puff * 18 + tailWag;
      const tailTipY = -14 - puff * 74;

      if (puff > 0.06) {
        ctx.lineCap = 'round';
        for (let i = 0; i <= 26; i++) {
          const u = i / 26;
          const px = tailBaseX + (tailTipX - tailBaseX) * u + Math.sin(u * Math.PI) * 16;
          const py = tailBaseY + (tailTipY - tailBaseY) * u;
          const hairLen = 10 + puff * 26 * (0.65 + Math.sin(u * Math.PI) * 0.55);
          const ang = -0.35 + u * 0.9;
          ctx.strokeStyle = u > 0.55 ? 'rgba(218, 142, 82, 0.85)' : 'rgba(250, 243, 232, 0.88)';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(ang) * hairLen, py + Math.sin(ang) * hairLen);
          ctx.moveTo(px, py);
          ctx.lineTo(px - Math.cos(ang) * hairLen * 0.85, py - Math.sin(ang) * hairLen * 0.85);
          ctx.stroke();
        }
      }

      ctx.strokeStyle = '#ece0cd';
      ctx.lineWidth = 24 + puff * 16;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailBaseX, tailBaseY);
      ctx.quadraticCurveTo(118 + puff * 12, 8 - puff * 28, tailTipX, tailTipY);
      ctx.stroke();

      ctx.strokeStyle = '#d4864b';
      ctx.lineWidth = 18 + puff * 12;
      ctx.beginPath();
      ctx.moveTo(tailBaseX + (tailTipX - tailBaseX) * 0.62, tailBaseY + (tailTipY - tailBaseY) * 0.62);
      ctx.lineTo(tailTipX, tailTipY);
      ctx.stroke();
      ctx.restore();

      // Main cat body (curled sleeping oval -> soft, feathery, huge round fluff cloud!)
      const bodyRx = 82 + puff * 34;
      const bodyRy = 53 + puff * 38 + breath * 0.5;
      const bodyY = 4 - puff * 20;

      // Soft backlit feathery static fur halo (replaces rigid triangles with 140 fine organic fur wisps!)
      if (puff > 0.04) {
        ctx.save();
        // Soft sunlit outer fluff glow
        const furGlow = ctx.createRadialGradient(0, bodyY, bodyRx * 0.72, 0, bodyY, bodyRx + 36 * puff);
        furGlow.addColorStop(0, `rgba(255, 250, 240, ${0.42 * puff})`);
        furGlow.addColorStop(0.65, `rgba(255, 246, 230, ${0.22 * puff})`);
        furGlow.addColorStop(1, 'rgba(255, 246, 230, 0)');
        ctx.fillStyle = furGlow;
        ctx.beginPath();
        ctx.ellipse(0, bodyY, bodyRx + 34 * puff, bodyRy + 32 * puff, 0, 0, Math.PI * 2);
        ctx.fill();

        // Layer A: soft fuzzy outer cloud tufts
        ctx.lineCap = 'round';
        const strandCount = 132;
        for (let i = 0; i < strandCount; i++) {
          const ang = (i / strandCount) * Math.PI * 2;
          const wave = Math.sin(i * 7.3 + t * 2.2) * 0.09;
          const rInX = Math.cos(ang) * (bodyRx - 8);
          const rInY = bodyY + Math.sin(ang) * (bodyRy - 8);
          const len = (8 + puff * 32) * (0.68 + ((i * 37) % 10) * 0.045);
          const cAng = ang + wave * 0.5;
          const eAng = ang + wave;
          const ctrlX = Math.cos(cAng) * (bodyRx + len * 0.45);
          const ctrlY = bodyY + Math.sin(cAng) * (bodyRy + len * 0.45);
          const endX = Math.cos(eAng) * (bodyRx + len);
          const endY = bodyY + Math.sin(eAng) * (bodyRy + len);

          const isGinger = ang > -2.35 && ang < -0.52;
          const isWarmGrey = ang > -0.52 && ang < 0.28;
          ctx.strokeStyle = isGinger
            ? `rgba(224, 152, 92, ${0.62 + puff * 0.25})`
            : isWarmGrey
              ? `rgba(176, 164, 154, ${0.58 + puff * 0.24})`
              : `rgba(252, 246, 236, ${0.68 + puff * 0.25})`;
          ctx.lineWidth = (i % 3 === 0) ? 3.2 : 1.7;
          ctx.beginPath();
          ctx.moveTo(rInX, rInY);
          ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Plush sunlit cream body core
      const bodyGrad = ctx.createRadialGradient(-24, bodyY - 26, 12, 0, bodyY + 10, bodyRx * 1.15);
      bodyGrad.addColorStop(0, '#fffaf0');
      bodyGrad.addColorStop(0.65, '#f2e6d4');
      bodyGrad.addColorStop(1, '#d8c5ac');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, bodyY, bodyRx, bodyRy, 0, 0, Math.PI * 2);
      ctx.fill();

      // Realistic soft ginger & warm slate calico patches on back
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, bodyY, bodyRx, bodyRy, 0, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = 'rgba(214, 134, 72, 0.85)';
      ctx.beginPath();
      ctx.ellipse(18, bodyY - bodyRy * 0.52, bodyRx * 0.54, bodyRy * 0.45, 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(136, 124, 114, 0.58)';
      ctx.beginPath();
      ctx.ellipse(62, bodyY - bodyRy * 0.12, bodyRx * 0.34, bodyRy * 0.38, -0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 250, 240, 0.38)';
      ctx.lineWidth = 2;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(i * 18, bodyY + 4, 24 + puff * 10, -2.4, -0.7);
        ctx.stroke();
      }
      ctx.restore();

      // Cat Head (sits proudly up higher above the puffed body when awake!)
      const headX = -46 + puff * 10;
      const headY = -12 - puff * 56 + breath * 0.4;
      const headR = 39 + puff * 7;

      // Soft feathery static cheek & crown hairs around head
      if (puff > 0.06) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < 48; i++) {
          const ang = (i / 48) * Math.PI * 2;
          const flen = (6 + puff * 18) * (0.7 + (i % 3) * 0.15);
          const x0 = headX + Math.cos(ang) * (headR - 3);
          const y0 = headY + Math.sin(ang) * (headR - 3);
          const x1 = headX + Math.cos(ang) * (headR + flen);
          const y1 = headY + Math.sin(ang) * (headR + flen);
          ctx.strokeStyle = ang < -0.5 && ang > -2.6 ? 'rgba(224, 152, 92, 0.85)' : 'rgba(253, 248, 238, 0.88)';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Ears
      const earTwitch = Math.sin(t * 3.8) > 0.94 ? 0.14 : 0;
      const drawEar = (side) => {
        ctx.save();
        ctx.translate(headX + side * 24, headY - 24);
        ctx.rotate(side * (0.28 - puff * 0.12) + (side === 1 ? earTwitch : 0));
        ctx.fillStyle = side === -1 ? '#d88c52' : '#f4e8d6';
        ctx.beginPath();
        ctx.moveTo(-14, 10);
        ctx.lineTo(0, -24);
        ctx.lineTo(14, 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#efc0b4';
        ctx.beginPath();
        ctx.moveTo(-7, 6);
        ctx.lineTo(0, -13);
        ctx.lineTo(7, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      drawEar(-1);
      drawEar(1);

      // Head base
      const headGrad = ctx.createRadialGradient(headX - 10, headY - 12, 4, headX, headY, headR);
      headGrad.addColorStop(0, '#fffcf5');
      headGrad.addColorStop(0.75, '#f4e8d6');
      headGrad.addColorStop(1, '#ddcbb2');
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.ellipse(headX, headY, headR * 1.08, headR * 0.94, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ginger forehead patch
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(headX, headY, headR * 1.08, headR * 0.94, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(216, 138, 76, 0.85)';
      ctx.beginPath();
      ctx.ellipse(headX - 18, headY - 26, 30, 22, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Eyes
      const awake = puff > 0.45 || happy || state.charge > 0.65;
      const blink = Math.sin(t * 0.85) > 0.975;
      const lookX = Math.max(-4, Math.min(4, (state.lookTargetX - (cx + headX)) * 0.01));
      const lookY = Math.max(-4, Math.min(3, (state.lookTargetY - (cy + headY)) * 0.01));

      [-15, 15].forEach((exOff) => {
        const ex = headX + exOff;
        const ey = headY - 2;
        if (!awake || blink) {
          ctx.strokeStyle = '#5c4636';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          if (happy) {
            ctx.arc(ex, ey + 2, 7.5, Math.PI * 1.12, Math.PI * 1.88);
          } else {
            ctx.arc(ex, ey - 2, 7.5, Math.PI * 0.15, Math.PI * 0.85);
          }
          ctx.stroke();
        } else {
          const eyeR = 7.5 + puff * 2.4;
          ctx.fillStyle = '#c89b44';
          ctx.beginPath();
          ctx.ellipse(ex, ey, eyeR, eyeR * 0.95, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#2a201a';
          ctx.beginPath();
          ctx.ellipse(ex + lookX, ey + lookY, eyeR * (0.48 + puff * 0.2), eyeR * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex + lookX - 2.2, ey + lookY - 2.4, 2.5, 0, Math.PI * 2);
          ctx.arc(ex + lookX + 2.2, ey + lookY + 2.0, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Tiny soft pink nose & mouth
      ctx.fillStyle = '#e59a92';
      ctx.beginPath();
      ctx.moveTo(headX - 4.5, headY + 7);
      ctx.lineTo(headX + 4.5, headY + 7);
      ctx.lineTo(headX, headY + 12);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#755844';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX, headY + 12);
      ctx.quadraticCurveTo(headX - 5, headY + 18, headX - 9, headY + 15);
      ctx.moveTo(headX, headY + 12);
      ctx.quadraticCurveTo(headX + 5, headY + 18, headX + 9, headY + 15);
      ctx.stroke();

      // Delicate whiskers
      ctx.strokeStyle = 'rgba(255, 252, 246, 0.88)';
      ctx.lineWidth = 1.35;
      [-1, 1].forEach((side) => {
        for (let w = -1; w <= 1; w++) {
          const wy = headY + 9 + w * 4;
          const liftW = -puff * 7;
          ctx.beginPath();
          ctx.moveTo(headX + side * 14, wy);
          ctx.quadraticCurveTo(
            headX + side * 32,
            wy + w * 2 + liftW * 0.5,
            headX + side * 46,
            wy + w * 4.5 + liftW
          );
          ctx.stroke();
        }
      });

      // Playful batting paw extending gracefully forward-left (clear of face!)
      if (puff > 0.55 || state.catPawTimer > 0) {
        const pawReach = Math.sin(t * 4.2) * 0.5 + 0.5;
        const shX = headX - 24;
        const shY = headY + 38;
        const px = headX - 66 - pawReach * 18;
        const py = headY + 18 - pawReach * 32;

        ctx.strokeStyle = '#f8f0e2';
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(shX, shY);
        ctx.quadraticCurveTo(shX - 24, shY - 2, px, py);
        ctx.stroke();

        ctx.fillStyle = '#faf2e4';
        ctx.strokeStyle = '#d8c5ac';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(px, py, 15, 12, -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Cute pink toe beans
        ctx.fillStyle = '#eba69e';
        ctx.beginPath();
        ctx.arc(px - 4, py - 2, 3.0, 0, Math.PI * 2);
        ctx.arc(px + 2, py - 4, 2.6, 0, Math.PI * 2);
        ctx.arc(px + 5, py + 1, 2.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#faf2e4';
        ctx.beginPath();
        ctx.ellipse(headX - 18, 36, 20, 12, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // Foreground golden afternoon sunbeams & drifting dust motes
    drawForegroundLight(ctx, state, t) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const shafts = [
        { x1: 760, x2: 1080, x3: 680, x4: 290, alpha: 0.11 },
        { x1: 1090, x2: 1366, x3: 1120, x4: 740, alpha: 0.13 }
      ];
      shafts.forEach((s) => {
        const grad = ctx.createLinearGradient(s.x1, 90, s.x4, this.H);
        grad.addColorStop(0, `rgba(255, 240, 198, ${s.alpha})`);
        grad.addColorStop(0.6, `rgba(255, 224, 162, ${s.alpha * 0.6})`);
        grad.addColorStop(1, 'rgba(255, 210, 140, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(s.x1, 90);
        ctx.lineTo(s.x2, 90);
        ctx.lineTo(s.x3, this.H);
        ctx.lineTo(s.x4, this.H);
        ctx.closePath();
        ctx.fill();
      });

      const levBoost = state.transformed ? 1.8 : 1.0;
      for (let i = 0; i < this.dustMotes.length; i++) {
        const m = this.dustMotes[i];
        const mx = m.x + Math.sin(t * m.speed + m.phase) * 24;
        const my = m.y + Math.cos(t * m.speed * 0.8 + m.phase) * 16 - (state.transformed ? 28 : 0);
        const alpha = (0.18 + Math.sin(t * 1.4 + m.phase) * 0.12) * levBoost;
        ctx.fillStyle = `rgba(255, 246, 215, ${Math.min(0.65, alpha)})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (state.transformFlash > 0.01) {
        const f = state.transformFlash;
        const rad = ctx.createRadialGradient(680, 560, 40, 680, 560, 760);
        rad.addColorStop(0, `rgba(255, 248, 220, ${f * 0.48})`);
        rad.addColorStop(0.6, `rgba(220, 240, 255, ${f * 0.22})`);
        rad.addColorStop(1, 'rgba(255, 240, 200, 0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, this.W, this.H);
      }

      ctx.restore();
    }
  }

  window.EngawaGame = window.EngawaGame || {};
  window.EngawaGame.EngawaScene = EngawaScene;
})();
