// Main Loop, Multi-Touch Wind/Brush Controls & Big Spring Gust State Machine
(function () {
  'use strict';

  const STAGE_W = 1280;
  const STAGE_H = 860;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  const canvas = document.getElementById('meadow');
  const ctx = canvas.getContext('2d');

  const audio = new window.MeadowAudio();
  const sprites = window.MeadowSprites.createAll();
  const wind = new window.WindField(STAGE_W, STAGE_H, 32, 22);
  const meadow = new window.MeadowWorld(STAGE_W, STAGE_H, sprites);

  // Full-bleed responsive viewport (zero black bars on iPad Pro 11"/12.9" & desktop!)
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

  // Multi-touch active pointer tracking
  const pointers = new Map();

  // State machine for the ONE unmistakable Big Change: "The Big Spring Gust"!
  const state = {
    phase: 'CALM',           // 'CALM' | 'GUST' | 'AFTERGLOW' | 'REGROWING'
    sessionTime: 0,
    phaseTime: 0,
    gustCharge: 0,           // 0..1 triggers the Big Spring Gust
    gustStrength: 0,         // 0..1 live wind surge envelope
    gustWaveX: -400,
    gustDuration: 7.4,
    afterglowDuration: 10.5,
    regrowDuration: 3.2,
    bigChangeStartedAt: null,
    bigChangePeakAt: null,
    interactionCount: 0,
    swipeIntensity: 0,
    lastSwipeChargeTime: -10,
    maxSeeds: meadow.getMaxSeeds(),
  };

  function triggerBigGust() {
    if (state.phase !== 'CALM') return;
    state.phase = 'GUST';
    state.phaseTime = 0;
    state.gustCharge = 1;
    state.gustWaveX = -260;
    if (state.bigChangeStartedAt === null) {
      state.bigChangeStartedAt = Number(state.sessionTime.toFixed(2));
    }
    audio.playBigGustBloom();
  }

  function addGustCharge(amount) {
    if (state.phase !== 'CALM') return;
    state.gustCharge = clamp(state.gustCharge + amount, 0, 1);
  }

  function handlePointerDown(e) {
    e.preventDefault();
    audio.unlock();
    state.interactionCount++;

    const pt = screenToStage(e.clientX, e.clientY);
    pointers.set(e.pointerId, { x: pt.x, y: pt.y, lastX: pt.x, lastY: pt.y });
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}

    // Tap anywhere creates an immediate joyful breeze burst + detaches nearby dandelion seeds!
    wind.injectBurst(pt.x, pt.y, 1.0, 185);
    const released = meadow.brushPuffballs(pt.x, pt.y, 65, -45, 78, 18);

    if (released > 0) {
      audio.playStemPat();
      audio.playSeedRelease(released);
      addGustCharge(0.032 + released * 0.0045);
    } else {
      audio.playSeedRelease(2);
      if (state.sessionTime - state.lastSwipeChargeTime > 0.2) {
        state.lastSwipeChargeTime = state.sessionTime;
        addGustCharge(0.028);
      }
    }
  }

  function handlePointerMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();

    const pt = screenToStage(e.clientX, e.clientY);
    const dx = pt.x - p.lastX;
    const dy = pt.y - p.lastY;
    const speed = Math.hypot(dx, dy);

    if (speed > 1.5) {
      // Inject real directional wind fluid flow along finger path!
      wind.injectDrag(pt.x, pt.y, dx, dy, 165);
      state.swipeIntensity = clamp(state.swipeIntensity + speed * 0.015, 0, 1);

      // Subtle translucent air-stream ribbon on brisk finger sweeps
      if (speed > 14 && Math.random() < 0.35) {
        meadow.spawnWindRibbon(pt.x, pt.y, dx * 9, dy * 9, 0.16);
      }

      // Peel individual dandelion seeds cleanly wherever finger sweeps over a puffball!
      const vx = clamp(dx * 14, -460, 460);
      const vy = clamp(dy * 14, -360, 360);
      const released = meadow.brushPuffballs(pt.x, pt.y, vx, vy, 72, Math.min(14, Math.ceil(speed * 0.32)));

      if (released > 0) {
        audio.playSeedRelease(released);
        addGustCharge(released * 0.0052);
      } else if (speed > 12 && state.sessionTime - state.lastSwipeChargeTime > 0.22) {
        state.lastSwipeChargeTime = state.sessionTime;
        addGustCharge(0.026);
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

  // Separate real wall-clock dt (for guaranteed <=60s timing!) from clamped physics dt (stability)
  function step(realDt, physDt) {
    state.sessionTime += realDt;
    state.phaseTime += realDt;
    state.swipeIntensity *= Math.pow(0.04, physDt);

    if (state.phase === 'CALM') {
      // Auto-insurance: gentle afternoon breeze steadily builds on its own (~34s even if completely untouched!)
      const autoRate = 0.0295;
      state.gustCharge = clamp(state.gustCharge + autoRate * realDt, 0, 1);

      // Natural subtle breeze liveliness as the big spring gust approaches (real physical cue, no UI!)
      const preBreeze = smoothstep(0.62, 1.0, state.gustCharge);
      wind.baseWind = 18 + preBreeze * 42;
      state.gustStrength = preBreeze * 0.08;

      // Trigger Big Gust if charge fills OR if player already peeled >32% of seeds (so a huge burst always remains!)
      const attached = meadow.getTotalAttachedSeeds();
      const detachedFraction = 1 - attached / state.maxSeeds;
      if (state.gustCharge >= 1.0 || detachedFraction >= 0.34) {
        triggerBigGust();
      }
    } else if (state.phase === 'GUST') {
      const u = clamp(state.phaseTime / state.gustDuration, 0, 1);

      // Sweeping gust front crosses the entire meadow left-to-right!
      state.gustWaveX = -260 + u * 2350;

      // Smooth surging wind envelope: rises briskly over 0..1.2s, roars across 1.2..5.4s, eases gently 5.4..7.4s
      const rampUp = smoothstep(0.0, 0.16, u);
      const rampDown = 1 - smoothstep(0.72, 1.0, u);
      state.gustStrength = rampUp * rampDown;
      wind.baseWind = 24 + state.gustStrength * 65;

      // Record when the peak blizzard of seeds has swept the sky
      if (state.bigChangePeakAt === null && u >= 0.48) {
        state.bigChangePeakAt = Number(state.sessionTime.toFixed(2));
      }

      if (u >= 1.0) {
        state.phase = 'AFTERGLOW';
        state.phaseTime = 0;
        state.gustStrength = 0;
        wind.baseWind = 20;
      }
    } else if (state.phase === 'AFTERGLOW') {
      state.gustStrength = 0;
      wind.baseWind = 18;
      if (state.phaseTime >= state.afterglowDuration) {
        state.phase = 'REGROWING';
        state.phaseTime = 0;
        meadow.regrowAllDandelions();
      }
    } else if (state.phase === 'REGROWING') {
      state.gustStrength = 0;
      wind.baseWind = 18;
      if (state.phaseTime >= state.regrowDuration) {
        state.phase = 'CALM';
        state.phaseTime = 0;
        state.gustCharge = 0;
      }
    }

    wind.update(physDt, state.gustStrength, state.gustWaveX);
    meadow.update(physDt, wind, state.gustStrength);

    const windAudioLevel = clamp(state.gustStrength * 0.92 + (wind.baseWind - 18) / 140, 0, 1);
    audio.updateWind(windAudioLevel, state.swipeIntensity);
    audio.maybePlayDistantBird(state.sessionTime, state.phase === 'GUST');
  }

  function render() {
    ctx.save();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);

    ctx.fillStyle = '#8abce0';
    ctx.fillRect(0, 0, view.width, view.height);

    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);

    meadow.draw(ctx, wind);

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
  window.__MEADOW_GAME__ = {
    getState() {
      return {
        phase: state.phase,
        sessionTime: Number(state.sessionTime.toFixed(2)),
        gustCharge: Number(state.gustCharge.toFixed(3)),
        gustStrength: Number(state.gustStrength.toFixed(3)),
        attachedSeeds: meadow.getTotalAttachedSeeds(),
        maxSeeds: state.maxSeeds,
        flyingSeeds: meadow.flyingSeeds.length,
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
