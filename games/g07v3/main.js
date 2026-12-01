(function () {
  'use strict';

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d', { alpha: false });
  const replayBtn = document.getElementById('replay-btn');

  const audio = new window.G07V3Audio();
  const park = new window.G07V3Park();
  const flock = new window.G07V3Flock();

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let simTime = 0;
  let elapsedSec = 0;
  let startWallMs = performance.now();
  let lastTs = startWallMs;

  let flockArrivedAtSec = null;
  let postArrivalSec = 0;
  let crumbsDroppedByPlayer = 0;
  let lastRecruitSec = 0;
  let nextBreezeBagSec = 3.5;

  // Multi-touch pointer tracking
  const pointers = new Map();

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    park.resize(width, height, dpr);
    flock.onResize(park);
  }

  function resetGame() {
    elapsedSec = 0;
    startWallMs = performance.now();
    flockArrivedAtSec = null;
    postArrivalSec = 0;
    crumbsDroppedByPlayer = 0;
    lastRecruitSec = 0;
    nextBreezeBagSec = 3.5;
    park.reset();
    flock.reset(park);
    replayBtn.classList.remove('visible');
    replayBtn.hidden = true;
  }

  function getPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function dropCrumbCluster(x, y, count = 3) {
    // Clamp into reachable bench/courtyard ground area so sparrows can always eat them
    const cy = Math.max(park.layout.bench.seatY + 12, Math.min(height - 26, y));
    const cx = Math.max(28, Math.min(width - 28, x));
    for (let i = 0; i < count; i++) {
      flock.spawnCrumb(cx + (Math.random() - 0.5) * 24, cy + (Math.random() - 0.5) * 16, false);
    }
    crumbsDroppedByPlayer += count;
    audio.playCrumbDrop();
    maybeRecruit();
  }

  function maybeRecruit() {
    if (flock.flockArrived) return;
    if (elapsedSec - lastRecruitSec < 1.15) return;

    // Natural ecological recruitment: crumbs dropped & eaten draw more sparrows one by one!
    const desiredCount = Math.min(
      11,
      1 + Math.floor(crumbsDroppedByPlayer / 4) + Math.floor(flock.crumbsEaten / 2)
    );
    if (flock.sparrows.length < desiredCount) {
      lastRecruitSec = elapsedSec;
      flock.recruitOne(park, audio, flock.sparrows.length % 3 === 0);
    }

    checkFlockTrigger();
  }

  function checkFlockTrigger() {
    if (flock.flockArrived) return;
    // Require >= 8.5s of calm BEFORE state so the contrast with 76 sparrows hits hard!
    if (elapsedSec >= 8.5 && (flock.sparrows.length >= 10 || flock.crumbsEaten >= 12)) {
      flockArrivedAtSec = elapsedSec;
      flock.triggerGreatFlockArrival(park, audio);
    }
  }

  function onPointerDown(e) {
    e.preventDefault();
    audio.unlock();
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    }

    const pt = getPoint(e);
    pointers.set(e.pointerId, {
      x: pt.x,
      y: pt.y,
      lastCrumbX: pt.x,
      lastCrumbY: pt.y,
      lastShooMs: 0
    });

    // 1. Tap paper bakery bag on bench -> rustles & spills generous handful of crumbs!
    const prop = park.hitTestProp(pt.x, pt.y);
    if (prop === 'bag') {
      park.triggerBagRustle();
      flock.spawnCrumbsFromBag(park, 7);
      crumbsDroppedByPlayer += 5;
      audio.playPaperBag();
      maybeRecruit();
      return;
    }

    // 2. Tap granite birdbath -> sparkling water ripples & splash!
    if (prop === 'bath') {
      park.addWaterSplash(pt.x, pt.y, 1.0);
      audio.playSplash(0.85);
      return;
    }

    // 3. Tap directly on a sparrow -> adorable puffed-up "ふくらすずめ" chirp!
    const tappedBird = flock.hitTestTap(pt.x, pt.y, audio);
    if (tappedBird) {
      // Also drop a tiny reward crumb right beside it
      flock.spawnCrumb(tappedBird.x + tappedBird.facing * 20, tappedBird.y + 4, false);
      crumbsDroppedByPlayer += 1;
      maybeRecruit();
      return;
    }

    // 4. Tap anywhere else -> drop a crunchy little cluster of toasted bread crumbs!
    dropCrumbCluster(pt.x, pt.y, 3);
  }

  function onPointerMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();

    const pt = getPoint(e);
    const dx = pt.x - p.x;
    const dy = pt.y - p.y;
    const speed = Math.hypot(dx, dy);
    if (speed < 2) return;

    // Fast sweeping hand swipe -> playfully shoos a fluttering wave of wings across the flock!
    const now = performance.now();
    if (speed > 26 && now - p.lastShooMs > 120) {
      const fluttered = flock.playfulShooWave(pt.x, pt.y, dx, dy, park, audio);
      if (fluttered > 0) {
        p.lastShooMs = now;
      }
    } else {
      // Gentle drag -> sprinkles a continuous trail of bread crumbs so the whole flock chases your finger!
      const crumbDist = Math.hypot(pt.x - p.lastCrumbX, pt.y - p.lastCrumbY);
      if (crumbDist > 38) {
        p.lastCrumbX = pt.x;
        p.lastCrumbY = pt.y;
        const prop = park.hitTestProp(pt.x, pt.y);
        if (prop === 'bath') {
          park.addWaterSplash(pt.x, pt.y, 0.55);
          audio.playSplash(0.45);
        } else {
          dropCrumbCluster(pt.x, pt.y, 2);
        }
      }
    }

    p.x = pt.x;
    p.y = pt.y;
  }

  function onPointerUp(e) {
    pointers.delete(e.pointerId);
  }

  canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
  canvas.addEventListener('pointermove', onPointerMove, { passive: false });
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  replayBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  replayBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.unlock();
    resetGame();
  });

  window.addEventListener('resize', resize);

  function step(dt, nowMs) {
    simTime += dt;
    elapsedSec = Math.max(elapsedSec + dt, (nowMs - startWallMs) / 1000);

    // Real-world auto-trigger insurance:
    // Gentle park breeze periodically rustles the open paper bakery bag on the bench,
    // spilling real crumbs onto the courtyard and naturally calling sparrows one by one
    // so even with ZERO touch, the Great Flock Arrival triggers around ~30-36 seconds (< 60s)!
    if (!flock.flockArrived && elapsedSec >= nextBreezeBagSec) {
      nextBreezeBagSec = elapsedSec + 3.4;
      park.triggerBagRustle();
      flock.spawnCrumbsFromBag(park, 3);
      audio.playPaperBag();

      // Naturally recruit 1 more sparrow drawn by the breeze-spilled crumbs & chirping!
      if (flock.sparrows.length < 10) {
        lastRecruitSec = elapsedSec;
        flock.recruitOne(park, audio, flock.sparrows.length % 2 === 1);
      }
      checkFlockTrigger();
    }

    if (!flock.flockArrived) {
      // Also check if sparrows eating player crumbs pushed us past recruitment threshold
      const desiredByEaten = 1 + Math.floor(flock.crumbsEaten / 2);
      if (flock.sparrows.length < desiredByEaten && elapsedSec - lastRecruitSec > 1.3) {
        lastRecruitSec = elapsedSec;
        flock.recruitOne(park, audio, flock.sparrows.length % 3 === 0);
      }
      checkFlockTrigger();
    } else {
      postArrivalSec += dt;
      if (postArrivalSec > 7.5 && replayBtn.hidden) {
        replayBtn.hidden = false;
        requestAnimationFrame(() => replayBtn.classList.add('visible'));
      }
    }

    park.update(dt);
    flock.update(dt, simTime, park, audio);
  }

  function render() {
    // 1. Sunlit park plaza, stone pavers, wooden bench, planter, birdbath, bakery bag & flock shadows
    park.drawBackground(ctx, simTime);

    // 2. Bread crumbs, depth-sorted Japanese tree sparrows & floating down-feathers
    flock.draw(ctx, simTime);

    // 3. Living swaying dappled tree-canopy sunlight (木漏れ日) over everything!
    park.drawKomorebi(ctx, simTime);
  }

  function loop(now) {
    const rawDt = (now - lastTs) / 1000;
    lastTs = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    step(dt, now);
    render();
    requestAnimationFrame(loop);
  }

  // Playtest verification hook
  window.__g07v3 = {
    getState() {
      const L = park.layout;
      const landedCount = flock.sparrows.filter((s) => s.state !== 'gliding_in').length;
      const perchedCount = flock.sparrows.filter((s) => s.state === 'perched').length;
      return {
        elapsedSec: Number(elapsedSec.toFixed(2)),
        sparrowCount: flock.sparrows.length,
        landedCount,
        perchedCount,
        crumbCount: flock.crumbs.length,
        crumbsEaten: flock.crumbsEaten,
        flockArrived: flock.flockArrived,
        flockArrivedAtSec: flockArrivedAtSec === null ? null : Number(flockArrivedAtSec.toFixed(2)),
        bag: { x: Math.round(L.bag.x), y: Math.round(L.bag.y) },
        bath: { x: Math.round(L.bath.x), y: Math.round(L.bath.y) }
      };
    },
    reset: resetGame
  };

  resize();
  flock.reset(park);
  requestAnimationFrame(loop);
})();
