(function () {
  window.VerandaGame = window.VerandaGame || {};

  class BalsamSeed {
    constructor(x, y, z, vx, vy, vz) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.vx = vx;
      this.vy = vy;
      this.vz = vz;
      this.settled = false;
      this.habitat = 'floor'; // 'floor' | 'crack' | 'pot1' | 'pot2' | 'slat' | 'sandalL' | 'sandalR' | 'gutter'
      this.baseZ = 0;
      this.moisture = 0.25;
      this.sprouted = false;
      this.size = 3.6 + Math.random() * 1.1;
      this.rot = Math.random() * Math.PI * 2;
      this.spin = (Math.random() - 0.5) * 14;
      this.bounces = 0;
      this.hasHitBucket = false;
      this.hasHitRail = false;
    }

    update(dt, scene, sound) {
      if (this.settled) return;

      const L = scene.layout;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;
      this.vz -= 0.92 * dt; // Gravity in normalized height units/s^2
      this.rot += this.spin * dt;

      // Soft wall & screen edge bounds so seeds always stay visible on the balcony!
      if (this.x < L.wallRight + 0.015) {
        this.x = L.wallRight + 0.015;
        this.vx = Math.abs(this.vx) * 0.55;
        sound.playSeedHit('concrete', Math.abs(this.vx));
      } else if (this.x > 0.965) {
        this.x = 0.965;
        this.vx = -Math.abs(this.vx) * 0.55;
        sound.playSeedHit('concrete', Math.abs(this.vx));
      }

      // Back balcony parapet & aluminum railing collision
      if (this.y < L.floorTop + 0.012) {
        this.y = L.floorTop + 0.012;
        if (this.z > 0.14 && !this.hasHitRail) {
          this.hasHitRail = true;
          this.vy = Math.abs(this.vy) * 0.55 + 0.04;
          this.vz = Math.abs(this.vz) * 0.45 + 0.08;
          sound.playSeedHit('rail', 0.95);
          // Excite sparrow if seed pings near it!
          if (Math.abs(this.x - scene.sparrow.x) < 0.24) {
            scene.exciteSparrow(this.x, sound);
          }
        } else {
          this.vy = Math.abs(this.vy) * 0.45 + 0.02;
          sound.playSeedHit('concrete', 0.5);
        }
      } else if (this.y > 0.955) {
        this.y = 0.955;
        this.vy = -Math.abs(this.vy) * 0.45;
      }

      // Galvanized metal bucket collision (lively tinny "KAN!" ricochet!)
      const b = L.bucket;
      const bdx = (this.x - b.x) / (b.rx * 1.12);
      const bdy = (this.y - b.y) / (b.ry * 1.45);
      if (!this.hasHitBucket && bdx * bdx + bdy * bdy < 1.0 && this.z < b.h + 0.02) {
        this.hasHitBucket = true;
        const speed = Math.hypot(this.vx, this.vy, this.vz);
        sound.playSeedHit('metal', Math.max(0.7, speed * 1.5));
        scene.nudgeBucket(this.vx >= 0 ? 0.28 : -0.28);
        // Bounce playfully back toward balcony floor/sandal
        this.vx = -Math.abs(this.vx) * 0.65 - 0.08;
        this.vy = 0.08 + Math.random() * 0.12;
        this.vz = Math.max(0.18, Math.abs(this.vz) * 0.65);
      }

      // Check landing inside Empty Pot 1 or Empty Pot 2 (soil at height = pot.h)
      for (const [key, pot] of [['pot1', L.emptyPot1], ['pot2', L.emptyPot2]]) {
        const pdx = (this.x - pot.x) / (pot.rx * 0.95);
        const pdy = (this.y - pot.y) / (pot.ry * 1.35);
        if (pdx * pdx + pdy * pdy < 1.0 && this.vz < 0 && this.z <= pot.h && this.z >= pot.h - 0.05) {
          this.z = pot.h;
          this.baseZ = pot.h;
          this.habitat = key;
          this.moisture = Math.max(this.moisture, 0.55 + pot.wet * 0.45);
          sound.playSeedHit('terracotta', 0.45);
          this.settled = true;
          this.vx = this.vy = this.vz = 0;
          return;
        }
        // Side ricochet off terracotta pot
        if (pdx * pdx + pdy * pdy < 1.08 && this.z < pot.h - 0.02 && this.z > 0.01) {
          sound.playSeedHit('terracotta', 0.72);
          this.vx = (this.x < pot.x ? -1 : 1) * (0.06 + Math.abs(this.vx) * 0.5);
          this.vy += (this.y < pot.y ? -0.04 : 0.04);
        }
      }

      // Floor contact (z <= 0)
      if (this.z <= 0) {
        this.z = 0;
        const impactSpeed = Math.abs(this.vz);
        this.bounces++;

        // Identify floor surface underneath
        const surface = this._detectFloorSurface(scene);

        if (surface === 'water') {
          scene.addWaterRipple(this.x, this.y, Math.min(1, impactSpeed * 2.2));
          sound.playSeedHit('water', Math.max(0.45, impactSpeed * 1.8));
          this.moisture = 1.0;
          // Push lightly to rim or settle wet nearby
          this.vz = impactSpeed * 0.28;
          this.vx *= 0.55;
          this.vy *= 0.55;
        } else if (surface === 'sandalL' || surface === 'sandalR') {
          sound.playSeedHit('sandal', impactSpeed);
          this.habitat = surface;
          this.baseZ = 0.014;
          this.z = this.baseZ;
          this.settled = true;
          this.vx = this.vy = this.vz = 0;
          return;
        } else if (surface === 'wood') {
          sound.playSeedHit('wood', impactSpeed);
          this.vz = impactSpeed * 0.44;
          this.vx *= 0.68;
          this.vy *= 0.68;
        } else {
          sound.playSeedHit('concrete', impactSpeed);
          this.vz = impactSpeed * 0.42;
          this.vx *= 0.66;
          this.vy *= 0.66;
        }
        this.spin *= 0.6;

        // Settle once energy dissipates
        if (this.vz < 0.045 || this.bounces >= 4) {
          this.z = 0;
          this.vz = 0;
          this.vx = 0;
          this.vy = 0;
          this.settled = true;
          this._assignHabitat(scene);
        }
      }
    }

    _detectFloorSurface(scene) {
      const L = scene.layout;
      // Water dish
      const wd = L.waterDish;
      const wdx = (this.x - wd.x) / wd.rx;
      const wdy = (this.y - wd.y) / wd.ry;
      if (wdx * wdx + wdy * wdy <= 1.05) return 'water';

      // Kid's sandals
      for (const [k, s] of [['sandalL', L.sandalL], ['sandalR', L.sandalR]]) {
        if (Math.hypot((this.x - s.x) / 0.036, (this.y - s.y) / 0.024) <= 1.15) return k;
      }

      // Wooden duckboard
      const db = L.duckboard;
      if (this.x >= db.x && this.x <= db.x + db.w && this.y >= db.y && this.y <= db.y + db.h) {
        return 'wood';
      }

      return 'concrete';
    }

    _assignHabitat(scene) {
      const L = scene.layout;
      // Drainage gutter along back edge
      if (this.y <= L.floorTop + 0.052) {
        this.habitat = 'gutter';
        this.y = L.floorTop + 0.025 + Math.random() * 0.018;
        this.moisture = Math.max(this.moisture, 0.72); // gutter stays damp!
        return;
      }

      // Wooden duckboard gaps
      const db = L.duckboard;
      if (this.x >= db.x + 0.01 && this.x <= db.x + db.w - 0.01 && this.y >= db.y && this.y <= db.y + db.h) {
        const slatH = db.h / db.slats;
        const slatIdx = Math.min(db.slats - 2, Math.max(0, Math.floor((this.y - db.y) / slatH)));
        // Gently roll into the dark gap between wooden slats!
        this.y = db.y + (slatIdx + 0.88) * slatH;
        this.habitat = 'slat';
        return;
      }

      // Roll gently into a nearby hairline concrete crack if within natural rolling distance
      const crackPt = scene.nearestCrackPoint(this.x, this.y);
      if (crackPt && crackPt.dist < 0.055) {
        this.x = crackPt.x + (Math.random() - 0.5) * 0.006;
        this.y = crackPt.y + (Math.random() - 0.5) * 0.004;
        this.habitat = 'crack';
        return;
      }

      this.habitat = 'floor';
    }

    draw(ctx, W, H, preBloomRatio) {
      if (this.sprouted) return;
      const sx = this.x * W;
      const sy = (this.y - this.z) * H;
      const groundY = (this.y - this.baseZ) * H;

      ctx.save();
      // Tiny realistic shadow beneath airborne/resting seed
      const shAlpha = Math.max(0.1, 0.34 - this.z * 1.4);
      ctx.fillStyle = `rgba(52, 46, 40, ${shAlpha})`;
      ctx.beginPath();
      ctx.ellipse(sx + 1.5, groundY + 1.5, this.size * 0.95, this.size * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      // Moisture halo when watered
      if (this.settled && this.moisture > 0.65) {
        ctx.fillStyle = 'rgba(130, 185, 220, 0.24)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 1, this.size * 1.85, this.size * 1.05, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Smooth glossy cocoa-brown round balsam seed
      const swell = this.settled ? (1 + preBloomRatio * 0.22) : 1;
      const r = this.size * swell;
      ctx.translate(sx, sy);
      ctx.rotate(this.rot);

      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0.5, 0, 0, r * 1.1);
      g.addColorStop(0, '#8e6240');
      g.addColorStop(0.55, '#593922');
      g.addColorStop(1, '#362011');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.1, r * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();

      // Specular highlight
      ctx.fillStyle = 'rgba(255, 240, 220, 0.55)';
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.28, r * 0.26, 0, Math.PI * 2);
      ctx.fill();

      // Subtle green germination tip right before Big Change triggers!
      if (this.settled && preBloomRatio > 0.62) {
        const peek = (preBloomRatio - 0.62) / 0.38;
        ctx.rotate(-this.rot);
        ctx.fillStyle = '#97d457';
        ctx.beginPath();
        ctx.ellipse(0, -r - 2.2 * peek, 2.2 * peek, 3.6 * peek, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  class WaterDrop {
    constructor(x, y, z, vx, vy, vz) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.vx = vx;
      this.vy = vy;
      this.vz = vz;
      this.alive = true;
      this.size = 2.6 + Math.random() * 1.7;
    }

    update(dt, scene, seeds, plants) {
      if (!this.alive) return;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;
      this.vz -= 1.35 * dt;

      // Water plants on the way down
      for (const pl of plants) {
        if (Math.abs(this.x - pl.x) < 0.08 && Math.abs(this.y - pl.y) < 0.07 && this.z < 0.24) {
          pl.waterBoost(dt * 3.5);
        }
      }

      if (this.z <= 0) {
        this.alive = false;
        const L = scene.layout;
        // Darken concrete floor realistically!
        scene.addWetSpot(this.x, this.y, 16 + Math.random() * 10, 0.11);

        // Darken terracotta pots if nearby
        for (const pot of [L.starterPot, L.emptyPot1, L.emptyPot2]) {
          if (Math.hypot(this.x - pot.x, this.y - pot.y) < pot.rx * 1.65) {
            pot.wet = Math.min(1, pot.wet + 0.06);
          }
        }

        // Ripples in water dish
        scene.addWaterRipple(this.x, this.y, 0.45);

        // Hydrate nearby fallen seeds
        for (const sd of seeds) {
          if (sd.settled && !sd.sprouted) {
            if (Math.hypot(this.x - sd.x, this.y - sd.y) < 0.075) {
              sd.moisture = Math.min(1, sd.moisture + 0.35);
            }
          }
        }
      }
    }

    draw(ctx, W, H) {
      if (!this.alive) return;
      const sx = this.x * W;
      const sy = (this.y - this.z) * H;
      ctx.save();
      ctx.fillStyle = 'rgba(218, 242, 255, 0.84)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, this.size * 0.72, this.size * 1.35, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(sx - 0.8, sy - 1, this.size * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Real galvanized zinc watering can (ブリキのじょうろ) — drag OR tap to pour!
  class WateringCan {
    constructor() {
      this.homeX = 0.865;
      this.homeY = 0.825;
      this.x = this.homeX;
      this.y = this.homeY;
      this.z = 0;
      this.tilt = 0;       // 0 = upright, ~0.58 = pouring left
      this.dragging = false;
      this.pointerId = null;
      this.autoPourTimer = 0;
      this.pouring = false;
      this.dropAccum = 0;
      this.hintPulse = 0;
      this.hasBeenUsed = false;
    }

    reset() {
      this.x = this.homeX;
      this.y = this.homeY;
      this.z = 0;
      this.tilt = 0;
      this.dragging = false;
      this.pointerId = null;
      this.autoPourTimer = 0;
      this.pouring = false;
      this.hasBeenUsed = false;
    }

    hitTest(nx, ny, W, H) {
      const cx = this.x * W;
      const cy = (this.y - this.z) * H - 36;
      const px = nx * W;
      const py = ny * H;
      return Math.hypot(px - cx, py - cy) < Math.max(66, W * 0.068);
    }

    triggerAutoPour() {
      this.hasBeenUsed = true;
      this.autoPourTimer = 1.65;
    }

    update(dt, time, drops, sound) {
      let targetX = this.homeX;
      let targetY = this.homeY;
      let targetZ = 0;
      let targetTilt = 0;

      if (this.dragging) {
        this.hasBeenUsed = true;
        this.autoPourTimer = 0;
        targetZ = 0.14;
        targetTilt = 0.56;
        this.pouring = true;
      } else if (this.autoPourTimer > 0) {
        this.autoPourTimer -= dt;
        targetX = 0.64;
        targetY = 0.72;
        targetZ = 0.16;
        targetTilt = 0.56;
        this.pouring = true;
      } else {
        this.pouring = false;
        this.x += (targetX - this.x) * Math.min(1, dt * 7);
        this.y += (targetY - this.y) * Math.min(1, dt * 7);
      }

      if (this.autoPourTimer > 0) {
        this.x += (targetX - this.x) * Math.min(1, dt * 5);
        this.y += (targetY - this.y) * Math.min(1, dt * 5);
      }

      this.z += (targetZ - this.z) * Math.min(1, dt * 9);
      this.tilt += (targetTilt - this.tilt) * Math.min(1, dt * 9);

      if (this.pouring && this.tilt > 0.3) {
        sound.setWaterPouring(1.0);
        this.dropAccum += dt * 46;
        while (this.dropAccum >= 1) {
          this.dropAccum -= 1;
          // Spout rose world position (left side of can)
          const spoutX = this.x - 0.072;
          const spoutY = this.y + (Math.random() - 0.5) * 0.032;
          const spoutZ = this.z + 0.065;
          drops.push(new WaterDrop(
            spoutX,
            spoutY,
            spoutZ,
            -0.14 - Math.random() * 0.09,
            (Math.random() - 0.5) * 0.07,
            -0.08 + (Math.random() - 0.5) * 0.05
          ));
        }
      } else {
        sound.setWaterPouring(0);
      }
    }

    draw(ctx, W, H, time, showGentleHint) {
      const cx = this.x * W;
      const groundY = this.y * H;
      const cy = (this.y - this.z) * H;
      const s = Math.max(0.82, Math.min(1.18, W / 1194));

      ctx.save();
      // Ground shadow
      const shScale = Math.max(0.45, 1 - this.z * 2.4);
      ctx.fillStyle = `rgba(54, 58, 62, ${0.26 * shScale})`;
      ctx.beginPath();
      ctx.ellipse(cx + 8, groundY + 4, 42 * s * shScale, 14 * s * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(cx, cy - 32 * s);
      // Gentle natural sunlight glint & subtle invite rock if not used yet
      const hintRock = showGentleHint && !this.hasBeenUsed ? Math.sin(time * 3.2) * 0.055 : 0;
      ctx.rotate(-this.tilt + hintRock);
      ctx.scale(s, s);

      // Soft warm glint ring if hinting
      if (showGentleHint && !this.hasBeenUsed) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 3.6);
        const aura = ctx.createRadialGradient(0, 0, 12, 0, 0, 56 + pulse * 8);
        aura.addColorStop(0, `rgba(255, 250, 210, ${0.24 * pulse})`);
        aura.addColorStop(1, 'rgba(255, 250, 210, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, 62, 0, Math.PI * 2);
        ctx.fill();
      }

      // Arched top carry handle (galvanized metal)
      ctx.strokeStyle = '#8b969e';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(2, -16, 30, Math.PI * 1.05, Math.PI * 1.98);
      ctx.stroke();
      ctx.strokeStyle = '#dde4e8';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Rear grip handle
      ctx.strokeStyle = '#7e8991';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(26, -24);
      ctx.bezierCurveTo(50, -24, 52, 18, 25, 22);
      ctx.stroke();
      ctx.strokeStyle = '#d3dce2';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Long tapered spout extending left
      const spoutGrad = ctx.createLinearGradient(-74, -28, -22, 18);
      spoutGrad.addColorStop(0, '#c8d2d8');
      spoutGrad.addColorStop(0.5, '#9ea9b1');
      spoutGrad.addColorStop(1, '#7c878f');
      ctx.fillStyle = spoutGrad;
      ctx.beginPath();
      ctx.moveTo(-24, 18);
      ctx.lineTo(-76, -24);
      ctx.lineTo(-69, -32);
      ctx.lineTo(-22, 2);
      ctx.closePath();
      ctx.fill();

      // Perforated brass rose head (蓮口)
      ctx.save();
      ctx.translate(-75, -29);
      ctx.rotate(-0.62);
      const roseGrad = ctx.createLinearGradient(0, -14, 0, 14);
      roseGrad.addColorStop(0, '#e5c678');
      roseGrad.addColorStop(0.55, '#c49d4c');
      roseGrad.addColorStop(1, '#8c6c2d');
      ctx.fillStyle = roseGrad;
      ctx.beginPath();
      ctx.ellipse(-4, 0, 7, 13.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c461c';
      for (const dy of [-7, -2.5, 2.5, 7]) {
        ctx.beginPath();
        ctx.arc(-7, dy, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Main galvanized zinc cylindrical body
      const bodyGrad = ctx.createLinearGradient(-30, 0, 30, 0);
      bodyGrad.addColorStop(0, '#9ba6ae');
      bodyGrad.addColorStop(0.26, '#e5ecef');
      bodyGrad.addColorStop(0.52, '#b9c4cb');
      bodyGrad.addColorStop(0.8, '#859098');
      bodyGrad.addColorStop(1, '#6f7980');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(-29, -28, 58, 60, [6, 6, 10, 10]);
      ctx.fill();

      // Embossed decorative brass band on watering can
      ctx.fillStyle = 'rgba(202, 168, 92, 0.55)';
      ctx.fillRect(-29, -4, 58, 5);

      // Top rim & half-hood splash guard with water peeking inside
      ctx.fillStyle = '#5c6b74';
      ctx.beginPath();
      ctx.ellipse(0, -28, 29, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Shimmering water surface visible inside can
      ctx.fillStyle = '#8bc4de';
      ctx.beginPath();
      ctx.ellipse(4, -27, 18, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Front half-hood cover
      ctx.fillStyle = '#c8d2d8';
      ctx.beginPath();
      ctx.ellipse(0, -28, 29, 7.5, 0, Math.PI * 0.55, Math.PI * 1.45);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  window.VerandaGame.BalsamSeed = BalsamSeed;
  window.VerandaGame.WaterDrop = WaterDrop;
  window.VerandaGame.WateringCan = WateringCan;
})();
