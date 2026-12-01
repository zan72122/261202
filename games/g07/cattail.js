(function () {
  'use strict';

  class CattailBouquet {
    constructor() {
      this.stalks = [];
      this.leaves = [];
      this.tension = 0; // 0..1 global pre-burst tension
      this.burstTriggered = false;
      this.burstComplete = false;
      this.burstElapsed = 0;
      this.nextSpontaneousCrack = 0.22;
      this._initStalks();
    }

    _initStalks() {
      // 3 real cattails of varied natural heights & leans in the glass milk bottle
      this.stalks = [
        {
          id: 0,
          baseOffsetX: 0,
          restAngle: -0.04,
          heightRatio: 0.43, // tall central hero cattail
          headLenRatio: 0.37,
          headRadius: 15.5,
          angle: -0.04,
          angVel: 0,
          localCrack: 0.10, // starts with one tiny intriguing white silky wisp peeking out!
          burstDelay: 0.0,
          burstState: 'intact', // 'intact' | 'bursting' | 'bare'
          burstProg: 0, // 0..1 unzip progress
          emitCarry: 0,
          shiver: 0,
          fissures: this._makeFissures(11)
        },
        {
          id: 1,
          baseOffsetX: -9,
          restAngle: -0.23,
          heightRatio: 0.375,
          headLenRatio: 0.35,
          headRadius: 14.2,
          angle: -0.23,
          angVel: 0,
          localCrack: 0.02,
          burstDelay: 1.25,
          burstState: 'intact',
          burstProg: 0,
          emitCarry: 0,
          shiver: 0,
          fissures: this._makeFissures(9)
        },
        {
          id: 2,
          baseOffsetX: 10,
          restAngle: 0.21,
          heightRatio: 0.34,
          headLenRatio: 0.34,
          headRadius: 14.8,
          angle: 0.21,
          angVel: 0,
          localCrack: 0.03,
          burstDelay: 0.62,
          burstState: 'intact',
          burstProg: 0,
          emitCarry: 0,
          shiver: 0,
          fissures: this._makeFissures(10)
        }
      ];

      // 3 graceful arching natural green reed leaves inside the glass bottle
      this.leaves = [
        { baseOffsetX: -7, angle: -0.52, curve: -0.45, lenRatio: 0.33, width: 9 },
        { baseOffsetX: 6, angle: 0.48, curve: 0.42, lenRatio: 0.30, width: 8.5 },
        { baseOffsetX: -2, angle: -0.34, curve: -0.22, lenRatio: 0.24, width: 7 }
      ];
    }

    _makeFissures(seed) {
      // Deterministic organic cracks along the brown velvet cylinder
      const list = [];
      let s = seed * 9973;
      const rand = () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
      for (let i = 0; i < 6; i++) {
        list.push({
          t: 0.14 + (i / 5.5) * 0.72 + (rand() - 0.5) * 0.06, // vertical position along head
          xOff: (rand() - 0.5) * 0.85,
          len: 0.10 + rand() * 0.14,
          threshold: i === 0 ? 0.05 : 0.15 + (i / 6) * 0.72,
          wispSeed: rand() * Math.PI * 2
        });
      }
      return list;
    }

    reset() {
      this.tension = 0;
      this.burstTriggered = false;
      this.burstComplete = false;
      this.burstElapsed = 0;
      this.nextSpontaneousCrack = 0.22;
      this._initStalks();
    }

    // Computes world-space geometry of a cattail stalk & its velvety brown head
    getStalkGeometry(stalk, room) {
      const bt = room.layout.bottle;
      const h = room.h;
      const scale = Math.min(room.w / 1180, room.h / 820);
      const anchorX = bt.x + stalk.baseOffsetX * scale;
      const anchorY = bt.topY + 4;
      const stemBottomX = bt.x - stalk.baseOffsetX * 1.1 * scale;
      const stemBottomY = bt.bottomY - 7;

      const totalLen = h * stalk.heightRatio;
      const headLen = totalLen * stalk.headLenRatio;
      const headRadius = stalk.headRadius * Math.max(0.75, Math.min(1.22, scale));

      const sinA = Math.sin(stalk.angle);
      const cosA = Math.cos(stalk.angle);

      const tipX = anchorX + sinA * totalLen;
      const tipY = anchorY - cosA * totalLen;

      const headTopDist = totalLen - 22 * scale;
      const headBotDist = headTopDist - headLen;

      const headTopX = anchorX + sinA * headTopDist;
      const headTopY = anchorY - cosA * headTopDist;
      const headBotX = anchorX + sinA * headBotDist;
      const headBotY = anchorY - cosA * headBotDist;
      const headMidX = (headTopX + headBotX) * 0.5;
      const headMidY = (headTopY + headBotY) * 0.5;

      return {
        anchorX,
        anchorY,
        stemBottomX,
        stemBottomY,
        tipX,
        tipY,
        headTopX,
        headTopY,
        headBotX,
        headBotY,
        headMidX,
        headMidY,
        headLen,
        headRadius,
        angle: stalk.angle,
        scale
      };
    }

    // Hit-test pointer against any cattail head (generous touch radius for a 5-year-old!)
    hitTestHead(x, y, room, padding = 30) {
      let best = null;
      let bestDist = Infinity;
      for (const s of this.stalks) {
        const g = this.getStalkGeometry(s, room);
        // Distance from point to segment (headBot -> headTop)
        const vx = g.headTopX - g.headBotX;
        const vy = g.headTopY - g.headBotY;
        const lenSq = vx * vx + vy * vy || 1;
        const t = Math.max(0, Math.min(1, ((x - g.headBotX) * vx + (y - g.headBotY) * vy) / lenSq));
        const px = g.headBotX + t * vx;
        const py = g.headBotY + t * vy;
        const d = Math.hypot(x - px, y - py);
        if (d < g.headRadius + padding && d < bestDist) {
          bestDist = d;
          best = { stalk: s, geom: g, hitX: px, hitY: py, t };
        }
      }
      return best;
    }

    // Player taps or rubs a cattail
    interact(hit, pushVx, pushVy, isDrag, elapsedSec, audio, fluffSystem, room) {
      const s = hit.stalk;
      // Elastic spring push on the reed stalk
      const pushDir = pushVx !== 0 ? Math.sign(pushVx) : (hit.hitX > hit.geom.headMidX ? -1 : 1);
      s.angVel += pushDir * (isDrag ? 1.4 : 2.6) + pushVx * 0.025;
      s.shiver = 1.0;

      // Subtle bottle wobble
      room.bottleShakeVel += pushDir * 3.5;

      if (s.burstState === 'intact') {
        const delta = isDrag ? 0.055 : 0.095;
        s.localCrack = Math.min(1, s.localCrack + delta * 1.15);

        // Allow gradual, dramatic build-up: cap tension slightly in first 6s so the BEFORE state is clearly felt
        const maxEarlyTension = elapsedSec < 6 ? 0.72 : 1.0;
        this.tension = Math.min(maxEarlyTension, this.tension + delta);

        // Puff out silky fluffs right where the finger touched!
        const puffCount = isDrag ? 9 : 16;
        fluffSystem.spawnBurst(
          hit.hitX,
          hit.hitY,
          puffCount,
          (isDrag ? pushVx * 1.2 : 0) + (Math.random() - 0.5) * 90,
          -55 - Math.random() * 65,
          false
        );

        audio.playVelvetPoof(isDrag ? 0.55 : 0.85);
        if (this.tension > 0.45 && Math.random() < 0.65) {
          audio.playCrack(0.5 + this.tension * 0.5);
        }

        if (this.tension >= 0.999 && !this.burstTriggered) {
          this.triggerBigBurst(audio, room);
        }
      } else {
        // Already bare or bursting: shaking the bare stalk sheds a few lingering wisps
        fluffSystem.spawnBurst(hit.hitX, hit.hitY, 4, pushVx * 0.8, -30, false);
        audio.playVelvetPoof(0.3);
      }
    }

    // Gentle wind from elsewhere in the room also sways the stalks and nudges tension
    nudgeFromRoomWind(strength, elapsedSec, audio, room) {
      if (this.burstTriggered) return;
      const maxEarlyTension = elapsedSec < 6 ? 0.72 : 1.0;
      this.tension = Math.min(maxEarlyTension, this.tension + strength);
      if (this.tension >= 0.999) {
        this.triggerBigBurst(audio, room);
      }
    }

    // THE ONE BIG CHANGE — triggers the cascading cattail fluff explosion!
    triggerBigBurst(audio, room) {
      if (this.burstTriggered) return;
      this.burstTriggered = true;
      this.burstElapsed = 0;
      this.tension = 1;
      // Wake up the sleeping tabby cat in delight!
      room.cat.targetAwake = 1;
    }

    update(dt, time, elapsedSec, windAtFn, audio, fluffSystem, room) {
      // Passive sun-drying insurance timer:
      // Even with ZERO user interaction, reaches 1.0 in ~40 seconds (well under the 60s requirement!)
      if (!this.burstTriggered) {
        const passiveRate = 1 / 40.0;
        this.tension = Math.min(1, this.tension + passiveRate * dt);

        // Occasional spontaneous warm-sun crackles + tiny fluff wisps as drying progresses
        if (this.tension >= this.nextSpontaneousCrack && this.tension < 0.98) {
          const targetStalk = this.stalks[Math.floor(Math.random() * this.stalks.length)];
          targetStalk.localCrack = Math.min(1, Math.max(targetStalk.localCrack, this.tension));
          targetStalk.shiver = 0.85;
          targetStalk.angVel += (Math.random() - 0.5) * 1.4;
          const g = this.getStalkGeometry(targetStalk, room);
          fluffSystem.spawnBurst(g.headMidX, g.headMidY, 7, (Math.random() - 0.5) * 65, -45, false);
          audio.playCrack(0.45 + this.tension * 0.45);
          this.nextSpontaneousCrack += 0.17;
        }

        // Single stray inviting wisp drifting occasionally at the very start so the child's eye goes right to it
        if (Math.random() < dt * (0.38 + this.tension * 1.4)) {
          const s0 = this.stalks[0];
          const g0 = this.getStalkGeometry(s0, room);
          fluffSystem.spawnBurst(g0.headMidX - 4, g0.headMidY - 8, 1, 18, -22, false);
        }

        if (this.tension >= 0.999) {
          this.triggerBigBurst(audio, room);
        }
      } else {
        this.burstElapsed += dt;
      }

      let allBare = true;

      for (let i = 0; i < this.stalks.length; i++) {
        const s = this.stalks[i];
        const g = this.getStalkGeometry(s, room);

        // Sync local cracks smoothly with global sun tension
        if (s.burstState === 'intact') {
          s.localCrack = Math.max(s.localCrack, this.tension * 0.88);
        }

        // Wind & ambient breeze acting on stalk
        const wind = windAtFn(g.headMidX, g.headMidY);
        const breeze = Math.sin(time * 1.35 + i * 1.7) * 0.018 + Math.sin(time * 2.8 + i) * 0.008;
        const targetAngle = s.restAngle + breeze + Math.max(-0.28, Math.min(0.28, wind.vx * 0.0018));

        // Spring-damper reed physics
        const stiffness = 28;
        const damping = 3.8;
        s.angVel += (targetAngle - s.angle) * stiffness * dt;
        s.angVel *= Math.exp(-damping * dt);
        s.angle += s.angVel * dt;
        s.shiver *= Math.exp(-6 * dt);

        // Pre-burst anticipation quiver right before popping
        if (!this.burstTriggered && this.tension > 0.82) {
          s.shiver = Math.max(s.shiver, (this.tension - 0.82) * 3.5);
        }

        // Staggered BIG BURST decompression cascade!
        if (this.burstTriggered && s.burstState === 'intact' && this.burstElapsed >= s.burstDelay) {
          s.burstState = 'bursting';
          s.burstProg = 0;
          s.angVel += (i === 1 ? -4.2 : i === 2 ? 4.2 : -2.6);
          room.bottleShakeVel += (i % 2 === 0 ? 1 : -1) * 9;
          audio.playBigBurst(i);
        }

        if (s.burstState === 'bursting') {
          allBare = false;
          const prevProg = s.burstProg;
          // Fast initial decompression that blossoms over ~2.2 seconds per cattail
          s.burstProg = Math.min(1, s.burstProg + dt * 0.46);
          s.shiver = 0.9 * (1 - s.burstProg);

          // Spawn massive fountain of expanding silky fluff + billowy clusters along the unzipping front!
          const unzipT = 1 - s.burstProg; // unzips from top (1) down to bottom (0)
          const emitX = g.headBotX + (g.headTopX - g.headBotX) * unzipT;
          const emitY = g.headBotY + (g.headTopY - g.headBotY) * unzipT;

          // ~235 fluffs per stalk => ~700+ luminous fluffs flooding the entire room!
          const deltaProg = s.burstProg - prevProg;
          s.emitCarry += deltaProg * 235;
          const toSpawn = Math.floor(s.emitCarry);
          s.emitCarry -= toSpawn;

          if (toSpawn > 0) {
            // Fountain sprays upward & outward across the whole width of the kids' room
            const spreadBias = i === 1 ? -110 : i === 2 ? 120 : 15;
            fluffSystem.spawnFountain(emitX, emitY, toSpawn, spreadBias);
          }

          if (s.burstProg >= 1) {
            s.burstState = 'bare';
          }
        } else if (s.burstState === 'intact') {
          allBare = false;
        }
      }

      if (this.burstTriggered && allBare) {
        this.burstComplete = true;
      }
    }

    draw(ctx, room, time) {
      const bt = room.layout.bottle;
      const scale = Math.min(room.w / 1180, room.h / 820);

      ctx.save();

      // 1. Draw arching green reed leaves first (behind the stalks)
      for (let i = 0; i < this.leaves.length; i++) {
        const lf = this.leaves[i];
        const sway = Math.sin(time * 1.1 + i * 2.1) * 0.035;
        const ax = bt.x + lf.baseOffsetX * scale;
        const ay = bt.topY + 4;
        const len = room.h * lf.lenRatio;
        const ang = lf.angle + sway;
        const midX = ax + Math.sin(ang) * len * 0.55;
        const midY = ay - Math.cos(ang) * len * 0.55;
        const tipX = ax + Math.sin(ang + lf.curve) * len;
        const tipY = ay - Math.cos(ang + lf.curve) * len;

        // Submerged lower blade inside glass bottle
        ctx.strokeStyle = 'rgba(84, 118, 66, 0.72)';
        ctx.lineWidth = lf.width * 0.65 * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bt.x - lf.baseOffsetX * 0.8 * scale, bt.bottomY - 8);
        ctx.lineTo(ax, ay);
        ctx.stroke();

        // Tapered natural reed blade
        const leafGrad = ctx.createLinearGradient(ax, ay, tipX, tipY);
        leafGrad.addColorStop(0, '#62854d');
        leafGrad.addColorStop(0.55, '#7c9f5f');
        leafGrad.addColorStop(1, '#9ab572');
        ctx.fillStyle = leafGrad;

        const nx = Math.cos(ang) * lf.width * 0.5 * scale;
        const ny = Math.sin(ang) * lf.width * 0.5 * scale;
        ctx.beginPath();
        ctx.moveTo(ax - nx, ay - ny);
        ctx.quadraticCurveTo(midX - nx * 0.75, midY - ny * 0.75, tipX, tipY);
        ctx.quadraticCurveTo(midX + nx * 0.75, midY + ny * 0.75, ax + nx, ay + ny);
        ctx.closePath();
        ctx.fill();
      }

      // 2. Draw the 3 cattail stalks (back ones first, hero center stalk on top)
      const order = [1, 2, 0];
      for (const idx of order) {
        const s = this.stalks[idx];
        const g = this.getStalkGeometry(s, room);
        this._drawSingleCattail(ctx, s, g, time);
      }

      ctx.restore();
    }

    _drawSingleCattail(ctx, s, g, time) {
      const shiverX = s.shiver > 0.02 ? Math.sin(time * 52 + s.id * 4) * s.shiver * 2.4 : 0;

      // Submerged stem inside the glass bottle
      ctx.save();
      ctx.strokeStyle = '#6c8d52';
      ctx.lineWidth = 6 * g.scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(g.stemBottomX, g.stemBottomY);
      ctx.lineTo(g.anchorX, g.anchorY);
      ctx.stroke();

      // Upper green reed stem up to the top spike tip
      const stemGrad = ctx.createLinearGradient(g.anchorX, g.anchorY, g.tipX, g.tipY);
      stemGrad.addColorStop(0, '#6b8c4e');
      stemGrad.addColorStop(0.7, '#89a362');
      stemGrad.addColorStop(1, '#b8a276');
      ctx.strokeStyle = stemGrad;
      ctx.lineWidth = 5.4 * g.scale;
      ctx.beginPath();
      ctx.moveTo(g.anchorX, g.anchorY);
      ctx.lineTo(g.tipX + shiverX, g.tipY);
      ctx.stroke();

      // Transform into local coordinates of the cattail head (origin = bottom of head, -Y = upward along head)
      ctx.translate(g.headBotX + shiverX, g.headBotY);
      ctx.rotate(g.angle);

      const hLen = g.headLen;
      const swell = s.burstState === 'intact' ? 1 + s.localCrack * 0.14 : 1.0;
      const r = g.headRadius * swell;

      // Thin dry straw-colored core spike (always inside, revealed cleanly after bursting!)
      ctx.strokeStyle = '#b99c6e';
      ctx.lineWidth = Math.max(3, r * 0.28);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.lineTo(0, -hLen - 18 * g.scale);
      ctx.stroke();

      // Remaining intact fraction (1 = fully covered in brown velvet, 0 = completely stripped bare!)
      const remain = s.burstState === 'intact' ? 1 : s.burstState === 'bursting' ? 1 - s.burstProg : 0;

      if (remain > 0.02) {
        const curLen = hLen * remain;

        // Warm backlit fuzzy velvet halo on the sunlit left rim
        ctx.save();
        ctx.shadowColor = 'rgba(255, 236, 186, 0.55)';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#5c341d';
        ctx.beginPath();
        ctx.roundRect(-r, -curLen, r * 2, curLen, Math.min(r, curLen * 0.45));
        ctx.fill();
        ctx.restore();

        // Cylindrical 3D velvety chestnut-brown body
        const bodyGrad = ctx.createLinearGradient(-r, 0, r, 0);
        bodyGrad.addColorStop(0, '#8d5834');   // sunlit warm rim
        bodyGrad.addColorStop(0.28, '#6e3d21'); // chestnut mid
        bodyGrad.addColorStop(0.72, '#4a2614'); // rich velvet dark umber
        bodyGrad.addColorStop(1, '#361a0c');    // deep shadow edge
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.roundRect(-r, -curLen, r * 2, curLen, Math.min(r, curLen * 0.48));
        ctx.fill();

        // Micro-velvet tactile fiber grain (subtle tiny fuzzy strokes)
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-r, -curLen, r * 2, curLen, Math.min(r, curLen * 0.48));
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 224, 184, 0.14)';
        ctx.lineWidth = 1.1;
        const rows = Math.floor(curLen / 5.5);
        for (let row = 0; row < rows; row++) {
          const ry = -row * 5.5 - 2;
          const xStart = -r + ((row * 7) % 5);
          ctx.beginPath();
          ctx.moveTo(xStart, ry);
          ctx.lineTo(xStart + r * 0.75, ry + 0.6);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(32, 14, 6, 0.24)';
        for (let row = 0; row < rows; row++) {
          const ry = -row * 5.5 - 4;
          ctx.beginPath();
          ctx.moveTo(0, ry);
          ctx.lineTo(r, ry - 0.5);
          ctx.stroke();
        }

        // Organic white silky fissures bulging out as tension / localCrack increases!
        for (const f of s.fissures) {
          const fy = -f.t * hLen;
          if (fy < -curLen + 4) continue; // already burst past this point
          const openAmt = Math.max(0, (s.localCrack - f.threshold) / (1 - f.threshold));
          if (openAmt <= 0.01) continue;

          const fx = f.xOff * r * 0.55;
          const fl = f.len * hLen * (0.4 + openAmt * 0.95);
          const fw = (1.6 + openAmt * r * 0.62);

          // Torn dark-brown velvet border lip
          ctx.fillStyle = '#2d1409';
          ctx.beginPath();
          ctx.ellipse(fx, fy, fw + 1.5, fl * 0.55 + 1.5, 0.12, 0, Math.PI * 2);
          ctx.fill();

          // Glowing compressed ivory-white wool bulging from inside!
          const woolGrad = ctx.createRadialGradient(fx - 1, fy - 1, 1, fx, fy, fw + 3);
          woolGrad.addColorStop(0, '#ffffff');
          woolGrad.addColorStop(0.7, '#faf2e1');
          woolGrad.addColorStop(1, '#dfd0b5');
          ctx.fillStyle = woolGrad;
          ctx.beginPath();
          ctx.ellipse(fx, fy, fw, fl * 0.52, 0.12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Peeking silky tufts outside the boundary on open cracks (extra tactile!)
        for (const f of s.fissures) {
          const fy = -f.t * hLen;
          if (fy < -curLen + 4) continue;
          const openAmt = Math.max(0, (s.localCrack - f.threshold) / (1 - f.threshold));
          if (openAmt <= 0.05) continue;
          const side = f.xOff < 0 ? -1 : 1;
          const wobble = Math.sin(time * 4.5 + f.wispSeed) * 2.2;
          const tuftR = 3.5 + openAmt * 9.5;
          ctx.fillStyle = 'rgba(255, 252, 242, 0.92)';
          ctx.beginPath();
          ctx.arc(side * (r * 0.85 + tuftR * 0.35), fy + wobble, tuftR, 0, Math.PI * 2);
          ctx.arc(side * (r * 0.65 + tuftR * 0.55), fy - tuftR * 0.4 + wobble, tuftR * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }

        // During active bursting, draw the huge expanding creamy fluff eruption collar right at the unzipping front!
        if (s.burstState === 'bursting') {
          const collarY = -curLen;
          const pulse = 1 + Math.sin(time * 28 + s.id) * 0.12;
          const puffR = r * (2.2 + Math.sin(s.burstProg * Math.PI) * 1.4) * pulse;
          const puffGrad = ctx.createRadialGradient(-4, collarY - 4, 2, 0, collarY, puffR);
          puffGrad.addColorStop(0, 'rgba(255, 254, 248, 0.98)');
          puffGrad.addColorStop(0.55, 'rgba(252, 245, 228, 0.88)');
          puffGrad.addColorStop(1, 'rgba(250, 240, 218, 0)');
          ctx.fillStyle = puffGrad;
          ctx.beginPath();
          ctx.arc(0, collarY, puffR, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Bare stripped central stalk after the explosion — just a few tiny clinging white wisps!
        ctx.fillStyle = 'rgba(255, 251, 242, 0.85)';
        for (let k = 0; k < 4; k++) {
          const wy = -hLen * (0.12 + k * 0.24);
          const wx = (k % 2 === 0 ? -1 : 1) * 3.5;
          const sway = Math.sin(time * 3 + k + s.id) * 1.5;
          ctx.beginPath();
          ctx.arc(wx + sway, wy, 3.8 + (k % 2) * 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  window.G07Cattail = CattailBouquet;
})();
