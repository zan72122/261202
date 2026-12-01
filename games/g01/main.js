// Main Game Loop, Touch/Drag Interaction & State Machine for Kitchen Mochi Toy
(function () {
  'use strict';

  const STAGE_W = 1280;
  const STAGE_H = 860;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');

  const audio = new window.KitchenAudio();
  const textures = window.KitchenTextures.createAll();
  const kitchen = new window.KitchenScene(textures);
  const mochi = new window.SoftMochi(kitchen.grill.cx, kitchen.grill.cy - 2, textures);

  // Viewport transform state
  const view = { width: STAGE_W, height: STAGE_H, scale: 1, ox: 0, oy: 0, dpr: 1 };

  function resize() {
    const vw = window.innerWidth || 1194;
    const vh = window.innerHeight || 834;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.style.width = vw + 'px';
    canvas.style.height = vh + 'px';

    const scale = Math.min(vw / STAGE_W, vh / STAGE_H);
    view.width = vw;
    view.height = vh;
    view.scale = scale;
    view.ox = (vw - STAGE_W * scale) * 0.5;
    view.oy = (vh - STAGE_H * scale) * 0.5;
    view.dpr = dpr;
  }

  function screenToStage(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.ox) / view.scale,
      y: (clientY - rect.top - view.oy) / view.scale,
    };
  }

  window.addEventListener('resize', resize);
  resize();

  // Game state
  const state = {
    phase: 'WARMING',        // 'WARMING' | 'INFLATING' | 'GIANT' | 'SWAPPING'
    elapsed: 0,              // total seconds since current mochi started
    sessionTime: 0,          // total seconds since page load
    flameLevel: 0.45,        // 0.35 (low blue) .. 1.0 (strong blue) — never turns off completely
    inflateTime: 0,          // seconds elapsed inside INFLATING
    inflateDuration: 5.4,    // smooth dramatic 5.4s colossal swell!
    giantTime: 0,            // seconds spent in GIANT state
    swapTime: 0,             // seconds inside SWAPPING
    bigChangeStartedAt: null,
    bigChangeFinishedAt: null,
    lastPokeHeatTime: -10,
    nextCrackleTime: 0.6,
    lastLeverNotch: 1,
    activePointerId: null,
    dragTarget: null,        // 'mochi' | 'lever' | 'spare'
    dragStartX: 0,
    dragStartY: 0,
    flippedThisDrag: false,
    interactionCount: 0,
  };

  function addHeat(amount) {
    if (state.phase !== 'WARMING') return;
    mochi.heat = clamp(mochi.heat + amount, 0, 1);
  }

  function startBigInflation() {
    if (state.phase !== 'WARMING') return;
    state.phase = 'INFLATING';
    state.inflateTime = 0;
    if (state.bigChangeStartedAt === null) {
      state.bigChangeStartedAt = state.sessionTime;
    }
    audio.playBigInflation();

    // Initial celebratory steam burst & soft upward pressure impulse
    const b = mochi.getBounds();
    kitchen.spawnSteam(b.cx, b.minY + 4, 9, 1.25);
    mochi.applyPoke(b.cx, b.maxY, 0.75);
  }

  function startSwapFreshMochi() {
    if (state.phase !== 'GIANT') return;
    state.phase = 'SWAPPING';
    state.swapTime = 0;
    mochi.exiting = true;
    mochi.exitProgress = 0;
    audio.playDeflateSigh();
    const b = mochi.getBounds();
    kitchen.spawnSteam(b.cx, b.minY + 20, 8, 1.1);
  }

  function updateLeverFromX(stageX) {
    const { x1, x2 } = kitchen.lever;
    const norm = clamp((stageX - x1) / (x2 - x1), 0, 1);
    const newFlame = 0.35 + norm * 0.65;
    state.flameLevel = newFlame;
    audio.setFlameLevel(newFlame);

    const notch = Math.round(norm * 4);
    if (notch !== state.lastLeverNotch) {
      state.lastLeverNotch = notch;
      audio.playLeverClick(newFlame);
    }
  }

  // Hit-testing helpers (generous sizes for 5-year-old fingers!)
  function hitLever(x, y) {
    const { x1, x2, y: ly } = kitchen.lever;
    return x >= x1 - 75 && x <= x2 + 75 && y >= ly - 65 && y <= ly + 70;
  }

  function hitSoyBottle(x, y) {
    const sb = kitchen.soyBottle;
    return Math.hypot(x - sb.x, y - (sb.y + 12)) <= 84;
  }

  function hitSpareMochi(x, y) {
    const b = kitchen.cuttingBoard;
    return x >= b.x - 12 && x <= b.x + b.w + 12 && y >= b.y - 18 && y <= b.y + b.h + 18;
  }

  function hitLadle(x, y) {
    return Math.hypot(x - kitchen.ladle.x, y - (kitchen.ladle.y + 110)) <= 64;
  }

  function hitWhisk(x, y) {
    return Math.hypot(x - kitchen.whisk.x, y - (kitchen.whisk.y + 110)) <= 56;
  }

  function hitBasil(x, y) {
    return Math.hypot(x - kitchen.basil.x, y - (kitchen.basil.y - 44)) <= 68;
  }

  function handlePointerDown(e) {
    e.preventDefault();
    audio.unlock();
    state.interactionCount++;

    const pt = screenToStage(e.clientX, e.clientY);

    // 1. Stove flame slider lever (highest priority at bottom panel)
    if (hitLever(pt.x, pt.y)) {
      state.activePointerId = e.pointerId;
      state.dragTarget = 'lever';
      updateLeverFromX(pt.x);
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      return;
    }

    // 2. Hero Mochi (generous forgiving touch zone!)
    if (mochi.hitTest(pt.x, pt.y, 44) && state.phase !== 'SWAPPING') {
      state.activePointerId = e.pointerId;
      state.dragTarget = 'mochi';
      state.dragStartX = pt.x;
      state.dragStartY = pt.y;
      state.flippedThisDrag = false;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}

      const feel = mochi.applyPoke(pt.x, pt.y, 1.0);
      mochi.startDrag(pt.x, pt.y);

      if (feel === 'hard') {
        audio.playHardTap(1.0);
      } else if (feel === 'soft') {
        audio.playSoftPoke(mochi.heat);
        kitchen.spawnSteam(pt.x, pt.y - 10, 2, 0.75);
      } else {
        audio.playGiantBounce(1.0);
        const fissures = mochi.getSteamFissures();
        const fp = fissures[Math.floor(Math.random() * fissures.length)];
        kitchen.spawnSteam(fp.x, fp.y, 4, 1.35);
      }

      // Accumulate warmth from playful poking (debounced slightly so build-up stays delightful)
      if (state.phase === 'WARMING' && state.sessionTime - state.lastPokeHeatTime > 0.16) {
        state.lastPokeHeatTime = state.sessionTime;
        addHeat(0.052);
      }
      return;
    }

    // 3. Soy sauce dispenser bottle (right side)
    if (hitSoyBottle(pt.x, pt.y)) {
      const b = mochi.getBounds();
      if (kitchen.triggerSoyPour(b.cx, b.minY + b.h * 0.32)) {
        addHeat(0.038);
      }
      return;
    }

    // 4. Cutting board & spare cold mochi (left side)
    if (hitSpareMochi(pt.x, pt.y)) {
      kitchen.bumpSpareMochi();
      audio.playHardTap(1.16);
      if (state.phase === 'GIANT' && state.giantTime >= 3.5) {
        startSwapFreshMochi();
      }
      return;
    }

    // 5. Ambient real kitchen props (hanging ladle, whisk, potted basil)
    if (hitLadle(pt.x, pt.y)) {
      kitchen.bumpLadle();
      audio.playUtensilClink(false);
      return;
    }
    if (hitWhisk(pt.x, pt.y)) {
      kitchen.bumpWhisk();
      audio.playUtensilClink(true);
      return;
    }
    if (hitBasil(pt.x, pt.y)) {
      kitchen.bumpBasil();
      audio.playSteamPuff(0.28);
      return;
    }

    // 6. Forgiving fallback: tapping anywhere near the stove/grill gently nudges the mochi & adds warmth!
    if (pt.y > 260 && pt.y < 735 && state.phase !== 'SWAPPING') {
      const b = mochi.getBounds();
      const feel = mochi.applyPoke(b.cx + (pt.x - b.cx) * 0.35, b.cy, 0.72);
      if (feel === 'hard') audio.playHardTap(0.95);
      else if (feel === 'soft') audio.playSoftPoke(mochi.heat);
      else audio.playGiantBounce(0.75);

      if (state.phase === 'WARMING' && state.sessionTime - state.lastPokeHeatTime > 0.2) {
        state.lastPokeHeatTime = state.sessionTime;
        addHeat(0.036);
      }
    }
  }

  function handlePointerMove(e) {
    if (e.pointerId !== state.activePointerId) return;
    e.preventDefault();
    const pt = screenToStage(e.clientX, e.clientY);

    if (state.dragTarget === 'lever') {
      updateLeverFromX(pt.x);
      return;
    }

    if (state.dragTarget === 'mochi') {
      mochi.moveDrag(pt.x, pt.y);

      const dx = pt.x - state.dragStartX;
      const dy = pt.y - state.dragStartY;
      const dist = Math.hypot(dx, dy);

      // Gentle sliding when small & cold
      if (state.phase === 'WARMING' && mochi.heat < 0.85) {
        mochi.slideVx += clamp(dx * 1.2, -160, 160) * 0.08;
      }

      // Flipping the mochi with a playful upward/sideways drag while still small!
      if (!state.flippedThisDrag && state.phase === 'WARMING' && dist > 62) {
        state.flippedThisDrag = true;
        if (mochi.triggerFlip()) {
          audio.playWireClack();
          addHeat(0.068);
          const b = mochi.getBounds();
          kitchen.spawnSteam(b.cx, b.minY, 3, 0.85);
        }
      }
    }
  }

  function handlePointerUp(e) {
    if (e.pointerId !== state.activePointerId) return;
    if (state.dragTarget === 'mochi') {
      const wasInflated = mochi.inflate > 0.35;
      mochi.endDrag();
      if (wasInflated) {
        audio.playGiantBounce(0.68);
      }
    }
    state.activePointerId = null;
    state.dragTarget = null;
  }

  canvas.addEventListener('pointerdown', handlePointerDown, { passive: false });
  canvas.addEventListener('pointermove', handlePointerMove, { passive: false });
  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointercancel', handlePointerUp);

  // Main simulation tick (realDt tracks wall-clock heating/timers; physDt stays <= 0.04s for spring stability!)
  function step(realDt, physDt) {
    state.sessionTime += realDt;
    state.elapsed += realDt;

    if (state.phase === 'WARMING') {
      // Passive heat accumulation driven by real blue gas flame (guaranteed <= 40s wall-clock even untouched!)
      const flameNorm = clamp((state.flameLevel - 0.35) / 0.65, 0, 1);
      const passiveRate = 0.025 + flameNorm * 0.032; // 0.025/s at min (40s), 0.030/s default (33s), 0.057/s max (17.5s)
      mochi.heat = clamp(mochi.heat + passiveRate * realDt, 0, 1);

      // Subtle anticipatory toasted crust crackles as heat builds past 0.60
      if (mochi.heat > 0.60) {
        state.nextCrackleTime -= realDt;
        if (state.nextCrackleTime <= 0) {
          state.nextCrackleTime = 0.45 + Math.random() * (1.25 - mochi.heat * 0.7);
          audio.playCrackle(0.55 + mochi.heat * 0.45);
          const b = mochi.getBounds();
          kitchen.spawnSteam(b.cx + (Math.random() - 0.5) * 60, b.minY + 4, 1, 0.8);
        }
      }

      if (mochi.heat >= 1.0) {
        startBigInflation();
      }
    } else if (state.phase === 'INFLATING') {
      state.inflateTime += realDt;
      const u = clamp(state.inflateTime / state.inflateDuration, 0, 1);

      // Smooth organic steam-expansion curve: brief tension crackle then massive lush swell!
      if (u < 0.12) {
        mochi.inflate = (u / 0.12) * 0.09;
      } else {
        const k = (u - 0.12) / 0.88;
        // S-curve with eager middle swell
        mochi.inflate = 0.09 + 0.91 * (k * k * (3 - 2 * k));
      }

      // Rich curling steam plumes while swelling
      if (Math.random() < physDt * 7.5) {
        const fissures = mochi.getSteamFissures();
        const fp = fissures[Math.floor(Math.random() * fissures.length)];
        kitchen.spawnSteam(fp.x, fp.y, 1, 1.35);
      }

      if (u >= 1.0) {
        mochi.inflate = 1.0;
        state.phase = 'GIANT';
        state.giantTime = 0;
        if (state.bigChangeFinishedAt === null) {
          state.bigChangeFinishedAt = state.sessionTime;
        }
      }
    } else if (state.phase === 'GIANT') {
      state.giantTime += realDt;
    } else if (state.phase === 'SWAPPING') {
      state.swapTime += realDt;
      if (state.swapTime >= 0.85) {
        kitchen.servedCount++;
        mochi.resetFresh();
        state.phase = 'WARMING';
        state.elapsed = 0;
        state.inflateTime = 0;
        state.giantTime = 0;
        audio.playHardTap(1.0);
        audio.playWireClack();
      }
    }

    mochi.update(physDt);
    kitchen.update(physDt, state.flameLevel, mochi, (sx, sy) => {
      mochi.addSoySpot(sx, sy);
      audio.playSoySizzle();
    });
  }

  function render() {
    ctx.save();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);

    // Clear subtle warm fallback
    ctx.fillStyle = '#e8dfd1';
    ctx.fillRect(0, 0, view.width, view.height);

    // Transform into virtual 1280x860 kitchen stage coordinates
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);

    const canSwapFresh = state.phase === 'GIANT' && state.giantTime >= 3.5;
    kitchen.drawBackdrop(ctx, state.flameLevel, canSwapFresh, mochi);
    mochi.draw(ctx, kitchen.thermalGlow);
    kitchen.drawForeground(ctx, state.flameLevel, state.dragTarget === 'lever');

    ctx.restore();
  }

  let lastTs = performance.now();
  function frame(now) {
    const rawDt = Math.max(0.001, (now - lastTs) / 1000);
    const realDt = Math.min(0.25, rawDt);
    const physDt = Math.min(0.04, rawDt);
    lastTs = now;
    step(realDt, physDt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Clean read-only inspection hook for automated playtesting
  window.__MOCHI_GAME__ = {
    getState() {
      const b = mochi.getBounds();
      return {
        phase: state.phase,
        sessionTime: Number(state.sessionTime.toFixed(2)),
        elapsed: Number(state.elapsed.toFixed(2)),
        heat: Number(mochi.heat.toFixed(3)),
        inflate: Number(mochi.inflate.toFixed(3)),
        flameLevel: Number(state.flameLevel.toFixed(3)),
        bigChangeStartedAt: state.bigChangeStartedAt,
        bigChangeFinishedAt: state.bigChangeFinishedAt,
        mochiWidth: Number(b.w.toFixed(1)),
        mochiHeight: Number(b.h.toFixed(1)),
        soySpots: mochi.soySpots.length,
        servedCount: kitchen.servedCount,
        interactionCount: state.interactionCount,
      };
    },
    stageToScreen(x, y) {
      return {
        x: view.ox + x * view.scale,
        y: view.oy + y * view.scale,
      };
    },
  };
})();
