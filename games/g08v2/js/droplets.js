(function () {
  window.FrostWindow = window.FrostWindow || {};

  // Authentic optical refractive water droplet clinging to or gliding down cold glass!
  class WaterDroplet {
    constructor(x, y, radius, isMeltwater = false) {
      this.x = x;
      this.y = y;
      this.r = radius;
      this.vx = 0;
      this.vy = 0;
      this.sliding = false;
      this.isMeltwater = isMeltwater;
      this.wobble = 0;
      this.wobbleV = 0;
      this.trailAccum = 0;
      this.frozen = false;
      this.seedPhase = Math.random() * Math.PI * 2;
    }

    get volume() {
      return this.r * this.r * this.r;
    }
  }

  class DropletSystem {
    constructor() {
      this.W = 1194;
      this.H = 834;
      this.framePad = 24;
      this.droplets = [];
      this.trails = []; // Faint glistening wet glass trails left behind gliding drops
    }

    resize(W, H, framePad) {
      this.W = W;
      this.H = H;
      this.framePad = framePad;
      this.reset();
    }

    reset() {
      this.droplets = [];
      this.trails = [];
      const pad = this.framePad + 16;

      // Populate authentic morning window condensation droplets (mix of tiny micro-beads & plump refractive domes!)
      const count = 68;
      for (let i = 0; i < count; i++) {
        const x = pad + Math.random() * (this.W - pad * 2);
        const y = pad + Math.random() * (this.H - pad * 2);
        // Natural droplet size distribution: many small dew beads + ~18 prominent lens-like drops
        const big = i < 18;
        const r = big ? (6.8 + Math.random() * 5.2) : (2.6 + Math.random() * 4.0);
        this.droplets.push(new WaterDroplet(x, y, r, false));
      }
    }

    spawnMeltDroplet(x, y, r = 5.5) {
      if (this.droplets.length > 130) {
        const idx = this.droplets.findIndex((d) => !d.sliding && d.r < 5);
        if (idx >= 0) this.droplets.splice(idx, 1);
      }
      const d = new WaterDroplet(x, y, r, true);
      d.wobbleV = 2.5;
      if (r > 7.5) {
        d.sliding = true;
        d.vy = 18 + Math.random() * 24;
      }
      this.droplets.push(d);
      return d;
    }

    // Finger push/coalesce interaction on the glass!
    interactAt(x, y, vx, vy, radius, sound) {
      let touched = 0;
      for (const d of this.droplets) {
        if (d.frozen) continue;
        const dx = d.x - x;
        const dy = d.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist < radius + d.r) {
          touched++;
          d.wobbleV += 4.5;
          // Gently push droplet along finger motion
          d.vx += vx * 0.25 + (dx / (dist + 1)) * 18;
          d.vy += vy * 0.25 + (dy / (dist + 1)) * 18;
          if (d.r > 7.2) {
            d.sliding = true;
          }
        }
      }
      if (touched > 0 && sound && Math.random() < 0.35) {
        sound.playDropMerge(0.45);
      }
      return touched;
    }

    update(dt, frost, sound, phase) {
      const pad = this.framePad + 6;
      const gravity = 165;

      // 1. Update positions, gravity trickle, and glass surface-tension adhesion
      for (let i = this.droplets.length - 1; i >= 0; i--) {
        const d = this.droplets[i];

        // During flash-freeze, small pre-existing droplets freeze into the crystal sheet
        if (phase !== 'before' && !d.isMeltwater && !d.frozen) {
          if (frost.getCoverageAt(d.x, d.y) > 0.45) {
            d.frozen = true;
            continue;
          }
        }
        // If warm finger melts frost around a frozen droplet, it thaws back to liquid!
        if (d.frozen && frost.getCoverageAt(d.x, d.y) < 0.25) {
          d.frozen = false;
          d.isMeltwater = true;
          d.wobbleV += 3.0;
        }
        if (d.frozen) continue;

        // Elastic surface-tension wobble spring
        d.wobbleV += -d.wobble * 68 * dt;
        d.wobbleV *= Math.pow(0.06, dt);
        d.wobble += d.wobbleV * dt;

        // Heavy droplets overcome glass adhesion and glide downward organically!
        if (d.r >= 9.6 || d.sliding) {
          d.sliding = true;
          const massFactor = Math.min(2.2, (d.r - 5.5) / 6.5);
          d.vy += gravity * Math.max(0.28, massFactor) * dt;
          // Realistic meandering sideways drift from microscopic glass surface energy variations
          d.vx += Math.sin(d.y * 0.045 + d.seedPhase) * 26 * dt;
          // Viscous glass friction cap
          d.vy = Math.min(d.vy, 115 + d.r * 9);
          d.vx *= Math.pow(0.08, dt);

          // Leave smooth subtle wet-glass streak segment behind sliding drop (not dots!)
          d.trailAccum += Math.hypot(d.vx, d.vy) * dt;
          if (d.trailAccum > 6) {
            d.trailAccum = 0;
            this.trails.push({
              x0: d.x - d.vx * 0.07,
              y0: d.y - d.vy * 0.07 - d.r * 0.3,
              x1: d.x,
              y1: d.y - d.r * 0.3,
              w: Math.max(1.2, d.r * 0.28),
              alpha: 0.22
            });
            if (this.trails.length > 260) this.trails.shift();
            // Slightly lose mass into wet track so medium drops can naturally come to rest!
            d.r = Math.max(4.2, d.r - 0.05);
            if (d.r < 6.4 && d.vy < 45) {
              d.sliding = false;
            }
          }
        } else {
          // Static adhesion damping for resting beads
          d.vx *= Math.pow(0.015, dt);
          d.vy *= Math.pow(0.015, dt);
        }

        d.x += d.vx * dt;
        d.y += d.vy * dt;

        // Keep inside window sash; drops reaching bottom wooden sill absorb cleanly
        if (d.x < pad + d.r) { d.x = pad + d.r; d.vx = Math.abs(d.vx) * 0.3; }
        if (d.x > this.W - pad - d.r) { d.x = this.W - pad - d.r; d.vx = -Math.abs(d.vx) * 0.3; }
        if (d.y < pad + d.r) { d.y = pad + d.r; d.vy = Math.abs(d.vy) * 0.3; }
        if (d.y > this.H - this.framePad + 4) {
          this.droplets.splice(i, 1);
          continue;
        }
      }

      // 2. Real surface-tension coalescence when droplets touch!
      for (let i = 0; i < this.droplets.length; i++) {
        const a = this.droplets[i];
        if (a.frozen) continue;
        for (let j = i + 1; j < this.droplets.length; j++) {
          const b = this.droplets[j];
          if (b.frozen) continue;
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < (a.r + b.r) * 0.88) {
            // Merge smaller into larger conserving volume (r_new = cbrt(r1^3 + r2^3))!
            const vA = a.volume, vB = b.volume;
            const totalV = vA + vB;
            const newR = Math.min(18, Math.cbrt(totalV));
            a.x = (a.x * vA + b.x * vB) / totalV;
            a.y = (a.y * vA + b.y * vB) / totalV;
            a.vx = (a.vx * vA + b.vx * vB) / totalV;
            a.vy = (a.vy * vA + b.vy * vB) / totalV;
            a.r = newR;
            a.wobbleV += 5.5;
            a.isMeltwater = a.isMeltwater || b.isMeltwater;
            if (newR > 9.4) a.sliding = true;
            this.droplets.splice(j, 1);
            j--;
            if (sound) sound.playDropMerge(Math.min(1, newR / 13));
          }
        }
      }

      // 3. Slowly fade wet trails
      for (let i = this.trails.length - 1; i >= 0; i--) {
        this.trails[i].alpha -= dt * 0.035;
        if (this.trails[i].alpha <= 0.01) this.trails.splice(i, 1);
      }
    }

    draw(ctx, clearBgCanvas) {
      // 1. Subtle continuous wet-glass sheen streaks left by sliding droplets
      if (this.trails.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        for (const tr of this.trails) {
          ctx.strokeStyle = `rgba(225, 244, 255, ${tr.alpha})`;
          ctx.lineWidth = tr.w;
          ctx.beginPath();
          ctx.moveTo(tr.x0, tr.y0);
          ctx.lineTo(tr.x1, tr.y1);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Optical refractive water droplets!
      for (const d of this.droplets) {
        if (d.frozen) continue;
        const r = d.r;
        const stretch = 1 + (d.sliding ? Math.min(0.32, d.vy * 0.0022) : 0) + d.wobble * 0.09;
        const rx = r / Math.sqrt(stretch);
        const ry = r * stretch;

        ctx.save();
        ctx.translate(d.x, d.y);

        // Soft drop shadow + focused warm bright caustic spot beneath glass bead!
        ctx.fillStyle = 'rgba(20, 34, 52, 0.24)';
        ctx.beginPath();
        ctx.ellipse(rx * 0.22, ry * 0.28, rx * 1.08, ry * 1.06, 0, 0, Math.PI * 2);
        ctx.fill();

        // Focused refracted caustic crescent on lower-left/bottom edge (opposite morning sun)
        if (r >= 4.2) {
          ctx.fillStyle = 'rgba(255, 250, 232, 0.42)';
          ctx.beginPath();
          ctx.ellipse(-rx * 0.24, ry * 0.46, rx * 0.56, ry * 0.36, 0.25, 0, Math.PI * 2);
          ctx.fill();
        }

        // Clip to smooth curved water dome & render REAL inverted optical refraction of the winter morning view!
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.clip();

        if (r >= 3.8 && clearBgCanvas) {
          // Sample region around droplet & invert vertically (authentic convex-lens optical refraction!)
          const sampleW = Math.max(18, r * 7.5);
          const sampleH = Math.max(18, r * 7.5);
          const sx = Math.max(0, Math.min(this.W - sampleW, d.x - sampleW * 0.5));
          const sy = Math.max(0, Math.min(this.H - sampleH, d.y - sampleH * 0.5));
          ctx.scale(1, -1);
          ctx.drawImage(clearBgCanvas, sx, sy, sampleW, sampleH, -rx * 1.15, -ry * 1.15, rx * 2.3, ry * 2.3);
          ctx.scale(1, -1);
        } else {
          ctx.fillStyle = 'rgba(218, 238, 252, 0.45)';
          ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
        }

        // Subtle internal meniscus depth shading
        const innerShade = ctx.createRadialGradient(-rx * 0.2, -ry * 0.25, rx * 0.15, 0, 0, Math.max(rx, ry) * 1.05);
        innerShade.addColorStop(0.0, 'rgba(255, 255, 255, 0.05)');
        innerShade.addColorStop(0.72, 'rgba(180, 212, 240, 0.12)');
        innerShade.addColorStop(1.0, 'rgba(25, 45, 72, 0.38)');
        ctx.fillStyle = innerShade;
        ctx.fillRect(-rx, -ry, rx * 2, ry * 2);

        // Warm golden bottom-left internal bounce glint
        ctx.fillStyle = 'rgba(255, 246, 224, 0.52)';
        ctx.beginPath();
        ctx.ellipse(-rx * 0.22, ry * 0.48, rx * 0.46, ry * 0.22, 0.2, 0, Math.PI * 2);
        ctx.fill();

        // Crisp bright sky specular highlight dot on upper-right (facing morning sun!)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.ellipse(rx * 0.30, -ry * 0.32, Math.max(1.2, rx * 0.24), Math.max(1.0, ry * 0.16), -0.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Delicate water meniscus rim reflection
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
      }
    }
  }

  window.FrostWindow.DropletSystem = DropletSystem;
})();
