(function () {
  'use strict';

  class SparrowFlock {
    constructor() {
      this.sparrows = [];
      this.crumbs = [];
      this.feathers = [];
      this.perchSlots = [];
      this.crumbsEaten = 0;
      this.flockArrived = false;
      this.flockArrivalElapsed = 0;
      this.nextId = 1;
    }

    reset(park) {
      this.sparrows = [];
      this.crumbs = [];
      this.feathers = [];
      this.crumbsEaten = 0;
      this.flockArrived = false;
      this.flockArrivalElapsed = 0;
      this.perchSlots = park.getPerchSlots();

      // Start calmly with 2 inviting golden crumbs near the center & 1 single curious sparrow!
      const L = park.layout;
      this.spawnCrumb(park.w * 0.43, park.h * 0.54, true);
      this.spawnCrumb(park.w * 0.48, park.h * 0.57, true);
      this.spawnCrumb(L.bag.x + 42, L.bag.y + 42, true);

      // 1 lone shy Japanese tree sparrow peering curiously at the sunlit courtyard (BEFORE state!)
      const first = this._createSparrow(park.w * 0.54, park.h * 0.53, false);
      first.facing = -1;
      first.state = 'idle';
      first.z = 0;
      first.waitTimer = 0.4;
      this.sparrows.push(first);
    }

    onResize(park) {
      // Refresh perch slots while preserving existing sparrows cleanly inside bounds
      const oldSlots = this.perchSlots;
      this.perchSlots = park.getPerchSlots();
      for (const sp of this.sparrows) {
        sp.x = Math.max(30, Math.min(park.w - 30, sp.x));
        sp.y = Math.max(park.layout.curbY + 10, Math.min(park.h - 24, sp.y));
        if (sp.perchSlot) {
          const idx = oldSlots.indexOf(sp.perchSlot);
          if (idx >= 0 && idx < this.perchSlots.length) {
            sp.perchSlot = this.perchSlots[idx];
            sp.perchSlot.taken = true;
            sp.x = sp.perchSlot.x;
            sp.y = sp.perchSlot.y;
          } else {
            sp.perchSlot = null;
            sp.state = 'idle';
          }
        }
      }
    }

    spawnCrumb(x, y, instant = false) {
      if (this.crumbs.length > 95) {
        this.crumbs.shift();
      }
      this.crumbs.push({
        x,
        y,
        z: instant ? 0 : 28 + Math.random() * 24,
        vx: instant ? 0 : (Math.random() - 0.5) * 75,
        vy: instant ? 0 : (Math.random() - 0.5) * 45,
        vz: instant ? 0 : 35 + Math.random() * 45,
        size: 3.6 + Math.random() * 3.4,
        rot: Math.random() * Math.PI * 2,
        tone: Math.random(), // golden toast crust vs pale crumb interior
        bitesLeft: 2,
        claimedBy: null
      });
    }

    spawnCrumbsFromBag(park, count = 4) {
      const bag = park.layout.bag;
      for (let i = 0; i < count; i++) {
        const tx = bag.x + 28 + Math.random() * 140;
        const ty = bag.y + 75 + Math.random() * 155;
        const c = {
          x: bag.x + 22,
          y: bag.y + 8,
          z: 38,
          vx: (tx - (bag.x + 22)) * 1.65,
          vy: (ty - (bag.y + 8)) * 1.65,
          vz: 40 + Math.random() * 65,
          size: 3.8 + Math.random() * 3.4,
          rot: Math.random() * Math.PI * 2,
          tone: Math.random(),
          bitesLeft: 2,
          claimedBy: null
        };
        if (this.crumbs.length > 95) this.crumbs.shift();
        this.crumbs.push(c);
      }
    }

    spawnFeather(x, y, z = 20) {
      if (this.feathers.length > 35) this.feathers.shift();
      this.feathers.push({
        x,
        y,
        z,
        vx: (Math.random() - 0.5) * 50,
        vy: (Math.random() - 0.5) * 20,
        vz: 18 + Math.random() * 24,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        life: 3.2
      });
    }

    _createSparrow(targetX, targetY, fromSky = true, perchSlot = null) {
      const fromLeft = Math.random() < 0.52;
      const startX = fromSky ? (fromLeft ? -60 - Math.random() * 180 : 1280 + Math.random() * 180) : targetX;
      const startY = fromSky ? -50 - Math.random() * 140 : targetY;

      return {
        id: this.nextId++,
        x: startX,
        y: startY,
        z: fromSky ? 180 + Math.random() * 140 : 0,
        startX,
        startY,
        targetX,
        targetY,
        flightT: 0,
        flightDur: 0.72 + Math.random() * 0.55,
        vx: 0,
        vy: 0,
        facing: targetX >= startX ? 1 : -1,
        scale: 0.88 + Math.random() * 0.24,
        warmth: (Math.random() - 0.5) * 14,
        state: fromSky ? 'gliding_in' : 'idle',
        waitTimer: 0.25 + Math.random() * 0.55,
        hopT: 0,
        hopDur: 0.21,
        hopStartX: targetX,
        hopStartY: targetY,
        hopEndX: targetX,
        hopEndY: targetY,
        hopPeakZ: 15,
        peckTimer: 0,
        peckTarget: null,
        chirpOpen: 0, // beak open timer when chirping
        tailFlick: 0,
        headTilt: 0,
        puffAmt: 0,   // >0 when adorably puffed up ("ふくらすずめ")!
        blinkTimer: 1.5 + Math.random() * 4.0,
        blinking: 0,
        wingPhase: Math.random() * Math.PI * 2,
        perchSlot,
        bathTimer: 0
      };
    }

    // Recruit 1 new sparrow gliding in from the trees during the gradual build-up
    recruitOne(park, audio, preferPerch = false) {
      if (this.sparrows.length >= 82) return;
      let slot = null;
      if (preferPerch) {
        const free = this.perchSlots.filter((s) => !s.taken);
        if (free.length > 0) {
          slot = free[Math.floor(Math.random() * free.length)];
          slot.taken = true;
        }
      }

      let tx, ty;
      if (slot) {
        tx = slot.x;
        ty = slot.y;
      } else {
        tx = park.w * (0.14 + Math.random() * 0.72);
        ty = park.h * (0.44 + Math.random() * 0.45);
      }

      const sp = this._createSparrow(tx, ty, true, slot);
      this.sparrows.push(sp);
      if (audio) {
        audio.playWingFlutter(0.45);
        audio.playChirp('single', 0.55);
      }
    }

    // THE ONE BIG CHANGE — 66+ MORE REAL SPARROWS SWOOP DOWN ALL AT ONCE!
    triggerGreatFlockArrival(park, audio) {
      if (this.flockArrived) return;
      this.flockArrived = true;
      this.flockArrivalElapsed = 0;

      // Dramatic overhead flock shadows sweeping across the sunlit flagstones!
      park.spawnOverheadFlockShadows(28);
      if (audio) audio.playFlockArrival();

      // Queue staggered swooping arrival wave over 2.8 seconds (total ~76 real sparrows!)
      const freeSlots = this.perchSlots.filter((s) => !s.taken);
      // Shuffle free slots so sparrows fill the wooden bench & birdbath rim organically
      for (let i = freeSlots.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [freeSlots[i], freeSlots[j]] = [freeSlots[j], freeSlots[i]];
      }

      const targetTotal = 76;
      const toAdd = Math.max(0, targetTotal - this.sparrows.length);
      for (let i = 0; i < toAdd; i++) {
        let slot = null;
        // First fill ~85% of bench backrest / seat / birdbath / planter perches!
        if (i < freeSlots.length) {
          slot = freeSlots[i];
          slot.taken = true;
        }

        let tx, ty;
        if (slot) {
          tx = slot.x + (Math.random() - 0.5) * 4;
          ty = slot.y;
        } else {
          // Spread lively flock all over the sunlit courtyard flagstones!
          tx = park.w * (0.07 + Math.random() * 0.86);
          ty = park.h * (0.39 + Math.random() * 0.54);
          // Avoid spawning right inside the solid terracotta pot interior
          const pot = park.layout.pot;
          if (Math.hypot(tx - pot.x, ty - pot.y) < pot.r * 1.1) {
            tx += pot.r * 1.8;
          }
        }

        const sp = this._createSparrow(tx, ty, true, slot);
        // Staggered swooping cascade across 0.1s..2.5s!
        sp.flightT = -(0.08 + (i / toAdd) * 2.25 + Math.random() * 0.25);
        sp.flightDur = 0.62 + Math.random() * 0.45;
        this.sparrows.push(sp);
      }
    }

    // Tap directly on a sparrow -> adorable puffed-up "ふくらすずめ" bounce & happy chirp!
    hitTestTap(x, y, audio) {
      let best = null;
      let bestDist = 38;
      for (const sp of this.sparrows) {
        if (sp.state === 'gliding_in') continue;
        const d = Math.hypot(x - sp.x, y - (sp.y - sp.z - 12));
        if (d < bestDist) {
          bestDist = d;
          best = sp;
        }
      }
      if (best) {
        best.puffAmt = 1.0;
        best.chirpOpen = 0.35;
        best.tailFlick = 1.0;
        if (best.state !== 'perched') {
          // Cute tiny excited vertical bounce!
          best.state = 'hopping';
          best.hopT = 0;
          best.hopDur = 0.24;
          best.hopStartX = best.x;
          best.hopStartY = best.y;
          best.hopEndX = best.x + (Math.random() - 0.5) * 18;
          best.hopEndY = best.y + (Math.random() - 0.5) * 10;
          best.hopPeakZ = 24;
        }
        if (audio) audio.playChirp('double', 0.85);
        return best;
      }
      return null;
    }

    // Fast finger swipe creates a playful fluttering wave through nearby sparrows!
    playfulShooWave(x, y, vx, vy, park, audio) {
      const radius = 148;
      let fluttered = 0;
      for (const sp of this.sparrows) {
        if (sp.state === 'gliding_in' || sp.state === 'startled_hop') continue;
        const dx = sp.x - x;
        const dy = (sp.y - sp.z) - y;
        const d = Math.hypot(dx, dy);
        if (d < radius) {
          if (sp.perchSlot) {
            sp.perchSlot.taken = false;
            sp.perchSlot = null;
          }
          const pushAng = Math.atan2(dy + vy * 0.35, dx + vx * 0.35) + (Math.random() - 0.5) * 0.6;
          const jumpDist = 65 + Math.random() * 85;
          let ex = sp.x + Math.cos(pushAng) * jumpDist;
          let ey = sp.y + Math.sin(pushAng) * jumpDist * 0.72;
          ex = Math.max(42, Math.min(park.w - 42, ex));
          ey = Math.max(park.h * 0.38, Math.min(park.h - 32, ey));

          sp.state = 'startled_hop';
          sp.hopT = 0;
          sp.hopDur = 0.44 + Math.random() * 0.18;
          sp.hopStartX = sp.x;
          sp.hopStartY = sp.y;
          sp.hopEndX = ex;
          sp.hopEndY = ey;
          sp.hopPeakZ = 52 + Math.random() * 38;
          sp.facing = ex >= sp.x ? 1 : -1;
          sp.chirpOpen = 0.22;
          sp.puffAmt = 0;

          if (Math.random() < 0.35) {
            this.spawnFeather(sp.x, sp.y, 24);
          }
          fluttered++;
        }
      }
      if (fluttered > 0 && audio) {
        audio.playWingFlutter(Math.min(1, 0.45 + fluttered * 0.08));
        if (Math.random() < 0.65) audio.playChirp('excited', 0.65);
      }
      return fluttered;
    }

    update(dt, time, park, audio) {
      if (this.flockArrived) {
        this.flockArrivalElapsed += dt;
      }

      // 1. Update bread crumbs (real gravity bounce on stone courtyard!)
      for (let i = this.crumbs.length - 1; i >= 0; i--) {
        const c = this.crumbs[i];
        if (c.z > 0 || c.vz > 0) {
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.vz -= 540 * dt;
          c.z += c.vz * dt;
          c.rot += dt * 4;
          if (c.z <= 0) {
            c.z = 0;
            if (Math.abs(c.vz) > 45) {
              c.vz = -c.vz * 0.34;
              c.vx *= 0.45;
              c.vy *= 0.45;
            } else {
              c.vz = 0;
              c.vx = 0;
              c.vy = 0;
            }
          }
          c.x = Math.max(24, Math.min(park.w - 24, c.x));
          c.y = Math.max(park.layout.bench.seatY, Math.min(park.h - 22, c.y));
        }
      }

      // 2. Update floating sunlit down-feathers
      for (let i = this.feathers.length - 1; i >= 0; i--) {
        const f = this.feathers[i];
        f.life -= dt;
        f.phase += dt * 4.5;
        f.x += (f.vx + Math.sin(f.phase) * 24) * dt;
        f.y += f.vy * dt;
        f.vx *= Math.exp(-2.2 * dt);
        f.vy *= Math.exp(-2.2 * dt);
        f.vz = Math.max(-22, f.vz - 55 * dt);
        f.z = Math.max(0, f.z + f.vz * dt);
        f.rot += Math.sin(f.phase) * dt * 2.2;
        if (f.life <= 0) this.feathers.splice(i, 1);
      }

      // 3. Update every sparrow's authentic hopping, pecking, perching & flocking behavior!
      const L = park.layout;
      const groundCrumbs = this.crumbs.filter((c) => c.z < 12 && c.bitesLeft > 0);

      for (let i = 0; i < this.sparrows.length; i++) {
        const sp = this.sparrows[i];
        sp.wingPhase += dt * (sp.state === 'gliding_in' || sp.state === 'startled_hop' ? 28 : 8);
        if (sp.chirpOpen > 0) sp.chirpOpen = Math.max(0, sp.chirpOpen - dt);
        if (sp.tailFlick > 0) sp.tailFlick = Math.max(0, sp.tailFlick - dt * 3.5);
        if (sp.puffAmt > 0) sp.puffAmt = Math.max(0, sp.puffAmt - dt * 0.42);

        sp.blinkTimer -= dt;
        if (sp.blinkTimer <= 0) {
          sp.blinking = 0.12;
          sp.blinkTimer = 1.8 + Math.random() * 4.2;
        }
        if (sp.blinking > 0) sp.blinking = Math.max(0, sp.blinking - dt);

        // STATE A: Swooping down from the treetops!
        if (sp.state === 'gliding_in') {
          sp.flightT += dt / sp.flightDur;
          if (sp.flightT < 0) continue; // staggered launch waiting
          const t = Math.min(1, sp.flightT);
          const ease = 1 - Math.pow(1 - t, 2.4);
          sp.x = sp.startX + (sp.targetX - sp.startX) * ease;
          sp.y = sp.startY + (sp.targetY - sp.startY) * ease;
          sp.z = (1 - ease) * 195 + Math.sin(t * Math.PI) * 32;
          if (t >= 1) {
            sp.x = sp.targetX;
            sp.y = sp.targetY;
            sp.z = 0;
            sp.tailFlick = 1.0;
            sp.state = sp.perchSlot ? 'perched' : 'idle';
            sp.waitTimer = sp.perchSlot ? (2.8 + Math.random() * 4.5) : (0.15 + Math.random() * 0.65);
            if (Math.random() < 0.18 && audio) {
              audio.playChirp('single', 0.45);
            }
          }
          continue;
        }

        // STATE B: Parabolic two-footed hop OR startled flutter-hop
        if (sp.state === 'hopping' || sp.state === 'startled_hop') {
          sp.hopT += dt / sp.hopDur;
          const t = Math.min(1, sp.hopT);
          sp.x = sp.hopStartX + (sp.hopEndX - sp.hopStartX) * t;
          sp.y = sp.hopStartY + (sp.hopEndY - sp.hopStartY) * t;
          sp.z = Math.sin(t * Math.PI) * sp.hopPeakZ;
          if (t >= 1) {
            sp.x = sp.hopEndX;
            sp.y = sp.hopEndY;
            sp.z = 0;
            sp.tailFlick = 0.75;
            if (sp.perchSlot && Math.hypot(sp.x - sp.perchSlot.x, sp.y - sp.perchSlot.y) < 12) {
              sp.state = 'perched';
              sp.waitTimer = 0.6 + Math.random() * 2.2;
            } else {
              sp.state = 'idle';
              sp.waitTimer = 0.06 + Math.random() * 0.24;
            }
          }
          continue;
        }

        // STATE C: Rapid rhythmic pecking at a bread crumb ("kotsu-kotsu!")
        if (sp.state === 'pecking') {
          sp.peckTimer -= dt;
          if (sp.peckTimer <= 0) {
            if (sp.peckTarget && sp.peckTarget.bitesLeft > 0) {
              sp.peckTarget.bitesLeft--;
              if (audio && Math.random() < 0.75) audio.playPeck();
              if (sp.peckTarget.bitesLeft <= 0) {
                this.crumbsEaten++;
                const idx = this.crumbs.indexOf(sp.peckTarget);
                if (idx >= 0) this.crumbs.splice(idx, 1);
                // Happy calling chirp after eating a crumb!
                sp.chirpOpen = 0.28;
                sp.tailFlick = 0.9;
                if (audio && Math.random() < (this.flockArrived ? 0.25 : 0.9)) {
                  audio.playChirp(Math.random() < 0.45 ? 'double' : 'single', 0.65);
                }
              }
            }
            sp.peckTarget = null;
            sp.state = 'idle';
            sp.waitTimer = 0.14 + Math.random() * 0.32;
          }
          continue;
        }

        // STATE D: Cute quick water-bath flutter in the granite birdbath!
        if (sp.state === 'bathing') {
          sp.bathTimer -= dt;
          if (Math.random() < dt * 7) {
            park.addWaterSplash(sp.x, sp.y, 0.45);
          }
          if (sp.bathTimer <= 0) {
            // Hop back out onto the courtyard
            sp.state = 'hopping';
            sp.hopT = 0;
            sp.hopDur = 0.28;
            sp.hopStartX = sp.x;
            sp.hopStartY = sp.y;
            sp.hopEndX = L.bath.x - L.bath.rx * 1.25 - Math.random() * 35;
            sp.hopEndY = L.bath.y + (Math.random() - 0.5) * 45;
            sp.hopPeakZ = 28;
            sp.facing = -1;
          }
          continue;
        }

        // STATE E: Perched on the wooden bench backrest / seat / birdbath rim
        if (sp.state === 'perched') {
          sp.waitTimer -= dt;
          if (sp.waitTimer <= 0) {
            // Snappy avian head-look toward crumbs or playful occasional swoop down to eat!
            if (groundCrumbs.length > 0 && Math.random() < 0.38) {
              const target = groundCrumbs[Math.floor(Math.random() * groundCrumbs.length)];
              sp.facing = target.x >= sp.x ? 1 : -1;
              // Flutter down off the bench to join the crumb stampede!
              if (sp.perchSlot) {
                sp.perchSlot.taken = false;
                sp.perchSlot = null;
              }
              sp.state = 'startled_hop';
              sp.hopT = 0;
              sp.hopDur = 0.45 + Math.random() * 0.22;
              sp.hopStartX = sp.x;
              sp.hopStartY = sp.y;
              sp.hopEndX = target.x + (Math.random() - 0.5) * 44;
              sp.hopEndY = target.y + (Math.random() - 0.5) * 28;
              sp.hopPeakZ = 48 + Math.random() * 30;
              if (audio && Math.random() < 0.3) audio.playWingFlutter(0.35);
            } else {
              // Curious head turn & occasional happy chirp on the perch
              sp.facing = Math.random() < 0.5 ? 1 : -1;
              sp.headTilt = (Math.random() - 0.5) * 0.28;
              sp.tailFlick = 0.5;
              if (Math.random() < 0.14) {
                sp.chirpOpen = 0.25;
                if (audio && Math.random() < 0.22) audio.playChirp('single', 0.4);
              }
              sp.waitTimer = 0.65 + Math.random() * 2.1;
            }
          }
          continue;
        }

        // STATE F: Idle on the stone courtyard -> find nearest crumb & hop toward it!
        sp.waitTimer -= dt;
        if (sp.waitTimer > 0) continue;

        // Look for nearest available crumb
        let bestCrumb = null;
        let bestDist = Infinity;
        for (let cIdx = 0; cIdx < groundCrumbs.length; cIdx++) {
          const c = groundCrumbs[cIdx];
          const d = Math.hypot(c.x - sp.x, c.y - sp.y);
          if (d < bestDist) {
            bestDist = d;
            bestCrumb = c;
          }
        }

        if (bestCrumb) {
          sp.facing = bestCrumb.x >= sp.x ? 1 : -1;
          sp.headTilt = 0;

          if (bestDist < 22) {
            // Reached the crumb -> rapid beak pecks!
            sp.state = 'pecking';
            sp.peckTarget = bestCrumb;
            sp.peckTimer = 0.26 + Math.random() * 0.14;
          } else {
            // Snappy two-footed sparrow hop toward the crumb!
            const stepLen = Math.min(bestDist - 12, 34 + Math.random() * 26);
            const ang = Math.atan2(bestCrumb.y - sp.y, bestCrumb.x - sp.x) + (Math.random() - 0.5) * 0.35;
            let nx = sp.x + Math.cos(ang) * stepLen;
            let ny = sp.y + Math.sin(ang) * stepLen;

            // Gentle separation from immediate neighbors so crowds look natural & chubby
            const sep = this._computeSeparation(sp, nx, ny);
            nx = Math.max(32, Math.min(park.w - 32, nx + sep.dx));
            ny = Math.max(park.h * 0.37, Math.min(park.h - 26, ny + sep.dy));

            sp.state = 'hopping';
            sp.hopT = 0;
            sp.hopDur = 0.17 + Math.random() * 0.08;
            sp.hopStartX = sp.x;
            sp.hopStartY = sp.y;
            sp.hopEndX = nx;
            sp.hopEndY = ny;
            sp.hopPeakZ = 12 + Math.random() * 10;
          }
        } else {
          // No crumbs right now -> playful idle park behavior!
          const roll = Math.random();
          // 1. Occasionally flutter up to a free bench/birdbath perch!
          if (roll < 0.12) {
            const free = this.perchSlots.filter((s) => !s.taken);
            if (free.length > 0) {
              const slot = free[Math.floor(Math.random() * free.length)];
              slot.taken = true;
              sp.perchSlot = slot;
              sp.state = 'startled_hop';
              sp.hopT = 0;
              sp.hopDur = 0.48 + Math.random() * 0.2;
              sp.hopStartX = sp.x;
              sp.hopStartY = sp.y;
              sp.hopEndX = slot.x;
              sp.hopEndY = slot.y;
              sp.hopPeakZ = 65 + Math.random() * 35;
              sp.facing = slot.x >= sp.x ? 1 : -1;
              continue;
            }
          }
          // 2. If near birdbath, occasionally hop in for a cute splash bath!
          const dBath = Math.hypot(sp.x - L.bath.x, sp.y - L.bath.y);
          if (roll < 0.22 && dBath < L.bath.rx * 1.9) {
            sp.x = L.bath.x + (Math.random() - 0.5) * L.bath.rx * 0.7;
            sp.y = L.bath.y + (Math.random() - 0.5) * L.bath.ry * 0.5;
            sp.state = 'bathing';
            sp.bathTimer = 1.2 + Math.random() * 0.9;
            park.addWaterSplash(sp.x, sp.y, 0.75);
            if (audio) audio.playSplash(0.55);
            continue;
          }
          // 3. Cute exploratory little hop across the sunlit stones!
          if (roll < 0.65) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 22 + Math.random() * 38;
            let nx = sp.x + Math.cos(ang) * dist;
            let ny = sp.y + Math.sin(ang) * dist * 0.7;
            const sep = this._computeSeparation(sp, nx, ny);
            nx = Math.max(42, Math.min(park.w - 42, nx + sep.dx));
            ny = Math.max(park.h * 0.39, Math.min(park.h - 28, ny + sep.dy));
            sp.facing = nx >= sp.x ? 1 : -1;
            sp.state = 'hopping';
            sp.hopT = 0;
            sp.hopDur = 0.20 + Math.random() * 0.08;
            sp.hopStartX = sp.x;
            sp.hopStartY = sp.y;
            sp.hopEndX = nx;
            sp.hopEndY = ny;
            sp.hopPeakZ = 11 + Math.random() * 8;
          } else {
            // Snappy curious head turn & chirp
            sp.facing = Math.random() < 0.5 ? 1 : -1;
            sp.headTilt = (Math.random() - 0.5) * 0.3;
            if (Math.random() < 0.16) {
              sp.chirpOpen = 0.24;
              if (audio && Math.random() < (this.flockArrived ? 0.12 : 0.65)) {
                audio.playChirp('single', 0.45);
              }
            }
            sp.waitTimer = 0.45 + Math.random() * 1.1;
          }
        }
      }
    }

    _computeSeparation(self, tx, ty) {
      let dx = 0;
      let dy = 0;
      const minD = 30;
      for (let i = 0; i < this.sparrows.length; i++) {
        const other = this.sparrows[i];
        if (other === self || other.state === 'gliding_in') continue;
        const ox = tx - other.x;
        const oy = ty - other.y;
        const d2 = ox * ox + oy * oy;
        if (d2 > 0.1 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const push = (minD - d) * 0.48;
          dx += (ox / d) * push;
          dy += (oy / d) * push;
        }
      }
      return { dx, dy };
    }

    draw(ctx, time) {
      // 1. Draw bread crumbs on stone courtyard & bench
      this._drawCrumbs(ctx);

      // 2. Depth-sort all sparrows by ground Y so closer birds cleanly overlap farther birds!
      const sorted = this.sparrows.slice().sort((a, b) => a.y - b.y);
      for (let i = 0; i < sorted.length; i++) {
        const sp = sorted[i];
        if (sp.state === 'gliding_in' && sp.flightT < 0) continue;
        this._drawJapaneseSparrow(ctx, sp, time);
      }

      // 3. Floating sunlit down-feathers
      this._drawFeathers(ctx);
    }

    _drawCrumbs(ctx) {
      for (let i = 0; i < this.crumbs.length; i++) {
        const c = this.crumbs[i];
        const sz = c.size * (c.bitesLeft === 1 ? 0.7 : 1.0);
        // Tiny warm ground contact shadow
        ctx.fillStyle = 'rgba(54, 40, 24, 0.25)';
        ctx.beginPath();
        ctx.ellipse(c.x + 1.5, c.y + 2, sz * 1.05, sz * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();

        // Real irregular crusty toasted bread crumb!
        ctx.save();
        ctx.translate(c.x, c.y - c.z);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.tone > 0.35 ? '#eed6a4' : '#d59e56';
        ctx.beginPath();
        ctx.moveTo(-sz, -sz * 0.3);
        ctx.lineTo(-sz * 0.2, -sz * 0.9);
        ctx.lineTo(sz * 0.95, -sz * 0.4);
        ctx.lineTo(sz * 0.75, sz * 0.7);
        ctx.lineTo(-sz * 0.55, sz * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 250, 232, 0.55)';
        ctx.fillRect(-sz * 0.4, -sz * 0.45, sz * 0.6, sz * 0.35);
        ctx.restore();
      }
    }

    _drawFeathers(ctx) {
      for (const f of this.feathers) {
        const a = Math.min(1, f.life);
        ctx.save();
        ctx.translate(f.x, f.y - f.z);
        ctx.rotate(f.rot);
        ctx.globalAlpha = a * 0.88;
        ctx.fillStyle = '#e7d7bf';
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.5, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9e7c58';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(6, 0);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Authentic articulated Japanese Tree Sparrow (Passer montanus / スズメ)!
    _drawJapaneseSparrow(ctx, sp, time) {
      const s = sp.scale;
      const isAirborne = sp.state === 'gliding_in' || sp.state === 'startled_hop';
      const isPecking = sp.state === 'pecking';
      const isBathing = sp.state === 'bathing';
      const puff = sp.puffAmt;

      // Ground contact shadow (shrinks & softens realistically as sparrow hops higher!)
      const shadowScale = Math.max(0.35, 1 - sp.z / 210);
      ctx.save();
      ctx.fillStyle = `rgba(46, 36, 24, ${(0.28 * shadowScale).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(sp.x + 2, sp.y + 3, 15 * s * shadowScale, 6.2 * s * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(sp.x, sp.y - sp.z);
      ctx.scale(sp.facing * s, s);

      // Subtle playful bathing flutter shake
      if (isBathing) {
        ctx.translate(Math.sin(time * 42 + sp.id) * 2.2, 4);
      }

      // Body tilt: pitches down sharply when pecking, tilts slightly forward when airborne
      const peckDip = isPecking ? Math.abs(Math.sin(sp.peckTimer * 26)) * 0.58 : 0;
      const bodyPitch = peckDip + (isAirborne ? 0.16 : 0);

      // 1. Slender pinkish-tan sparrow legs & forked toes (hidden when sitting deep in water)
      if (!isBathing) {
        const legTuck = isAirborne ? 5 : 0;
        ctx.strokeStyle = '#a47864';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        // Back leg
        ctx.beginPath();
        ctx.moveTo(-2, -9);
        ctx.lineTo(-4, -1 - legTuck);
        ctx.lineTo(1, 0 - legTuck);
        ctx.stroke();
        // Front leg
        ctx.beginPath();
        ctx.moveTo(2, -9);
        ctx.lineTo(1, 0 - legTuck);
        ctx.lineTo(7, 1 - legTuck);
        ctx.moveTo(1, 0 - legTuck);
        ctx.lineTo(-3, 1 - legTuck);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(0, -14);
      ctx.rotate(bodyPitch);

      // 2. Snappy short dark-brown tail feathers (flicks up on landing/chirp!)
      const tailAng = -0.34 - sp.tailFlick * 0.32 + Math.sin(time * 3 + sp.id) * 0.03;
      ctx.save();
      ctx.translate(-12, 1);
      ctx.rotate(tailAng);
      ctx.fillStyle = '#5c412d';
      ctx.beginPath();
      ctx.moveTo(2, -2.5);
      ctx.lineTo(-14, -4.2);
      ctx.lineTo(-15, 0.5);
      ctx.lineTo(-12, 3.2);
      ctx.lineTo(2, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 3. Back wing when flying / fluttering!
      if (isAirborne || isBathing) {
        const flap = Math.sin(sp.wingPhase);
        ctx.save();
        ctx.translate(2, -4);
        ctx.rotate(-0.45 + flap * 0.72);
        ctx.fillStyle = '#734b30';
        ctx.beginPath();
        ctx.ellipse(-6, -10, 16, 6.2, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Plump round sparrow torso (swells adorably round when puffed = ふくらすずめ!)
      const rx = 14.5 + puff * 3.8;
      const ry = 11.2 + puff * 4.2;
      const bellyGrad = ctx.createRadialGradient(4, 3, 2, 0, 1, rx * 1.15);
      bellyGrad.addColorStop(0, '#f7efe0');
      bellyGrad.addColorStop(0.58, '#e3d5be');
      bellyGrad.addColorStop(1, '#baa68b');
      ctx.fillStyle = bellyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, -0.14, 0, Math.PI * 2);
      ctx.fill();

      // Warm brown mottled mantle over the upper back
      ctx.fillStyle = '#8b5e3c';
      ctx.beginPath();
      ctx.ellipse(-3, -4.5, rx * 0.82, ry * 0.56, -0.22, Math.PI * 0.92, Math.PI * 2.08);
      ctx.fill();

      // 5. Layered folded wing with authentic sparrow chestnut streaks & cream wingbar (or flapping wing!)
      if (isAirborne || isBathing) {
        const flap = Math.sin(sp.wingPhase + 0.35);
        ctx.save();
        ctx.translate(-1, -2);
        ctx.rotate(0.25 - flap * 0.85);
        const wGrad = ctx.createLinearGradient(-14, -8, 6, 8);
        wGrad.addColorStop(0, '#4f3320');
        wGrad.addColorStop(0.55, '#8c5d3a');
        wGrad.addColorStop(1, '#c69e74');
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.ellipse(-8, -8, 17.5, 7.2, -0.42, 0, Math.PI * 2);
        ctx.fill();
        // Pale wingbar stripe across flight feathers
        ctx.strokeStyle = 'rgba(244, 232, 210, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-14, -9);
        ctx.lineTo(-1, -4);
        ctx.stroke();
        ctx.restore();
      } else {
        // Folded speckled wing resting neatly on flank
        const wingGrad = ctx.createLinearGradient(-12, -6, 6, 6);
        wingGrad.addColorStop(0, '#6e472b');
        wingGrad.addColorStop(0.5, '#9b6c46');
        wingGrad.addColorStop(1, '#583822');
        ctx.fillStyle = wingGrad;
        ctx.beginPath();
        ctx.ellipse(-3.5, -1, 11.8, 6.2, -0.18, 0, Math.PI * 2);
        ctx.fill();

        // Crisp pale-cream sparrow wingbar + dark feather streaks
        ctx.strokeStyle = 'rgba(248, 238, 218, 0.82)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-7, -4.5);
        ctx.lineTo(4.5, -1.8);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(54, 32, 18, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-11, -1.5);
        ctx.lineTo(-2, 0.5);
        ctx.moveTo(-9, 1.5);
        ctx.lineTo(1, 2.5);
        ctx.stroke();
      }

      // 6. Articulated Head with signature Japanese Tree Sparrow markings!
      ctx.save();
      ctx.translate(9.5 - puff * 1.4, -7.8 + puff * 1.6);
      ctx.rotate(sp.headTilt + (sp.chirpOpen > 0 ? -0.18 : 0));

      // Crisp white cheek base
      ctx.fillStyle = '#fbf7ee';
      ctx.beginPath();
      ctx.arc(0, 0, 8.6 + puff * 1.0, 0, Math.PI * 2);
      ctx.fill();

      // Rich warm CHESTNUT-MAHOGANY crown cap (signature of Japanese Passer montanus!)
      const capGrad = ctx.createLinearGradient(-6, -9, 6, 0);
      capGrad.addColorStop(0, '#8e4d2d');
      capGrad.addColorStop(1, '#613019');
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.arc(0, -1, 8.7 + puff * 0.9, Math.PI * 1.04, Math.PI * 2.02);
      ctx.quadraticCurveTo(3, -3.5, -8.4, -0.8);
      ctx.closePath();
      ctx.fill();

      // Signature small black chin bib
      ctx.fillStyle = '#2b221e';
      ctx.beginPath();
      ctx.ellipse(5.8, 4.4, 3.2, 2.2, 0.25, 0, Math.PI * 2);
      ctx.fill();

      // ICONIC JAPANESE SPARROW BLACK CHEEK SPOT (ほっぺの黒点)!
      ctx.fillStyle = '#251d19';
      ctx.beginPath();
      ctx.ellipse(0.6, 2.1, 2.35, 1.85, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Glossy dark eye with sunlit sky catchlight (or happy curved squint when puffed!)
      if (sp.blinking > 0 || puff > 0.45) {
        ctx.strokeStyle = '#221a16';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(3.8, -1.6, 2.1, Math.PI * 1.15, Math.PI * 1.9);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1b1512';
        ctx.beginPath();
        ctx.arc(3.8, -1.6, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(4.4, -2.3, 0.78, 0, Math.PI * 2);
        ctx.fill();
      }

      // Conical dark sparrow beak (opens cheerfully when chirping!)
      const open = sp.chirpOpen > 0 ? 0.28 : 0;
      ctx.fillStyle = '#362d28';
      // Upper mandible
      ctx.save();
      ctx.translate(7.5, -0.4);
      ctx.rotate(-open);
      ctx.beginPath();
      ctx.moveTo(0, -2.1);
      ctx.lineTo(6.6, 0.2);
      ctx.lineTo(0, 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Lower mandible
      ctx.save();
      ctx.translate(7.5, 0.5);
      ctx.rotate(open * 1.2);
      ctx.beginPath();
      ctx.moveTo(0, -0.6);
      ctx.lineTo(5.6, 0.2);
      ctx.lineTo(0, 1.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore(); // end head
      ctx.restore(); // end body
      ctx.restore(); // end sparrow
    }
  }

  window.G07V3Flock = SparrowFlock;
})();
