// Main entry point for g04v3: Retina iPad Pro landscape canvas, tap/drag controls & render loop
(function () {
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const btnSound = document.getElementById('btn-sound');
  const btnReset = document.getElementById('btn-reset');

  const STAGE_W = window.STAGE_W || 1200;
  const STAGE_H = window.STAGE_H || 840;

  const audio = new window.ParkAudio();
  const park = new window.ParkRenderer();
  const atlas = new window.SparrowAtlas();
  const world = new window.SparrowFlockWorld(atlas, audio);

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

  // Forgiving Pointer Events (iPad touch + mouse)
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
    world.onPointerDown(pt.x, pt.y);
  }, { passive: false });

  canvas.addEventListener('pointermove', (e) => {
    if (activePointerId !== e.pointerId) return;
    e.preventDefault();
    const pt = screenToStage(e.clientX, e.clientY);
    world.onPointerMove(pt.x, pt.y);
  }, { passive: false });

  function endPointer(e) {
    if (activePointerId !== e.pointerId) return;
    activePointerId = null;
    world.onPointerUp();
  }

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => {
    if (e.target === canvas) e.preventDefault();
  }, { passive: false });

  // Icon-only sound toggle & post-climax reset button (zero text)
  btnSound.addEventListener('click', () => {
    audio.unlock();
    const nextMuted = !audio.muted;
    audio.setMuted(nextMuted);
    btnSound.classList.toggle('muted', nextMuted);
  });

  btnReset.addEventListener('click', () => {
    audio.unlock();
    world.reset();
    btnReset.classList.add('hidden');
  });

  let lastTs = performance.now();
  let resetShown = false;

  function tick(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    world.update(dt);

    const wallSinceClimax = world.bigFlockTriggeredWallSec !== null
      ? world.elapsedWallSec - world.bigFlockTriggeredWallSec
      : 0;
    if (world.bigFlockTriggered && wallSinceClimax > 4.2 && !resetShown) {
      resetShown = true;
      btnReset.classList.remove('hidden');
    } else if (!world.bigFlockTriggered && resetShown) {
      resetShown = false;
      btnReset.classList.add('hidden');
    }

    // Render full scene
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    park.drawBleedGround(ctx, viewW, viewH);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // 1. Sunlit afternoon park lawn, curb, and sandy gravel walking path
    park.drawBackground(ctx);

    // 2. Scattered golden breadcrumbs on the sunlit gravel
    world.drawCrumbs(ctx);

    // 3. Depth-sorted real Japanese sparrows on the path & curb + swooping birds
    world.drawGroundSparrows(ctx);

    // 4. Foreground weathered wooden park bench edge + kraft bakery bag & crusty bread roll
    park.drawBench(ctx);

    // 5. Hilarious row of sparrows perched shoulder-to-shoulder along the wooden bench edge!
    world.drawBenchSparrows(ctx);

    // 6. Living swaying dappled afternoon sunlight (木漏れ日) over the park & birds
    park.drawKomorebi(ctx, world.time);

    ctx.restore();

    requestAnimationFrame(tick);
  }

  window.__G04V3__ = {
    getState: () => ({
      time: Number(world.time.toFixed(2)),
      elapsedWallSec: Number(world.elapsedWallSec.toFixed(2)),
      sparrowCount: world.sparrows.length,
      pendingArrivals: world.pendingArrivals.length,
      crumbsOnGround: world.crumbs.length,
      crumbsTossed: world.crumbsTossed,
      crumbsEaten: world.crumbsEaten,
      flockProgress: Number(world.flockProgress.toFixed(3)),
      bigFlockTriggered: world.bigFlockTriggered,
      bigFlockTriggeredWallSec: world.bigFlockTriggeredWallSec !== null ? Number(world.bigFlockTriggeredWallSec.toFixed(2)) : null
    }),
    stageToScreen: (x, y) => ({ x: offsetX + x * scale, y: offsetY + y * scale })
  };

  requestAnimationFrame(tick);
})();
