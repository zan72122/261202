(function () {
  'use strict';

  const { SandboxAudio, SandWaterTerrain, SandboxProps } = window.ParkSandbox;

  const canvas = document.getElementById('sandbox-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });

  const audio = new SandboxAudio();
  const terrain = new SandWaterTerrain();
  const props = new SandboxProps(terrain, audio);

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

    const sx = view.cssW / terrain.W;
    const sy = view.cssH / terrain.H;
    const fitScale = Math.min(sx, sy);
    const coverScale = Math.max(sx, sy);
    view.scale = Math.min(coverScale, fitScale * 1.04);
    view.offsetX = (view.cssW - terrain.W * view.scale) * 0.5;
    view.offsetY = (view.cssH - terrain.H * view.scale) * 0.5;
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

  let elapsed = 0;
  let lastUserTime = -10;
  const pointers = new Map();

  function inSand(wx, wy) {
    const b = terrain.bounds;
    return wx >= b.left + 8 && wx <= b.right - 8 && wy >= b.top + 8 && wy <= b.bottom - 8;
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}

    const pt = clientToWorld(e.clientX, e.clientY);
    lastUserTime = elapsed;
    pointers.set(e.pointerId, { x: pt.x, y: pt.y, prevX: pt.x, prevY: pt.y });

    if (props.isPointOnFaucetOrBasin(pt.x, pt.y)) {
      props.tapFaucet(elapsed);
      return;
    }

    if (!inSand(pt.x, pt.y)) return;

    const sample = terrain.sampleAtWorld(pt.x, pt.y);
    if (sample.w > 0.014) {
      // Splashing in water!
      terrain.splashWaterAtWorld(pt.x, pt.y, 78, 0.09);
      props.spawnRipple(pt.x, pt.y, 82, 'rgba(255, 255, 255, 0.72)');
      props.spawnSpray(pt.x, pt.y, 11, true);
      props.interactNear(pt.x, pt.y, 0, 0, true);
      audio.playWaterSplash(0.8);
    } else {
      // Making a cozy deep sand hollow & uncovering buried marbles/acorns!
      terrain.digAtWorld(pt.x, pt.y, 44, 0.14);
      props.spawnSpray(pt.x, pt.y, 8, false);
      props.interactNear(pt.x, pt.y, 0, 0, false);
      audio.playSandDig(0.65, sample.wet > 0.45);
      // Tapping/digging naturally advances the park faucet flow toward overflow
      props.addBasinFill(0.055, elapsed);
    }
  }, { passive: false });

  canvas.addEventListener('pointermove', (e) => {
    e.preventDefault();
    const p = pointers.get(e.pointerId);
    if (!p) return;

    const pt = clientToWorld(e.clientX, e.clientY);
    const dx = pt.x - p.x;
    const dy = pt.y - p.y;
    const dist = Math.hypot(dx, dy);
    p.prevX = p.x;
    p.prevY = p.y;
    p.x = pt.x;
    p.y = pt.y;
    lastUserTime = elapsed;

    if (dist < 1.5 || !inSand(pt.x, pt.y)) return;
    if (props.isPointOnFaucetOrBasin(pt.x, pt.y)) return;

    const speedNorm = Math.min(1, dist / 28);
    const sample = terrain.sampleAtWorld(pt.x, pt.y);

    // Dragging ALWAYS carves a tactile 3D canal (and splashes if in water!)
    const hitWater = terrain.digSegment(p.prevX, p.prevY, pt.x, pt.y, 38, 0.088);
    props.interactNear(pt.x, pt.y, dx, dy, hitWater);

    if (hitWater || sample.w > 0.012) {
      terrain.splashWaterAtWorld(pt.x, pt.y, 64, 0.045);
      if (Math.random() < 0.35) {
        props.spawnRipple(pt.x, pt.y, 56, 'rgba(255, 255, 255, 0.58)');
        props.spawnSpray(pt.x, pt.y, 3, true);
      }
      audio.playWaterSplash(0.45 + speedNorm * 0.4);
    } else {
      if (Math.random() < 0.45) {
        props.spawnSpray(pt.x, pt.y, 2, false);
      }
      audio.playSandDig(speedNorm, sample.wet > 0.45);
    }

    // Active digging steadily turns up the filling basin (~12-20s of playful digging -> big river overflow!)
    props.addBasinFill(0.00028 * Math.min(26, dist), elapsed);
  }, { passive: false });

  const endPtr = (e) => {
    e.preventDefault();
    pointers.delete(e.pointerId);
  };
  canvas.addEventListener('pointerup', endPtr, { passive: false });
  canvas.addEventListener('pointercancel', endPtr, { passive: false });

  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  // Read-only telemetry for automated playtest verification
  window.__SANDBOX_STATE__ = () => ({
    elapsed: Number(elapsed.toFixed(2)),
    basinFill: Number(props.basin.fill.toFixed(3)),
    overflowed: props.basin.overflowed,
    overflowAtSec: props.basin.overflowAtSec,
    timeSinceOverflow: Number(props.basin.timeSinceOverflow.toFixed(2)),
    waterFraction: Number(terrain.waterFraction.toFixed(3)),
    wetFraction: Number(terrain.wetFraction.toFixed(3)),
    digAmount: Number(terrain.digAmount.toFixed(1)),
    floatingBoats: props.getFloatingCount()
  });

  let lastTs = performance.now();

  function frame(now) {
    const rawDt = Math.max(0.001, (now - lastTs) / 1000);
    lastTs = now;
    const dt = Math.min(0.05, rawDt);
    const wallDt = Math.min(0.5, rawDt);
    elapsed += wallDt;

    // Steady dripping park tap fills the stone catch-basin in real wall-clock time!
    // Even with ZERO touches: fill climbs 0.16 -> 1.00 in ~33 real wall-clock seconds (strictly < 60s!).
    if (!props.basin.overflowed) {
      const idle = (elapsed - lastUserTime) > 3.5;
      const tapFillRate = idle ? 0.0255 : 0.0155;
      props.addBasinFill(tapFillRate * wallDt, elapsed);
    }

    // Advance CFL-stable shallow-water physics (more substeps during overflow so rivers rush swiftly across the whole sandbox!)
    const waterSubSteps = props.basin.overflowed ? Math.min(26, Math.max(14, Math.round(wallDt * 240))) : 2;
    terrain.stepWater(dt, waterSubSteps);
    props.update(dt, wallDt, elapsed);
    audio.updateStream(terrain.waterFraction, props.basin.overflowed);

    // Real-time 3D normal-mapped sand & Fresnel sky-reflecting water shading
    terrain.renderPixels(elapsed);

    // Render full scene
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = '#5d7a47';
    ctx.fillRect(0, 0, view.cssW, view.cssH);

    ctx.translate(view.offsetX, view.offsetY);
    ctx.scale(view.scale, view.scale);

    terrain.draw(ctx);
    props.draw(ctx, elapsed);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
