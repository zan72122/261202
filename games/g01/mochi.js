// Pressurized 48-Node Soft-Body Mochi Simulation & Realistic Renderer
(function (global) {
  'use strict';

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function easeOutBack(t) {
    const c1 = 1.18;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  class SoftMochi {
    constructor(cx, grillY, textures) {
      this.cx = cx;
      this.grillY = grillY;
      this.textures = textures;

      this.N = 48;
      this.nodes = [];
      for (let i = 0; i < this.N; i++) {
        this.nodes.push({ x: cx, y: grillY - 25, vx: 0, vy: 0, tx: cx, ty: grillY - 25 });
      }

      // Physical state
      this.heat = 0;         // 0..1 triggers big inflation at 1.0
      this.inflate = 0;      // 0..1 massive steam inflation progress
      this.toast = 0;        // 0..1 golden-brown sear intensity
      this.flipCount = 0;
      this.flipAnim = 0;     // 0..1 animation progress when flipped
      this.hopY = 0;
      this.hopVy = 0;
      this.slideX = 0;       // gentle horizontal offset on grill when small
      this.slideVx = 0;

      // Active drag state
      this.dragActive = false;
      this.dragX = cx;
      this.dragY = grillY - 30;
      this.dragNodeIndices = [];

      // Soy sauce glossy spots stuck to normalized mochi surface coords (u in -1..1, v in 0..1)
      this.soySpots = [];

      // Blister seeds along top surface during late warming
      this.blisters = [
        { angle: -Math.PI * 0.68, phase: 0.4, size: 1.0 },
        { angle: -Math.PI * 0.50, phase: 1.9, size: 1.25 },
        { angle: -Math.PI * 0.31, phase: 3.1, size: 0.9 },
      ];

      // Deflation / slide-off transition when player swaps in a fresh mochi
      this.exiting = false;
      this.exitProgress = 0;
      this.entering = false;
      this.enterProgress = 0;

      this.time = 0;
      this.restArea = 1;
      this._snapToRest();
    }

    resetFresh() {
      this.heat = 0;
      this.inflate = 0;
      this.toast = 0;
      this.flipCount = 0;
      this.flipAnim = 0;
      this.hopY = -95;
      this.hopVy = 0;
      this.slideX = 0;
      this.slideVx = 0;
      this.dragActive = false;
      this.soySpots = [];
      this.exiting = false;
      this.exitProgress = 0;
      this.entering = true;
      this.enterProgress = 0;
      this._snapToRest();
    }

    _snapToRest() {
      this._computeTargets();
      for (let i = 0; i < this.N; i++) {
        this.nodes[i].x = this.nodes[i].tx;
        this.nodes[i].y = this.nodes[i].ty;
        this.nodes[i].vx = 0;
        this.nodes[i].vy = 0;
      }
      this.restArea = Math.max(100, Math.abs(this._computeSignedArea()));
    }

    // Parametric rest profile: transforms smoothly from a crisp flat rectangular kirimochi
    // into a colossal billowing multi-lobed pillow dome!
    _sampleRestPoint(angle, t) {
      // angle goes 0..2*PI; -PI/2 is top center, +PI/2 is bottom center on grill
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);

      const inf = this.inflate;
      const infEase = smoothstep(0, 1, inf);
      // Smooth continuous swelling curve (no sudden early jump!) with gentle plush settle at 1.0
      const infSize = Math.pow(infEase, 1.12) + Math.sin(infEase * Math.PI) * 0.03;

      // Subtle pre-inflation warmth swelling (heat 0.35 -> 1.0)
      const warmSwell = smoothstep(0.32, 1.0, this.heat);

      // 1) COLD RECTANGULAR KIRIMOCHI (superellipse with n=7 for crisp beveled corners)
      const coldHalfW = 70 + warmSwell * 9;
      const coldHalfH = 27 + warmSwell * 10;
      const nCold = lerp(7.5, 3.6, warmSwell);
      const sgnX = Math.sign(ca) || 1;
      const sgnY = Math.sign(sa) || 1;
      const rxCold = sgnX * Math.pow(Math.abs(ca), 2 / nCold) * coldHalfW;
      let ryCold = sgnY * Math.pow(Math.abs(sa), 2 / nCold) * coldHalfH;

      // Slight organic top dome + micro-blisters when hot (just before big inflation)
      if (sa < 0 && warmSwell > 0.05) {
        ryCold -= Math.pow(-sa, 1.6) * warmSwell * 12;
        if (this.heat > 0.6) {
          const blisterAmp = smoothstep(0.6, 1.0, this.heat) * (1 - infEase) * 6.5;
          for (let b = 0; b < this.blisters.length; b++) {
            const bl = this.blisters[b];
            const d = Math.atan2(Math.sin(angle - bl.angle), Math.cos(angle - bl.angle));
            const bump = Math.exp(-d * d * 24) * bl.size;
            const pulse = 0.72 + 0.28 * Math.sin(t * 5.2 + bl.phase);
            ryCold -= bump * blisterAmp * pulse;
          }
        }
      }

      // 2) GIANT INFLATED MOCHI DOME (colossal, plump, cloud-like organic baked mochi pillow!)
      // ~3.8x wider, ~6.8x taller than the cold square!
      const giantHalfW = 262;
      const giantHalfH = 192;

      // Plump, balanced organic billowing profile (round cloud shoulders + cozy wide belly on the grill)
      let lobe = 1.0;
      lobe += 0.042 * Math.cos(angle * 2 - 0.15);
      lobe += 0.032 * Math.sin(angle * 3 + 0.55);
      lobe += 0.018 * Math.cos(angle * 5 - 0.4);
      // Gentle plump lower cheek bulge overhanging the wire grill rim softly
      if (sa > 0.05 && sa < 0.78) {
        lobe += 0.065 * Math.sin(((sa - 0.05) / 0.73) * Math.PI);
      }

      let rxGiant = ca * giantHalfW * lobe;
      let ryGiant = sa * giantHalfH * lobe;

      // Cozy wide flat-ish belly sitting snugly onto the wire grill surface
      if (sa > 0) {
        ryGiant *= 0.46;
      } else {
        // Tall, lush, airy rising pillow dome!
        ryGiant *= 1.24;
      }

      // Blend cold -> giant
      const rx = lerp(rxCold, rxGiant, infSize);
      const ry = lerp(ryCold, ryGiant, infSize);

      // Gentle living thermal breathing (subtle when warm, plush slow heave when giant)
      const breathAmp = warmSwell * 1.6 + infEase * 4.5;
      const breath = Math.sin(t * (inf > 0.2 ? 2.1 : 4.2)) * breathAmp;

      // Anchor bottom cleanly onto the wire grill!
      const bottomOffset = lerp(coldHalfH, giantHalfH * 0.44, infSize);
      const centerX = this.cx + this.slideX * (1 - infEase * 0.85);
      const centerY = this.grillY - bottomOffset + this.hopY * (1 - infEase);

      return {
        x: centerX + rx * (1 + breath * 0.0025),
        y: centerY + ry - (sa < 0 ? breath : 0),
      };
    }

    _computeTargets() {
      let area = 0;
      const pts = [];
      for (let i = 0; i < this.N; i++) {
        const angle = (i / this.N) * Math.PI * 2;
        const p = this._sampleRestPoint(angle, this.time);
        this.nodes[i].tx = p.x;
        this.nodes[i].ty = p.y;
        pts.push(p);
      }
      for (let i = 0; i < this.N; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % this.N];
        area += a.x * b.y - b.x * a.y;
      }
      this.restArea = Math.max(200, Math.abs(area * 0.5));
    }

    _computeSignedArea() {
      let area = 0;
      for (let i = 0; i < this.N; i++) {
        const a = this.nodes[i];
        const b = this.nodes[(i + 1) % this.N];
        area += a.x * b.y - b.x * a.y;
      }
      return area * 0.5;
    }

    getBounds() {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < this.N; i++) {
        const n = this.nodes[i];
        if (n.x < minX) minX = n.x;
        if (n.x > maxX) maxX = n.x;
        if (n.y < minY) minY = n.y;
        if (n.y > maxY) maxY = n.y;
      }
      return {
        minX, maxX, minY, maxY,
        cx: (minX + maxX) * 0.5,
        cy: (minY + maxY) * 0.5,
        w: maxX - minX,
        h: maxY - minY,
      };
    }

    hitTest(x, y, padding = 28) {
      const b = this.getBounds();
      if (
        x < b.minX - padding ||
        x > b.maxX + padding ||
        y < b.minY - padding ||
        y > b.maxY + padding
      ) {
        return false;
      }
      // Inside expanded ellipse around bounds (forgiving for 5-year-old taps!)
      const rx = b.w * 0.5 + padding;
      const ry = b.h * 0.5 + padding;
      const dx = (x - b.cx) / rx;
      const dy = (y - b.cy) / ry;
      return dx * dx + dy * dy <= 1.05;
    }

    // Apply tactile finger poke
    applyPoke(x, y, power = 1.0) {
      const b = this.getBounds();

      // Cold rigid mochi: crisp solid little hop on the wire grill!
      if (this.heat < 0.28 && this.inflate < 0.05) {
        this.hopVy = -260 * power;
        this.slideVx += clamp((b.cx - x) * 1.4, -120, 120);
        // Tiny subtle shiver across nodes
        for (let i = 0; i < this.N; i++) {
          this.nodes[i].vy -= 45 * power;
        }
        return 'hard';
      }

      // Warm or giant soft-body mochi: genuine pressurized elastic indent & ripple wave!
      const softness = clamp(smoothstep(0.2, 0.9, this.heat) * 0.6 + this.inflate * 0.9, 0.25, 1.35);
      const radius = lerp(75, 165, this.inflate);

      for (let i = 0; i < this.N; i++) {
        const n = this.nodes[i];
        const dx = n.x - x;
        const dy = n.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist < radius) {
          const falloff = Math.pow(1 - dist / radius, 1.6);
          // Push inward toward center of mochi from finger point
          const toCx = b.cx - x;
          const toCy = b.cy - y;
          const len = Math.hypot(toCx, toCy) || 1;
          const imp = (340 + 480 * this.inflate) * falloff * power * softness;
          n.vx += (toCx / len) * imp;
          n.vy += (toCy / len) * imp;
        } else {
          // Immediate gentle counter-bulge away from center (volume wave!)
          const outX = n.x - b.cx;
          const outY = n.y - b.cy;
          const len = Math.hypot(outX, outY) || 1;
          const outImp = (70 + 170 * this.inflate) * power * softness;
          n.vx += (outX / len) * outImp;
          n.vy += (outY / len) * outImp;
        }
      }

      return this.inflate > 0.35 ? 'giant' : 'soft';
    }

    startDrag(x, y) {
      this.dragActive = true;
      this.dragX = x;
      this.dragY = y;
      this.dragNodeIndices = [];

      // Find closest nodes to grip for stretchy taffy feel
      const ranked = [];
      for (let i = 0; i < this.N; i++) {
        const d = Math.hypot(this.nodes[i].x - x, this.nodes[i].y - y);
        ranked.push({ i, d });
      }
      ranked.sort((a, b) => a.d - b.d);
      const count = this.inflate > 0.2 ? 9 : 6;
      for (let k = 0; k < count; k++) {
        this.dragNodeIndices.push({
          idx: ranked[k].i,
          weight: Math.pow(1 - k / count, 1.3),
        });
      }
    }

    moveDrag(x, y) {
      if (!this.dragActive) return;
      this.dragX = x;
      this.dragY = y;
    }

    endDrag() {
      if (!this.dragActive) return;
      this.dragActive = false;
      this.dragNodeIndices = [];
    }

    triggerFlip() {
      if (this.inflate > 0.25 || this.flipAnim > 0.05) return false;
      this.flipAnim = 0.001;
      this.flipCount++;
      this.hopVy = -330;
      return true;
    }

    addSoySpot(worldX, worldY) {
      const b = this.getBounds();
      const u = clamp((worldX - b.cx) / Math.max(40, b.w * 0.45), -0.78, 0.78);
      const v = clamp((worldY - b.minY) / Math.max(30, b.h), 0.12, 0.72);
      this.soySpots.push({
        u,
        v,
        r: 9 + Math.random() * 8,
        grow: 0,
        seed: Math.random() * 100,
      });
      if (this.soySpots.length > 14) this.soySpots.shift();
    }

    // Returns emission points for steam cracks on top of the mochi
    getSteamFissures() {
      const b = this.getBounds();
      if (this.inflate < 0.25) {
        return [{ x: b.cx, y: b.minY + 4 }];
      }
      // Three natural toasted-crust fissures along upper dome
      const idx1 = Math.floor(this.N * 0.68);
      const idx2 = Math.floor(this.N * 0.76);
      const idx3 = Math.floor(this.N * 0.84);
      return [
        { x: this.nodes[idx1].x, y: this.nodes[idx1].y + 8 },
        { x: this.nodes[idx2].x, y: this.nodes[idx2].y + 4 },
        { x: this.nodes[idx3].x, y: this.nodes[idx3].y + 10 },
      ];
    }

    update(dt) {
      this.time += dt;

      // Flip animation
      if (this.flipAnim > 0) {
        this.flipAnim += dt * 2.5;
        if (this.flipAnim >= 1) this.flipAnim = 0;
      }

      // Entering animation (fresh mochi drops softly onto grill)
      if (this.entering) {
        this.enterProgress += dt * 2.4;
        if (this.enterProgress >= 1) {
          this.entering = false;
          this.enterProgress = 1;
        }
      }

      // Exiting animation (deflate gently when swapping)
      if (this.exiting) {
        this.exitProgress += dt * 1.45;
        this.inflate = Math.max(0, this.inflate - dt * 1.4);
      }

      // Hop physics (gravity + wire bounce)
      if (this.hopY < 0 || this.hopVy !== 0) {
        this.hopVy += 1650 * dt;
        this.hopY += this.hopVy * dt;
        if (this.hopY >= 0) {
          this.hopY = 0;
          if (Math.abs(this.hopVy) > 90) {
            this.hopVy = -this.hopVy * 0.22;
          } else {
            this.hopVy = 0;
          }
        }
      }

      // Horizontal slide damping on grill (bounded within the wire mesh)
      this.slideX += this.slideVx * dt;
      this.slideVx *= Math.pow(0.05, dt);
      this.slideX = clamp(this.slideX, -95, 95);
      // Gently center as it inflates so giant mochi frames beautifully
      if (this.inflate > 0.05) {
        this.slideX *= Math.pow(0.25, dt);
      }

      // Toast progression (never burns black — caps at delicious golden-amber 0.92!)
      const targetToast = clamp(smoothstep(0.18, 1.0, this.heat) * 0.78 + this.inflate * 0.16, 0, 0.94);
      this.toast += (targetToast - this.toast) * Math.min(1, dt * 1.5);

      // Grow soy spots smoothly
      for (let i = 0; i < this.soySpots.length; i++) {
        this.soySpots[i].grow = Math.min(1, this.soySpots[i].grow + dt * 2.8);
      }

      // Compute spring-mass targets
      this._computeTargets();

      // Soft-body spring simulation (4 substeps for rock-solid stability)
      const substeps = 4;
      const h = dt / substeps;
      const softness = clamp(smoothstep(0.18, 0.95, this.heat) * 0.55 + this.inflate * 0.75, 0.05, 1.0);

      // Stiff when cold, lushly elastic & wobbly when inflated!
      const kAnchor = lerp(190, 44, softness);
      const kNeighbor1 = lerp(120, 95, softness);
      const kNeighbor2 = lerp(45, 36, softness);
      const damping = lerp(14.5, 4.4, softness);
      const kPressure = lerp(0, 62, softness);

      for (let s = 0; s < substeps; s++) {
        // Compute current center & volume pressure ratio
        let cx = 0, cy = 0;
        for (let i = 0; i < this.N; i++) {
          cx += this.nodes[i].x;
          cy += this.nodes[i].y;
        }
        cx /= this.N;
        cy /= this.N;

        const curArea = Math.abs(this._computeSignedArea());
        const areaError = clamp((this.restArea - curArea) / this.restArea, -0.35, 0.35);

        for (let i = 0; i < this.N; i++) {
          const n = this.nodes[i];
          const prev1 = this.nodes[(i - 1 + this.N) % this.N];
          const next1 = this.nodes[(i + 1) % this.N];
          const prev2 = this.nodes[(i - 2 + this.N) % this.N];
          const next2 = this.nodes[(i + 2) % this.N];

          // 1. Anchor spring toward rest shape
          let fx = (n.tx - n.x) * kAnchor;
          let fy = (n.ty - n.y) * kAnchor;

          // 2. Smooth neighbor deviation coupling (propagates lush jiggle waves!)
          const dxN1 = ((prev1.x - prev1.tx) + (next1.x - next1.tx)) * 0.5 - (n.x - n.tx);
          const dyN1 = ((prev1.y - prev1.ty) + (next1.y - next1.ty)) * 0.5 - (n.y - n.ty);
          fx += dxN1 * kNeighbor1;
          fy += dyN1 * kNeighbor1;

          const dxN2 = ((prev2.x - prev2.tx) + (next2.x - next2.tx)) * 0.5 - (n.x - n.tx);
          const dyN2 = ((prev2.y - prev2.ty) + (next2.y - next2.ty)) * 0.5 - (n.y - n.ty);
          fx += dxN2 * kNeighbor2;
          fy += dyN2 * kNeighbor2;

          // 3. Internal steam volume-preserving pressure force
          if (kPressure > 0 && Math.abs(areaError) > 0.002) {
            const ox = n.x - cx;
            const oy = n.y - cy;
            const olen = Math.hypot(ox, oy) || 1;
            fx += (ox / olen) * areaError * kPressure * 18;
            fy += (oy / olen) * areaError * kPressure * 18;
          }

          // 4. Pre-inflation anticipatory steam tremor (heat 0.72..1.0)
          if (this.heat > 0.72 && this.inflate < 0.08) {
            const tremor = smoothstep(0.72, 1.0, this.heat) * (1 - this.inflate * 10);
            fx += Math.sin(this.time * 34 + i * 1.7) * tremor * 55;
            fy += Math.cos(this.time * 29 + i * 2.1) * tremor * 55;
          }

          // Integrate velocity with damping
          n.vx += (fx - n.vx * damping) * h;
          n.vy += (fy - n.vy * damping) * h;
        }

        // 5. Active finger drag stretch (taffy-like warm stretch!)
        if (this.dragActive && this.dragNodeIndices.length > 0) {
          const maxStretch = lerp(24, 155, clamp(this.heat * 0.45 + this.inflate * 0.9, 0, 1));
          const stretchStrength = lerp(60, 130, softness);
          for (let k = 0; k < this.dragNodeIndices.length; k++) {
            const item = this.dragNodeIndices[k];
            const n = this.nodes[item.idx];
            let pullX = this.dragX - n.tx;
            let pullY = this.dragY - n.ty;
            const pullLen = Math.hypot(pullX, pullY);
            if (pullLen > maxStretch) {
              pullX = (pullX / pullLen) * maxStretch;
              pullY = (pullY / pullLen) * maxStretch;
            }
            const goalX = n.tx + pullX * item.weight;
            const goalY = n.ty + pullY * item.weight;
            n.vx += (goalX - n.x) * stretchStrength * h;
            n.vy += (goalY - n.y) * stretchStrength * h;
          }
        }

        // Apply positions & clamp to grill surface + safe screen bounds
        const maxVel = 1200;
        const floorY = this.grillY + lerp(2, 18, this.inflate);
        for (let i = 0; i < this.N; i++) {
          const n = this.nodes[i];
          n.vx = clamp(n.vx, -maxVel, maxVel);
          n.vy = clamp(n.vy, -maxVel, maxVel);
          n.x += n.vx * h;
          n.y += n.vy * h;

          // Keep resting cleanly on the wire grill
          if (n.y > floorY) {
            n.y = floorY;
            if (n.vy > 0) n.vy *= -0.15;
          }
          // Keep well within kitchen frame
          n.x = clamp(n.x, 120, 1160);
          n.y = clamp(n.y, 68, floorY);
        }
      }
    }

    // Build smooth closed quadratic spline path through all 48 nodes
    _traceSmoothContour(ctx) {
      const nodes = this.nodes;
      const N = this.N;
      const last = nodes[N - 1];
      const first = nodes[0];
      ctx.beginPath();
      ctx.moveTo((last.x + first.x) * 0.5, (last.y + first.y) * 0.5);
      for (let i = 0; i < N; i++) {
        const cur = nodes[i];
        const nxt = nodes[(i + 1) % N];
        const mx = (cur.x + nxt.x) * 0.5;
        const my = (cur.y + nxt.y) * 0.5;
        ctx.quadraticCurveTo(cur.x, cur.y, mx, my);
      }
      ctx.closePath();
    }

    draw(ctx, thermalGlow) {
      const b = this.getBounds();
      const inf = this.inflate;

      ctx.save();

      // Gentle exit slide to the serving plate when swapping fresh mochi
      if (this.exiting) {
        const ep = smoothstep(0, 1, this.exitProgress);
        ctx.translate(ep * 310, ep * 42);
        ctx.globalAlpha = Math.max(0, 1 - ep * 1.15);
      }

      // Flip visual squash while flipping small mochi
      if (this.flipAnim > 0) {
        const flipScaleY = Math.max(0.18, Math.abs(Math.cos(this.flipAnim * Math.PI)));
        ctx.translate(b.cx, b.cy);
        ctx.scale(1 + (1 - flipScaleY) * 0.12, flipScaleY);
        ctx.translate(-b.cx, -b.cy);
      }

      // 1) Grounded contact shadow on the wire grill beneath the mochi
      const shadowScale = clamp(1 - Math.abs(this.hopY) / 220, 0.45, 1);
      ctx.save();
      const shadowGrad = ctx.createRadialGradient(
        b.cx, this.grillY + 6, b.w * 0.1,
        b.cx, this.grillY + 6, b.w * 0.56 * shadowScale
      );
      shadowGrad.addColorStop(0, `rgba(38, 22, 12, ${lerp(0.45, 0.58, inf) * shadowScale})`);
      shadowGrad.addColorStop(0.7, `rgba(48, 28, 14, ${0.22 * shadowScale})`);
      shadowGrad.addColorStop(1, 'rgba(48, 28, 14, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(b.cx, this.grillY + 6, b.w * 0.56 * shadowScale, lerp(16, 32, inf) * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2) Main Mochi Body (clipped smooth 48-node pressurized contour)
      ctx.save();
      this._traceSmoothContour(ctx);
      ctx.clip();

      // Base creamy-white rice starch shading (lit from sunlit top-left kitchen window!)
      const lightX = b.minX + b.w * 0.32;
      const lightY = b.minY + b.h * 0.24;
      const bodyGrad = ctx.createRadialGradient(
        lightX, lightY, b.w * 0.04,
        b.cx + b.w * 0.10, b.cy + b.h * 0.16, Math.max(b.w, b.h) * 0.82
      );
      if (inf < 0.2) {
        // Matte slightly chalky fresh white kirimochi
        bodyGrad.addColorStop(0, '#fcfaf4');
        bodyGrad.addColorStop(0.55, '#f3ede0');
        bodyGrad.addColorStop(0.88, '#e1d7c4');
        bodyGrad.addColorStop(1, '#cabda6');
      } else {
        // Luminous, pearlescent, stretched silky white inflated mochi with rich 3D volume!
        bodyGrad.addColorStop(0, '#ffffff');
        bodyGrad.addColorStop(0.38, '#fdf9ef');
        bodyGrad.addColorStop(0.68, '#f0e5d1');
        bodyGrad.addColorStop(0.88, '#decba9');
        bodyGrad.addColorStop(1, '#c4a882');
      }
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(b.minX - 20, b.minY - 20, b.w + 40, b.h + 40);

      // Subtle cold kirimochi top-face chamfer & factory kirikomi slit (fades out as it puffs smooth!)
      const coldClarity = 1 - smoothstep(0.05, 0.55, inf);
      if (coldClarity > 0.01) {
        ctx.save();
        ctx.globalAlpha = coldClarity;
        // Subtle beveled top plane of the rectangular rice block
        const topPlaneGrad = ctx.createLinearGradient(b.minX, b.minY, b.minX, b.minY + b.h * 0.45);
        topPlaneGrad.addColorStop(0, 'rgba(255,255,255,0.68)');
        topPlaneGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = topPlaneGrad;
        ctx.fillRect(b.minX + 6, b.minY + 3, b.w - 12, b.h * 0.42);

        // Authentic horizontal factory score line (切り込み) across the front side of the block
        ctx.strokeStyle = 'rgba(175, 160, 138, 0.52)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(b.minX + b.w * 0.14, b.cy + 3);
        ctx.quadraticCurveTo(b.cx, b.cy + 1, b.maxX - b.w * 0.14, b.cy + 3);
        ctx.stroke();

        // Tiny crisp white highlight right below the cut line
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(b.minX + b.w * 0.14, b.cy + 4.8);
        ctx.quadraticCurveTo(b.cx, b.cy + 2.8, b.maxX - b.w * 0.14, b.cy + 4.8);
        ctx.stroke();
        ctx.restore();
      }

      // Subtle powdery rice-starch surface texture (fades into glossy sheen as mochi stretches!)
      if (this.textures && this.textures.starch) {
        ctx.save();
        ctx.globalAlpha = lerp(0.55, 0.18, inf);
        ctx.drawImage(this.textures.starch, b.minX, b.minY, b.w, b.h);
        ctx.restore();
      }

      // 3) REALISTIC TOASTED GOLDEN-BROWN CRUST PATCHES & GRILL SEAR MARKS!
      // As the mochi inflates enormously, these toasted crust patches ride upward & separate,
      // revealing glossy pure-white stretched inner mochi skin between the golden toasted caps!
      if (this.toast > 0.03) {
        this._drawToastedCrust(ctx, b, inf);
      }

      // 4) Glossy soy-sauce glaze spots (if player tipped the soy sauce bottle!)
      for (let i = 0; i < this.soySpots.length; i++) {
        const sp = this.soySpots[i];
        const sx = b.cx + sp.u * b.w * 0.44;
        const sy = b.minY + sp.v * b.h;
        const sr = sp.r * sp.grow * lerp(1, 1.55, inf);

        const sGrad = ctx.createRadialGradient(sx - sr * 0.2, sy - sr * 0.2, 1, sx, sy, sr);
        sGrad.addColorStop(0, 'rgba(135, 58, 12, 0.85)');
        sGrad.addColorStop(0.65, 'rgba(162, 76, 18, 0.65)');
        sGrad.addColorStop(1, 'rgba(178, 98, 28, 0)');
        ctx.fillStyle = sGrad;
        ctx.beginPath();
        ctx.ellipse(sx, sy, sr * 1.15, sr * 0.85, 0.1, 0, Math.PI * 2);
        ctx.fill();

        // Wet glossy specular dot on soy glaze
        ctx.fillStyle = 'rgba(255, 240, 215, 0.55)';
        ctx.beginPath();
        ctx.ellipse(sx - sr * 0.28, sy - sr * 0.24, sr * 0.24, sr * 0.14, -0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5) Warm incandescent under-glow bouncing upward from the glowing ceramic grill!
      if (thermalGlow > 0.05) {
        const glowH = lerp(26, 95, inf);
        const underGrad = ctx.createLinearGradient(b.cx, b.maxY + 4, b.cx, b.maxY - glowH);
        underGrad.addColorStop(0, `rgba(255, 118, 38, ${0.42 * thermalGlow})`);
        underGrad.addColorStop(0.45, `rgba(255, 165, 78, ${0.18 * thermalGlow})`);
        underGrad.addColorStop(1, 'rgba(255, 180, 95, 0)');
        ctx.fillStyle = underGrad;
        ctx.fillRect(b.minX - 10, b.maxY - glowH, b.w + 20, glowH + 16);
      }

      // 6) Silky translucent-white pillow sheen when inflated (sunlight wrapping over stretched skin!)
      if (inf > 0.08) {
        ctx.save();
        ctx.globalAlpha = smoothstep(0.08, 0.85, inf);

        // Broad soft top-left daylight specular highlight
        const specGrad = ctx.createRadialGradient(
          b.minX + b.w * 0.30, b.minY + b.h * 0.24, 6,
          b.minX + b.w * 0.34, b.minY + b.h * 0.28, b.w * 0.28
        );
        specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
        specGrad.addColorStop(0.55, 'rgba(255, 253, 248, 0.32)');
        specGrad.addColorStop(1, 'rgba(255, 253, 248, 0)');
        ctx.fillStyle = specGrad;
        ctx.beginPath();
        ctx.ellipse(b.minX + b.w * 0.31, b.minY + b.h * 0.25, b.w * 0.22, b.h * 0.16, -0.32, 0, Math.PI * 2);
        ctx.fill();

        // Secondary delicate stretched-skin gloss ribbon on right shoulder
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.beginPath();
        ctx.ellipse(b.minX + b.w * 0.68, b.minY + b.h * 0.36, b.w * 0.11, b.h * 0.06, 0.38, 0, Math.PI * 2);
        ctx.fill();

        // Warm subsurface rim shadow along lower-right curve for rich 3D volume
        const rimGrad = ctx.createRadialGradient(
          b.cx - b.w * 0.08, b.cy - b.h * 0.12, b.w * 0.28,
          b.cx, b.cy, b.w * 0.62
        );
        rimGrad.addColorStop(0, 'rgba(170, 140, 105, 0)');
        rimGrad.addColorStop(0.82, 'rgba(170, 140, 105, 0.06)');
        rimGrad.addColorStop(1, 'rgba(145, 112, 78, 0.22)');
        ctx.fillStyle = rimGrad;
        ctx.fillRect(b.minX - 10, b.minY - 10, b.w + 20, b.h + 20);

        ctx.restore();
      }

      ctx.restore(); // End contour clip

      // 7) Subtle realistic edge definition (soft toasted/warm perimeter rim, never a harsh cartoon black line!)
      this._traceSmoothContour(ctx);
      ctx.strokeStyle = inf > 0.3
        ? 'rgba(175, 145, 112, 0.42)'
        : 'rgba(172, 158, 138, 0.48)';
      ctx.lineWidth = lerp(1.5, 2.2, inf);
      ctx.stroke();

      ctx.restore();
    }

    _drawOrganicBlob(ctx, rx, ry, seed) {
      const pts = 18;
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const n = 1
          + 0.14 * Math.sin(a * 2 + seed)
          + 0.11 * Math.cos(a * 3 - seed * 1.4)
          + 0.06 * Math.sin(a * 5 + seed * 0.7);
        const x = Math.cos(a) * rx * n;
        const y = Math.sin(a) * ry * n;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }

    _drawToastedCrust(ctx, b, inf) {
      const t = this.toast;
      ctx.save();

      // Organic baked-mochi toasted crust islands (authentic irregular baked crust that stretches apart!)
      const patches = [
        // Main upper toasted cap riding atop the giant pillow dome
        { u: -0.04, v: 0.16, rx: 0.23, ry: 0.095, rot: -0.08, seed: 1.2, strength: 1.0, blisters: 5 },
        // Secondary upper-right crispy crust island separated by white stretched dough
        { u: 0.29 + inf * 0.05, v: 0.27 + inf * 0.02, rx: 0.13, ry: 0.065, rot: 0.36, seed: 2.8, strength: 0.88, blisters: 3 },
        // Left shoulder toasted crust island
        { u: -0.32 - inf * 0.05, v: 0.30 + inf * 0.03, rx: 0.13, ry: 0.065, rot: -0.38, seed: 4.1, strength: 0.84, blisters: 3 },
        // Warm toasted under-belly browned directly by the hot wire grill
        { u: 0.01, v: 0.90, rx: 0.36, ry: 0.10, rot: 0.0, seed: 5.5, strength: 0.95, blisters: 4 },
      ];

      for (let i = 0; i < patches.length; i++) {
        const p = patches[i];
        const px = b.cx + p.u * b.w;
        const py = b.minY + p.v * b.h;
        const scaleShrink = lerp(1.0, 0.76, inf);
        const rx = p.rx * b.w * scaleShrink;
        const ry = p.ry * b.h * scaleShrink;
        const alpha = clamp(t * p.strength, 0, 0.92);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.rot);

        // Soft warm golden caramel halo around toasted crust
        const haloGrad = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx * 1.25);
        haloGrad.addColorStop(0, `rgba(214, 152, 74, ${alpha * 0.56})`);
        haloGrad.addColorStop(0.65, `rgba(226, 174, 98, ${alpha * 0.28})`);
        haloGrad.addColorStop(1, 'rgba(235, 192, 125, 0)');
        ctx.fillStyle = haloGrad;
        this._drawOrganicBlob(ctx, rx * 1.18, ry * 1.25, p.seed + 0.5);
        ctx.fill();

        // Rich roasted golden-brown organic crust body
        ctx.save();
        this._drawOrganicBlob(ctx, rx, ry, p.seed);
        ctx.clip();

        const crustGrad = ctx.createRadialGradient(-rx * 0.15, -ry * 0.2, rx * 0.05, 0, 0, rx * 1.1);
        crustGrad.addColorStop(0, `rgba(148, 76, 22, ${alpha * 0.82})`);
        crustGrad.addColorStop(0.55, `rgba(186, 112, 42, ${alpha * 0.72})`);
        crustGrad.addColorStop(1, `rgba(218, 154, 72, ${alpha * 0.45})`);
        ctx.fillStyle = crustGrad;
        ctx.fillRect(-rx * 1.4, -ry * 1.4, rx * 2.8, ry * 2.8);

        // Subtle cross-hatched wire-grill sear bands (organic & feathered, not rigid stripes)
        ctx.strokeStyle = `rgba(104, 46, 12, ${alpha * 0.34})`;
        ctx.lineWidth = lerp(2.2, 3.2, inf);
        ctx.lineCap = 'round';
        for (let k = -2; k <= 2; k++) {
          const lx = k * rx * 0.32;
          ctx.beginPath();
          ctx.moveTo(lx - 4, -ry * 1.1);
          ctx.quadraticCurveTo(lx + 3, 0, lx - 2, ry * 1.1);
          ctx.stroke();
        }
        // Subtle crispy toasted micro-blister speckles (authentic baked mochi texture!)
        for (let m = 0; m < p.blisters; m++) {
          const mx = Math.sin(p.seed * 3.1 + m * 2.3) * rx * 0.58;
          const my = Math.cos(p.seed * 1.7 + m * 2.9) * ry * 0.48;
          const mr = Math.max(3, rx * (0.09 + (m % 3) * 0.035));
          ctx.fillStyle = `rgba(116, 52, 14, ${alpha * 0.45})`;
          ctx.beginPath();
          ctx.ellipse(mx, my, mr * 1.2, mr * 0.75, 0.2 * m, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(255, 228, 180, ${alpha * 0.22})`;
          ctx.beginPath();
          ctx.ellipse(mx - mr * 0.25, my - mr * 0.2, mr * 0.4, mr * 0.22, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Crisp toasted crust edge ridge
        this._drawOrganicBlob(ctx, rx, ry, p.seed);
        ctx.strokeStyle = `rgba(138, 72, 24, ${alpha * 0.28})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.restore();
      }

      // Delicate toasted-crust stretch fissures where glossy stretched white mochi emerges!
      if (inf > 0.22) {
        const crackAlpha = smoothstep(0.22, 0.78, inf) * 0.45;
        ctx.strokeStyle = `rgba(155, 92, 36, ${crackAlpha})`;
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.cx - b.w * 0.16, b.minY + b.h * 0.22);
        ctx.quadraticCurveTo(b.cx - b.w * 0.04, b.minY + b.h * 0.27, b.cx + b.w * 0.09, b.minY + b.h * 0.23);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  global.SoftMochi = SoftMochi;
})(window);
