// Main controller for 「冬の朝のまどガラス」 (Supercooled Winter Morning Window Frost).
// Zero-text, tap & drag only, multi-touch friendly for iPad Pro 2020 landscape.
// Real physical progression: supercooled dew + refractive rolling droplets ->
// full-window dendritic flash-crystallization (窓霜) within 60s -> warm-finger frost melting!

(function () {
  'use strict';

  const canvas = document.getElementById('glcanvas');
  const audio = new window.WinterWindowAudio();
  const sim = new window.WindowFrostSim();
  const renderer = new window.WinterGlassRenderer(canvas, sim.W, sim.H);

  const state = {
    elapsed: 0,
    phase: 'dew', // 'dew' -> 'freezing' -> 'frosted'
    freezeTriggerTime: null,
    freezeCompleteTime: null,
    nucleationEnergy: 0, // physical count of supercooled disturbances / crystal seeds
    interactionCount: 0,
    totalMeltedPostFreeze: 0,
  };

  // Multi-touch active pointers: pointerId -> { u, v, prevU, prevV, moved, lastTs }
  const pointers = new Map();

  function resize() {
    const W = Math.max(320, window.innerWidth);
    const H = Math.max(240, window.innerHeight);
    // Cap DPR cleanly at 1.5 for silky 60-120fps WebGL2 fragment shader across iPad Pro & laptops
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.resize(W, H, dpr);
  }

  function pointerToUv(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      u: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      v: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  }

  function launchFlashFreeze() {
    if (state.phase !== 'dew') return;
    state.phase = 'freezing';
    state.freezeTriggerTime = state.elapsed;
    sim.triggerFlashFreeze();
  }

  function onPointerDown(e) {
    e.preventDefault();
    audio.unlock();
    state.interactionCount++;

    const { u, v } = pointerToUv(e);
    pointers.set(e.pointerId, {
      u, v,
      prevU: u, prevV: v,
      moved: false,
      lastTs: performance.now(),
    });

    if (state.phase === 'dew') {
      sim.tapGlassBeforeFreeze(u, v, audio);
      state.nucleationEnergy += 1.0;
    } else if (state.phase === 'frosted') {
      const m = sim.meltWarmFinger(u, v, true, audio);
      state.totalMeltedPostFreeze += m;
    }
  }

  function onPointerMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();

    const { u, v } = pointerToUv(e);
    const du = u - p.u;
    const dv = v - p.v;
    const dist = Math.hypot(du, dv);
    if (dist < 0.002) return;

    const now = performance.now();
    const dtMs = Math.max(8, now - p.lastTs);
    const speedPx = (dist * Math.max(window.innerWidth, window.innerHeight)) / (dtMs / 1000);

    if (state.phase === 'dew') {
      // Sub-step long drags smoothly so wet wipe & droplet pushing never skip
      const steps = Math.min(8, Math.max(1, Math.ceil(dist / 0.012)));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        sim.wipeBeforeFreeze(p.u + du * t, p.v + dv * t, du / steps, dv / steps, audio);
      }
      state.nucleationEnergy += Math.min(0.45, dist * 3.8);
      audio.setWipe(speedPx, false);
    } else if (state.phase === 'frosted') {
      // Warm fingertip smoothly melts a crisp glowing clear path through the thick frost!
      const steps = Math.min(10, Math.max(1, Math.ceil(dist / 0.01)));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        state.totalMeltedPostFreeze += sim.meltWarmFinger(p.u + du * t, p.v + dv * t, false, audio);
      }
      audio.setWipe(speedPx, true);
    }

    p.prevU = p.u;
    p.prevV = p.v;
    p.u = u;
    p.v = v;
    p.moved = true;
    p.lastTs = now;
  }

  function onPointerUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      audio.setWipe(0, false);
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp, { passive: false });
  window.addEventListener('pointercancel', onPointerUp, { passive: false });
  window.addEventListener('resize', resize);

  function update(dt) {
    state.elapsed += dt;

    // 1. Check real physical flash-crystallization threshold:
    //    - Active play: once ~12 nucleation touches/swipes accumulate (or visible frost > 13%) after at least 8s
    //    - Automatic fallback (ZERO touches): spontaneous supercooled nucleation at 34.0s!
    if (state.phase === 'dew') {
      const playerTriggered =
        state.elapsed >= 8.0 &&
        (state.nucleationEnergy >= 11.5 || sim.frostCoverage >= 0.14);
      const autoFallback = state.elapsed >= 34.0;
      if (playerTriggered || autoFallback) {
        launchFlashFreeze();
      }
    }

    // 2. Step physical dendritic frost & droplet simulation
    sim.update(dt, audio);

    // 3. Transition smoothly to 'frosted' playable warm-melting state once full window is frosted!
    if (state.phase === 'freezing') {
      if (sim.frostCoverage >= 0.84 || sim.freezeWaveElapsed >= 7.2) {
        state.phase = 'frosted';
        state.freezeCompleteTime = state.elapsed;
        audio.setFreezeWaveLevel(0);
      }
    }
  }

  // Read-only state inspector for automated Chromium playtest verification (invisible to player)
  Object.defineProperty(window, '__GAME_STATE__', {
    get() {
      return {
        elapsed: Number(state.elapsed.toFixed(2)),
        phase: state.phase,
        frostCoverage: Number(sim.frostCoverage.toFixed(3)),
        activeTips: sim.tips.length,
        dropletCount: sim.droplets.length,
        userSeedCount: sim.userSeeds.length,
        nucleationEnergy: Number(state.nucleationEnergy.toFixed(2)),
        freezeTriggerTime: state.freezeTriggerTime !== null ? Number(state.freezeTriggerTime.toFixed(2)) : null,
        freezeCompleteTime: state.freezeCompleteTime !== null ? Number(state.freezeCompleteTime.toFixed(2)) : null,
        totalMeltedPostFreeze: Number(state.totalMeltedPostFreeze.toFixed(1)),
        interactionCount: state.interactionCount,
      };
    },
  });

  // Boot with sub-stepped real-time physics for exact 1:1 wall-clock timing on all devices
  resize();
  let lastTs = performance.now();
  function loop(ts) {
    let remaining = Math.min(0.25, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    while (remaining > 0.0001) {
      const step = Math.min(0.033, remaining);
      update(step);
      remaining -= step;
    }
    if (sim.dirty) {
      renderer.uploadSim(sim.rgba);
      sim.dirty = false;
    }
    renderer.render(state.elapsed);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
