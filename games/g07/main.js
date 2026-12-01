(function () {
  'use strict';

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d', { alpha: false });
  const replayBtn = document.getElementById('replay-btn');

  const audio = new window.G07Audio();
  const room = new window.G07Room();
  const cattails = new window.G07Cattail();
  const fluff = new window.G07Fluff();

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let simTime = 0;
  let elapsedSec = 0;
  let burstAtSec = null;
  let postBurstSec = 0;
  let lastTs = performance.now();

  // Multi-touch pointer tracking (supports iPad multi-finger play!)
  const pointers = new Map();

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    room.resize(width, height, dpr);
    fluff.resize(width, height, room);
  }

  function resetGame() {
    elapsedSec = 0;
    burstAtSec = null;
    postBurstSec = 0;
    room.reset();
    cattails.reset();
    fluff.reset(room);
    replayBtn.classList.remove('visible');
    replayBtn.hidden = true;
    seedInitialInvitingFluffs();
  }

  function seedInitialInvitingFluffs() {
    // Place just 2-3 slow sunlit wisps near the top of the tall brown cattail
    // so a 5-year-old's eyes immediately notice the fuzzy stick without any text!
    const g0 = cattails.getStalkGeometry(cattails.stalks[0], room);
    fluff.spawnBurst(g0.headMidX - 10, g0.headMidY - 12, 3, 12, -16, false);
  }

  function getPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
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
      lastX: pt.x,
      lastY: pt.y,
      lastRubTime: 0
    });

    // 1. Check direct tap on any of the 3 cattails (generous touch padding!)
    const hit = cattails.hitTestHead(pt.x, pt.y, room, 36);
    if (hit) {
      cattails.interact(hit, 0, 0, false, elapsedSec, audio, fluff, room);
      return;
    }

    // 2. Check tap on real room props (cat, pinwheel, xylophone, blocks, bottle)
    const prop = room.handleTap(pt.x, pt.y, audio, fluff);
    if (prop === 'bottle') {
      // Clinking the glass bottle also jostles the reeds and releases a tiny puff!
      for (const s of cattails.stalks) {
        s.angVel += (Math.random() - 0.5) * 2.2;
      }
      cattails.nudgeFromRoomWind(0.045, elapsedSec, audio, room);
      const g0 = cattails.getStalkGeometry(cattails.stalks[0], room);
      fluff.spawnBurst(g0.headMidX, g0.headMidY, 6, 0, -35, false);
      return;
    }

    // 3. Tapping open air creates a soft radial puff & lifts nearby fluff / nudges reeds
    fluff.addTapPuff(pt.x, pt.y);
    cattails.nudgeFromRoomWind(0.025, elapsedSec, audio, room);
    audio.playWindSwish(18);
  }

  function onPointerMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();

    const pt = getPoint(e);
    const dx = pt.x - p.lastX;
    const dy = pt.y - p.lastY;
    const dist = Math.hypot(dx, dy);
    if (dist < 1.5) return;

    const vx = Math.max(-55, Math.min(55, dx));
    const vy = Math.max(-55, Math.min(55, dy));

    // Create real fluid air current & subtle breeze ribbon
    fluff.addWind(pt.x, pt.y, vx * 10, vy * 10, 155, 0.28);
    if (dist > 4) {
      fluff.addWindTrail(p.lastX, p.lastY, pt.x, pt.y);
      audio.playWindSwish(dist);
    }

    // Rubbing across a cattail peels/loosens fluff smoothly!
    const now = performance.now();
    const hit = cattails.hitTestHead(pt.x, pt.y, room, 34);
    if (hit && now - p.lastRubTime > 125) {
      p.lastRubTime = now;
      cattails.interact(hit, vx, vy, true, elapsedSec, audio, fluff, room);
    } else if (dist > 12 && now - p.lastRubTime > 260) {
      // Sweeping breezes anywhere across the room gently sway and loosen the reeds too
      p.lastRubTime = now;
      cattails.nudgeFromRoomWind(0.016, elapsedSec, audio, room);
    }

    // Brush past pinwheel or slide across xylophone bars
    room.handleDrag(pt.x, pt.y, vx, vy, audio);

    p.lastX = pt.x;
    p.lastY = pt.y;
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

  replayBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
  });
  replayBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.unlock();
    resetGame();
  });

  window.addEventListener('resize', resize);

  const windAtFn = (x, y) => fluff.windAt(x, y);

  function step(dt) {
    simTime += dt;
    elapsedSec += dt;

    const wasBurst = cattails.burstTriggered;
    cattails.update(dt, simTime, elapsedSec, windAtFn, audio, fluff, room);
    if (!wasBurst && cattails.burstTriggered) {
      burstAtSec = elapsedSec;
    }

    if (cattails.burstComplete) {
      postBurstSec += dt;
      // Show subtle text-free replay icon 7 seconds after the big burst completes
      if (postBurstSec > 7 && replayBtn.hidden) {
        replayBtn.hidden = false;
        requestAnimationFrame(() => replayBtn.classList.add('visible'));
      }
    }

    room.update(dt, simTime, windAtFn, fluff, cattails.burstTriggered);
    fluff.update(dt, simTime, room);
  }

  function render() {
    // 1. Static kids' room + dynamic curtain, pinwheel, xylophone, blocks, cat, bottle back
    room.drawBackground(ctx);

    // 2. Cattail stalks & velvety heads (or bare stripped stalks after burst)
    cattails.draw(ctx, room, simTime);

    // 3. Front clear glass bottle refraction & highlights over submerged stems
    room.drawBottleFront(ctx);

    // 4. Accumulated soft white fluff snowdrifts on desk, windowsill & floor
    fluff.drawDrifts(ctx, room);

    // 5. Airborne silky botanical fluffs & finger wind ribbons
    fluff.drawParticles(ctx, room);

    // 6. Volumetric golden afternoon sunbeams & sunlit dust motes
    const burstEnergy = cattails.burstTriggered ? (cattails.burstComplete ? 0.55 : 1.0) : 0;
    room.drawSunbeams(ctx, burstEnergy);
  }

  function loop(now) {
    const rawDt = (now - lastTs) / 1000;
    lastTs = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    step(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Expose lightweight read-only inspection state for automated playtest verification
  window.__g07 = {
    getState() {
      return {
        elapsedSec: Number(elapsedSec.toFixed(2)),
        tension: Number(cattails.tension.toFixed(3)),
        burstTriggered: cattails.burstTriggered,
        burstComplete: cattails.burstComplete,
        burstAtSec: burstAtSec === null ? null : Number(burstAtSec.toFixed(2)),
        airborneFluff: fluff.particles.length,
        driftVolume: Number(fluff.getTotalDriftVolume().toFixed(1)),
        catAwake: Number(room.cat.awake.toFixed(2)),
        stalkStates: cattails.stalks.map((s) => s.burstState),
        cattailCenters: cattails.stalks.map((s) => {
          const g = cattails.getStalkGeometry(s, room);
          return { x: Math.round(g.headMidX), y: Math.round(g.headMidY) };
        })
      };
    },
    reset: resetGame
  };

  resize();
  seedInitialInvitingFluffs();
  requestAnimationFrame(loop);
})();
