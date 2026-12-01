(function (G) {
  'use strict';

  const canvas = document.getElementById('garden-canvas');
  const ctx = canvas.getContext('2d');
  const btnSound = document.getElementById('btn-sound');
  const btnReset = document.getElementById('btn-reset');

  const audio = new G.GardenAudio();
  const particles = new G.ParticleSystem();
  const vines = new G.VineSystem();

  let textures = null;
  let bgCache = null;
  let cloudSprite = null;
  let objects = [];
  let W = 1194;
  let H = 834;
  let dpr = 1;
  let scale = 1;
  let groundMinY = 540;
  let groundMaxY = 780;

  let time = 0;
  let elapsed = 0;
  let sessionStartMs = performance.now();
  let playerBloomBonus = 0;
  let bloomCharge = 0; // 0.0 -> 1.0 triggers the ONE big change (Mass Synchronized Bloom)
  let bloomTriggeredAt = null;
  let sunBloomGlow = 0;
  let lastFrame = performance.now();

  let grassTufts = [];
  let stones = [];
  let foliageCanopy = [];

  const activePointers = new Map();

  function buildSceneDetails() {
    // Natural backyard stepping stones (飛び石)
    stones = [
      { nx: 0.44, ny: 0.87, rx: 72, ry: 22, rot: -0.04, tint: '#b5aea0' },
      { nx: 0.25, ny: 0.86, rx: 56, ry: 17, rot: 0.08, tint: '#a9a496' },
      { nx: 0.63, ny: 0.89, rx: 62, ry: 18, rot: -0.07, tint: '#b0aa9b' },
      { nx: 0.81, ny: 0.86, rx: 52, ry: 16, rot: 0.05, tint: '#a8a293' },
    ];

    // Real backyard grass & white clover tufts
    grassTufts = [];
    for (let i = 0; i < 64; i++) {
      const fg = i >= 48;
      grassTufts.push({
        nx: (i * 0.6180339887) % 1,
        ny: fg ? 0.935 + ((i * 19) % 10) * 0.0055 : 0.635 + ((i * 29) % 24) * 0.0108,
        blades: 3 + (i % 4),
        h: (fg ? 18 : 11) + (i % 7) * 2.2,
        phase: i * 1.13,
        hasClover: !fg && i % 7 === 0,
        fg,
      });
    }

    // Layered sunlit garden tree canopy behind the wooden fence
    foliageCanopy = [
      { nx: 0.06, ny: 0.14, r: 96, col: '#55843d' },
      { nx: 0.14, ny: 0.12, r: 88, col: '#679848' },
      { nx: 0.23, ny: 0.15, r: 78, col: '#5c8c41' },
      { nx: 0.30, ny: 0.18, r: 62, col: '#6fa04e' },
      { nx: 0.68, ny: 0.17, r: 76, col: '#5b8b40' },
      { nx: 0.77, ny: 0.12, r: 96, col: '#507d38' },
      { nx: 0.86, ny: 0.13, r: 92, col: '#659646' },
      { nx: 0.95, ny: 0.16, r: 84, col: '#58883e' },
    ];

    // Pre-rendered seamless soft cloud sprite (no overlapping circle seams!)
    cloudSprite = document.createElement('canvas');
    cloudSprite.width = 220;
    cloudSprite.height = 110;
    const cctx = cloudSprite.getContext('2d');
    cctx.fillStyle = '#ffffff';
    const puffs = [
      [88, 60, 32],
      [118, 52, 28],
      [146, 63, 24],
      [60, 65, 23],
      [104, 68, 28],
    ];
    for (let i = 0; i < puffs.length; i++) {
      cctx.beginPath();
      cctx.arc(puffs[i][0], puffs[i][1], puffs[i][2], 0, Math.PI * 2);
      cctx.fill();
    }
  }

  function rebuildBackgroundCache() {
    bgCache = document.createElement('canvas');
    bgCache.width = Math.round(W * dpr);
    bgCache.height = Math.round(H * dpr);
    const bctx = bgCache.getContext('2d');
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const fenceTopY = H * 0.21;
    const groundY = H * 0.64;

    // 1. Morning summer sky
    const skyGrad = bctx.createLinearGradient(0, 0, 0, fenceTopY + 40 * scale);
    skyGrad.addColorStop(0, '#78b8e2');
    skyGrad.addColorStop(0.6, '#b7ddf2');
    skyGrad.addColorStop(1, '#e4f2f7');
    bctx.fillStyle = skyGrad;
    bctx.fillRect(0, 0, W, fenceTopY + 30 * scale);

    // 2. Distant garden trees peeking over the wooden fence
    for (let i = 0; i < foliageCanopy.length; i++) {
      const f = foliageCanopy[i];
      const cx = f.nx * W;
      const cy = f.ny * H;
      const r = f.r * scale;

      const puffs = [
        [0, 0, r],
        [-r * 0.56, r * 0.24, r * 0.74],
        [r * 0.56, r * 0.22, r * 0.76],
        [-r * 0.2, -r * 0.28, r * 0.64],
      ];
      bctx.fillStyle = f.col;
      for (let p = 0; p < puffs.length; p++) {
        bctx.beginPath();
        bctx.arc(cx + puffs[p][0], cy + puffs[p][1], puffs[p][2], 0, Math.PI * 2);
        bctx.fill();
      }
      bctx.fillStyle = 'rgba(218, 240, 152, 0.2)';
      bctx.beginPath();
      bctx.arc(cx - r * 0.22, cy - r * 0.24, r * 0.52, 0, Math.PI * 2);
      bctx.fill();
    }

    // 3. Weathered cedar plank wooden backyard fence (木塀)
    bctx.save();
    bctx.fillStyle = textures.fenceWood;
    bctx.fillRect(0, fenceTopY, W, groundY - fenceTopY + 10);

    const plankW = Math.max(46, 62 * scale);
    const numPlanks = Math.ceil(W / plankW) + 1;
    for (let i = 0; i < numPlanks; i++) {
      const px = i * plankW;
      const shade = ((i * 37) % 11) - 5;
      if (shade !== 0) {
        bctx.fillStyle = shade > 0
          ? `rgba(255, 240, 214, ${shade * 0.015})`
          : `rgba(74, 52, 34, ${-shade * 0.016})`;
        bctx.fillRect(px, fenceTopY, plankW, groundY - fenceTopY);
      }
      bctx.fillStyle = 'rgba(66, 46, 28, 0.34)';
      bctx.fillRect(px, fenceTopY, 2.2, groundY - fenceTopY);
    }

    // Top fence cap rail & horizontal crossbars
    bctx.fillStyle = '#c9ab86';
    bctx.fillRect(0, fenceTopY - 4 * scale, W, 13 * scale);
    bctx.fillStyle = 'rgba(255, 244, 224, 0.36)';
    bctx.fillRect(0, fenceTopY - 4 * scale, W, 3.5 * scale);
    bctx.fillStyle = 'rgba(72, 48, 28, 0.24)';
    bctx.fillRect(0, fenceTopY + 9 * scale, W, 5 * scale);

    [fenceTopY + (groundY - fenceTopY) * 0.28, fenceTopY + (groundY - fenceTopY) * 0.78].forEach((ry) => {
      bctx.fillStyle = 'rgba(138, 108, 78, 0.42)';
      bctx.fillRect(0, ry, W, 16 * scale);
      bctx.fillStyle = 'rgba(65, 42, 24, 0.16)';
      bctx.fillRect(0, ry + 16 * scale, W, 4 * scale);
    });

    const fenceBaseShade = bctx.createLinearGradient(0, groundY - 42 * scale, 0, groundY + 12 * scale);
    fenceBaseShade.addColorStop(0, 'rgba(46, 56, 30, 0)');
    fenceBaseShade.addColorStop(1, 'rgba(46, 56, 30, 0.28)');
    bctx.fillStyle = fenceBaseShade;
    bctx.fillRect(0, groundY - 42 * scale, W, 54 * scale);
    bctx.restore();

    // 4. Backyard lawn + organically feathered central garden soil patch
    const lawnGrad = bctx.createLinearGradient(0, groundY, 0, H);
    lawnGrad.addColorStop(0, '#6f9c4a');
    lawnGrad.addColorStop(0.28, '#83aa58');
    lawnGrad.addColorStop(0.66, '#7a9e4e');
    lawnGrad.addColorStop(1, '#668842');
    bctx.fillStyle = lawnGrad;
    bctx.fillRect(0, groundY, W, H - groundY);

    const soilCanvas = document.createElement('canvas');
    soilCanvas.width = Math.round(W);
    soilCanvas.height = Math.round(H - groundY);
    const sctx = soilCanvas.getContext('2d');
    sctx.fillStyle = textures.soil;
    sctx.fillRect(0, 0, soilCanvas.width, soilCanvas.height);

    sctx.globalCompositeOperation = 'destination-in';
    sctx.save();
    sctx.translate(W * 0.5, (H * 0.83) - groundY);
    sctx.scale(1.0, 0.36);
    const maskR = W * 0.47;
    const maskGrad = sctx.createRadialGradient(0, 0, maskR * 0.32, 0, 0, maskR);
    maskGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    maskGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.48)');
    maskGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sctx.fillStyle = maskGrad;
    sctx.beginPath();
    sctx.arc(0, 0, maskR, 0, Math.PI * 2);
    sctx.fill();
    sctx.restore();
    bctx.drawImage(soilCanvas, 0, groundY);

    const groundSun = bctx.createRadialGradient(W * 0.44, H * 0.80, 20, W * 0.48, H * 0.82, W * 0.44);
    groundSun.addColorStop(0, 'rgba(255, 245, 206, 0.22)');
    groundSun.addColorStop(1, 'rgba(255, 245, 206, 0)');
    bctx.fillStyle = groundSun;
    bctx.fillRect(0, groundY, W, H - groundY);

    // Natural flat garden stepping stones (飛び石)
    for (let i = 0; i < stones.length; i++) {
      const st = stones[i];
      const sx = st.nx * W;
      const sy = st.ny * H;
      bctx.save();
      bctx.translate(sx, sy);
      bctx.rotate(st.rot);
      bctx.fillStyle = 'rgba(48, 42, 30, 0.26)';
      bctx.beginPath();
      bctx.ellipse(2 * scale, 4 * scale, st.rx * scale, st.ry * scale, 0, 0, Math.PI * 2);
      bctx.fill();
      const sg = bctx.createLinearGradient(0, -st.ry * scale, 0, st.ry * scale);
      sg.addColorStop(0, '#cfc8b8');
      sg.addColorStop(0.65, st.tint);
      sg.addColorStop(1, '#8c8678');
      bctx.fillStyle = sg;
      bctx.beginPath();
      bctx.ellipse(0, 0, st.rx * scale, st.ry * scale, 0, 0, Math.PI * 2);
      bctx.fill();
      bctx.restore();
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    W = Math.max(320, rect.width || window.innerWidth);
    H = Math.max(240, rect.height || window.innerHeight);
    dpr = Math.min(2, window.devicePixelRatio || 1);

    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    scale = Math.min(W / 1194, H / 834);
    scale = Math.max(0.55, Math.min(1.35, scale));

    groundMinY = H * 0.66;
    groundMaxY = H * 0.92;

    if (!textures) {
      textures = G.createTextures(ctx);
    }

    rebuildBackgroundCache();

    for (let i = 0; i < objects.length; i++) {
      objects[i].resize(W, H, scale);
    }
    particles.initSunMotes(W, H);
  }

  function resetGarden() {
    elapsed = 0;
    sessionStartMs = performance.now();
    playerBloomBonus = 0;
    bloomCharge = 0;
    bloomTriggeredAt = null;
    sunBloomGlow = 0;
    activePointers.clear();

    objects = G.createGardenObjects();
    for (let i = 0; i < objects.length; i++) {
      objects[i].resize(W, H, scale);
    }
    particles.reset();
    particles.initSunMotes(W, H);

    const pot = objects.find((o) => o.kind === 'pot');
    vines.reset(pot, W, H, scale);

    btnReset.classList.add('hidden');
  }

  function drawBackyard(ctx) {
    if (bgCache) {
      ctx.drawImage(bgCache, 0, 0, W, H);
    }

    const fenceTopY = H * 0.21;
    const groundY = H * 0.64;

    // Soft warm morning sun glow at top-left (brightens gently during bloom wave)
    const sunGrad = ctx.createRadialGradient(W * 0.12, H * 0.04, 10, W * 0.12, H * 0.04, W * 0.42);
    sunGrad.addColorStop(0, `rgba(255, 251, 224, ${0.52 + sunBloomGlow * 0.18})`);
    sunGrad.addColorStop(0.5, `rgba(255, 246, 210, ${0.15 + sunBloomGlow * 0.08})`);
    sunGrad.addColorStop(1, 'rgba(255, 246, 210, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, W, H * 0.52);

    // Seamless drifting clouds
    if (cloudSprite) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      const cw1 = 190 * scale;
      const ch1 = 95 * scale;
      const cx1 = ((W * 0.34 + time * 4.5) % (W + 260)) - 130;
      ctx.drawImage(cloudSprite, cx1 - cw1 * 0.5, H * 0.085 - ch1 * 0.5, cw1, ch1);

      const cw2 = 150 * scale;
      const ch2 = 75 * scale;
      const cx2 = ((W * 0.76 + time * 3.1) % (W + 260)) - 130;
      ctx.drawImage(cloudSprite, cx2 - cw2 * 0.5, H * 0.105 - ch2 * 0.5, cw2, ch2);
      ctx.restore();
    }

    // Soft feathered dappled sunlight (木漏れ日) drifting across cedar fence
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const bx = ((i * 0.25 + 0.12) * W) + Math.sin(time * 0.55 + i * 1.4) * 14 * scale;
      const by = fenceTopY + (0.28 + (i % 2) * 0.32) * (groundY - fenceTopY) + Math.cos(time * 0.45 + i) * 5 * scale;
      const r = (56 + (i % 2) * 20) * scale;
      const g = ctx.createRadialGradient(bx, by, r * 0.05, bx, by, r);
      g.addColorStop(0, `rgba(255, 250, 214, ${0.15 + sunBloomGlow * 0.08})`);
      g.addColorStop(1, 'rgba(255, 250, 214, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    drawGrassLayer(ctx, false);
  }

  function drawGrassLayer(ctx, foreground) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < grassTufts.length; i++) {
      const t = grassTufts[i];
      if (t.fg !== foreground) continue;
      const gx = t.nx * W;
      const gy = t.ny * H;
      const sway = Math.sin(time * 1.8 + t.phase) * 3.5 * scale;
      for (let b = 0; b < t.blades; b++) {
        const f = (b / Math.max(1, t.blades - 1)) - 0.5;
        const bh = t.h * scale * (0.8 + (b % 2) * 0.28);
        ctx.beginPath();
        ctx.moveTo(gx + f * 7 * scale, gy);
        ctx.quadraticCurveTo(
          gx + f * 12 * scale + sway * 0.5,
          gy - bh * 0.6,
          gx + f * 18 * scale + sway,
          gy - bh
        );
        ctx.strokeStyle = foreground ? '#4f7f34' : (b % 2 === 0 ? '#5c8c3e' : '#73a44a');
        ctx.lineWidth = (foreground ? 2.4 : 1.7) * scale;
        ctx.stroke();
      }
      if (t.hasClover) {
        ctx.fillStyle = 'rgba(255, 253, 244, 0.85)';
        ctx.beginPath();
        ctx.arc(gx + sway * 0.5, gy - t.h * scale * 0.85, 2.8 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawMorningSunbeams(ctx) {
    ctx.save();
    const alpha = 0.045 + sunBloomGlow * 0.055;
    for (let i = 0; i < 3; i++) {
      const sx = W * (0.04 + i * 0.16) + Math.sin(time * 0.28 + i) * 18 * scale;
      const grad = ctx.createLinearGradient(sx, 0, sx + W * 0.35, H * 0.88);
      grad.addColorStop(0, `rgba(255, 250, 220, ${alpha * 1.6})`);
      grad.addColorStop(0.65, `rgba(255, 248, 214, ${alpha * 0.55})`);
      grad.addColorStop(1, 'rgba(255, 248, 214, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + W * 0.11, 0);
      ctx.lineTo(sx + W * 0.44, H);
      ctx.lineTo(sx + W * 0.25, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /* ============================================================
     Touch & Mouse Interaction (Tap & Drag only — super forgiving)
     ============================================================ */

  function getPointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  function findTopObjectAt(px, py) {
    const sorted = objects.slice().sort((a, b) => b.y - a.y);
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].hitTest(px, py)) return sorted[i];
    }
    return null;
  }

  function sprinkleWater(x, y, fromCan = null) {
    if (fromCan) {
      const spout = fromCan.localToWorld(-92, -92);
      particles.spawnWaterSprinkle(spout.x, spout.y, scale, 22, true);
      vines.addGrowthBurst(spout.x - 45 * scale, spout.y + 55 * scale, 1.45);
      audio.playSprinkle();
      playerBloomBonus += 0.055;
    } else {
      particles.spawnWaterSprinkle(x, y, scale, 14, false);
      vines.addGrowthBurst(x, y, 1.0);
      audio.playWaterDrop(0.95 + Math.random() * 0.25, 0.14);
      playerBloomBonus += 0.035;
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {}

    const pos = getPointerPos(e);

    if (vines.bloomTriggered && vines.tapFlowerAt(pos.x, pos.y, scale, particles, audio)) {
      activePointers.set(e.pointerId, {
        obj: null,
        startX: pos.x,
        startY: pos.y,
        lastX: pos.x,
        lastY: pos.y,
        moved: false,
        lastSprinkleTime: time,
      });
      return;
    }

    const hitObj = findTopObjectAt(pos.x, pos.y);
    if (hitObj && hitObj.draggable && !hitObj.dragging) {
      hitObj.dragging = true;
      hitObj.pointerId = e.pointerId;
      hitObj.dragOffsetX = hitObj.x - pos.x;
      hitObj.dragOffsetY = hitObj.y - pos.y;
      audio.playObjectSound(hitObj.kind, false);
      if (hitObj.kind === 'bicycle') hitObj.bellTimer = 0.55;

      activePointers.set(e.pointerId, {
        obj: hitObj,
        startX: pos.x,
        startY: pos.y,
        lastX: pos.x,
        lastY: pos.y,
        moved: false,
        lastSprinkleTime: time,
      });
      return;
    }

    if (hitObj && hitObj.kind === 'pot') {
      hitObj.nudge(0.6);
      audio.playObjectSound('pot', false);
    }
    sprinkleWater(pos.x, pos.y, null);

    activePointers.set(e.pointerId, {
      obj: null,
      startX: pos.x,
      startY: pos.y,
      lastX: pos.x,
      lastY: pos.y,
      moved: false,
      lastSprinkleTime: time,
    });
  });

  canvas.addEventListener('pointermove', (e) => {
    const st = activePointers.get(e.pointerId);
    if (!st) return;
    e.preventDefault();

    const pos = getPointerPos(e);
    const dist = Math.hypot(pos.x - st.startX, pos.y - st.startY);
    if (dist > 14) st.moved = true;

    if (st.obj) {
      const margin = 50 * scale;
      st.obj.x = Math.max(margin, Math.min(W - margin, pos.x + st.obj.dragOffsetX));
      st.obj.y = Math.max(groundMinY - 12 * scale, Math.min(groundMaxY + 12 * scale, pos.y + st.obj.dragOffsetY));
      st.obj.syncNormalized(W, H);
    } else if (st.moved && time - st.lastSprinkleTime > 0.16) {
      st.lastSprinkleTime = time;
      particles.spawnWaterSprinkle(pos.x, pos.y, scale, 7, false);
      vines.addGrowthBurst(pos.x, pos.y, 0.55);
      audio.playWaterDrop(1.0 + Math.random() * 0.3, 0.08);
      playerBloomBonus += 0.016;
    }

    st.lastX = pos.x;
    st.lastY = pos.y;
  });

  function releasePointer(e) {
    const st = activePointers.get(e.pointerId);
    if (!st) return;
    activePointers.delete(e.pointerId);

    if (st.obj) {
      const obj = st.obj;
      obj.dragging = false;
      obj.pointerId = null;
      obj.syncNormalized(W, H);

      if (!st.moved) {
        obj.nudge(1.0);
        if (obj.kind === 'wateringCan') {
          sprinkleWater(obj.x, obj.y, obj);
        } else {
          vines.addGrowthBurst(obj.x, obj.y - obj.height * 0.5 * scale, 0.75);
          playerBloomBonus += 0.03;
        }
      } else {
        audio.playObjectSound(obj.kind, true);
        particles.spawnLandPuff(obj.x, obj.y, scale);
        vines.addGrowthBurst(obj.x, obj.y - obj.height * 0.45 * scale, 1.35);
        playerBloomBonus += 0.05;
      }
    }
  }

  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);

  btnSound.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.unlock();
    const nextMuted = !audio.muted;
    audio.setMuted(nextMuted);
    btnSound.classList.toggle('muted', nextMuted);
  });

  btnReset.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.unlock();
    audio.playWaterDrop(1.1, 0.14);
    resetGarden();
  });

  /* ============================================================
     Main Animation Loop
     ============================================================ */

  function update(dt, realDt, now) {
    time += dt;
    elapsed = (now - sessionStartMs) / 1000;

    // Wall-clock automatic fallback (guaranteed by ~42s even with zero touches or low FPS!)
    // plus accumulated player actions (water splashes & object placements accelerate bloom to ~20-32s!)
    if (!vines.bloomTriggered) {
      bloomCharge = Math.min(1.0, (elapsed / 42.0) + playerBloomBonus);
      if (bloomCharge >= 1.0) {
        bloomTriggeredAt = elapsed;
        vines.triggerBloomWave(scale, objects, audio);
      }
    } else {
      sunBloomGlow = Math.min(1.0, sunBloomGlow + realDt * 0.35);
      if (vines.bloomComplete && btnReset.classList.contains('hidden')) {
        btnReset.classList.remove('hidden');
      }
    }

    for (let i = 0; i < objects.length; i++) {
      objects[i].update(dt, W, H, groundMinY, groundMaxY);
    }

    vines.update(dt, time, W, H, scale, objects, bloomCharge, particles, audio, realDt);
    particles.update(dt, W, H, groundMinY, scale, audio);
  }

  function render() {
    drawBackyard(ctx);
    particles.drawGroundEffects(ctx);

    const sortedObjects = objects.slice().sort((a, b) => a.y - b.y);
    for (let i = 0; i < sortedObjects.length; i++) {
      sortedObjects[i].drawShadow(ctx);
    }
    for (let i = 0; i < sortedObjects.length; i++) {
      sortedObjects[i].draw(ctx, textures, time);
    }

    vines.draw(ctx, time, scale, bloomCharge);
    drawGrassLayer(ctx, true);
    particles.drawForegroundEffects(ctx);
    drawMorningSunbeams(ctx);
  }

  function loop(now) {
    const rawDt = Math.max(0.001, (now - lastFrame) / 1000);
    const dt = Math.min(0.05, rawDt);
    lastFrame = now;
    update(dt, rawDt, now);
    render();
    requestAnimationFrame(loop);
  }

  window.__gardenDebug = {
    getState: () => ({
      elapsed: Number(elapsed.toFixed(2)),
      bloomCharge: Number(bloomCharge.toFixed(3)),
      bloomTriggered: vines.bloomTriggered,
      bloomTriggeredAt: bloomTriggeredAt !== null ? Number(bloomTriggeredAt.toFixed(2)) : null,
      bloomComplete: vines.bloomComplete,
      branchCount: vines.branches.length,
      leafCount: vines.leaves.length,
      flowerCount: vines.flowers.length,
      totalBloomed: vines.totalBloomed,
      climbedObjects: Array.from(vines.climbedObjects),
    }),
  };

  window.addEventListener('resize', resize);

  buildSceneDetails();
  resize();
  resetGarden();
  requestAnimationFrame(loop);
})(window.GardenGame);
