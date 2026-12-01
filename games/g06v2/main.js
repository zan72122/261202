(function () {
  'use strict';

  const { WindowAudio, WinterVista, FrostEngine, WindowSimulation } = window.WinterWindow;

  const canvas = document.getElementById('window-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });

  const audio = new WindowAudio();
  const vista = new WinterVista();
  const frost = new FrostEngine(vista, audio);
  const sim = new WindowSimulation(vista, frost, audio);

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

    // Fill the entire iPad Pro landscape screen cleanly while keeping the wooden frame visible
    const sx = view.cssW / vista.W;
    const sy = view.cssH / vista.H;
    const fitScale = Math.min(sx, sy);
    const coverScale = Math.max(sx, sy);
    view.scale = Math.min(coverScale, fitScale * 1.04);
    view.offsetX = (view.cssW - vista.W * view.scale) * 0.5;
    view.offsetY = (view.cssH - vista.H * view.scale) * 0.5;
  }

  function clientToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.offsetX) / view.scale,
      y: (clientY - rect.top - view.offsetY) / view.scale
    };
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));
  resize();

  // Multi-touch friendly unified Pointer Events
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    const pt = clientToWorld(e.clientX, e.clientY);
    sim.onPointerDown(e.pointerId, pt.x, pt.y);
  }, { passive: false });

  canvas.addEventListener('pointermove', (e) => {
    e.preventDefault();
    if (!sim.pointers.has(e.pointerId)) return;
    const pt = clientToWorld(e.clientX, e.clientY);
    sim.onPointerMove(e.pointerId, pt.x, pt.y);
  }, { passive: false });

  const endPtr = (e) => {
    e.preventDefault();
    sim.onPointerUp(e.pointerId);
  };
  canvas.addEventListener('pointerup', endPtr, { passive: false });
  canvas.addEventListener('pointercancel', endPtr, { passive: false });

  // Prevent iOS Safari zoom/scroll gestures
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  // Read-only playtest telemetry hook
  window.__WINDOW_STATE__ = () => sim.getSnapshot();

  let lastTs = performance.now();

  function frame(now) {
    const rawDt = Math.max(0.001, (now - lastTs) / 1000);
    lastTs = now;
    // Clamped dt for smooth physics; real wallDt for guaranteed <60s failsafe!
    const dt = Math.min(0.05, rawDt);
    const wallDt = Math.min(0.5, rawDt);

    sim.update(dt, wallDt);

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = '#48311e';
    ctx.fillRect(0, 0, view.cssW, view.cssH);

    ctx.translate(view.offsetX, view.offsetY);
    ctx.scale(view.scale, view.scale);

    sim.draw(ctx);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
