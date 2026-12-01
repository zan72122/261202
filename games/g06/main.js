(function () {
  'use strict';

  const { EngawaAudio, EngawaScene, EngawaPhysics } = window.EngawaGame;

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d', { alpha: false });

  const audio = new EngawaAudio();
  const scene = new EngawaScene();
  const physics = new EngawaPhysics(scene, audio);

  // Responsive viewport mapping: fills iPad Pro landscape (11" & 12.9") and desktop cleanly
  const view = {
    cssW: window.innerWidth,
    cssH: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    scale: 1,
    offsetX: 0,
    offsetY: 0
  };

  function resize() {
    view.cssW = window.innerWidth;
    view.cssH = window.innerHeight;
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(view.cssW * view.dpr);
    canvas.height = Math.round(view.cssH * view.dpr);

    // Cover-fit with gentle safe framing so the full engawa fills the screen edge-to-edge
    const sx = view.cssW / scene.W;
    const sy = view.cssH / scene.H;
    // Use contain-weighted cover so interactive area (blanket, basket, cat, water bowl) is ALWAYS visible
    const fitScale = Math.min(sx, sy);
    const coverScale = Math.max(sx, sy);
    view.scale = Math.min(coverScale, fitScale * 1.08);
    view.offsetX = (view.cssW - scene.W * view.scale) * 0.5;
    view.offsetY = (view.cssH - scene.H * view.scale) * 0.5;
  }

  function clientToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const lx = clientX - rect.left;
    const ly = clientY - rect.top;
    return {
      x: (lx - view.offsetX) / view.scale,
      y: (ly - view.offsetY) / view.scale
    };
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));
  resize();

  // Unified Pointer Events (works seamlessly for iPad Pro multi-touch, Apple Pencil, mouse)
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    const pt = clientToWorld(e.clientX, e.clientY);
    physics.onPointerDown(e.pointerId, pt.x, pt.y);
  }, { passive: false });

  canvas.addEventListener('pointermove', (e) => {
    e.preventDefault();
    if (!physics.pointers.has(e.pointerId)) return;
    const pt = clientToWorld(e.clientX, e.clientY);
    physics.onPointerMove(e.pointerId, pt.x, pt.y);
  }, { passive: false });

  const endPointer = (e) => {
    e.preventDefault();
    physics.onPointerUp(e.pointerId);
  };
  canvas.addEventListener('pointerup', endPointer, { passive: false });
  canvas.addEventListener('pointercancel', endPointer, { passive: false });

  // Prevent iOS Safari pinch/double-tap zoom gestures
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  // Read-only telemetry accessor for automated playtest verification
  window.__ENGAWA_STATE__ = () => physics.getSnapshot();

  let lastTs = performance.now();

  function frame(now) {
    const rawDt = Math.max(0.001, (now - lastTs) / 1000);
    lastTs = now;
    // Clamp physics step for numerical stability, but pass real wall-clock dt (capped at 0.5s for tab switch) for 60s failsafe accuracy!
    const dt = Math.min(0.05, rawDt);
    const wallDt = Math.min(0.5, rawDt);

    physics.update(dt, wallDt);

    // Clear with warm cedar-eaves tone for any thin overscan margins on ultra-wide screens
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = '#4a311c';
    ctx.fillRect(0, 0, view.cssW, view.cssH);

    // Transform into design space (1366 x 960)
    ctx.translate(view.offsetX, view.offsetY);
    ctx.scale(view.scale, view.scale);

    scene.drawBackdropAndFloor(ctx, physics, physics.elapsed);
    physics.drawFloorShadows(ctx);
    scene.drawEngawaProps(ctx, physics, physics.elapsed);
    physics.drawInteractiveLayer(ctx);
    scene.drawForegroundLight(ctx, physics, physics.elapsed);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
