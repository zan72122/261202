// Main game controller for 「おふろの花茶」 (Blooming Tea in a Home Bathroom).
// Zero-text, tap & drag only, multi-touch friendly for iPad Pro landscape,
// with a single unmistakable real-causality Big Change guaranteed within 60 seconds.

(function () {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');

  const audio = new window.SoundEngine();
  const water = new window.WaterSystem();
  const bathroom = new window.BathroomScene();

  let layout = null;
  let dpr = 1;
  let bundles = [];
  let loosePetals = [];

  // Core simulation state
  const state = {
    elapsed: 0,
    progress: 0, // 0..1 hydration & warmth accumulation
    grandBloomTriggered: false,
    grandBloomTime: null,
    grandBloomCompleteTime: null,
    interactionCount: 0,
  };

  // Multi-touch active pointer tracking
  // pointerId -> { type: 'water'|'shower'|'bucket'|'bundle', target, x, y, startX, startY, moved, lastRippleX, lastRippleY }
  const pointers = new Map();

  function resize() {
    const W = Math.max(320, window.innerWidth);
    const H = Math.max(240, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    const prevLayout = layout;
    layout = window.computeLayout(W, H);

    if (!prevLayout) {
      bathroom.resetPositions(layout);
      water.initSteam(layout);
      bundles = window.createInitialBundles(layout);
    } else {
      // Rescale existing positions proportionally on orientation/window resize
      const rx = layout.W / prevLayout.W;
      const ry = layout.H / prevLayout.H;
      bathroom.resetPositions(layout);
      for (const b of bundles) {
        b.baseRadius = (23 + (b.id % 3) * 2.5) * layout.unit;
        if (b.location === 'saucer') {
          const ox = (b.homeX - prevLayout.saucer.x) / prevLayout.unit;
          const oy = (b.homeY - prevLayout.saucer.y) / prevLayout.unit;
          b.homeX = layout.saucer.x + ox * layout.unit;
          b.homeY = layout.saucer.y + oy * layout.unit;
          b.x = b.homeX;
          b.y = b.homeY;
        } else {
          b.x = clamp(b.x * rx, layout.tubLeft + 46, layout.tubRight - 46);
          b.y = clamp(b.y * ry, layout.waterTop + 36, layout.waterBottom - 36);
        }
      }
      for (const p of loosePetals) {
        p.x = clamp(p.x * rx, layout.tubLeft + 24, layout.tubRight - 24);
        p.y = clamp(p.y * ry, layout.waterTop + 20, layout.waterBottom - 20);
      }
      water.initSteam(layout);
    }
  }

  function addHydration(amount) {
    if (state.grandBloomTriggered) return;
    state.progress = clamp(state.progress + amount, 0, 1);
    if (state.progress >= 1) {
      triggerGrandBloom(layout.faucet.hitX, layout.faucet.hitY);
    }
  }

  function triggerGrandBloom(originX, originY) {
    if (state.grandBloomTriggered) return;
    state.grandBloomTriggered = true;
    state.grandBloomTime = state.elapsed;
    state.progress = 1;

    // Sort all submerged tea bundles by distance from warmth origin so the bloom ripples organically across the tub!
    const tubBundles = bundles.filter((b) => b.location === 'tub');
    tubBundles.sort((a, b) => {
      const da = Math.hypot(a.x - originX, a.y - originY);
      const db = Math.hypot(b.x - originX, b.y - originY);
      return da - db;
    });

    tubBundles.forEach((b, idx) => {
      b.startBloom(idx * 0.28);
    });

    // Subtle expanding celebratory water ripple from the center of the bath
    water.addRipple(originX, originY, 260 * layout.unit, 0.9, [255, 245, 210]);
  }

  function dropBundleIntoTub(bundle, dropX, dropY) {
    const x = clamp(dropX, layout.tubLeft + 56 * layout.unit, layout.tubRight - 56 * layout.unit);
    const y = clamp(dropY, layout.waterTop + 44 * layout.unit, layout.waterBottom - 54 * layout.unit);
    bundle.location = 'tub';
    bundle.x = x;
    bundle.y = y;
    bundle.vx = (Math.random() - 0.5) * 28;
    bundle.vy = 18;
    bundle.dipVel = 22;

    water.addRipple(x, y, 105 * layout.unit, 0.95);
    water.addSplashCrown(x, y, 0.9);
    water.addRadialImpulse(x, y, 95, 90, layout);
    for (let i = 0; i < 8; i++) {
      water.addBubble(x + (Math.random() - 0.5) * 20, y + (Math.random() - 0.5) * 10);
    }
    audio.playWaterPlop(0.95, 0.28);

    if (state.grandBloomTriggered) {
      // Water is already hot & steep-ready: fresh dry ball swells and blooms quickly right before the child's eyes!
      bundle.localHydration = 0.85;
      bundle.startBloom(0.9);
    } else {
      addHydration(0.07);
    }
  }

  function getCanvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  function onPointerDown(e) {
    e.preventDefault();
    audio.unlock();
    state.interactionCount++;

    const { x, y } = getCanvasPoint(e);
    const unit = layout.unit;

    // 1. Check Chrome Showerhead
    if (!bathroom.shower.dragging && Math.hypot(x - bathroom.shower.x, y - bathroom.shower.y) < 68 * unit) {
      bathroom.shower.dragging = true;
      bathroom.shower.pointerId = e.pointerId;
      pointers.set(e.pointerId, { type: 'shower', x, y, startX: x, startY: y, moved: false });
      audio.playFaucetClick();
      return;
    }

    // 2. Check Hinoki Wooden Bucket
    if (!bathroom.bucket.dragging && Math.hypot(x - bathroom.bucket.x, y - bathroom.bucket.y) < 72 * unit) {
      bathroom.bucket.dragging = true;
      bathroom.bucket.pointerId = e.pointerId;
      pointers.set(e.pointerId, { type: 'bucket', x, y, startX: x, startY: y, moved: false });
      audio.playWoodKnock();
      return;
    }

    // 3. Check Chrome Faucet & Lever
    if (Math.hypot(x - layout.faucet.x, y - layout.faucet.y) < 76 * unit ||
        Math.hypot(x - layout.faucet.leverX, y - layout.faucet.leverY) < 52 * unit) {
      bathroom.toggleFaucet();
      audio.playFaucetClick();
      water.addRipple(layout.faucet.hitX, layout.faucet.hitY, 110 * unit, 0.85);
      addHydration(0.05);
      return;
    }

    // 4. Check Ivory Soap Bar on Wall Shelf
    if (Math.hypot(x - layout.shelf.soapX, y - (layout.shelf.y - 12 * unit)) < 46 * unit) {
      bathroom.triggerSoapTap(water, layout);
      audio.playBubblePop();
      return;
    }

    // 5. Check Spare Dry Tea Balls resting on the Porcelain Saucer
    for (let i = bundles.length - 1; i >= 0; i--) {
      const b = bundles[i];
      if (b.location !== 'saucer') continue;
      if (Math.hypot(x - b.x, y - b.y) < 36 * unit) {
        b.location = 'dragging';
        pointers.set(e.pointerId, { type: 'bundle', target: b, x, y, startX: x, startY: y, moved: false });
        audio.playBubblePop();
        return;
      }
    }

    // 6. Check Bathtub Water & Submerged Tea Bundles / Blooms
    if (y >= layout.waterTop - 16) {
      const clampedX = clamp(x, layout.tubLeft + 14, layout.tubRight - 14);
      const clampedY = clamp(y, layout.waterTop + 10, layout.waterBottom - 10);

      water.addRipple(clampedX, clampedY, 92 * unit, 0.85);
      water.addSplashCrown(clampedX, clampedY, 0.45);
      water.addRadialImpulse(clampedX, clampedY, 85, 95 * unit, layout);

      // Find nearest tea bundle / bloom if tapped directly
      let hitBundle = null;
      let bestDist = Infinity;
      for (const b of bundles) {
        if (b.location !== 'tub') continue;
        const d = Math.hypot(clampedX - b.x, (clampedY - b.y) * 1.15);
        if (d < b.getHitRadius(unit) && d < bestDist) {
          bestDist = d;
          hitBundle = b;
        }
      }

      if (hitBundle) {
        hitBundle.poke(1.0, water, loosePetals);
        audio.playWaterPlop(hitBundle.bloomProgress > 0.5 ? 1.25 : 0.92, 0.24);
        if (!state.grandBloomTriggered) {
          hitBundle.localHydration = Math.min(1, hitBundle.localHydration + 0.14);
          addHydration(0.06);
        } else if (!hitBundle.blooming) {
          hitBundle.startBloom(0.2);
        }
      } else {
        audio.playWaterPlop(1.05, 0.16);
        addHydration(0.02);
      }

      pointers.set(e.pointerId, {
        type: 'water',
        x: clampedX,
        y: clampedY,
        startX: clampedX,
        startY: clampedY,
        moved: false,
        lastRippleX: clampedX,
        lastRippleY: clampedY,
      });
    }
  }

  function onPointerMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();

    const { x, y } = getCanvasPoint(e);
    const dx = x - p.x;
    const dy = y - p.y;
    const distFromStart = Math.hypot(x - p.startX, y - p.startY);
    if (distFromStart > 12) p.moved = true;

    if (p.type === 'shower') {
      bathroom.shower.x = clamp(x, layout.tubLeft + 24, layout.tubRight - 24);
      bathroom.shower.y = clamp(y, 44 * layout.unit, layout.waterBottom - 90 * layout.unit);
    } else if (p.type === 'bucket') {
      bathroom.bucket.x = clamp(x, layout.tubLeft + 48, layout.tubRight - 36);
      bathroom.bucket.y = clamp(y, layout.wallBottom - 60 * layout.unit, layout.waterBottom - 80 * layout.unit);
    } else if (p.type === 'bundle') {
      p.target.x = x;
      p.target.y = y;
    } else if (p.type === 'water') {
      const cx = clamp(x, layout.tubLeft + 14, layout.tubRight - 14);
      const cy = clamp(y, layout.waterTop + 10, layout.waterBottom - 10);
      const step = Math.hypot(cx - p.x, cy - p.y);
      if (step > 1) {
        const impulseScale = clamp(step * 14, 24, 280);
        water.addImpulse(cx, cy, (dx / step) * impulseScale, (dy / step) * impulseScale, 84 * layout.unit, layout);
        audio.setSwish(step * 42);

        if (Math.hypot(cx - p.lastRippleX, cy - p.lastRippleY) > 28 * layout.unit) {
          water.addRipple(cx, cy, 62 * layout.unit, 0.55);
          p.lastRippleX = cx;
          p.lastRippleY = cy;
        }

        // Gently brush past tea bundles & blooms along finger path
        for (const b of bundles) {
          if (b.location !== 'tub') continue;
          if (Math.hypot(cx - b.x, cy - b.y) < b.getHitRadius(layout.unit) * 0.95) {
            b.swayVx += clamp(dx * 5.5, -65, 65);
            b.swayVy += clamp(dy * 5.5, -55, 55);
            if (Math.random() < 0.22) {
              water.addBubble(b.x + (Math.random() - 0.5) * 24, b.y);
            }
          }
        }

        addHydration(Math.min(0.015, step * 0.00028));
      }
      p.x = cx;
      p.y = cy;
      return;
    }

    p.x = x;
    p.y = y;
  }

  function onPointerUp(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);

    if (p.type === 'shower') {
      bathroom.shower.dragging = false;
      bathroom.shower.pointerId = null;
      if (!p.moved) {
        bathroom.triggerShowerBurst();
      }
    } else if (p.type === 'bucket') {
      bathroom.bucket.dragging = false;
      bathroom.bucket.pointerId = null;
      if (!p.moved) {
        bathroom.triggerBucketPour();
      }
    } else if (p.type === 'bundle') {
      const b = p.target;
      if (!p.moved) {
        // Tapped a dry ball on the saucer: hop playfully straight into the bathtub!
        const dropX = layout.tubRight - (140 + Math.random() * 190) * layout.unit;
        const dropY = layout.waterTop + (95 + Math.random() * 180) * layout.unit;
        dropBundleIntoTub(b, dropX, dropY);
      } else if (b.y >= layout.waterTop - 10) {
        // Dragged & dropped into the bathtub!
        dropBundleIntoTub(b, b.x, b.y);
      } else {
        // Released back above the rim: gently settle back on saucer
        b.location = 'saucer';
      }
    } else if (p.type === 'water') {
      audio.setSwish(0);
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp, { passive: false });
  window.addEventListener('pointercancel', onPointerUp, { passive: false });
  window.addEventListener('resize', resize);

  // Droplet hit callback: droplets from shower/bucket landing near tea bundles poke & warm them!
  function onDropletHit(hx, hy, source) {
    const hitR = (source === 'bucket' ? 76 : 54) * layout.unit;
    for (const b of bundles) {
      if (b.location !== 'tub') continue;
      if (Math.hypot(hx - b.x, hy - b.y) < hitR) {
        b.dipVel += source === 'bucket' ? 2.6 : 1.1;
        b.swayVx += (Math.random() - 0.5) * 14;
        if (!state.grandBloomTriggered) {
          b.localHydration = Math.min(1, b.localHydration + (source === 'bucket' ? 0.012 : 0.005));
        }
        if (Math.random() < 0.25) {
          water.addBubble(b.x + (Math.random() - 0.5) * 20, b.y);
        }
      }
    }
  }

  function update(dt) {
    state.elapsed += dt;

    // 1. Automatic warm-faucet fallback progression:
    // Even with ZERO player touches, gentle trickle warms the bath to 1.0 in ~43 seconds (well under 60s!).
    // Turning the faucet lever to full flow speeds this up naturally.
    if (!state.grandBloomTriggered) {
      const passiveRate = (1 / 43) + (bathroom.faucetHigh ? 0.032 : 0);
      addHydration(passiveRate * dt);
    }

    // 2. Sync water warmth & steep golden tea tint:
    // Keep water mostly crystal-clear aqua before the big change so the Before-vs-After contrast pops!
    if (!state.grandBloomTriggered) {
      water.warmth = state.progress * 0.65;
      water.targetSteep = state.progress * 0.18;
    } else {
      water.warmth = 1.0;
      const tubBundles = bundles.filter((b) => b.location === 'tub');
      const avgBloom = tubBundles.reduce((acc, b) => acc + b.bloomProgress, 0) / Math.max(1, tubBundles.length);
      water.targetSteep = 0.18 + avgBloom * 0.74;
      if (state.grandBloomCompleteTime === null && avgBloom >= 0.99) {
        state.grandBloomCompleteTime = state.elapsed;
      }
    }

    // 3. Update bathroom fixtures, water fluid simulation, and botanicals
    bathroom.update(dt, layout, water, audio, (warmAmount) => {
      addHydration(warmAmount);
    });

    water.update(dt, layout, onDropletHit);

    for (let i = 0; i < bundles.length; i++) {
      bundles[i].update(dt, layout, water, state.progress, bundles, loosePetals, audio);
    }

    for (let i = 0; i < loosePetals.length; i++) {
      loosePetals[i].update(dt, layout, water);
    }

    // Gentle swish decay if no active water drags
    let anyWaterDrag = false;
    pointers.forEach((p) => { if (p.type === 'water') anyWaterDrag = true; });
    if (!anyWaterDrag) audio.setSwish(0);
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Static Japanese bathroom tiled wall, frosted sunlit window, tub rims & saucer
    bathroom.drawBackdrop(ctx, layout, dpr);

    // 2. Live wall fixtures (soap bar + chrome faucet)
    bathroom.drawLiveWallFixtures(ctx, layout);

    // 3. Deep translucent bathtub water + animated caustics + amber tea plumes
    water.drawBathtubWaterBase(ctx, layout);

    // 4. Submerged & blooming tea bundles sorted back-to-front by Y for natural 3D overlap
    const tubBundles = bundles.filter((b) => b.location === 'tub');
    tubBundles.sort((a, b) => a.y - b.y);
    for (let i = 0; i < tubBundles.length; i++) {
      tubBundles[i].draw(ctx, layout);
    }

    // 5. Delicate loose floating petals drifting on the bathwater
    for (let i = 0; i < loosePetals.length; i++) {
      loosePetals[i].draw(ctx);
    }

    // 6. Water surface specular ripples & rising silvery air bubbles
    water.drawWaterSurfaceOverlays(ctx, layout);

    // 7. Glossy ivory porcelain front rim framing the bottom of the iPad screen
    bathroom.drawFrontRim(ctx, layout);

    // 8. Spare dry tea balls resting on the porcelain saucer (and any ball currently being dragged)
    for (let i = 0; i < bundles.length; i++) {
      if (bundles[i].location === 'saucer') {
        bundles[i].draw(ctx, layout);
      }
    }

    // 9. Faucet glossy flowing stream, Hinoki wooden bucket, and Chrome showerhead + ribbed hose
    bathroom.drawFaucetStream(ctx, layout);
    bathroom.drawHinokiBucket(ctx, layout);
    bathroom.drawShowerheadAndHose(ctx, layout);

    // 10. Any dry tea ball currently held in the air by a finger
    for (let i = 0; i < bundles.length; i++) {
      if (bundles[i].location === 'dragging') {
        bundles[i].draw(ctx, layout);
      }
    }

    // 11. Falling shower/bucket droplets, splash crowns, soft warm steam & occasional soap bubbles
    water.drawDropletsAndSteam(ctx);

    ctx.restore();
  }

  // Expose read-only state inspector for automated verification (invisible to player)
  Object.defineProperty(window, '__GAME_STATE__', {
    get() {
      const tubBundles = bundles.filter((b) => b.location === 'tub');
      const saucerBundles = bundles.filter((b) => b.location === 'saucer');
      const avgBloom = tubBundles.reduce((s, b) => s + b.bloomProgress, 0) / Math.max(1, tubBundles.length);
      return {
        elapsed: Number(state.elapsed.toFixed(2)),
        progress: Number(state.progress.toFixed(3)),
        grandBloomTriggered: state.grandBloomTriggered,
        grandBloomTime: state.grandBloomTime !== null ? Number(state.grandBloomTime.toFixed(2)) : null,
        grandBloomCompleteTime: state.grandBloomCompleteTime !== null ? Number(state.grandBloomCompleteTime.toFixed(2)) : null,
        avgBloom: Number(avgBloom.toFixed(3)),
        tubCount: tubBundles.length,
        saucerCount: saucerBundles.length,
        loosePetalCount: loosePetals.length,
        steepColor: Number(water.steepColor.toFixed(3)),
        interactionCount: state.interactionCount,
        layout: layout ? {
          W: layout.W, H: layout.H,
          faucet: layout.faucet,
          showerHome: layout.showerHome,
          bucketHome: layout.bucketHome,
          saucer: layout.saucer,
        } : null,
      };
    },
  });

  // Boot
  resize();
  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
