// Main entry point for g04v2: Retina full-bleed framing, forgiving touch/drag, animation loop
(function () {
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const btnSound = document.getElementById('btn-sound');
  const btnReset = document.getElementById('btn-reset');

  const STAGE_W = window.STAGE_W || 1200;
  const STAGE_H = window.STAGE_H || 840;

  const audio = new window.PuddleAudio();
  const textures = new window.PuddleTextures();
  const sim = new window.PuddleSimulation(textures, audio);

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    canvas.style.width = viewW + 'px';
    canvas.style.height = viewH + 'px';

    // Contain core puddle stage cleanly with seamless stone pavement bleed (zero black bars!)
    scale = Math.min(viewW / STAGE_W, viewH / STAGE_H);
    offsetX = (viewW - STAGE_W * scale) * 0.5;
    offsetY = (viewH - STAGE_H * scale) * 0.5;
  }

  function screenToStage(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale
    };
  }

  window.addEventListener('resize', resize);
  resize();

  // Forgiving Pointer Events (iPad touch + desktop mouse)
  let activePointerId = null;

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    if (activePointerId !== null && activePointerId !== e.pointerId) return;
    activePointerId = e.pointerId;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {}
    const pt = screenToStage(e.clientX, e.clientY);
    sim.onPointerDown(pt.x, pt.y);
  }, { passive: false });

  canvas.addEventListener('pointermove', (e) => {
    if (activePointerId !== e.pointerId) return;
    e.preventDefault();
    const pt = screenToStage(e.clientX, e.clientY);
    sim.onPointerMove(pt.x, pt.y);
  }, { passive: false });

  function endPointer(e) {
    if (activePointerId !== e.pointerId) return;
    activePointerId = null;
    sim.onPointerUp();
  }

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => {
    if (e.target === canvas) e.preventDefault();
  }, { passive: false });

  // Icon-only sound & post-freeze replay buttons (zero text)
  btnSound.addEventListener('click', () => {
    audio.unlock();
    const nextMuted = !audio.muted;
    audio.setMuted(nextMuted);
    btnSound.classList.toggle('muted', nextMuted);
  });

  btnReset.addEventListener('click', () => {
    audio.unlock();
    sim.reset();
    btnReset.classList.add('hidden');
  });

  let lastTs = performance.now();
  let resetVisible = false;

  function tick(ts) {
    const dt = Math.min(0.045, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    sim.update(dt);

    // Reveal subtle icon-only replay button 4 seconds after flash-freeze completes
    const wallSinceFreeze = sim.freezeTriggeredWallSec !== null
      ? sim.elapsedWallSec - sim.freezeTriggeredWallSec
      : 0;
    if (sim.phase === 'frozen' && wallSinceFreeze > 4.0 && !resetVisible) {
      resetVisible = true;
      btnReset.classList.remove('hidden');
    } else if (sim.phase === 'liquid' && resetVisible) {
      resetVisible = false;
      btnReset.classList.add('hidden');
    }

    // Render full scene
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    textures.drawBleedStone(ctx, viewW, viewH);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // 1. Real-time pixel optics water / crystalline ice layer
    sim.drawWaterAndIceLayer(ctx);

    // 2. High-res courtyard flagstones + capillary wet rim around organic puddle edge
    ctx.drawImage(textures.borderCanvas, 0, 0, STAGE_W, STAGE_H);

    // 3. Real autumn/winter floating leaves & camellia petals (sealed in ice once frozen!)
    sim.drawLeaves(ctx);

    // 4. Crisp Retina ice needles, dendritic frost ferns, warm trails, cracks & glints
    sim.drawIceCrystalsAndCracks(ctx);

    // 5. Tactile river pebbles & glossy acorns (skate across solid ice!)
    sim.drawPebbles(ctx);

    // 6. Splash water droplets & glittering frost chips
    sim.drawParticles(ctx);

    ctx.restore();

    requestAnimationFrame(tick);
  }

  window.__G04V2__ = {
    getState: () => ({
      time: Number(sim.time.toFixed(2)),
      elapsedWallSec: Number(sim.elapsedWallSec.toFixed(2)),
      phase: sim.phase,
      chillProgress: Number(sim.chillProgress.toFixed(3)),
      frozenFraction: Number(sim.frozenFraction.toFixed(3)),
      freezeTriggeredAt: sim.freezeTriggeredAt !== null ? Number(sim.freezeTriggeredAt.toFixed(2)) : null,
      freezeTriggeredWallSec: sim.freezeTriggeredWallSec !== null ? Number(sim.freezeTriggeredWallSec.toFixed(2)) : null,
      iceNeedlesCount: sim.iceNeedles.length,
      cracksCount: sim.cracks.length,
      branchesCount: sim.crystalBranches.length,
      pebbles: sim.pebbles.map((p) => ({ kind: p.kind, x: Math.round(p.x), y: Math.round(p.y) }))
    }),
    stageToScreen: (x, y) => ({ x: offsetX + x * scale, y: offsetY + y * scale })
  };

  requestAnimationFrame(tick);
})();
