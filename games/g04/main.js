// Main entry point: responsive iPad Pro Retina canvas, pointer interaction, and animation loop
(function () {
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const btnSound = document.getElementById('btn-sound');
  const btnReset = document.getElementById('btn-reset');

  const STAGE_W = window.STAGE_W || 1200;
  const STAGE_H = window.STAGE_H || 840;

  const sound = new window.SoundEngine();
  const room = new window.LivingRoomRenderer();
  const world = new window.StaticLivingWorld(sound);

  // Viewport transform (contain STAGE_W x STAGE_H with seamless full-bleed room extension)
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
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - offsetX) / scale,
      y: (sy - offsetY) / scale
    };
  }

  window.addEventListener('resize', resize);
  resize();

  // --- Pointer Events (Touch + Mouse, generous & forgiving for a 5-year-old) ---
  let activePointerId = null;

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.unlock();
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

  // Prevent iOS Safari gesture zoom / scroll bounce
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => {
    if (e.target === canvas) e.preventDefault();
  }, { passive: false });

  // Icon-only sound toggle & post-climax reset button (zero text)
  btnSound.addEventListener('click', () => {
    sound.unlock();
    const nextMuted = !sound.muted;
    sound.setMuted(nextMuted);
    btnSound.classList.toggle('muted', nextMuted);
  });

  btnReset.addEventListener('click', () => {
    sound.unlock();
    world.reset();
    btnReset.classList.add('hidden');
  });

  // Subtle non-verbal visual invitation on the coral-red balloon before the very first touch
  function drawGentleInviteRing(ctx) {
    if (world.playerHasTouched || world.superStatic) return;
    const red = world.balloons[0];
    const pulse = (world.time * 0.72) % 1;
    const r = 46 + pulse * 42;
    const alpha = Math.sin(pulse * Math.PI) * 0.34;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 250, 238, ${alpha})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(red.x, red.y + 42, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Main animation loop
  let lastTs = performance.now();
  let resetShown = false;

  function tick(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    world.update(dt);

    // Reveal subtle icon-only replay button 4 seconds after the big change
    if (world.superStatic && world.climaxTime > 4.0 && !resetShown) {
      resetShown = true;
      btnReset.classList.remove('hidden');
    } else if (!world.superStatic && resetShown) {
      resetShown = false;
      btnReset.classList.add('hidden');
    }

    // Render
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    room.drawBleedBackdrop(ctx, viewW, viewH, offsetX, offsetY, scale);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // 1. Living room base (wall, floor, window, bookshelf, sofa, wool blanket, rug)
    room.drawBackground(ctx);

    // 2. Sheer lace curtains over window
    world.drawCurtains(ctx);

    // 3. Curled tabby cat on sofa
    world.drawCat(ctx);

    // 4. Tactile wool fibers standing up on rug & blanket
    world.drawWoolFibers(ctx);

    // 5. Low oak coffee table + grounded static props (mug, tissue box, wood blocks, glass vase)
    room.drawTableLayer(ctx);

    // 6. Peeking tissue, dandelion heads on stems, rolling aluminum can
    world.drawBoxPeekingTissue(ctx);
    world.drawDandelionHeads(ctx);
    world.drawCan(ctx);

    // 7. Gentle non-verbal invite ring on rug before first touch
    drawGentleInviteRing(ctx);

    // 8. Wool tufts, origami scraps, floating tissues & dandelion seeds
    world.drawWoolTufts(ctx);
    world.drawOrigami(ctx);
    world.drawTissues(ctx);
    world.drawDandelionSeeds(ctx);

    // 9. Glossy latex balloons + strings
    world.drawBalloons(ctx);

    // 10. Afternoon sunbeams & sunlit floating dust motes
    room.drawSunbeamsAndDust(ctx, dt, world.time, world.getFieldSources(), world.roomCharge);

    // 11. Subtle electrostatic sparks & rub ripples
    world.drawSparksAndRipples(ctx);

    ctx.restore();

    requestAnimationFrame(tick);
  }

  // Lightweight inspection hook for playtesting verification
  window.__G04__ = {
    getState: () => ({
      time: Number(world.time.toFixed(2)),
      elapsedWallSec: Number(world.elapsedWallSec.toFixed(2)),
      roomCharge: Number(world.roomCharge.toFixed(3)),
      superStatic: world.superStatic,
      climaxTriggeredAt: world.climaxTriggeredAt !== null ? Number(world.climaxTriggeredAt.toFixed(2)) : null,
      climaxTriggeredWallSec: world.climaxTriggeredWallSec !== null ? Number(world.climaxTriggeredWallSec.toFixed(2)) : null,
      climaxTime: Number(world.climaxTime.toFixed(2)),
      tissuesCount: world.tissues.length,
      dandelionSeedsCount: world.dandelionSeeds.length,
      catPuff: Number(world.cat.puff.toFixed(2)),
      canX: Number(world.can.x.toFixed(1)),
      balloons: world.balloons.map((b) => ({ id: b.id, x: Math.round(b.x), y: Math.round(b.y), charge: Number(b.charge.toFixed(2)) }))
    }),
    stageToScreen: (x, y) => ({ x: offsetX + x * scale, y: offsetY + y * scale })
  };

  requestAnimationFrame(tick);
})();
