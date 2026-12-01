(function (S) {
  'use strict';

  const canvas = document.getElementById('skillet-canvas');
  const ctx = canvas.getContext('2d');
  const btnSound = document.getElementById('btn-sound');
  const btnReset = document.getElementById('btn-reset');

  const audio = new S.KitchenAudio();
  const physics = new S.SkilletPhysics();

  let ironPattern = null;
  let counterCanvas = null;
  let skilletCanvas = null;
  let sprites = null;

  let W = 1194;
  let H = 834;
  let dpr = 1;
  let scale = 1;
  let cx = 640;
  let cy = 417;
  let panR = 320;

  let time = 0;
  let sessionStartMs = performance.now();
  let lastFrame = performance.now();

  // Multi-touch pointer state: pointerId -> { startX, startY, lastX, lastY, moved }
  const activePointers = new Map();

  function resize() {
    const rect = canvas.getBoundingClientRect();
    W = Math.max(320, rect.width || window.innerWidth);
    H = Math.max(240, rect.height || window.innerHeight);
    dpr = Math.min(2, window.devicePixelRatio || 1);

    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    scale = Math.min(W / 1194, H / 834);
    scale = Math.max(0.55, Math.min(1.35, scale));

    // Intimate close-up skillet framing tuned for iPad Pro 2020 landscape (handle neatly on left!)
    cx = W * 0.555;
    cy = H * 0.505;
    panR = Math.min(W * 0.34, H * 0.435);

    if (!ironPattern) {
      ironPattern = S.Materials.createCastIronPattern(ctx);
    }
    if (!sprites) {
      sprites = {
        kernels: S.Materials.buildKernelSprites(),
        popcorn: S.Materials.buildPopcornSprites(),
      };
    }

    counterCanvas = S.Materials.buildCountertopCanvas(W, H, dpr, cx, cy, panR, scale);
    skilletCanvas = S.Materials.buildSkilletCanvas(W, H, dpr, cx, cy, panR, scale, ironPattern);
    physics.configure(W, H, cx, cy, panR, scale);
  }

  function resetGame() {
    sessionStartMs = performance.now();
    activePointers.clear();
    physics.reset();
    btnReset.classList.add('hidden');
  }

  function isOnHandle(px, py) {
    const outerR = panR * 1.075;
    return (
      px >= cx - outerR - 250 * scale &&
      px <= cx - outerR + 18 * scale &&
      py >= cy - 52 * scale &&
      py <= cy + 52 * scale
    );
  }

  function isInsidePan(px, py) {
    return Math.hypot(px - cx, py - cy) <= panR * 1.02;
  }

  function getPointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  /* ============================================================
     Multi-Touch Pointer Controls (Tap & Drag only — zero precision!)
     ============================================================ */

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (_) {}

    const pos = getPointerPos(e);
    activePointers.set(e.pointerId, {
      startX: pos.x,
      startY: pos.y,
      lastX: pos.x,
      lastY: pos.y,
      moved: false,
      onHandle: isOnHandle(pos.x, pos.y),
    });

    // Tapping the sturdy cast-iron handle immediately shakes/tosses the whole skillet!
    if (isOnHandle(pos.x, pos.y)) {
      physics.shakeSkillet(audio);
      return;
    }

    // Immediate gentle tactile reaction on touch down inside pan
    if (isInsidePan(pos.x, pos.y)) {
      physics.applyFingerSweep(pos.x, pos.y, 0, 0, true, audio);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const st = activePointers.get(e.pointerId);
    if (!st) return;
    e.preventDefault();

    const pos = getPointerPos(e);
    const dx = pos.x - st.lastX;
    const dy = pos.y - st.lastY;
    if (Math.hypot(pos.x - st.startX, pos.y - st.startY) > 12) {
      st.moved = true;
    }

    if (!st.onHandle && isInsidePan(pos.x, pos.y)) {
      physics.applyFingerSweep(pos.x, pos.y, dx, dy, false, audio);
    }

    st.lastX = pos.x;
    st.lastY = pos.y;
  });

  function onPointerUp(e) {
    const st = activePointers.get(e.pointerId);
    if (!st) return;
    activePointers.delete(e.pointerId);

    // Quick tap inside the pan (didn't drag far): toss in a fresh handful of glossy corn kernels!
    if (!st.moved && !st.onHandle) {
      if (isInsidePan(st.lastX, st.lastY)) {
        // Pre-eruption (or even post-eruption if tapping a spot with room): toss in kernels!
        if (!physics.eruptionStarted || physics.items.length < physics.maxItems) {
          physics.dropKernels(st.lastX, st.lastY, physics.eruptionStarted ? 4 : 6, audio);
        }
      } else {
        // Forgiving: even tapping the countertop outside the skillet shakes the pan gently!
        physics.shakeSkillet(audio);
      }
    }
  }

  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  btnSound.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.unlock();
    const nextMuted = !audio.muted;
    audio.setMuted(nextMuted);
    btnSound.classList.toggle('muted', nextMuted);
  });

  btnReset.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.unlock();
    audio.playPanShake();
    resetGame();
  });

  /* ============================================================
     Rendering (Countertop -> Subtle Stove Flame Halo -> Shaking Skillet ->
     Melted Butter & 2.5D Popcorn -> Subtle Kitchen Window Glint)
     ============================================================ */

  function drawStoveBurnerGlow(ctx) {
    // Subtle realistic blue-amber gas burner shimmer right under the outer rim while heating
    const activeGlow = physics.eruptionComplete
      ? Math.max(0.08, 0.45 - (physics.eruptionTime - 5.2) * 0.08)
      : Math.min(1, 0.25 + physics.panTemp * 0.75);
    if (activeGlow <= 0.02) return;

    const flicker = 0.92 + Math.sin(time * 24) * 0.05 + Math.cos(time * 37) * 0.03;
    const outerR = panR * 1.095;
    ctx.save();
    const grad = ctx.createRadialGradient(cx, cy, panR * 0.98, cx, cy, outerR * 1.07);
    grad.addColorStop(0, `rgba(72, 162, 255, ${0.22 * activeGlow * flicker})`);
    grad.addColorStop(0.55, `rgba(255, 168, 68, ${0.14 * activeGlow * flicker})`);
    grad.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 1.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSubtleOverheadLight(ctx) {
    // Ultra-delicate curved reflection of the kitchen window on the clear glass lid overhead
    ctx.save();
    ctx.translate(physics.shakeX, physics.shakeY);
    ctx.beginPath();
    ctx.arc(cx, cy, panR * 0.98, Math.PI * 1.06, Math.PI * 1.44);
    ctx.strokeStyle = 'rgba(255, 254, 248, 0.14)';
    ctx.lineWidth = 14 * scale;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, panR * 0.87, Math.PI * 1.12, Math.PI * 1.36);
    ctx.strokeStyle = 'rgba(255, 254, 248, 0.06)';
    ctx.lineWidth = 6 * scale;
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    // 1. Warm sunlit tiled home kitchen countertop & stainless stove plate
    if (counterCanvas) {
      ctx.drawImage(counterCanvas, 0, 0, W, H);
    }

    // 2. Subtle real gas stove warmth halo underneath the skillet
    drawStoveBurnerGlow(ctx);

    // 3. Heavy cast-iron skillet + contents (with real physical spring shake!)
    ctx.save();
    ctx.translate(physics.shakeX, physics.shakeY);
    if (skilletCanvas) {
      ctx.drawImage(skilletCanvas, 0, 0, W, H);
    }
    physics.drawSkilletContents(ctx, sprites, time);
    ctx.restore();

    // 4. Subtle curved kitchen window reflection on overhead glass lid
    drawSubtleOverheadLight(ctx);
  }

  function loop(now) {
    const rawDt = Math.max(0.001, (now - lastFrame) / 1000);
    const dt = Math.min(0.04, rawDt);
    const realElapsed = Math.max(0, (now - sessionStartMs) / 1000);
    lastFrame = now;
    time += dt;

    physics.update(dt, rawDt, realElapsed, time, audio);

    if (physics.eruptionComplete && btnReset.classList.contains('hidden')) {
      btnReset.classList.remove('hidden');
    }

    render();
    requestAnimationFrame(loop);
  }

  // Read-only verification hook for browser playtesting
  window.__popcornDebug = {
    getState: () => ({
      elapsed: Number(((performance.now() - sessionStartMs) / 1000).toFixed(2)),
      panTemp: Number(physics.panTemp.toFixed(3)),
      butterMass: Number(physics.butter.mass.toFixed(3)),
      totalItems: physics.items.length,
      poppedCount: physics.poppedCount,
      eruptionStarted: physics.eruptionStarted,
      eruptionStartedAt: physics.eruptionStartedAt !== null ? Number(physics.eruptionStartedAt.toFixed(2)) : null,
      eruptionComplete: physics.eruptionComplete,
    }),
  };

  window.addEventListener('resize', resize);

  resize();
  resetGame();
  requestAnimationFrame(loop);
})(window.SkilletGame);
