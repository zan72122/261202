(function (G) {
  'use strict';

  const canvas = document.getElementById('sandbox-canvas');
  const ctx = canvas.getContext('2d');
  const btnSound = document.getElementById('btn-sound');
  const btnReset = document.getElementById('btn-reset');

  const audio = new G.SandboxAudio();
  const sim = new G.SandWaterSim();
  const props = new G.SandboxProps();

  let frameCanvas = null;
  let fineGrainPattern = null;

  let W = 1194;
  let H = 834;
  let dpr = 1;
  let scale = 1;
  let pad = 26;
  let innerW = 1142;
  let innerH = 782;

  let time = 0;
  let sessionStartMs = performance.now();
  let lastFrame = performance.now();
  let sandCarveSoundDecay = 0;
  let sandCarveWasWet = false;

  // Multi-touch pointer state: pointerId -> { startX, startY, lastX, lastY, moved, lastRippleTime }
  const activePointers = new Map();

  function buildFineSandGrainPattern(context) {
    // High-DPI micro-quartz grain overlay so upscaled 240x168 heightmap looks razor-crisp on iPad Retina!
    const sz = 128;
    const c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    const g = c.getContext('2d');
    const img = g.createImageData(sz, sz);
    const d = img.data;
    for (let i = 0; i < sz * sz; i++) {
      const r = Math.random();
      const idx = i * 4;
      if (r < 0.24) {
        // Subtle dark quartz speck
        d[idx] = 78;
        d[idx + 1] = 58;
        d[idx + 2] = 36;
        d[idx + 3] = 22;
      } else if (r > 0.84) {
        // Subtle sunlit pale silica glint
        d[idx] = 255;
        d[idx + 1] = 248;
        d[idx + 2] = 230;
        d[idx + 3] = 26;
      } else {
        d[idx + 3] = 0;
      }
    }
    g.putImageData(img, 0, 0);
    return context.createPattern(c, 'repeat');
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

    pad = Math.round(26 * scale);
    innerW = W - pad * 2;
    innerH = H - pad * 2;

    if (!fineGrainPattern) {
      fineGrainPattern = buildFineSandGrainPattern(ctx);
    }
    frameCanvas = G.buildTimberFrame(W, H, dpr, pad, scale);
  }

  function resetSandbox() {
    sessionStartMs = performance.now();
    activePointers.clear();
    sim.reset();
    props.reset();
    btnReset.classList.add('hidden');
  }

  function screenToNorm(px, py) {
    return {
      nx: Math.max(0.01, Math.min(0.99, (px - pad) / innerW)),
      ny: Math.max(0.01, Math.min(0.99, (py - pad) / innerH)),
    };
  }

  function screenToGrid(px, py) {
    const { nx, ny } = screenToNorm(px, py);
    return {
      gx: nx * sim.gw,
      gy: ny * sim.gh,
      nx,
      ny,
    };
  }

  function isOnFaucet(px, py) {
    return px < pad + innerW * 0.16 && py < pad + innerH * 0.22;
  }

  function getPointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  /* ============================================================
     Multi-Touch Sand Sculpting & Water Splashing (Tap & Drag only)
     ============================================================ */

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {}

    const pos = getPointerPos(e);
    activePointers.set(e.pointerId, {
      startX: pos.x,
      startY: pos.y,
      lastX: pos.x,
      lastY: pos.y,
      moved: false,
      lastRippleTime: time,
    });

    if (isOnFaucet(pos.x, pos.y)) {
      props.faucetTurn = 1.0;
      const fx = sim.basinCx + 2;
      const fy = sim.basinCy + 2;
      sim.splashWater(fx, fy, 15, 0.55);
      sim.addPlayerActivity(0.14);
      props.spawnRipple(fx / sim.gw, fy / sim.gh, 64, 0.65);
      props.spawnSpray(pad + innerW * 0.118, pad + innerH * 0.185, scale, 12);
      audio.playSplash(1.1, -0.65);
      return;
    }

    // Immediate gentle carve/dimple on touch down so sand feels alive right away
    const g = screenToGrid(pos.x, pos.y);
    const res = sim.carveSand(g.gx, g.gy, 10.5, 0.085);
    if (res.hitWater) {
      props.spawnRipple(g.nx, g.ny, 48, 0.6);
      props.spawnSpray(pos.x, pos.y, scale, 7);
      props.nudgeFloatersNear(g.nx, g.ny, 0, 0, true);
      audio.playSplash(0.85, (g.nx - 0.5) * 1.6);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const st = activePointers.get(e.pointerId);
    if (!st) return;
    e.preventDefault();

    const pos = getPointerPos(e);
    const dx = pos.x - st.lastX;
    const dy = pos.y - st.lastY;
    const stepDist = Math.hypot(dx, dy);
    if (Math.hypot(pos.x - st.startX, pos.y - st.startY) > 10) {
      st.moved = true;
    }

    if (stepDist > 1.5) {
      // Interpolate smoothly along drag stroke so carved rivers are continuous and buttery smooth!
      const segs = Math.max(1, Math.min(12, Math.ceil(stepDist / 9)));
      let anyWater = false;
      for (let s = 1; s <= segs; s++) {
        const f = s / segs;
        const ix = st.lastX + dx * f;
        const iy = st.lastY + dy * f;
        const g = screenToGrid(ix, iy);
        const res = sim.carveSand(g.gx, g.gy, 11.5, 0.115 / Math.sqrt(segs));
        if (res.hitWater) anyWater = true;
      }

      const endG = screenToGrid(pos.x, pos.y);
      sim.addPlayerActivity(Math.min(0.012, stepDist * 0.00028));
      props.nudgeFloatersNear(endG.nx, endG.ny, (dx / innerW) * 12, (dy / innerH) * 12, false);

      sandCarveSoundDecay = Math.min(1, stepDist / 18);
      sandCarveWasWet = anyWater;

      if (anyWater && time - st.lastRippleTime > 0.12) {
        st.lastRippleTime = time;
        props.spawnRipple(endG.nx, endG.ny, 42, 0.52);
        props.spawnSpray(pos.x, pos.y, scale, 5);
        audio.playSplash(0.62, (endG.nx - 0.5) * 1.6);
      }
    }

    st.lastX = pos.x;
    st.lastY = pos.y;
  });

  function onPointerUp(e) {
    const st = activePointers.get(e.pointerId);
    if (!st) return;
    activePointers.delete(e.pointerId);

    // Quick tap (didn't drag): joyful scoop of sparkling water splashed onto that spot!
    if (!st.moved && !isOnFaucet(st.lastX, st.lastY)) {
      const g = screenToGrid(st.lastX, st.lastY);
      sim.splashWater(g.gx, g.gy, 10, 0.34);
      sim.addPlayerActivity(0.075);
      props.spawnRipple(g.nx, g.ny, 54, 0.65);
      props.spawnSpray(st.lastX, st.lastY, scale, 10);
      props.nudgeFloatersNear(g.nx, g.ny, 0, 0, true);
      audio.playSplash(0.95, (g.nx - 0.5) * 1.6);
    }
  }

  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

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
    audio.playSplash(0.8, 0);
    resetSandbox();
  });

  /* ============================================================
     Main Loop & High-Craft Composite Render
     ============================================================ */

  function render() {
    // 1. Render real-time per-pixel sunlit sand + optical shallow-water buffer
    sim.renderToBuffer(time);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sim.simCanvas, pad, pad, innerW, innerH);

    // 2. Crisp Retina quartz sand grain micro-texture overlay
    if (fineGrainPattern) {
      ctx.save();
      ctx.fillStyle = fineGrainPattern;
      ctx.fillRect(pad, pad, innerW, innerH);
      ctx.restore();
    }

    // 3. Weathered cedar park sandbox timber frame & inner beam shadows
    if (frameCanvas) {
      ctx.drawImage(frameCanvas, 0, 0, W, H);
    }

    // 4. Smooth wettable river pebbles, water ripples, floating bamboo-leaf boats & leaves, brass faucet!
    props.drawAll(ctx, sim, pad, innerW, innerH, scale, time);

    // 5. Subtle warm afternoon park sunlight gradient across the whole sandbox
    const sunWash = ctx.createLinearGradient(0, 0, W, H);
    sunWash.addColorStop(0, 'rgba(255, 250, 224, 0.08)');
    sunWash.addColorStop(0.55, 'rgba(255, 248, 220, 0)');
    sunWash.addColorStop(1, 'rgba(54, 38, 20, 0.08)');
    ctx.fillStyle = sunWash;
    ctx.fillRect(0, 0, W, H);
  }

  function loop(now) {
    const rawDt = Math.max(0.001, (now - lastFrame) / 1000);
    const dt = Math.min(0.04, rawDt);
    const realElapsed = Math.max(0, (now - sessionStartMs) / 1000);
    lastFrame = now;
    time += dt;

    sim.step(dt, rawDt, realElapsed, audio);
    props.update(dt, sim, scale);

    // Smoothly decay live sand-carving sound when finger stops moving
    sandCarveSoundDecay = Math.max(0, sandCarveSoundDecay - dt * 6.5);
    audio.setSandCarve(sandCarveSoundDecay, sandCarveWasWet);

    if (sim.floodEstablished && btnReset.classList.contains('hidden')) {
      btnReset.classList.remove('hidden');
    }

    render();
    requestAnimationFrame(loop);
  }

  window.__sandboxDebug = {
    getState: () => ({
      elapsed: Number(Math.max(0, (performance.now() - sessionStartMs) / 1000).toFixed(2)),
      floodTriggered: sim.floodTriggered,
      floodTriggeredAt: sim.floodTriggeredAt !== null ? Number(sim.floodTriggeredAt.toFixed(2)) : null,
      floodEstablished: sim.floodEstablished,
      waterCoverage: Number(sim.waterCoverage.toFixed(3)),
      outsideWaterRatio: Number(sim.outsideWaterRatio.toFixed(3)),
      floatingCount: props.floaters.filter((f) => f.floating).length,
      totalFloaters: props.floaters.length,
    }),
  };

  window.addEventListener('resize', resize);

  resize();
  resetSandbox();
  requestAnimationFrame(loop);
})(window.SandboxGame);
