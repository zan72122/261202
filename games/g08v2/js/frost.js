(function () {
  window.FrostWindow = window.FrostWindow || {};

  // Hexagonal 60-degree dendritic ice crystal tip (primary arm, secondary frond, or tertiary needle)
  class CrystalTip {
    constructor(opts) {
      this.x = opts.x;
      this.y = opts.y;
      this.angle = opts.angle;
      this.baseAngle = opts.angle;
      this.turn = opts.turn || 0;
      this.speed = opts.speed;       // px/sec
      this.maxLen = opts.maxLen;     // px
      this.grown = 0;
      this.gen = opts.gen;           // 0 = primary fern axis, 1 = secondary branch, 2 = tertiary feather
      this.width = opts.width;
      this.branchAccum = 0;
      this.branchSpacing = opts.branchSpacing || 11;
      this.isFlash = !!opts.isFlash;
      this.alive = true;
    }
  }

  class FrostSystem {
    constructor() {
      this.W = 1194;
      this.H = 834;
      this.framePad = 24;

      // Offscreen accumulated frost buffers (keeps 50,000+ crystalline needles at silky 60fps!)
      this.maskCanvas = document.createElement('canvas');
      this.maskCtx = this.maskCanvas.getContext('2d');

      this.detailCanvas = document.createElement('canvas');
      this.detailCtx = this.detailCanvas.getContext('2d');

      // Reusable composite scratch canvas for backlit frosted-glass transmission
      this.compCanvas = document.createElement('canvas');
      this.compCtx = this.compCanvas.getContext('2d');

      // Coarse coverage grid (32 x 22) to measure real coverage & prevent muddy overlap
      this.gridW = 32;
      this.gridH = 22;
      this.grid = new Float32Array(this.gridW * this.gridH);

      this.tips = [];
      this.seedPoints = [];
      this.sparkles = []; // subtle live morning-sun crystal glints!
      this.coverage = 0;
      this.flashActive = false;
      this.flashElapsed = 0;
      this.pocketFillTimer = 0;
      this.crackleAccum = 0;
    }

    resize(W, H, framePad) {
      this.W = W;
      this.H = H;
      this.framePad = framePad;

      for (const c of [this.maskCanvas, this.detailCanvas, this.compCanvas]) {
        c.width = W;
        c.height = H;
      }
      this.clear();
    }

    clear() {
      this.maskCtx.clearRect(0, 0, this.W, this.H);
      this.detailCtx.clearRect(0, 0, this.W, this.H);
      this.grid.fill(0);
      this.tips = [];
      this.seedPoints = [];
      this.sparkles = [];
      this.coverage = 0;
      this.flashActive = false;
      this.flashElapsed = 0;
      this.pocketFillTimer = 0;
      this.crackleAccum = 0;
    }

    _cellIndex(x, y) {
      const gx = Math.max(0, Math.min(this.gridW - 1, Math.floor((x / this.W) * this.gridW)));
      const gy = Math.max(0, Math.min(this.gridH - 1, Math.floor((y / this.H) * this.gridH)));
      return gy * this.gridW + gx;
    }

    _markGrid(x, y, amount) {
      const idx = this._cellIndex(x, y);
      this.grid[idx] = Math.min(1, this.grid[idx] + amount);
    }

    getCoverageAt(x, y) {
      return this.grid[this._cellIndex(x, y)];
    }

    _recalcCoverage() {
      let sum = 0;
      for (let i = 0; i < this.grid.length; i++) {
        sum += this.grid[i];
      }
      this.coverage = sum / this.grid.length;
    }

    // Nucleate one delicate 6-fold hexagonal seed ice crystal at (x, y)
    nucleateCrystal(x, y, opts = {}) {
      const radius = opts.radius || (44 + Math.random() * 34);
      const isFlash = !!opts.isFlash;
      const baseRot = Math.random() * (Math.PI / 3);
      const armCount = 6; // True hexagonal ice crystal symmetry!

      this.seedPoints.push({ x, y, rot: baseRot });
      if (this.seedPoints.length > 90) this.seedPoints.shift();

      // Tiny bright crystal nucleus star core
      const dCtx = this.detailCtx;
      const mCtx = this.maskCtx;

      mCtx.save();
      const mg = mCtx.createRadialGradient(x, y, 0, x, y, isFlash ? 28 : 16);
      mg.addColorStop(0, 'rgba(255,255,255,0.85)');
      mg.addColorStop(1, 'rgba(255,255,255,0)');
      mCtx.fillStyle = mg;
      mCtx.beginPath();
      mCtx.arc(x, y, isFlash ? 28 : 16, 0, Math.PI * 2);
      mCtx.fill();
      mCtx.restore();

      dCtx.save();
      const cg = dCtx.createRadialGradient(x, y, 0, x, y, 8);
      cg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      cg.addColorStop(0.5, 'rgba(220, 240, 255, 0.55)');
      cg.addColorStop(1, 'rgba(220, 240, 255, 0)');
      dCtx.fillStyle = cg;
      dCtx.beginPath();
      dCtx.arc(x, y, 8, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.restore();

      this._markGrid(x, y, 0.35);

      // Spawn 6 graceful curving dendritic fern arms spaced at 60 degrees!
      const curlDir = Math.random() > 0.5 ? 1 : -1;
      for (let i = 0; i < armCount; i++) {
        const a = baseRot + i * (Math.PI / 3) + (Math.random() - 0.5) * 0.09;
        // Real window frost ferns curve organically like icy peacock feathers!
        const organicTurn = isFlash
          ? (curlDir * (0.34 + Math.random() * 0.42) * (i % 2 === 0 ? 1 : -0.75))
          : ((Math.random() - 0.5) * 0.32);
        this.tips.push(new CrystalTip({
          x,
          y,
          angle: a,
          turn: organicTurn,
          speed: isFlash ? (78 + Math.random() * 48) : (48 + Math.random() * 24),
          maxLen: radius * (0.72 + Math.random() * 0.48),
          gen: 0,
          width: isFlash ? 2.2 : 1.85,
          branchSpacing: isFlash ? (10 + Math.random() * 5) : (7.5 + Math.random() * 4),
          isFlash
        }));
      }

      // Register a live sunlit diamond-ice glint at this nucleation point
      if (this.sparkles.length < 160) {
        this.sparkles.push({
          x,
          y,
          phase: Math.random() * Math.PI * 2,
          speed: 1.8 + Math.random() * 2.8,
          size: 3 + Math.random() * 5.5,
          warm: Math.random() < 0.45
        });
      }
    }

    // THE ONE BIG CHANGE: Supercooled flash-crystallization wave across the ENTIRE windowpane!
    triggerFlashFreeze() {
      if (this.flashActive) return;
      this.flashActive = true;
      this.flashElapsed = 0;
      this.pocketFillTimer = 0.25;

      // Launch massive sweeping dendritic frost ferns simultaneously from every existing seed crystal!
      const origins = [...this.seedPoints];
      // Also ensure chilled frame corners & edges join the crystallization wave
      const pad = this.framePad + 8;
      const edgeAnchors = [
        { x: pad, y: pad },
        { x: this.W - pad, y: pad },
        { x: pad, y: this.H - pad },
        { x: this.W - pad, y: this.H - pad },
        { x: this.W * 0.5, y: pad },
        { x: this.W * 0.5, y: this.H - pad }
      ];
      for (const ea of edgeAnchors) origins.push(ea);

      const maxDiag = Math.hypot(this.W, this.H) * 0.17;
      for (const pt of origins) {
        this.nucleateCrystal(pt.x, pt.y, {
          radius: maxDiag * (0.75 + Math.random() * 0.45),
          isFlash: true
        });
      }
    }

    // Fill any unfrozen pockets during flash-freeze so the entire window transforms dramatically in ~4.5s!
    _seedUnfrozenPockets() {
      const candidates = [];
      for (let gy = 0; gy < this.gridH; gy++) {
        for (let gx = 0; gx < this.gridW; gx++) {
          const val = this.grid[gy * this.gridW + gx];
          if (val < 0.62) {
            candidates.push({
              x: ((gx + 0.5) / this.gridW) * this.W,
              y: ((gy + 0.5) / this.gridH) * this.H,
              val
            });
          }
        }
      }
      if (candidates.length === 0) return;

      // Sort by least frozen first & spawn 6–9 lush sweeping frost ferns!
      candidates.sort((a, b) => a.val - b.val);
      const count = Math.min(9, candidates.length);
      for (let i = 0; i < count; i++) {
        const idx = Math.floor((i / count) * Math.min(candidates.length, count * 3));
        const c = candidates[idx];
        this.nucleateCrystal(c.x + (Math.random() - 0.5) * 24, c.y + (Math.random() - 0.5) * 24, {
          radius: 130 + Math.random() * 115,
          isFlash: true
        });
      }
    }

    // Warm fingertip melts crisp clear paths right through the frost (AFTER the Big Change!)
    meltAt(x, y, radius, prevX, prevY) {
      const mCtx = this.maskCtx;
      const dCtx = this.detailCtx;
      const dist = (prevX !== undefined) ? Math.hypot(x - prevX, y - prevY) : 0;
      const steps = Math.max(1, Math.ceil(dist / (radius * 0.35)));
      let meltedAmount = 0;

      for (let s = 0; s <= steps; s++) {
        const t = steps === 0 ? 1 : s / steps;
        const px = prevX !== undefined ? prevX + (x - prevX) * t : x;
        const py = prevY !== undefined ? prevY + (y - prevY) * t : y;

        // Check if there was frost here before erasing
        const cellCov = this.getCoverageAt(px, py);
        if (cellCov > 0.08) meltedAmount += cellCov;

        // Soft feathery warm-finger erase from frosted transmission mask
        mCtx.save();
        mCtx.globalCompositeOperation = 'destination-out';
        const g1 = mCtx.createRadialGradient(px, py, radius * 0.25, px, py, radius * 1.12);
        g1.addColorStop(0.0, 'rgba(0,0,0,1)');
        g1.addColorStop(0.72, 'rgba(0,0,0,0.92)');
        g1.addColorStop(1.0, 'rgba(0,0,0,0)');
        mCtx.fillStyle = g1;
        mCtx.beginPath();
        mCtx.arc(px, py, radius * 1.12, 0, Math.PI * 2);
        mCtx.fill();
        mCtx.restore();

        // Erase crisp crystalline ribs slightly tighter so a real sparkly melted ice edge gleams around the trail!
        dCtx.save();
        dCtx.globalCompositeOperation = 'destination-out';
        const g2 = dCtx.createRadialGradient(px, py, radius * 0.2, px, py, radius * 0.98);
        g2.addColorStop(0.0, 'rgba(0,0,0,1)');
        g2.addColorStop(0.78, 'rgba(0,0,0,0.88)');
        g2.addColorStop(1.0, 'rgba(0,0,0,0)');
        dCtx.fillStyle = g2;
        dCtx.beginPath();
        dCtx.arc(px, py, radius * 0.98, 0, Math.PI * 2);
        dCtx.fill();
        dCtx.restore();

        // Update coarse grid around melted circle
        const gx0 = Math.max(0, Math.floor(((px - radius) / this.W) * this.gridW));
        const gx1 = Math.min(this.gridW - 1, Math.floor(((px + radius) / this.W) * this.gridW));
        const gy0 = Math.max(0, Math.floor(((py - radius) / this.H) * this.gridH));
        const gy1 = Math.min(this.gridH - 1, Math.floor(((py + radius) / this.H) * this.gridH));
        for (let gy = gy0; gy <= gy1; gy++) {
          for (let gx = gx0; gx <= gx1; gx++) {
            this.grid[gy * this.gridW + gx] = Math.max(0, this.grid[gy * this.gridW + gx] - 0.55);
          }
        }
      }

      // Remove sparkles inside melted spot
      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        if (Math.hypot(this.sparkles[i].x - x, this.sparkles[i].y - y) < radius * 0.92) {
          this.sparkles.splice(i, 1);
        }
      }

      return meltedAmount;
    }

    update(dt, sound) {
      if (this.flashActive) {
        this.flashElapsed += dt;
        this.pocketFillTimer -= dt;
        if (this.pocketFillTimer <= 0 && this.coverage < 0.94 && this.flashElapsed < 4.5) {
          this.pocketFillTimer = 0.42;
          this._seedUnfrozenPockets();
        }
        // Soft crystalline crackle chorus while rapid freezing sweeps the pane!
        if (this.tips.length > 25) {
          this.crackleAccum += dt * (this.flashElapsed < 3.6 ? 11 : 4);
          while (this.crackleAccum >= 1) {
            this.crackleAccum -= 1;
            if (sound) sound.playFreezeCrackle(Math.min(1, this.tips.length / 240));
          }
        }
      }

      const mCtx = this.maskCtx;
      const dCtx = this.detailCtx;
      const pad = this.framePad - 4;
      const maxTips = this.flashActive ? 1400 : 320;
      const newTips = [];

      // Advance dendritic ice crystal tips & paint newly frozen micro-segments onto persistent offscreen buffers!
      for (let i = this.tips.length - 1; i >= 0; i--) {
        const tip = this.tips[i];
        const step = tip.speed * dt;
        if (step <= 0.05) continue;

        const prevX = tip.x;
        const prevY = tip.y;
        tip.angle += tip.turn * dt;
        tip.x += Math.cos(tip.angle) * step;
        tip.y += Math.sin(tip.angle) * step;
        tip.grown += step;
        tip.branchAccum += step;

        const lifeFrac = Math.min(1, tip.grown / tip.maxLen);
        const taper = Math.max(0.22, 1 - lifeFrac * 0.78);

        // 1. Paint soft frosted-glass light transmission mask underneath crystal frond
        const maskR = (tip.gen === 0 ? 16 : (tip.gen === 1 ? 10 : 6)) * (tip.isFlash ? 1.55 : 0.92) * taper;
        mCtx.strokeStyle = tip.isFlash ? 'rgba(255, 255, 255, 0.56)' : 'rgba(255, 255, 255, 0.40)';
        mCtx.lineWidth = maskR * 2;
        mCtx.lineCap = 'round';
        mCtx.beginPath();
        mCtx.moveTo(prevX, prevY);
        mCtx.lineTo(tip.x, tip.y);
        mCtx.stroke();

        // 2. Paint crisp translucent ice crystal ridge + cool shadow + bright sunlit specular core!
        // Cool ice-blue crystalline depth edge
        dCtx.strokeStyle = tip.gen === 0 ? 'rgba(176, 214, 245, 0.52)' : 'rgba(192, 224, 248, 0.36)';
        dCtx.lineWidth = tip.width * taper * 1.9;
        dCtx.lineCap = 'round';
        dCtx.beginPath();
        dCtx.moveTo(prevX + 0.8, prevY + 0.9);
        dCtx.lineTo(tip.x + 0.8, tip.y + 0.9);
        dCtx.stroke();

        // Crisp luminous silver-white crystal spine
        dCtx.strokeStyle = tip.gen === 0 ? 'rgba(255, 255, 255, 0.92)' : (tip.gen === 1 ? 'rgba(248, 253, 255, 0.76)' : 'rgba(242, 250, 255, 0.54)');
        dCtx.lineWidth = Math.max(0.55, tip.width * taper);
        dCtx.beginPath();
        dCtx.moveTo(prevX, prevY);
        dCtx.lineTo(tip.x, tip.y);
        dCtx.stroke();

        // Tiny feathered side-whiskers directly stamped along primary/secondary arms for hyper-real frost lace!
        if (tip.gen <= 1 && step > 1.2) {
          const whiskerLen = (tip.gen === 0 ? 8.5 : 4.5) * taper * (tip.isFlash ? 1.35 : 0.95);
          dCtx.strokeStyle = 'rgba(255, 255, 255, 0.44)';
          dCtx.lineWidth = 0.65;
          for (const side of [-1, 1]) {
            const wa = tip.angle + side * (Math.PI / 3);
            dCtx.beginPath();
            dCtx.moveTo(tip.x, tip.y);
            dCtx.lineTo(tip.x + Math.cos(wa) * whiskerLen, tip.y + Math.sin(wa) * whiskerLen);
            dCtx.stroke();
          }
        }

        // Record coverage in grid
        this._markGrid(tip.x, tip.y, tip.isFlash ? 0.32 : 0.14);

        // Bud symmetric 60-degree dendritic side branches!
        if (tip.gen < 2 && tip.branchAccum >= tip.branchSpacing && (this.tips.length + newTips.length) < maxTips) {
          tip.branchAccum = 0;
          const remaining = Math.max(10, tip.maxLen - tip.grown);
          const childLen = remaining * (tip.gen === 0 ? 0.56 : 0.46) * (0.78 + Math.random() * 0.42);
          if (childLen > 8) {
            for (const side of [-1, 1]) {
              if (tip.gen === 1 && Math.random() < 0.35) continue;
              newTips.push(new CrystalTip({
                x: tip.x,
                y: tip.y,
                angle: tip.angle + side * (Math.PI / 3) + (Math.random() - 0.5) * 0.08,
                turn: tip.turn * 0.5 + (Math.random() - 0.5) * 0.16,
                speed: tip.speed * (tip.gen === 0 ? 0.82 : 0.72),
                maxLen: childLen,
                gen: tip.gen + 1,
                width: tip.width * 0.66,
                branchSpacing: tip.branchSpacing * 0.82,
                isFlash: tip.isFlash
              }));
            }
          }
        }

        // Terminate tip when maxLen reached or exits glass frame
        const outOfBounds = tip.x < pad || tip.x > this.W - pad || tip.y < pad || tip.y > this.H - pad;
        if (tip.grown >= tip.maxLen || outOfBounds) {
          this.tips.splice(i, 1);
        }
      }

      for (const nt of newTips) {
        this.tips.push(nt);
      }

      // Gently seal the frosted transmission sheet to full milky crystalline sheen during late flash-freeze
      if (this.flashActive && this.flashElapsed > 2.2 && this.flashElapsed < 5.0 && this.coverage > 0.72) {
        mCtx.save();
        mCtx.fillStyle = `rgba(255, 255, 255, ${dt * 0.42})`;
        mCtx.fillRect(this.framePad, this.framePad, this.W - this.framePad * 2, this.H - this.framePad * 2);
        mCtx.restore();
      }

      this._recalcCoverage();
    }

    draw(ctx, frostedBgCanvas, time) {
      // 1. Composite backlit frosted-glass transmission strictly inside the crystal mask!
      // Wherever ice crystals exist, warm morning sunlight diffuses luminously through the frost!
      const cCtx = this.compCtx;
      cCtx.clearRect(0, 0, this.W, this.H);
      cCtx.globalCompositeOperation = 'source-over';
      cCtx.drawImage(this.maskCanvas, 0, 0);
      cCtx.globalCompositeOperation = 'source-in';
      cCtx.drawImage(frostedBgCanvas, 0, 0);
      cCtx.globalCompositeOperation = 'source-over';

      ctx.drawImage(this.compCanvas, 0, 0);

      // 2. Overlay crisp silver-white dendritic ice crystal fern lattice!
      ctx.drawImage(this.detailCanvas, 0, 0);

      // 3. Subtle shimmering sunlit diamond-ice glints along crystal ridges
      if (this.sparkles.length > 0) {
        ctx.save();
        for (const sp of this.sparkles) {
          const tw = Math.pow(0.5 + 0.5 * Math.sin(time * sp.speed + sp.phase), 4);
          if (tw < 0.18) continue;
          const r = sp.size * (0.65 + tw * 0.65);
          ctx.globalAlpha = tw * 0.85;
          ctx.strokeStyle = sp.warm ? '#fff7dc' : '#e8f6ff';
          ctx.lineWidth = 1.1;
          // Delicate 4-point optical ice-facet star glint
          ctx.beginPath();
          ctx.moveTo(sp.x - r, sp.y); ctx.lineTo(sp.x + r, sp.y);
          ctx.moveTo(sp.x, sp.y - r); ctx.lineTo(sp.x, sp.y + r);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, r * 0.22, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  window.FrostWindow.FrostSystem = FrostSystem;
})();
