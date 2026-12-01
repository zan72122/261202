(function () {
  window.VerandaGame = window.VerandaGame || {};

  // Subdivide coarse crack guide points into realistic weathered concrete micro-fissures
  function buildOrganicCrack(guidePts, seed) {
    const rand = window.VerandaGame.Textures.mulberry32(seed);
    let pts = guidePts.map((p) => ({ x: p.x, y: p.y }));
    // Two passes of organic midpoint displacement (gentle so crack stays natural, not jagged)
    for (let pass = 0; pass < 2; pass++) {
      const amp = pass === 0 ? 0.0085 : 0.0038;
      const next = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const mx = (a.x + b.x) * 0.5 + (rand() - 0.5) * amp;
        const my = (a.y + b.y) * 0.5 + (rand() - 0.5) * amp * 0.85;
        next.push({ x: mx, y: my }, b);
      }
      pts = next;
    }

    // Add 1-2 delicate hairline branch forks like real weathered concrete
    const branches = [];
    for (let b = 0; b < 2; b++) {
      const idx = Math.floor(pts.length * (0.28 + b * 0.36));
      const root = pts[idx];
      if (!root) continue;
      const dir = (rand() > 0.5 ? 1 : -1);
      const bPts = [root];
      let cx = root.x, cy = root.y;
      for (let s = 1; s <= 4; s++) {
        cx += (rand() - 0.35) * 0.015;
        cy += dir * (0.005 + rand() * 0.009);
        bPts.push({ x: cx, y: cy });
      }
      branches.push(bPts);
    }
    return { main: pts, branches };
  }

  // Balcony geometry, static backdrop caching, real props, cracks, and perched sparrow
  class BalconyScene {
    constructor() {
      this.W = 1194;
      this.H = 834;
      this.dpr = 1;

      const T = window.VerandaGame.Textures;
      this.concreteTile = T.createConcretePattern();
      this.stuccoTile = T.createStuccoPattern();
      this.woodTile = T.createWoodPattern();
      this.terracottaTile = T.createTerracottaPattern();

      this.bgCache = document.createElement('canvas');
      this.wetCanvas = document.createElement('canvas');
      this.wetCtx = this.wetCanvas.getContext('2d');

      // Realistic organic concrete weathering cracks (seeds settle & sprout along these!)
      this.organicCracks = [
        buildOrganicCrack([
          { x: 0.13, y: 0.845 }, { x: 0.21, y: 0.818 }, { x: 0.29, y: 0.828 }, { x: 0.38, y: 0.795 }
        ], 1201),
        buildOrganicCrack([
          { x: 0.30, y: 0.675 }, { x: 0.40, y: 0.688 }, { x: 0.50, y: 0.672 }, { x: 0.64, y: 0.682 }
        ], 2407),
        buildOrganicCrack([
          { x: 0.63, y: 0.728 }, { x: 0.73, y: 0.720 }, { x: 0.83, y: 0.735 }, { x: 0.92, y: 0.745 }
        ], 3811),
        buildOrganicCrack([
          { x: 0.18, y: 0.928 }, { x: 0.31, y: 0.916 }, { x: 0.45, y: 0.934 }, { x: 0.59, y: 0.936 }
        ], 4923)
      ];
      // Flattened polylines for fast seed-settling lookup
      this.cracks = this.organicCracks.map((c) => c.main);

      // Interactive balcony props (normalized coords)
      this.layout = {
        floorTop: 0.45,
        gutterY: 0.475,
        railingTop: 0.195,
        waistTop: 0.295,
        wallRight: 0.115,
        starterPot: { x: 0.215, y: 0.685, rx: 0.068, ry: 0.025, h: 0.135, wet: 0.15 },
        emptyPot1: { x: 0.515, y: 0.565, rx: 0.052, ry: 0.019, h: 0.105, wet: 0 },
        emptyPot2: { x: 0.745, y: 0.615, rx: 0.044, ry: 0.016, h: 0.088, wet: 0 },
        waterDish: { x: 0.365, y: 0.585, rx: 0.056, ry: 0.021, ripples: [] },
        duckboard: { x: 0.40, y: 0.76, w: 0.23, h: 0.135, slats: 5 },
        bucket: { x: 0.875, y: 0.575, rx: 0.056, ry: 0.021, h: 0.145, wobble: 0, wobbleV: 0 },
        sandalL: { x: 0.695, y: 0.82, angle: -0.22, scale: 1 },
        sandalR: { x: 0.758, y: 0.85, angle: 0.14, scale: 1 }
      };

      // Hanging clothespins on laundry rod (upper right)
      this.clothespins = [
        { x: 0.46, color: '#f3b7bf', swing: 0, swingV: 0 },
        { x: 0.53, color: '#a8d1e8', swing: 0, swingV: 0 },
        { x: 0.61, color: '#f6e7b8', swing: 0, swingV: 0 },
        { x: 0.79, color: '#f3b7bf', swing: 0, swingV: 0 }
      ];

      // Perched real Japanese tree sparrow (スズメ) on the aluminum railing
      this.sparrow = {
        x: 0.67,
        targetX: 0.67,
        y: 0.195,
        hopZ: 0,
        hopVz: 0,
        facing: -1,
        headTilt: 0,
        blinkTimer: 2.2,
        isBlinking: false,
        idleTimer: 1.8,
        chirpGlow: 0,
        ruffle: 0
      };

      // Soft slowly drifting morning clouds
      this.clouds = [
        { x: 0.24, y: 0.09, s: 1.05, v: 0.0020 },
        { x: 0.59, y: 0.068, s: 1.35, v: 0.0014 },
        { x: 0.87, y: 0.108, s: 0.92, v: 0.0022 }
      ];

      this.wetDryingAccum = 0;
    }

    resize(W, H, dpr) {
      this.W = W;
      this.H = H;
      this.dpr = dpr;

      this.bgCache.width = Math.round(W * dpr);
      this.bgCache.height = Math.round(H * dpr);
      this._renderStaticBackdrop();

      this.wetCanvas.width = Math.max(320, Math.round(W * 0.5));
      this.wetCanvas.height = Math.max(200, Math.round(H * 0.5));
      this.clearWetness();
    }

    clearWetness() {
      this.wetCtx.clearRect(0, 0, this.wetCanvas.width, this.wetCanvas.height);
      this.layout.starterPot.wet = 0.15;
      this.layout.emptyPot1.wet = 0;
      this.layout.emptyPot2.wet = 0;
      this.layout.waterDish.ripples = [];
    }

    addWetSpot(nx, ny, radiusPx, alpha = 0.14) {
      if (ny < this.layout.floorTop - 0.01) return;
      const wx = nx * this.wetCanvas.width;
      const wy = ny * this.wetCanvas.height;
      const r = radiusPx * (this.wetCanvas.width / this.W);
      const ctx = this.wetCtx;
      const g = ctx.createRadialGradient(wx, wy, 0, wx, wy, r);
      g.addColorStop(0, `rgba(56, 52, 46, ${alpha})`);
      g.addColorStop(0.65, `rgba(68, 63, 56, ${alpha * 0.65})`);
      g.addColorStop(1, 'rgba(68, 63, 56, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(wx, wy, r * 1.25, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    addWaterRipple(nx, ny, strength = 1) {
      const dish = this.layout.waterDish;
      const dx = (nx - dish.x) / dish.rx;
      const dy = (ny - dish.y) / dish.ry;
      if (dx * dx + dy * dy <= 1.35) {
        dish.ripples.push({
          x: dish.x + Math.max(-0.7, Math.min(0.7, dx)) * dish.rx,
          y: dish.y + Math.max(-0.7, Math.min(0.7, dy)) * dish.ry,
          r: 0.004,
          maxR: dish.rx * (0.55 + strength * 0.4),
          alpha: 0.72 * Math.min(1, strength)
        });
        if (dish.ripples.length > 10) dish.ripples.shift();
      }
    }

    nudgeBucket(amount = 0.16) {
      this.layout.bucket.wobbleV += amount;
    }

    nudgeClothespin(index, impulse = 1.6) {
      const pin = this.clothespins[index];
      if (pin) pin.swingV += impulse;
    }

    exciteSparrow(fromX, sound) {
      const sp = this.sparrow;
      sp.facing = fromX < sp.x ? -1 : 1;
      if (sp.hopZ <= 0.001) {
        sp.hopVz = 0.18 + Math.random() * 0.07;
        const shift = (Math.random() - 0.5) * 0.14;
        sp.targetX = Math.max(0.32, Math.min(0.86, sp.x + shift));
      }
      sp.headTilt = (Math.random() - 0.5) * 0.42;
      sp.ruffle = 1;
      sp.chirpGlow = 1;
      if (sound) sound.playSparrowChirp(Math.random() > 0.35);
    }

    update(dt) {
      for (const c of this.clouds) {
        c.x += c.v * dt;
        if (c.x > 1.18) c.x = -0.18;
      }

      const b = this.layout.bucket;
      b.wobbleV += -b.wobble * 48 * dt;
      b.wobbleV *= Math.pow(0.08, dt);
      b.wobble += b.wobbleV * dt;

      for (const pin of this.clothespins) {
        pin.swingV += -pin.swing * 26 * dt;
        pin.swingV *= Math.pow(0.28, dt);
        pin.swing += pin.swingV * dt;
      }

      const ripples = this.layout.waterDish.ripples;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += dt * 0.055;
        rp.alpha -= dt * 0.95;
        if (rp.alpha <= 0 || rp.r > rp.maxR) ripples.splice(i, 1);
      }

      this.wetDryingAccum += dt;
      if (this.wetDryingAccum > 0.35) {
        this.wetDryingAccum = 0;
        const ctx = this.wetCtx;
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = 'rgba(0,0,0,0.012)';
        ctx.fillRect(0, 0, this.wetCanvas.width, this.wetCanvas.height);
        ctx.restore();

        this.layout.starterPot.wet = Math.max(0.12, this.layout.starterPot.wet - 0.008);
        this.layout.emptyPot1.wet = Math.max(0, this.layout.emptyPot1.wet - 0.008);
        this.layout.emptyPot2.wet = Math.max(0, this.layout.emptyPot2.wet - 0.008);
      }

      const sp = this.sparrow;
      sp.blinkTimer -= dt;
      if (sp.blinkTimer <= 0) {
        sp.isBlinking = !sp.isBlinking;
        sp.blinkTimer = sp.isBlinking ? 0.12 : (2.2 + Math.random() * 3.4);
      }

      sp.idleTimer -= dt;
      if (sp.idleTimer <= 0) {
        sp.idleTimer = 1.6 + Math.random() * 2.8;
        if (Math.random() < 0.45) {
          sp.headTilt = (Math.random() - 0.5) * 0.35;
        } else if (Math.random() < 0.55) {
          sp.facing = Math.random() < 0.65 ? -1 : 1;
        } else if (sp.hopZ <= 0.001) {
          sp.hopVz = 0.13;
          sp.targetX = Math.max(0.36, Math.min(0.84, sp.x + (Math.random() - 0.5) * 0.08));
        }
      }

      if (sp.hopZ > 0 || sp.hopVz > 0) {
        sp.hopZ += sp.hopVz * dt;
        sp.hopVz -= 1.25 * dt;
        sp.x += (sp.targetX - sp.x) * Math.min(1, dt * 8);
        if (sp.hopZ <= 0) {
          sp.hopZ = 0;
          sp.hopVz = 0;
        }
      }

      sp.headTilt *= Math.pow(0.25, dt);
      sp.ruffle = Math.max(0, sp.ruffle - dt * 1.8);
      sp.chirpGlow = Math.max(0, sp.chirpGlow - dt * 2.2);
    }

    nearestCrackPoint(nx, ny) {
      let bestDist = Infinity;
      let bestPt = null;
      for (const poly of this.cracks) {
        for (let i = 0; i < poly.length - 1; i++) {
          const a = poly[i];
          const b = poly[i + 1];
          const abx = b.x - a.x;
          const aby = b.y - a.y;
          const len2 = abx * abx + aby * aby || 1e-6;
          const t = Math.max(0, Math.min(1, ((nx - a.x) * abx + (ny - a.y) * aby) / len2));
          const px = a.x + abx * t;
          const py = a.y + aby * t;
          const d = Math.hypot(nx - px, ny - py);
          if (d < bestDist) {
            bestDist = d;
            bestPt = { x: px, y: py, dist: d };
          }
        }
      }
      return bestPt;
    }

    _drawOrganicCrackPath(ctx, pts, width, strokeStyle, offsetY = 0) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const x = p.x * this.W;
        const y = p.y * this.H + offsetY;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    _renderStaticBackdrop() {
      const ctx = this.bgCache.getContext('2d');
      const W = this.W;
      const H = this.H;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      const L = this.layout;
      const floorY = L.floorTop * H;
      const waistY = L.waistTop * H;
      const railY = L.railingTop * H;
      const wallX = L.wallRight * W;

      // 1. Morning sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, waistY + 20);
      sky.addColorStop(0, '#72b2df');
      sky.addColorStop(0.58, '#b8dcf0');
      sky.addColorStop(1, '#eaf2ee');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, waistY + 20);

      // Warm morning sun glow upper-left
      const sunGlow = ctx.createRadialGradient(W * 0.16, H * 0.04, 10, W * 0.16, H * 0.04, W * 0.45);
      sunGlow.addColorStop(0, 'rgba(255, 252, 234, 0.78)');
      sunGlow.addColorStop(0.42, 'rgba(255, 248, 220, 0.28)');
      sunGlow.addColorStop(1, 'rgba(255, 248, 220, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, W, waistY + 20);

      // 2. Soft hazy distant residential neighborhood silhouette (atmospheric depth of field)
      ctx.save();
      ctx.fillStyle = 'rgba(184, 204, 216, 0.72)';
      const roofs = [
        [0.14, 0.26, 0.10, 0.07],
        [0.24, 0.245, 0.09, 0.085],
        [0.36, 0.27, 0.11, 0.06],
        [0.50, 0.255, 0.09, 0.075],
        [0.64, 0.265, 0.12, 0.065],
        [0.79, 0.24, 0.11, 0.09],
        [0.91, 0.26, 0.10, 0.07]
      ];
      for (const [rx, ry, rw, rh] of roofs) {
        const x = rx * W, y = ry * H, w = rw * W, h = rh * H;
        ctx.fillRect(x, y, w, h);
        ctx.beginPath();
        ctx.moveTo(x - 5, y);
        ctx.lineTo(x + w * 0.5, y - h * 0.36);
        ctx.lineTo(x + w + 5, y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(140, 178, 152, 0.48)';
      for (const [tx, ty, tr] of [[0.20, 0.285, 28], [0.34, 0.29, 34], [0.47, 0.285, 24], [0.62, 0.29, 30], [0.76, 0.285, 26], [0.89, 0.29, 32]]) {
        ctx.beginPath();
        ctx.arc(tx * W, ty * H, tr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 3. Seamless sunlit poured-concrete balcony floor
      const concPat = ctx.createPattern(this.concreteTile, 'repeat');
      ctx.fillStyle = concPat;
      ctx.fillRect(0, floorY, W, H - floorY);

      // Large-scale organic sunlight & weathering wash to give authentic concrete variation
      const floorLight = ctx.createLinearGradient(0, floorY, W * 0.92, H);
      floorLight.addColorStop(0, 'rgba(255, 249, 232, 0.24)');
      floorLight.addColorStop(0.5, 'rgba(248, 242, 228, 0.05)');
      floorLight.addColorStop(1, 'rgba(140, 134, 124, 0.15)');
      ctx.fillStyle = floorLight;
      ctx.fillRect(0, floorY, W, H - floorY);

      // Drainage gutter (排水溝) along back edge of floor
      const gutterTop = floorY;
      const gutterH = H * 0.048;
      const gGrad = ctx.createLinearGradient(0, gutterTop, 0, gutterTop + gutterH);
      gGrad.addColorStop(0, '#9c988f');
      gGrad.addColorStop(0.32, '#bab5ab');
      gGrad.addColorStop(0.82, '#c8c3b9');
      gGrad.addColorStop(1, '#aea99f');
      ctx.fillStyle = gGrad;
      ctx.fillRect(wallX, gutterTop, W - wallX, gutterH);

      ctx.strokeStyle = 'rgba(255, 252, 245, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wallX, gutterTop + gutterH);
      ctx.lineTo(W, gutterTop + gutterH);
      ctx.stroke();

      // Metal slotted drain grate on far right of gutter
      const grateX = W * 0.915;
      const grateY = gutterTop + gutterH * 0.18;
      const grateW = W * 0.062;
      const grateH = gutterH * 0.68;
      ctx.fillStyle = '#73797e';
      ctx.fillRect(grateX, grateY, grateW, grateH);
      ctx.fillStyle = '#383d40';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(grateX + 5 + i * (grateW - 10) / 6, grateY + 3, 4, grateH - 6);
      }

      // Concrete expansion joint lines (目地)
      ctx.strokeStyle = 'rgba(112, 106, 98, 0.30)';
      ctx.lineWidth = 1.8;
      for (const jx of [0.35, 0.67]) {
        ctx.beginPath();
        ctx.moveTo(W * jx, gutterTop + gutterH);
        ctx.lineTo(W * (jx + (jx - 0.5) * 0.12), H);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(112, 106, 98, 0.20)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(wallX, H * 0.72);
      ctx.lineTo(W, H * 0.72);
      ctx.stroke();

      // 4. Natural weathered concrete hairline cracks & fine branches
      for (const cr of this.organicCracks) {
        ctx.save();
        this._drawOrganicCrackPath(ctx, cr.main, 4.5, 'rgba(94, 88, 78, 0.18)', 0);
        this._drawOrganicCrackPath(ctx, cr.main, 1.55, 'rgba(64, 59, 52, 0.64)', 0);
        this._drawOrganicCrackPath(ctx, cr.main, 0.9, 'rgba(255, 252, 244, 0.38)', -1.2);
        for (const br of cr.branches) {
          this._drawOrganicCrackPath(ctx, br, 2.4, 'rgba(94, 88, 78, 0.12)', 0);
          this._drawOrganicCrackPath(ctx, br, 0.95, 'rgba(68, 63, 56, 0.45)', 0);
        }
        ctx.restore();
      }

      // 5. Concrete parapet waist wall (腰壁)
      const waistH = floorY - waistY;
      ctx.save();
      ctx.fillStyle = concPat;
      ctx.fillRect(wallX, waistY, W - wallX, waistH);
      const waistShade = ctx.createLinearGradient(0, waistY, 0, floorY);
      waistShade.addColorStop(0, 'rgba(248, 245, 238, 0.46)');
      waistShade.addColorStop(0.18, 'rgba(218, 214, 206, 0.20)');
      waistShade.addColorStop(1, 'rgba(135, 130, 122, 0.35)');
      ctx.fillStyle = waistShade;
      ctx.fillRect(wallX, waistY, W - wallX, waistH);

      const capGrad = ctx.createLinearGradient(0, waistY - 8, 0, waistY + 12);
      capGrad.addColorStop(0, '#f0ede5');
      capGrad.addColorStop(0.55, '#dcd8ce');
      capGrad.addColorStop(1, '#b6b1a7');
      ctx.fillStyle = capGrad;
      ctx.fillRect(wallX, waistY - 6, W - wallX, 16);
      ctx.restore();

      // 6. Cast shadows from balcony railing & balusters onto the floor
      ctx.save();
      ctx.fillStyle = 'rgba(72, 78, 86, 0.12)';
      ctx.fillRect(wallX, floorY, W - wallX, H * 0.085);
      ctx.strokeStyle = 'rgba(72, 78, 86, 0.10)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(wallX, floorY + H * 0.135);
      ctx.lineTo(W, floorY + H * 0.135);
      ctx.stroke();
      ctx.lineWidth = 4;
      for (let rx = 0.15; rx < 1.0; rx += 0.085) {
        ctx.beginPath();
        ctx.moveTo(rx * W, floorY);
        ctx.lineTo((rx + 0.055) * W, floorY + H * 0.138);
        ctx.stroke();
      }
      ctx.restore();

      // 7. Brushed aluminum balcony railing (手すり)
      const balusterCount = 11;
      for (let i = 0; i <= balusterCount; i++) {
        const bx = wallX + (W - wallX) * (i / balusterCount);
        const bGrad = ctx.createLinearGradient(bx - 4, 0, bx + 4, 0);
        bGrad.addColorStop(0, '#9ba3aa');
        bGrad.addColorStop(0.4, '#eef2f5');
        bGrad.addColorStop(1, '#7c848b');
        ctx.fillStyle = bGrad;
        ctx.fillRect(bx - 3.5, railY + 4, 7, waistY - railY - 6);
      }
      const midRailY = railY + (waistY - railY) * 0.68;
      ctx.fillStyle = '#aeb6bd';
      ctx.fillRect(wallX, midRailY, W - wallX, 5);

      const topRailGrad = ctx.createLinearGradient(0, railY - 7, 0, railY + 9);
      topRailGrad.addColorStop(0, '#ffffff');
      topRailGrad.addColorStop(0.28, '#dce2e6');
      topRailGrad.addColorStop(0.65, '#9ea7ae');
      topRailGrad.addColorStop(1, '#757d84');
      ctx.fillStyle = topRailGrad;
      ctx.fillRect(wallX, railY - 6, W - wallX, 14);

      // 8. Left apartment exterior stucco wall & sliding glass door edge
      const stuccoPat = ctx.createPattern(this.stuccoTile, 'repeat');
      ctx.fillStyle = stuccoPat;
      ctx.fillRect(0, 0, wallX, H);

      const wallGrad = ctx.createLinearGradient(0, 0, wallX, 0);
      wallGrad.addColorStop(0, 'rgba(255, 250, 238, 0.25)');
      wallGrad.addColorStop(0.82, 'rgba(215, 206, 192, 0.1)');
      wallGrad.addColorStop(1, 'rgba(130, 122, 112, 0.34)');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, wallX, H);

      ctx.fillStyle = 'rgba(70, 68, 62, 0.13)';
      ctx.beginPath();
      ctx.moveTo(wallX, floorY);
      ctx.lineTo(wallX + W * 0.055, floorY);
      ctx.lineTo(wallX + W * 0.02, H);
      ctx.lineTo(wallX, H);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#4e4b47';
      ctx.fillRect(0, H * 0.06, W * 0.032, H * 0.78);
      ctx.fillStyle = 'rgba(182, 212, 228, 0.38)';
      ctx.fillRect(0, H * 0.08, W * 0.022, H * 0.74);

      // 9. Stainless steel laundry rod (物干し竿)
      const rodY = H * 0.115;
      const rodStart = W * 0.36;
      const rodGrad = ctx.createLinearGradient(0, rodY - 4, 0, rodY + 5);
      rodGrad.addColorStop(0, '#f6f8fa');
      rodGrad.addColorStop(0.45, '#c4ccd2');
      rodGrad.addColorStop(1, '#7c858c');
      ctx.fillStyle = rodGrad;
      ctx.fillRect(rodStart, rodY - 4, W - rodStart, 8);
      ctx.fillStyle = '#8b949b';
      ctx.beginPath();
      ctx.arc(rodStart, rodY, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _drawSoftCloud(ctx, cx, cy, scale) {
      const puffs = [
        [0, 0, 56], [-44, 8, 42], [48, 7, 44], [-18, -14, 38], [22, -12, 36]
      ];
      for (const [ox, oy, rad] of puffs) {
        const r = rad * scale;
        const x = cx + ox * scale;
        const y = cy + oy * scale;
        const g = ctx.createRadialGradient(x, y - r * 0.15, r * 0.1, x, y, r);
        g.addColorStop(0, 'rgba(255, 254, 250, 0.42)');
        g.addColorStop(0.6, 'rgba(255, 253, 248, 0.18)');
        g.addColorStop(1, 'rgba(255, 253, 248, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawBackdrop(ctx) {
      ctx.drawImage(this.bgCache, 0, 0, this.W, this.H);

      // Feathery sunlit morning clouds clipped cleanly above waist wall & right of stucco wall
      ctx.save();
      ctx.beginPath();
      ctx.rect(this.layout.wallRight * this.W, 0, this.W, this.layout.waistTop * this.H - 8);
      ctx.clip();
      for (const c of this.clouds) {
        this._drawSoftCloud(ctx, c.x * this.W, c.y * this.H, c.s);
      }
      ctx.restore();

      // Re-draw aluminum handrail cleanly over clouds
      const railY = this.layout.railingTop * this.H;
      const wallX = this.layout.wallRight * this.W;
      const topRailGrad = ctx.createLinearGradient(0, railY - 6, 0, railY + 8);
      topRailGrad.addColorStop(0, '#ffffff');
      topRailGrad.addColorStop(0.35, '#dce2e6');
      topRailGrad.addColorStop(1, '#7d858c');
      ctx.fillStyle = topRailGrad;
      ctx.fillRect(wallX, railY - 6, this.W - wallX, 13);

      // Wet concrete darkening layer
      ctx.drawImage(this.wetCanvas, 0, 0, this.W, this.H);

      this._drawClothespins(ctx);
      this._drawSparrow(ctx);
      this._drawWaterDish(ctx);
      this._drawDuckboard(ctx);
    }

    drawPropsBackLayer(ctx) {
      this._drawTerracottaPotBack(ctx, this.layout.emptyPot1);
      this._drawTerracottaPotBack(ctx, this.layout.emptyPot2);
      this._drawTerracottaPotBack(ctx, this.layout.starterPot);
      this._drawMetalBucket(ctx);
      this._drawSandalBack(ctx, this.layout.sandalL);
      this._drawSandalBack(ctx, this.layout.sandalR);
    }

    drawPropsFrontRims(ctx) {
      this._drawTerracottaPotFrontRim(ctx, this.layout.emptyPot1);
      this._drawTerracottaPotFrontRim(ctx, this.layout.emptyPot2);
      this._drawTerracottaPotFrontRim(ctx, this.layout.starterPot);
      this._drawSandalFrontStrap(ctx, this.layout.sandalL);
      this._drawSandalFrontStrap(ctx, this.layout.sandalR);
    }

    _drawClothespins(ctx) {
      const rodY = this.H * 0.115;
      for (const pin of this.clothespins) {
        const px = pin.x * this.W;
        ctx.save();
        ctx.translate(px, rodY);
        ctx.rotate(pin.swing);

        ctx.fillStyle = pin.color;
        ctx.strokeStyle = 'rgba(90, 78, 70, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-5.5, -13, 11, 28, 3.5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#aeb6bc';
        ctx.fillRect(-6, -1, 12, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(-3.5, -10, 2.5, 22);
        ctx.restore();
      }
    }

    _drawSparrow(ctx) {
      const sp = this.sparrow;
      const sx = sp.x * this.W;
      const sy = (sp.y - sp.hopZ) * this.H - 6;

      ctx.save();
      ctx.translate(sx, sy);

      const shScale = Math.max(0.35, 1 - sp.hopZ * 6);
      ctx.fillStyle = `rgba(55, 62, 68, ${0.28 * shScale})`;
      ctx.beginPath();
      ctx.ellipse(2, sp.hopZ * this.H + 3, 15 * shScale, 3.5 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(sp.facing, 1);
      const puff = 1 + sp.ruffle * 0.08;

      ctx.strokeStyle = '#7e5a42';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -8); ctx.lineTo(-5, 2);
      ctx.moveTo(4, -8); ctx.lineTo(5, 2);
      ctx.stroke();

      ctx.fillStyle = '#6c523c';
      ctx.beginPath();
      ctx.moveTo(-14, -14);
      ctx.lineTo(-34, -22);
      ctx.lineTo(-30, -13);
      ctx.lineTo(-14, -9);
      ctx.closePath();
      ctx.fill();

      const bodyGrad = ctx.createRadialGradient(3, -18, 2, 0, -16, 22 * puff);
      bodyGrad.addColorStop(0, '#f4efe6');
      bodyGrad.addColorStop(0.65, '#dcd2c2');
      bodyGrad.addColorStop(1, '#b6a792');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, -16, 19 * puff, 13.5 * puff, -0.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#8d6445';
      ctx.beginPath();
      ctx.ellipse(-4, -19, 15 * puff, 9 * puff, -0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4e3522';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-13, -19); ctx.lineTo(-1, -15);
      ctx.moveTo(-12, -16); ctx.lineTo(0, -12);
      ctx.stroke();
      ctx.strokeStyle = '#efe9de';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-7, -22); ctx.lineTo(2, -19);
      ctx.stroke();

      ctx.save();
      ctx.translate(12, -26);
      ctx.rotate(sp.headTilt);

      ctx.fillStyle = '#7e5235';
      ctx.beginPath();
      ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f6f3ec';
      ctx.beginPath();
      ctx.ellipse(2, 2.5, 7.5, 6.2, 0.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#24201d';
      ctx.beginPath();
      ctx.arc(0.5, 3.2, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(6.5, 6.5, 3.6, 2.5, 0.3, 0, Math.PI * 2);
      ctx.fill();

      if (sp.isBlinking) {
        ctx.strokeStyle = '#24201d';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(2.5, -1.5); ctx.lineTo(6.2, -1.5);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#181512';
        ctx.beginPath();
        ctx.arc(4.2, -1.6, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(4.9, -2.3, 0.75, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#4c433b';
      const open = sp.chirpGlow * 0.25;
      ctx.beginPath();
      ctx.moveTo(9, -2.2);
      ctx.lineTo(16.5, -0.8 - open * 6);
      ctx.lineTo(9, 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(9, 0.5);
      ctx.lineTo(15.2, 1.6 + open * 6);
      ctx.lineTo(9, 3.2);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
      ctx.restore();
    }

    _drawWaterDish(ctx) {
      const d = this.layout.waterDish;
      const cx = d.x * this.W;
      const cy = d.y * this.H;
      const rx = d.rx * this.W;
      const ry = d.ry * this.H;

      ctx.save();
      ctx.fillStyle = 'rgba(65, 62, 56, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx + 6, cy + 5, rx * 1.06, ry * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();

      const rimGrad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
      rimGrad.addColorStop(0, '#f4efe6');
      rimGrad.addColorStop(0.55, '#ded7cb');
      rimGrad.addColorStop(1, '#b6afa2');
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, rx * 1.05, ry * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();

      const watGrad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
      watGrad.addColorStop(0, '#b9dced');
      watGrad.addColorStop(0.5, '#9ec9df');
      watGrad.addColorStop(1, '#d7ebf5');
      ctx.fillStyle = watGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.88, ry * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.28, cy - ry * 0.18, rx * 0.28, ry * 0.22, -0.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.88, ry * 0.82, 0, 0, Math.PI * 2);
      ctx.clip();
      for (const rp of d.ripples) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${rp.alpha})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(rp.x * this.W, rp.y * this.H, rp.r * this.W, rp.r * this.W * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      ctx.restore();
    }

    _drawDuckboard(ctx) {
      const db = this.layout.duckboard;
      const x = db.x * this.W;
      const y = db.y * this.H;
      const w = db.w * this.W;
      const h = db.h * this.H;
      const slats = db.slats;
      const slatH = h / slats;
      const gap = slatH * 0.24;
      const woodPat = ctx.createPattern(this.woodTile, 'repeat');

      ctx.save();
      ctx.fillStyle = 'rgba(58, 52, 44, 0.28)';
      ctx.beginPath();
      ctx.roundRect(x + 8, y + 7, w, h, 4);
      ctx.fill();

      ctx.fillStyle = '#5e442c';
      ctx.fillRect(x + w * 0.12, y + 3, w * 0.06, h - 6);
      ctx.fillRect(x + w * 0.82, y + 3, w * 0.06, h - 6);

      for (let i = 0; i < slats; i++) {
        const sy = y + i * slatH;
        const sh = slatH - gap;

        ctx.fillStyle = '#8b6039';
        ctx.fillRect(x, sy + sh - 1, w, 4.5);

        ctx.save();
        ctx.translate(x, sy);
        ctx.fillStyle = woodPat;
        ctx.fillRect(0, 0, w, sh);
        ctx.fillStyle = 'rgba(255, 245, 224, 0.25)';
        ctx.fillRect(0, 0, w, 2);
        ctx.fillStyle = 'rgba(65, 48, 34, 0.45)';
        ctx.beginPath();
        ctx.arc(w * 0.15, sh * 0.5, 1.8, 0, Math.PI * 2);
        ctx.arc(w * 0.85, sh * 0.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    _drawTerracottaPotBack(ctx, pot) {
      const cx = pot.x * this.W;
      const baseY = pot.y * this.H;
      const rx = pot.rx * this.W;
      const ry = pot.ry * this.H;
      const h = pot.h * this.H;
      const topY = baseY - h;
      const botRx = rx * 0.72;
      const pat = ctx.createPattern(this.terracottaTile, 'repeat');

      ctx.save();

      ctx.fillStyle = 'rgba(58, 52, 46, 0.25)';
      ctx.beginPath();
      ctx.ellipse(cx + rx * 0.34, baseY + ry * 0.28, botRx * 1.24, ry * 1.15, 0.08, 0, Math.PI * 2);
      ctx.fill();

      if (pot === this.layout.starterPot) {
        ctx.fillStyle = '#a95a3b';
        ctx.beginPath();
        ctx.ellipse(cx, baseY + 5, botRx * 1.15, ry * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c97450';
        ctx.beginPath();
        ctx.ellipse(cx, baseY + 1, botRx * 1.12, ry * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.94, topY + ry * 0.4);
      ctx.lineTo(cx - botRx, baseY);
      ctx.ellipse(cx, baseY, botRx, ry * 0.72, 0, Math.PI, 0, true);
      ctx.lineTo(cx + rx * 0.94, topY + ry * 0.4);
      ctx.closePath();
      ctx.fillStyle = pat;
      ctx.fill();

      const shade = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
      shade.addColorStop(0, 'rgba(255, 226, 198, 0.24)');
      shade.addColorStop(0.35, 'rgba(255, 232, 210, 0.08)');
      shade.addColorStop(0.72, 'rgba(92, 38, 20, 0.16)');
      shade.addColorStop(1, 'rgba(68, 28, 15, 0.38)');
      ctx.fillStyle = shade;
      ctx.fill();

      if (pot.wet > 0.02) {
        ctx.fillStyle = `rgba(68, 28, 12, ${pot.wet * 0.42})`;
        ctx.fill();
      }

      ctx.fillStyle = '#b45d3a';
      ctx.beginPath();
      ctx.ellipse(cx, topY, rx * 1.04, ry * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      const soilDark = Math.min(1, 0.35 + pot.wet * 0.65);
      const soilGrad = ctx.createRadialGradient(cx - rx * 0.2, topY, 2, cx, topY, rx);
      soilGrad.addColorStop(0, soilDark > 0.6 ? '#463123' : '#654936');
      soilGrad.addColorStop(1, soilDark > 0.6 ? '#2b1d14' : '#432e21');
      ctx.fillStyle = soilGrad;
      ctx.beginPath();
      ctx.ellipse(cx, topY + 2, rx * 0.88, ry * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(218, 204, 186, 0.32)';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(cx + i * rx * 0.21, topY + ((i * 7) % 5) - 1, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawTerracottaPotFrontRim(ctx, pot) {
      const cx = pot.x * this.W;
      const baseY = pot.y * this.H;
      const rx = pot.rx * this.W;
      const ry = pot.ry * this.H;
      const h = pot.h * this.H;
      const topY = baseY - h;
      const rimH = Math.max(12, h * 0.17);

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, topY, rx * 1.05, ry * 1.06, 0, 0.02, Math.PI - 0.02, false);
      ctx.lineTo(cx - rx * 1.02, topY + rimH);
      ctx.ellipse(cx, topY + rimH, rx * 1.02, ry * 1.0, 0, Math.PI - 0.02, 0.02, true);
      ctx.closePath();

      const rimGrad = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
      rimGrad.addColorStop(0, '#dc865f');
      rimGrad.addColorStop(0.32, '#ce754e');
      rimGrad.addColorStop(0.75, '#a85636');
      rimGrad.addColorStop(1, '#8c4428');
      ctx.fillStyle = rimGrad;
      ctx.fill();

      if (pot.wet > 0.02) {
        ctx.fillStyle = `rgba(68, 28, 12, ${pot.wet * 0.36})`;
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(255, 224, 198, 0.48)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, topY + 1, rx * 1.03, ry * 1.0, 0, 0.15, Math.PI - 0.15);
      ctx.stroke();

      ctx.restore();
    }

    _drawMetalBucket(ctx) {
      const b = this.layout.bucket;
      const cx = b.x * this.W;
      const baseY = b.y * this.H;
      const rx = b.rx * this.W;
      const ry = b.ry * this.H;
      const h = b.h * this.H;

      ctx.save();
      ctx.fillStyle = 'rgba(55, 58, 62, 0.25)';
      ctx.beginPath();
      ctx.ellipse(cx + rx * 0.32, baseY + ry * 0.3, rx * 1.1, ry * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(cx, baseY);
      ctx.rotate(b.wobble * 0.15);

      const topY = -h;
      const botRx = rx * 0.76;

      const metalGrad = ctx.createLinearGradient(-rx, 0, rx, 0);
      metalGrad.addColorStop(0, '#99a3aa');
      metalGrad.addColorStop(0.24, '#e6ecef');
      metalGrad.addColorStop(0.45, '#bbc4ca');
      metalGrad.addColorStop(0.72, '#8b959c');
      metalGrad.addColorStop(0.9, '#b5bfc6');
      metalGrad.addColorStop(1, '#717b82');

      ctx.beginPath();
      ctx.moveTo(-rx, topY);
      ctx.lineTo(-botRx, 0);
      ctx.ellipse(0, 0, botRx, ry * 0.72, 0, Math.PI, 0, true);
      ctx.lineTo(rx, topY);
      ctx.closePath();
      ctx.fillStyle = metalGrad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1.6;
      for (const f of [0.35, 0.43]) {
        const y = topY * (1 - f);
        const w = rx * (1 - f * 0.22);
        ctx.beginPath();
        ctx.ellipse(0, y, w, ry * 0.65, 0, 0.08, Math.PI - 0.08);
        ctx.stroke();
      }

      ctx.fillStyle = '#5f686e';
      ctx.beginPath();
      ctx.ellipse(0, topY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#e7edf0';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(0, topY, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#7b858d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-rx * 0.98, topY + 4);
      ctx.bezierCurveTo(-rx * 1.05, topY + h * 0.52, rx * 1.05, topY + h * 0.52, rx * 0.98, topY + 4);
      ctx.stroke();

      ctx.restore();
    }

    _drawSandalBack(ctx, s) {
      const cx = s.x * this.W;
      const cy = s.y * this.H;
      const len = this.W * 0.060 * s.scale;
      const wid = len * 0.46;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.angle);

      ctx.fillStyle = 'rgba(65, 58, 52, 0.22)';
      ctx.beginPath();
      ctx.ellipse(5, 6, len * 0.54, wid * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();

      const soleGrad = ctx.createLinearGradient(-len * 0.5, -wid * 0.5, len * 0.5, wid * 0.5);
      soleGrad.addColorStop(0, '#f8d7be');
      soleGrad.addColorStop(0.55, '#f2b89a');
      soleGrad.addColorStop(1, '#de9b7c');
      ctx.fillStyle = soleGrad;
      ctx.beginPath();
      ctx.ellipse(0, 2, len * 0.52, wid * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f5c7ad';
      ctx.beginPath();
      ctx.ellipse(0, 0, len * 0.45, wid * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(130, 86, 66, 0.35)';
      for (const [hx, hy] of [[-0.2, -0.1], [-0.04, 0.12], [0.14, -0.08], [0.24, 0.09]]) {
        ctx.beginPath();
        ctx.ellipse(hx * len, hy * wid, 3.2, 1.9, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawSandalFrontStrap(ctx, s) {
      const cx = s.x * this.W;
      const cy = s.y * this.H;
      const len = this.W * 0.060 * s.scale;
      const wid = len * 0.46;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.angle);

      const strapGrad = ctx.createLinearGradient(0, -wid * 0.7, 0, wid * 0.5);
      strapGrad.addColorStop(0, 'rgba(255, 228, 208, 0.88)');
      strapGrad.addColorStop(0.5, 'rgba(244, 174, 146, 0.84)');
      strapGrad.addColorStop(1, 'rgba(220, 140, 110, 0.9)');
      ctx.fillStyle = strapGrad;
      ctx.strokeStyle = 'rgba(255, 245, 236, 0.72)';
      ctx.lineWidth = 1.4;

      ctx.beginPath();
      ctx.moveTo(-len * 0.08, -wid * 0.44);
      ctx.quadraticCurveTo(len * 0.16, -wid * 0.92, len * 0.34, -wid * 0.36);
      ctx.quadraticCurveTo(len * 0.38, wid * 0.02, len * 0.30, wid * 0.40);
      ctx.quadraticCurveTo(len * 0.12, -wid * 0.22, -len * 0.08, wid * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  window.VerandaGame.BalconyScene = BalconyScene;
})();
