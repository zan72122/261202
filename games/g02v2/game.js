// Main controller for 「フライパンのポップコーン」 (Real Popcorn Skillet on a Sunny Kitchen Counter).
// Zero-text, tap & drag only, multi-touch friendly for iPad Pro 2020 landscape,
// photorealistic procedural surfaces + 2.5D physics + ONE unmistakable 60-second Big Change.

(function () {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');

  const audio = new window.KitchenAudio();
  const physics = new window.PopcornPhysics();

  let layout = null;
  let dpr = 1;
  let tableCanvas = null;
  let cooktopCanvas = null;
  let skilletAsset = null;
  let bowlCanvas = null;
  const sprites = {
    kernels: window.KitchenTextures.createKernelSprites(),
    popcorn: window.KitchenTextures.createPopcornSprites(),
  };

  // Visual kernels heaped neatly inside the stoneware ceramic bowl on the counter
  let bowlSeeds = [];

  const state = {
    elapsed: 0,
    heat: 0.18,               // 0.18 warm -> 1.0 full cascade popping temp
    dialLevel: 1,             // 1 (gentle), 2 (medium), 3 (high) — stove is warmly on from t=0
    dialVisualAngle: -0.35,
    cascadeTriggered: false,
    cascadeTime: null,
    cascadeCompleteTime: null,
    precursorCooldown: 0,
    precursorPopped: 0,
    bowlBounce: 0,
    bowlReserve: 48,          // real extra seeds visible in the stoneware bowl
    interactionCount: 0,
  };

  // Multi-touch pointer tracking
  const pointers = new Map();

  function computeLayout(W, H) {
    const unit = Math.min(W / 1194, H / 834);
    const panRadius = Math.round(Math.min(W * 0.272, H * 0.39));
    const panX = Math.round(W * 0.455);
    const panY = Math.round(H * 0.505);

    const bowlRadius = Math.round(68 * unit);
    const bowlX = Math.round(W * 0.855);
    const bowlY = Math.round(H * 0.245);

    const dialRadius = Math.round(52 * unit);
    const dialX = Math.round(W * 0.845);
    const dialY = Math.round(H * 0.725);

    return {
      W, H, unit,
      pan: {
        x: panX,
        y: panY,
        radius: panRadius,
        floorR: panRadius * 0.865,
        innerRimR: panRadius * 0.945,
      },
      bowl: { x: bowlX, y: bowlY, r: bowlRadius },
      dial: { x: dialX, y: dialY, r: dialRadius },
    };
  }

  function populateBowlSeeds(bowl, unit) {
    bowlSeeds = [];
    const count = 42;
    for (let i = 0; i < count; i++) {
      const frac = (i + 0.5) / count;
      const r = Math.sqrt(frac) * bowl.r * 0.68;
      const a = i * 2.39996;
      bowlSeeds.push({
        ox: Math.cos(a) * r,
        oy: Math.sin(a) * r,
        angle: (i * 1.73) % (Math.PI * 2),
        sp: i % 6,
        size: (22 + (i % 3) * 2) * unit,
      });
    }
  }

  function resize() {
    const W = Math.max(320, window.innerWidth);
    const H = Math.max(240, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    const prev = layout;
    layout = computeLayout(W, H);

    tableCanvas = window.KitchenTextures.createWoodTableCanvas(W, H);
    cooktopCanvas = window.KitchenTextures.createCooktopCanvas(W, H, layout.pan, layout.dial, layout.unit);
    skilletAsset = window.KitchenTextures.createSkilletCanvas(layout.pan.radius);
    bowlCanvas = window.KitchenTextures.createCeramicBowlCanvas(layout.bowl.r);
    populateBowlSeeds(layout.bowl, layout.unit);

    if (!prev) {
      physics.initScene(layout);
    } else {
      // Proportionally reposition existing items on resize
      const sx = layout.pan.radius / prev.pan.radius;
      physics.initOilCanvas(layout.pan.floorR);
      physics.butter.x = layout.pan.x + (physics.butter.x - prev.pan.x) * sx;
      physics.butter.y = layout.pan.y + (physics.butter.y - prev.pan.y) * sx;
      for (const it of physics.items) {
        it.x = layout.pan.x + (it.x - prev.pan.x) * sx;
        it.y = layout.pan.y + (it.y - prev.pan.y) * sx;
        it.radius *= sx;
        it.targetPopRadius *= sx;
      }
    }
  }

  function addHeat(amount) {
    if (state.cascadeTriggered) return;
    state.heat = clamp(state.heat + amount, 0, 1);
    if (state.heat >= 1) {
      triggerBigPopcornCascade();
    }
  }

  // THE ONE BIG CHANGE: Mass popping chain-reaction across ALL remaining corn kernels!
  function triggerBigPopcornCascade() {
    if (state.cascadeTriggered) return;
    state.cascadeTriggered = true;
    state.cascadeTime = state.elapsed;
    state.heat = 1.0;

    const unpopped = physics.items.filter((it) => it.state === 'seed' && it.insidePan);
    // Shuffle slightly with slight center-outward thermal wave so popping cascades wildly across the pan!
    unpopped.sort((a, b) => {
      const da = Math.hypot(a.x - layout.pan.x, a.y - layout.pan.y) + (Math.random() - 0.5) * 140;
      const db = Math.hypot(b.x - layout.pan.x, b.y - layout.pan.y) + (Math.random() - 0.5) * 140;
      return da - db;
    });

    const total = unpopped.length;
    for (let i = 0; i < total; i++) {
      const frac = i / Math.max(1, total - 1);
      // Natural popping bell-curve rhythm: builds rapidly into a joyous rapid-fire crescendo over ~4.8s!
      const delay = Math.pow(frac, 0.85) * 4.8 + Math.random() * 0.25;
      unpopped[i].popDelay = delay;
    }
  }

  // Scoop & pour a handful of real shiny corn kernels from the ceramic bowl into the skillet!
  function pourFromBowl(targetX, targetY) {
    if (state.bowlReserve <= 0) return;
    const count = Math.min(8, state.bowlReserve);
    state.bowlReserve -= count;
    state.bowlBounce = 1.0;

    const { bowl, pan, unit } = layout;
    const tx = targetX != null ? targetX : pan.x + (Math.random() - 0.5) * pan.floorR * 0.85;
    const ty = targetY != null ? targetY : pan.y + (Math.random() - 0.5) * pan.floorR * 0.85;

    for (let i = 0; i < count; i++) {
      // Spawn inside the skillet edge arcing cleanly from the bowl side
      const sx = lerp(pan.x + pan.floorR * 0.65, tx, 0.25 + Math.random() * 0.45);
      const sy = lerp(pan.y - pan.floorR * 0.35, ty, 0.25 + Math.random() * 0.45);
      const vx = (tx - bowl.x) * (0.45 + Math.random() * 0.25) + (Math.random() - 0.5) * 80 * unit;
      const vy = (ty - bowl.y) * (0.45 + Math.random() * 0.25) + (Math.random() - 0.5) * 80 * unit;
      const item = physics.spawnSeed(sx, sy, vx, vy, (48 + Math.random() * 44) * unit, layout, true);
      if (state.cascadeTriggered) {
        // Hot post-cascade pan! Fresh seeds sizzle briefly and POP up from underneath the pile!
        item.popDelay = 1.0 + i * 0.18 + Math.random() * 0.35;
      }
    }

    audio.playKernelClink(0.85);
    addHeat(0.018);
  }

  function getCanvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onPointerDown(e) {
    e.preventDefault();
    audio.unlock();
    state.interactionCount++;

    const { x, y } = getCanvasPoint(e);
    const { pan, bowl, dial, unit } = layout;

    // 1. Check Tactile Stove Heat Dial (lower-right)
    if (Math.hypot(x - dial.x, y - dial.y) < dial.r * 1.28) {
      state.dialLevel = (state.dialLevel % 3) + 1;
      audio.playDialClick();
      addHeat(0.025);
      return;
    }

    // 2. Check Stoneware Ceramic Bowl of Extra Seeds (upper-right)
    if (Math.hypot(x - bowl.x, y - bowl.y) < bowl.r * 1.22) {
      pourFromBowl(null, null);
      return;
    }

    // 3. Check Melting Butter Pat inside pan (draggable directly!)
    if (!physics.butter.dragging && physics.butter.size > 0.12 &&
        Math.hypot(x - physics.butter.x, y - physics.butter.y) < 38 * unit) {
      physics.butter.dragging = true;
      physics.butter.pointerId = e.pointerId;
      pointers.set(e.pointerId, { type: 'butter', x, y, prevX: x, prevY: y });
      addHeat(0.012);
      return;
    }

    // 4. Direct tactile tap on any kernel or popped popcorn anywhere on screen!
    let hitItem = null;
    let bestD = Infinity;
    for (let i = 0; i < physics.items.length; i++) {
      const it = physics.items[i];
      const d = Math.hypot(x - it.x, y - (it.y - it.z * 0.32));
      const hitR = Math.max(26 * unit, it.radius * 1.25);
      if (d < hitR && d < bestD) {
        bestD = d;
        hitItem = it;
      }
    }

    if (hitItem) {
      if (hitItem.state === 'seed') {
        if (state.heat > 0.62 && hitItem.insidePan) {
          // Exciting tactile reward: tapping a hot shivering seed pops it right under her finger!
          physics.popKernel(hitItem, layout, audio, 1.0);
          addHeat(0.018);
        } else {
          hitItem.vz = (120 + Math.random() * 80) * unit;
          hitItem.vx += (Math.random() - 0.5) * 140 * unit;
          hitItem.vy += (Math.random() - 0.5) * 140 * unit;
          hitItem.angVel += (Math.random() - 0.5) * 10;
          audio.playKernelClink(0.8);
          addHeat(0.014);
        }
      } else {
        // Toss popped fluffy popcorn playfully into the air!
        hitItem.vz = (210 + Math.random() * 140) * unit;
        hitItem.vx += (Math.random() - 0.5) * 180 * unit;
        hitItem.vy += (Math.random() - 0.5) * 180 * unit;
        hitItem.angVel += (Math.random() - 0.5) * 12;
        audio.playPopcornBounce(0.75);
      }
    } else if (Math.hypot(x - pan.x, y - pan.y) < pan.floorR) {
      // Tapping open cast iron nudges nearby pieces & warms slightly
      physics.applyFingerPush(x, y, (Math.random() - 0.5) * 120, (Math.random() - 0.5) * 120, layout, audio);
      addHeat(0.01);
    }

    pointers.set(e.pointerId, { type: 'plow', x, y, prevX: x, prevY: y, lastTs: performance.now() });
  }

  function onPointerMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();

    const { x, y } = getCanvasPoint(e);
    const now = performance.now();
    const dtMs = Math.max(8, now - (p.lastTs || now - 16));
    const vx = clamp(((x - p.x) / dtMs) * 1000, -1400, 1400);
    const vy = clamp(((y - p.y) / dtMs) * 1000, -1400, 1400);
    const stepDist = Math.hypot(x - p.x, y - p.y);

    if (p.type === 'butter') {
      physics.butter.x = x;
      physics.butter.y = y;
      physics.butter.vx = vx * 0.35;
      physics.butter.vy = vy * 0.35;
      if (stepDist > 2) {
        physics.paintButterTrail(x, y, layout, 32 * layout.unit, 0.14);
        addHeat(Math.min(0.0045, stepDist * 0.00012));
      }
    } else if (p.type === 'plow') {
      if (stepDist > 1.5) {
        const res = physics.applyFingerPush(x, y, vx, vy, layout, audio);
        if (res.hitSeeds > 0 || Math.hypot(x - layout.pan.x, y - layout.pan.y) < layout.pan.floorR) {
          addHeat(Math.min(0.0035, stepDist * 0.00009));
        }
      }
    }

    p.prevX = p.x;
    p.prevY = p.y;
    p.x = x;
    p.y = y;
    p.lastTs = now;
  }

  function onPointerUp(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    if (p.type === 'butter') {
      physics.butter.dragging = false;
      physics.butter.pointerId = null;
    }
    if (pointers.size === 0) {
      audio.setRustle(0);
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp, { passive: false });
  window.addEventListener('pointercancel', onPointerUp, { passive: false });
  window.addEventListener('resize', resize);

  function drawStoveGlowRing(ctx, layout, heat) {
    const { pan } = layout;
    ctx.save();
    // Soft warm amber-orange radiant induction/burner glow peeking softly from beneath the skillet onto the dark ceramic glass!
    const intensity = clamp((heat - 0.14) / 0.86, 0, 1) * (0.48 + state.dialLevel * 0.2);
    if (intensity > 0.02) {
      const pulse = 0.92 + Math.sin(state.elapsed * 3.8) * 0.08;
      const g = ctx.createRadialGradient(pan.x, pan.y, pan.radius * 0.9, pan.x, pan.y, pan.radius * 1.15);
      g.addColorStop(0, `rgba(255, 110, 28, ${0.52 * intensity * pulse})`);
      g.addColorStop(0.55, `rgba(255, 146, 48, ${0.22 * intensity * pulse})`);
      g.addColorStop(1, 'rgba(255, 146, 48, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pan.x, pan.y, pan.radius * 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCeramicBowl(ctx, layout) {
    const { bowl, unit } = layout;
    const scale = 1 + Math.sin(state.bowlBounce * Math.PI) * 0.08;
    const sz = bowlCanvas.width;

    ctx.save();
    ctx.translate(bowl.x, bowl.y);
    ctx.scale(scale, scale);
    ctx.drawImage(bowlCanvas, -sz * 0.5, -sz * 0.5);

    // Draw visible real golden corn kernels nestled inside the stoneware bowl!
    const visibleCount = Math.round((state.bowlReserve / 48) * bowlSeeds.length);
    for (let i = 0; i < visibleCount; i++) {
      const s = bowlSeeds[i];
      ctx.save();
      ctx.translate(s.ox, s.oy);
      ctx.rotate(s.angle);
      ctx.fillStyle = 'rgba(72, 46, 18, 0.25)';
      ctx.beginPath();
      ctx.ellipse(2, 2.5, s.size * 0.34, s.size * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(sprites.kernels[s.sp], -s.size * 0.5, -s.size * 0.5, s.size, s.size);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawStoveDial(ctx, layout) {
    const { dial, unit } = layout;
    const r = dial.r;

    ctx.save();
    ctx.translate(dial.x, dial.y);

    // Soft cast shadow on wooden counter
    const sh = ctx.createRadialGradient(5 * unit, 7 * unit, r * 0.35, 5 * unit, 7 * unit, r * 1.25);
    sh.addColorStop(0, 'rgba(35, 20, 8, 0.44)');
    sh.addColorStop(0.75, 'rgba(35, 20, 8, 0.16)');
    sh.addColorStop(1, 'rgba(35, 20, 8, 0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.arc(5 * unit, 7 * unit, r * 1.25, 0, Math.PI * 2);
    ctx.fill();

    // Brushed stainless outer bezel base
    const bezG = ctx.createLinearGradient(-r, -r, r, r);
    bezG.addColorStop(0, '#eef1f4');
    bezG.addColorStop(0.45, '#b8bec5');
    bezG.addColorStop(1, '#717880');
    ctx.fillStyle = bezG;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Tactile glowing amber heat dots arching around the top (zero text, pure visual affordance!)
    const dotCount = 7;
    const litDots = state.dialLevel === 1 ? 2 : state.dialLevel === 2 ? 4 : 7;
    for (let i = 0; i < dotCount; i++) {
      const a = lerp(-Math.PI * 0.85, -Math.PI * 0.15, i / (dotCount - 1));
      const dx = Math.cos(a) * r * 0.82;
      const dy = Math.sin(a) * r * 0.82;
      const lit = i < litDots;
      if (lit) {
        ctx.fillStyle = 'rgba(255, 132, 32, 0.36)';
        ctx.beginPath();
        ctx.arc(dx, dy, 6.2 * unit, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = lit ? '#ff942e' : '#585e66';
      ctx.beginPath();
      ctx.arc(dx, dy, 3.0 * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    // Matte charcoal bakelite tactile turn-knob in center
    const kr = r * 0.64;
    const kG = ctx.createRadialGradient(-kr * 0.3, -kr * 0.3, kr * 0.1, 0, 0, kr);
    kG.addColorStop(0, '#4c5158');
    kG.addColorStop(0.55, '#2b2e33');
    kG.addColorStop(1, '#181a1e');
    ctx.fillStyle = kG;
    ctx.beginPath();
    ctx.arc(0, 0, kr, 0, Math.PI * 2);
    ctx.fill();

    // Raised ergonomic grip bar rotated to current heat level
    ctx.rotate(state.dialVisualAngle);
    const barG = ctx.createLinearGradient(-8 * unit, 0, 8 * unit, 0);
    barG.addColorStop(0, '#1e2024');
    barG.addColorStop(0.45, '#595f68');
    barG.addColorStop(1, '#26292e');
    ctx.fillStyle = barG;
    ctx.beginPath();
    ctx.roundRect(-7.5 * unit, -kr * 0.88, 15 * unit, kr * 1.76, 6 * unit);
    ctx.fill();

    // Glowing orange pointer notch at top of knob
    ctx.fillStyle = '#ff9836';
    ctx.beginPath();
    ctx.roundRect(-2.5 * unit, -kr * 0.78, 5 * unit, 13 * unit, 2.5 * unit);
    ctx.fill();

    ctx.restore();
  }

  function update(dt) {
    state.elapsed += dt;
    state.bowlBounce = Math.max(0, state.bowlBounce - dt * 3.8);

    // Smooth dial rotation animation
    const targetDialAngle = state.dialLevel === 1 ? -0.62 : state.dialLevel === 2 ? 0.0 : 0.68;
    state.dialVisualAngle = lerp(state.dialVisualAngle, targetDialAngle, Math.min(1, dt * 10));

    // 1. Steady real stove warming (guarantees Big Cascade at ~33.5s & full overflow by ~39s even with zero touches!)
    if (!state.cascadeTriggered) {
      const passiveRate = 0.0245 + (state.dialLevel - 1) * 0.0155;
      addHeat(passiveRate * dt);
    }

    // 2. Anticipation precursor pops between heat 0.82 and 0.99 (1st POP!... 2nd POP!...)
    if (!state.cascadeTriggered && state.heat > 0.82) {
      state.precursorCooldown -= dt;
      if (state.precursorCooldown <= 0 && state.precursorPopped < 4) {
        const candidates = physics.items.filter((it) => it.state === 'seed' && it.insidePan);
        if (candidates.length > 10) {
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          physics.popKernel(pick, layout, audio, 1.0);
          state.precursorPopped++;
          state.precursorCooldown = lerp(2.1, 0.75, clamp((state.heat - 0.82) / 0.17, 0, 1));
        }
      }
    }

    // 3. Step 2.5D popcorn + butter physics
    physics.update(dt, layout, state.heat, state.cascadeTriggered, audio);

    // 4. Track completion of the big cascade for verification
    if (state.cascadeTriggered && state.cascadeCompleteTime === null) {
      let popped = 0;
      let total = physics.items.length;
      for (let i = 0; i < total; i++) {
        if (physics.items[i].state === 'popped') popped++;
      }
      if (popped >= Math.max(85, total - 3)) {
        state.cascadeCompleteTime = state.elapsed;
      }
    }

    // 5. Update ambient warm butter sizzle audio
    audio.setSizzle(state.heat, 1.15 - physics.butter.size);
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    // Subtle organic tactile micro-vibration during rapid mass popping
    if (physics.shake > 0.05) {
      const sx = (Math.random() - 0.5) * physics.shake * 2;
      const sy = (Math.random() - 0.5) * physics.shake * 2;
      ctx.translate(sx, sy);
    }

    // 1. Sunlit oak butcher-block kitchen table & recessed tabletop ceramic-glass cooktop
    ctx.drawImage(tableCanvas, 0, 0, layout.W, layout.H);
    ctx.drawImage(cooktopCanvas, 0, 0, layout.W, layout.H);

    // 2. Warm stove heat ring beneath skillet on dark ceramic glass
    drawStoveGlowRing(ctx, layout, state.heat);

    // 3. Seasoned pebbled cast-iron skillet
    ctx.drawImage(
      skilletAsset.canvas,
      layout.pan.x - skilletAsset.cx,
      layout.pan.y - skilletAsset.cy
    );

    // 4. Melted golden butter sheen, sizzling bubbles & butter pat on cast-iron floor
    physics.drawPanOilAndButter(ctx, layout, state.heat);

    // 5. Stoneware ceramic bowl of extra golden kernels & tactile stove dial on right counter
    drawCeramicBowl(ctx, layout);
    drawStoveDial(ctx, layout);

    // 6. All corn kernels, 3D-leaping / overflowing fluffy popcorn puffs & steam bursts!
    physics.drawItemsAndPuffs(ctx, layout, sprites, state.heat);

    ctx.restore();
  }

  // Read-only state inspector for automated playtest verification (invisible to player)
  Object.defineProperty(window, '__GAME_STATE__', {
    get() {
      let seedCount = 0;
      let poppedCount = 0;
      let outsidePanCount = 0;
      for (const it of physics.items) {
        if (it.state === 'popped') {
          poppedCount++;
          if (!it.insidePan) outsidePanCount++;
        } else {
          seedCount++;
        }
      }
      return {
        elapsed: Number(state.elapsed.toFixed(2)),
        heat: Number(state.heat.toFixed(3)),
        dialLevel: state.dialLevel,
        cascadeTriggered: state.cascadeTriggered,
        cascadeTime: state.cascadeTime !== null ? Number(state.cascadeTime.toFixed(2)) : null,
        cascadeCompleteTime: state.cascadeCompleteTime !== null ? Number(state.cascadeCompleteTime.toFixed(2)) : null,
        seedCount,
        poppedCount,
        outsidePanCount,
        butterSize: Number(physics.butter.size.toFixed(3)),
        bowlReserve: state.bowlReserve,
        interactionCount: state.interactionCount,
        layout: layout ? {
          W: layout.W, H: layout.H,
          pan: layout.pan,
          bowl: layout.bowl,
          dial: layout.dial,
        } : null,
      };
    },
  });

  // Boot (sub-stepped physics preserves exact real wall-clock timing & stability on all frame rates)
  resize();
  let lastTs = performance.now();
  function loop(ts) {
    let remaining = Math.min(0.25, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    while (remaining > 0.0001) {
      const step = Math.min(0.033, remaining);
      update(step);
      remaining -= step;
    }
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
