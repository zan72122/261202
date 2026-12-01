// Main Loop, Multi-Touch Sand Carving / Water Splashing & Tipping Bucket River Surge
(function () {
  'use strict';

  const STAGE_W = 1280;
  const STAGE_H = 860;
  const SANDBOX_RECT = { x: 52, y: 52, w: 1176, h: 756 };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  const canvas = document.getElementById('sandbox');
  const ctx = canvas.getContext('2d');

  const audio = new window.SandboxAudio();
  const sim = new window.SandboxSimulation(240, 160);
  const props = new window.SandboxProps(SANDBOX_RECT);

  // Full-bleed responsive viewport for iPad Pro 2020 landscape (zero black bars!)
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

  function stageToGrid(sx, sy) {
    return {
      x: clamp(((sx - SANDBOX_RECT.x) / SANDBOX_RECT.w) * (sim.gw - 1), 1, sim.gw - 2),
      y: clamp(((sy - SANDBOX_RECT.y) / SANDBOX_RECT.h) * (sim.gh - 1), 1, sim.gh - 2),
    };
  }

  window.addEventListener('resize', resize);
  resize();

  const pointers = new Map();

  const state = {
    phase: 'FILLING',        // 'FILLING' | 'SURGING' | 'FLOWING'
    sessionTime: 0,
    phaseTime: 0,
    surgeDuration: 6.2,
    flowingDuration: 15.0,
    faucetBoost: 0,          // visual valve spin & thicker stream when player digs/taps!
    digIntensity: 0,
    digInWater: false,
    floatingLeaves: 0,
    bigChangeStartedAt: null,
    bigChangePeakAt: null,
    interactionCount: 0,
    totalSandCarved: 0,
  };

  function hitBucketOrFaucet(sx, sy) {
    const b = props.bucket;
    return Math.hypot(sx - b.x, sy - b.y) <= 95;
  }

  function triggerBigSurge() {
    if (state.phase !== 'FILLING') return;
    state.phase = 'SURGING';
    state.phaseTime = 0;
    props.bucket.fill = 1.0;
    if (state.bigChangeStartedAt === null) {
      state.bigChangeStartedAt = Number(state.sessionTime.toFixed(2));
    }
    audio.playBigSurgeSplash();
    props.spawnWaterDrops(props.bucket.x + 76, props.bucket.y + 52, 180, 140, 18);
  }

  function handlePointerDown(e) {
    e.preventDefault();
    audio.unlock();
    state.interactionCount++;

    const pt = screenToStage(e.clientX, e.clientY);
    pointers.set(e.pointerId, { x: pt.x, y: pt.y, lastX: pt.x, lastY: pt.y });
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}

    // 1) Tapping the park faucet or enamel water bucket directly splashes water & fills it faster!
    if (hitBucketOrFaucet(pt.x, pt.y)) {
      state.faucetBoost = 1.0;
      audio.playWaterSplash(0.95);
      props.spawnWaterDrops(props.bucket.x + 58, props.bucket.y + 38, 120, 95, 10);
      const spoutG = stageToGrid(props.bucket.x + 68, props.bucket.y + 54);
      sim.addWaterDisc(spoutG.x, spoutG.y, 13, 0.045, 0.04, 0.03);

      if (state.phase === 'FILLING') {
        props.bucket.fill = clamp(props.bucket.fill + 0.13, 0, 1);
        if (props.bucket.fill >= 1.0) triggerBigSurge();
      } else if (state.phase === 'FLOWING' && state.phaseTime > 5.0) {
        // Allow player to quickly start refilling again by tapping the bucket!
        state.phase = 'FILLING';
        state.phaseTime = 0;
        props.bucket.fill = 0.25;
      }
      return;
    }

    // 2) Tapping inside the sand: presses a soft 3D pit OR splashes playfully in water!
    const g = stageToGrid(pt.x, pt.y);
    const res = sim.carvePit(g.x, g.y, 13, 0.078);
    state.totalSandCarved += res.sandMoved;
    props.pushLeavesNear(pt.x, pt.y, 0, 0, 75);

    if (res.hitWater) {
      audio.playWaterSplash(0.75);
      props.spawnWaterDrops(pt.x, pt.y, 0, -40, 8);
    } else {
      audio.playSandPat();
      props.spawnSandFlecks(pt.x, pt.y, 0, -25, 6);
    }

    if (state.phase === 'FILLING') {
      state.faucetBoost = Math.min(1, state.faucetBoost + 0.45);
      props.bucket.fill = clamp(props.bucket.fill + 0.036, 0, 1);
      if (props.bucket.fill >= 1.0) triggerBigSurge();
    }
  }

  function handlePointerMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();

    const pt = screenToStage(e.clientX, e.clientY);
    const dx = pt.x - p.lastX;
    const dy = pt.y - p.lastY;
    const dist = Math.hypot(dx, dy);

    if (dist > 2.0) {
      const g0 = stageToGrid(p.lastX, p.lastY);
      const g1 = stageToGrid(pt.x, pt.y);

      // Carve a continuous, sculptural 3D shaded trench with gentle raised sand berms!
      const res = sim.carveStroke(g0.x, g0.y, g1.x, g1.y, 10.5, 0.052);
      state.totalSandCarved += res.sandMoved;
      state.digIntensity = clamp(state.digIntensity + dist * 0.025, 0, 1);
      state.digInWater = res.hitWater;

      props.pushLeavesNear(pt.x, pt.y, dx * 12, dy * 12, 72);

      if (res.hitWater) {
        if (Math.random() < 0.45) props.spawnWaterDrops(pt.x, pt.y, dx * 8, dy * 8, 3);
      } else {
        if (Math.random() < 0.55) props.spawnSandFlecks(pt.x, pt.y, dx * 6, dy * 6, 3);
      }

      // Digging trenches gently opens the faucet livelier so the bucket fills in ~14-20s of play!
      if (state.phase === 'FILLING') {
        state.faucetBoost = Math.min(1, state.faucetBoost + dist * 0.008);
        const fillGain = clamp(dist * 0.00048 + res.sandMoved * 0.0005, 0, 0.018);
        props.bucket.fill = clamp(props.bucket.fill + fillGain, 0, 1);
        if (props.bucket.fill >= 1.0) triggerBigSurge();
      }
    }

    p.lastX = pt.x;
    p.lastY = pt.y;
    p.x = pt.x;
    p.y = pt.y;
  }

  function handlePointerUp(e) {
    pointers.delete(e.pointerId);
  }

  canvas.addEventListener('pointerdown', handlePointerDown, { passive: false });
  canvas.addEventListener('pointermove', handlePointerMove, { passive: false });
  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointercancel', handlePointerUp);

  function step(realDt, physDt) {
    state.sessionTime += realDt;
    state.phaseTime += realDt;
    state.digIntensity *= Math.pow(0.015, physDt);
    state.faucetBoost *= Math.pow(0.28, physDt);

    const b = props.bucket;
    const spoutGrid = stageToGrid(b.x + 82, b.y + 62);

    if (state.phase === 'FILLING') {
      // Auto-insurance: park faucet steadily fills the enamel bucket (~33.5s completely untouched!)
      const autoFillRate = 0.0258 + state.faucetBoost * 0.014;
      b.fill = clamp(b.fill + autoFillRate * realDt, 0, 1);
      b.tipAngle += (0 - b.tipAngle) * Math.min(1, physDt * 5);
      b.pourStrength = 0;

      // Physical anticipation: full heavy bucket wobbles gently as water nears the rim!
      b.wobble = b.fill > 0.76 ? smoothstep(0.76, 1.0, b.fill) * 0.065 : 0;

      // Modest corner trickle (keeps small lively puddle ~3% beside the bucket so causality is immediate!)
      if (sim.waterCoverage < 0.04) {
        sim.addWaterDisc(spoutGrid.x - 6, spoutGrid.y - 5, 7, 0.025 * realDt, 0.008, 0.006);
      }

      audio.maybePlayBucketDrip(state.sessionTime, b.fill);

      if (b.fill >= 1.0) {
        triggerBigSurge();
      }
    } else if (state.phase === 'SURGING') {
      // THE ONE BIG CHANGE: Full bucket tips over and unleashes a HUGE sparkling river flood across the sandbox!!
      const u = clamp(state.phaseTime / state.surgeDuration, 0, 1);
      const tipCurve = smoothstep(0, 0.14, u) * (1 - smoothstep(0.84, 1.0, u));
      b.tipAngle = tipCurve * 1.22;
      b.wobble = 0;

      const pourEnv = smoothstep(0.05, 0.16, u) * (1 - smoothstep(0.80, 0.96, u));
      b.pourStrength = pourEnv;
      b.fill = Math.max(0.08, 1.0 - smoothstep(0.06, 0.90, u) * 0.92);

      // Inject MASSIVE frame-rate-independent flood volume so a wide glittering river rockets across the entire sandbox!
      if (pourEnv > 0.04) {
        const surgeAmt = 2.85 * pourEnv * realDt;
        sim.addWaterDisc(spoutGrid.x, spoutGrid.y, 17, surgeAmt, 0.095 * pourEnv, 0.075 * pourEnv);
      }

      if (state.bigChangePeakAt === null && u >= 0.65) {
        state.bigChangePeakAt = Number(state.sessionTime.toFixed(2));
      }

      if (u >= 1.0) {
        state.phase = 'FLOWING';
        state.phaseTime = 0;
        b.tipAngle = 0;
        b.pourStrength = 0;
        b.fill = 0.10;
      }
    } else if (state.phase === 'FLOWING') {
      b.tipAngle += (0 - b.tipAngle) * Math.min(1, physDt * 4);
      b.pourStrength = 0;
      b.wobble = 0;
      // Gentle ongoing refill preview while she plays in her new sparkling river
      b.fill = clamp(0.10 + (state.phaseTime / state.flowingDuration) * 0.12, 0.10, 0.22);

      if (state.phaseTime >= state.flowingDuration) {
        state.phase = 'FILLING';
        state.phaseTime = 0;
      }
    }

    // Natural sandbox drainage: almost zero during surge so river stays huge & lush, gentle seepage later
    const drainRate = state.phase === 'SURGING' ? 0.0001 : (state.phase === 'FLOWING' ? 0.0022 : 0.0018);
    sim.step(realDt, drainRate);
    state.floatingLeaves = props.update(physDt, sim, stageToGrid);

    const flowAudio = clamp(sim.totalFlowEnergy / 65.0 + b.pourStrength * 0.6, 0, 1);
    audio.updateContinuous(state.digIntensity, state.digInWater, flowAudio);
  }

  function render() {
    sim.render();

    ctx.save();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);

    // Warm wooden park sandbox base fill
    ctx.fillStyle = '#a47e52';
    ctx.fillRect(0, 0, view.width, view.height);

    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);

    // 1) Photorealistic per-pixel 3D heightfield sand + optical shallow-water river canvas!
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sim.canvas, SANDBOX_RECT.x, SANDBOX_RECT.y, SANDBOX_RECT.w, SANDBOX_RECT.h);

    // 2) Crisp Hi-DPI fine mineral sand-grain overlay
    props.drawSandGrainOverlay(ctx);

    // 3) Real river pebbles & floating fallen park leaves / petals
    props.drawPebblesAndLeaves(ctx);

    // 4) Kicked sand flecks & sparkling splash water droplets
    props.drawParticles(ctx);

    // 5) Weathered wooden sandbox border planks & brass corner bolts
    props.drawWoodenSandboxFrame(ctx, STAGE_W, STAGE_H);

    // 6) Park metal water faucet & tipping cream/navy enamel bucket
    props.drawFaucetAndBucket(ctx, state.faucetBoost);

    // 7) Subtle warm afternoon sunbeams falling from top-left across the sandbox
    const sunWash = ctx.createLinearGradient(0, 0, 760, 560);
    sunWash.addColorStop(0, 'rgba(255, 250, 228, 0.14)');
    sunWash.addColorStop(0.55, 'rgba(255, 248, 224, 0.03)');
    sunWash.addColorStop(1, 'rgba(255, 248, 224, 0)');
    ctx.fillStyle = sunWash;
    ctx.fillRect(-100, -100, STAGE_W + 200, STAGE_H + 200);

    ctx.restore();
  }

  let lastTs = performance.now();
  function frame(now) {
    const rawDt = Math.max(0.001, (now - lastTs) / 1000);
    const realDt = Math.min(1.0, rawDt);
    const physDt = Math.min(0.04, rawDt);
    lastTs = now;
    step(realDt, physDt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Clean read-only inspection hook for automated playtesting
  window.__SANDBOX_GAME__ = {
    getState() {
      return {
        phase: state.phase,
        sessionTime: Number(state.sessionTime.toFixed(2)),
        bucketFill: Number(props.bucket.fill.toFixed(3)),
        bucketTip: Number(props.bucket.tipAngle.toFixed(3)),
        waterCoverage: Number((sim.waterCoverage * 100).toFixed(1)),
        wetCoverage: Number((sim.wetCoverage * 100).toFixed(1)),
        floatingLeaves: state.floatingLeaves,
        bigChangeStartedAt: state.bigChangeStartedAt,
        bigChangePeakAt: state.bigChangePeakAt,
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
