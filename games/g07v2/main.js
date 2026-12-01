(function () {
  'use strict';

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d', { alpha: false });
  const replayBtn = document.getElementById('replay-btn');

  const audio = new window.G07V2Audio();
  const chladni = new window.G07V2Chladni(240);
  const table = new window.G07V2Table();
  const salt = new window.G07V2Salt(34000, 28000);

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let simTime = 0;
  let elapsedSec = 0;
  let lastTs = performance.now();

  // State machine: 'quiet' (BEFORE: messy scattered salt) -> 'resonant' (AFTER: Chladni sound flower!)
  let phase = 'quiet';
  let resonanceEnergy = 0; // 0..1 build-up before Resonance Lock
  let resonanceAmp = 0;    // 0..1 physical standing-wave amplitude after Resonance Lock
  let lockAtSec = null;
  let postLockSec = 0;
  let lastModeSwitchMs = 0;

  // Multi-touch pointer tracking
  const pointers = new Map();

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    table.resize(width, height, dpr);
  }

  function resetGame() {
    elapsedSec = 0;
    phase = 'quiet';
    resonanceEnergy = 0;
    resonanceAmp = 0;
    lockAtSec = null;
    postLockSec = 0;
    chladni.setMode(0);
    table.reset();
    salt.reset();
    audio.setResonanceHum(0, chladni.getCurrentMode().freq);
    replayBtn.classList.remove('visible');
    replayBtn.hidden = true;
  }

  function getPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function toLidNorm(x, y) {
    const lid = table.layout.lid;
    return {
      nx: (x - lid.cx) / lid.innerR,
      ny: (y - lid.cy) / lid.innerR
    };
  }

  function addEnergy(amount) {
    if (phase !== 'quiet') return;
    // Allow at least 6 seconds of clear BEFORE exploration before locking
    const cap = elapsedSec < 6.0 ? 0.80 : 1.0;
    resonanceEnergy = Math.min(cap, resonanceEnergy + amount);
    if (resonanceEnergy >= 0.999) {
      triggerResonanceLock();
    }
  }

  // THE ONE BIG CHANGE — Acoustic Resonance Lock!
  function triggerResonanceLock() {
    if (phase === 'resonant') return;
    phase = 'resonant';
    resonanceEnergy = 1.0;
    lockAtSec = elapsedSec;
    postLockSec = 0;

    // Start on Mode 0: breathtaking 8-petal Star-Flower!
    const mode = chladni.setMode(0);
    const lid = table.layout.lid;
    table.addLidWave(lid.cx, lid.cy, 1.35);
    table.triggerGlass();
    salt.triggerResonanceJump(1.25);
    audio.playResonanceBloom(mode.freq);
    audio.setResonanceHum(0.9, mode.freq);
  }

  function switchChladniPattern(tapX, tapY) {
    const now = performance.now();
    if (now - lastModeSwitchMs < 320) return;
    lastModeSwitchMs = now;

    const mode = chladni.nextMode();
    table.addLidWave(tapX, tapY, 1.15);
    table.triggerGlass();
    salt.triggerResonanceJump(1.1);
    audio.playLidTap(mode.freq, 1.0);
    audio.setResonanceHum(0.95, mode.freq);
  }

  function onPointerDown(e) {
    e.preventDefault();
    audio.unlock();
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    }

    const pt = getPoint(e);
    const target = table.hitTest(pt.x, pt.y);

    pointers.set(e.pointerId, {
      x: pt.x,
      y: pt.y,
      startX: pt.x,
      startY: pt.y,
      moved: 0,
      target,
      startedInResonant: phase === 'resonant',
      lastRubMs: 0
    });

    if (target === 'shaker') {
      table.triggerShaker();
      salt.sprinkleFromShaker(720);
      audio.playSaltShake();
      addEnergy(0.055);
      return;
    }

    if (target === 'glass') {
      table.triggerGlass();
      audio.playGlassChime();
      addEnergy(0.11);
      if (phase === 'resonant') {
        switchChladniPattern(table.layout.lid.cx, table.layout.lid.cy);
      }
      return;
    }

    if (target === 'spoon') {
      table.triggerSpoon();
      const lid = table.layout.lid;
      const strikeX = lid.cx + lid.innerR * 0.92;
      const strikeY = lid.cy;
      if (phase === 'quiet') {
        table.addLidWave(strikeX, strikeY, 1.1);
        salt.impulseTap(0.82, 0, 1.1, 0.72);
        audio.playSpoonClink(261.63 + resonanceEnergy * 130);
        addEnergy(0.14);
      } else {
        audio.playSpoonClink(chladni.modes[(chladni.modeIndex + 1) % chladni.modes.length].freq);
        switchChladniPattern(strikeX, strikeY);
      }
      return;
    }

    if (target === 'lid') {
      const { nx, ny } = toLidNorm(pt.x, pt.y);
      if (phase === 'quiet') {
        table.addLidWave(pt.x, pt.y, 0.9);
        salt.impulseTap(nx, ny, 0.95, 0.45);
        // Pitch gently rises toward C4-G4 as resonance builds!
        const scale = [261.63, 293.66, 329.63, 392.0, 440.0];
        const note = scale[Math.floor(Math.hypot(nx, ny) * scale.length) % scale.length];
        audio.playLidTap(note, 0.85);
        addEnergy(0.095);
      } else {
        // Gentle tap switches to a brand-new geometric sound flower!
        // (If she immediately starts dragging instead, dragging smears salt while resonance heals it!)
        salt.impulseTap(nx, ny, 0.65, 0.28);
      }
      return;
    }

    // Tapping wooden table gently vibrates the table & lid
    table.triggerGlass();
    audio.playLidTap(220, 0.45);
    addEnergy(0.05);
  }

  function onPointerMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();

    const pt = getPoint(e);
    const dx = pt.x - p.x;
    const dy = pt.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1.2) return;

    p.moved += dist;
    const lid = table.layout.lid;
    const dLid = Math.hypot(pt.x - lid.cx, pt.y - lid.cy);

    if (dLid <= lid.innerR * 1.04) {
      // Sub-step along drag segment so fast finger sweeps carve buttery-smooth continuous trails!
      const steps = Math.max(1, Math.min(8, Math.ceil(dist / 9)));
      const stepDx = dx / steps;
      const stepDy = dy / steps;
      const dnx = stepDx / lid.innerR;
      const dny = stepDy / lid.innerR;
      for (let s = 1; s <= steps; s++) {
        const sx = p.x + stepDx * s;
        const sy = p.y + stepDy * s;
        const { nx, ny } = toLidNorm(sx, sy);
        salt.plowFinger(nx, ny, dnx, dny, 0.095);
      }
      audio.playSaltBrush(dist);

      // Rubbing the tin lid gently builds singing-plate resonance too!
      const now = performance.now();
      if (phase === 'quiet' && now - p.lastRubMs > 180) {
        p.lastRubMs = now;
        addEnergy(0.028);
      }
    } else if (p.target === 'shaker' && dist > 10) {
      const now = performance.now();
      if (now - p.lastRubMs > 260) {
        p.lastRubMs = now;
        table.triggerShaker();
        salt.sprinkleFromShaker(420);
        audio.playSaltShake();
        addEnergy(0.035);
      }
    }

    p.x = pt.x;
    p.y = pt.y;
  }

  function onPointerUp(e) {
    const p = pointers.get(e.pointerId);
    if (p) {
      // Clean tap on the lid during 'resonant' phase switches to the next Chladni flower!
      if (phase === 'resonant' && p.startedInResonant && p.target === 'lid' && p.moved < 24) {
        switchChladniPattern(p.x, p.y);
      }
      pointers.delete(e.pointerId);
    }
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

  function step(dt) {
    simTime += dt;
    elapsedSec += dt;

    if (phase === 'quiet') {
      // Auto-trigger insurance: even with ZERO touches, sympathetic hum builds to Resonance Lock in ~38s!
      const passiveRate = 1 / 38.0;
      resonanceEnergy = Math.min(1.0, resonanceEnergy + passiveRate * dt);

      // Subtle rising acoustic hum foreshadowing when energy > 0.50
      if (resonanceEnergy > 0.50) {
        const preHum = (resonanceEnergy - 0.50) / 0.50;
        audio.setResonanceHum(preHum * 0.25, chladni.modes[0].freq);
      }

      if (resonanceEnergy >= 0.999) {
        triggerResonanceLock();
      }
    } else {
      postLockSec += dt;
      // Ramp physical standing-wave amplitude quickly to 1.0
      resonanceAmp = Math.min(1.0, resonanceAmp + dt * 1.8);

      // Show clean icon-only replay button 7 seconds after the big transformation
      if (postLockSec > 7.0 && replayBtn.hidden) {
        replayBtn.hidden = false;
        requestAnimationFrame(() => replayBtn.classList.add('visible'));
      }
    }

    const preQuiver = phase === 'quiet' && resonanceEnergy > 0.62
      ? (resonanceEnergy - 0.62) / 0.38
      : 0;

    table.update(dt);
    salt.update(dt, simTime, chladni, resonanceAmp, preQuiver);
  }

  function render() {
    const resonanceVisual = phase === 'resonant'
      ? resonanceAmp
      : Math.max(0, (resonanceEnergy - 0.35) / 0.65) * 0.55;

    // 1. Sunlit oak dining table + dark brushed-steel circular tin lid
    table.drawTableAndLid(ctx, simTime, resonanceVisual);

    // 2. 24,000+ real granular sparkling salt crystals with 3D directional micro-shading
    salt.draw(ctx, table.layout.lid, simTime);

    // 3. Everyday dining table props (salt shaker, water glass with live ripples, wooden spoon)
    table.drawProps(ctx, simTime, resonanceVisual);
  }

  function loop(now) {
    const rawDt = (now - lastTs) / 1000;
    lastTs = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    step(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Read-only playtest verification hook
  window.__g07v2 = {
    getState() {
      const L = table.layout;
      return {
        elapsedSec: Number(elapsedSec.toFixed(2)),
        phase,
        resonanceEnergy: Number(resonanceEnergy.toFixed(3)),
        resonanceAmp: Number(resonanceAmp.toFixed(3)),
        lockAtSec: lockAtSec === null ? null : Number(lockAtSec.toFixed(2)),
        modeIndex: chladni.modeIndex,
        modeName: chladni.getCurrentMode().name,
        saltCount: salt.count,
        orderScore: Number(salt.getOrderScore(chladni).toFixed(3)),
        lid: { cx: Math.round(L.lid.cx), cy: Math.round(L.lid.cy), r: Math.round(L.lid.innerR) },
        shaker: { x: Math.round(L.shaker.x), y: Math.round(L.shaker.y) },
        glass: { x: Math.round(L.glass.x), y: Math.round(L.glass.y) },
        spoon: { x: Math.round(L.spoon.x), y: Math.round(L.spoon.y) }
      };
    },
    reset: resetGame
  };

  resize();
  requestAnimationFrame(loop);
})();
