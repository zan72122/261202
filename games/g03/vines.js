window.GardenGame = window.GardenGame || {};

(function (G) {
  'use strict';

  // Authentic Japanese morning glory (Asagao) daylight colorways
  const FLOWER_PALETTES = [
    // Deep Ruri Indigo
    { outer: '#2743b5', mid: '#4768de', rim: '#7c9bff', throat: '#fffef5', star: '#dfe9ff', budTip: '#3c56b8' },
    // Luminous Sky Blue (Sora-iro)
    { outer: '#297dd2', mid: '#56a8f5', rim: '#9dd4ff', throat: '#fffff7', star: '#e8f5ff', budTip: '#478fd4' },
    // Warm Rose-Magenta (Beni / Momo)
    { outer: '#c63571', mid: '#e8649b', rim: '#ffa1c8', throat: '#fffaf5', star: '#ffe8f2', budTip: '#c7487d' },
    // Wisteria Violet (Fuji-murasaki)
    { outer: '#6b3fb6', mid: '#9366dc', rim: '#c5a5ff', throat: '#fffdf7', star: '#efe6ff', budTip: '#764db8' },
    // Crisp White with Indigo Star (Shibori)
    { outer: '#edf2ff', mid: '#ffffff', rim: '#ffffff', throat: '#fff8d4', star: '#4668d4', budTip: '#89a0db' },
  ];

  function easeOutBack(t) {
    const c1 = 1.45;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  /**
   * Pre-renders crisp high-res offscreen sprites for leaves & morning glory flowers
   * so rendering 120+ lush flowers + 200 veined leaves runs effortlessly at 60fps on iPad & desktop!
   */
  function buildBotanicalSprites() {
    const leafSprites = [];
    const leafHues = [-10, -3, 4, 11];
    const ls = 64; // sprite canvas size
    for (let h = 0; h < leafHues.length; h++) {
      const c = document.createElement('canvas');
      c.width = ls * 2;
      c.height = ls * 2;
      const g = c.getContext('2d');
      g.translate(ls * 0.42, ls);

      const size = ls * 1.15;
      const hueShift = leafHues[h];

      // Petiole (short stalk)
      g.beginPath();
      g.moveTo(-size * 0.24, 0);
      g.lineTo(size * 0.06, 0);
      g.strokeStyle = '#528c38';
      g.lineWidth = 4.5;
      g.lineCap = 'round';
      g.stroke();

      // Cordate heart-shaped morning glory leaf
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-size * 0.28, -size * 0.72, size * 0.55, -size * 0.96, size * 1.15, 0);
      g.bezierCurveTo(size * 0.55, size * 0.96, -size * 0.28, size * 0.72, 0, 0);
      g.closePath();

      const grad = g.createLinearGradient(0, -size * 0.65, size * 1.1, size * 0.55);
      grad.addColorStop(0, `hsl(${105 + hueShift}, 46%, 35%)`);
      grad.addColorStop(0.55, `hsl(${98 + hueShift}, 48%, 44%)`);
      grad.addColorStop(1, `hsl(${92 + hueShift}, 53%, 53%)`);
      g.fillStyle = grad;
      g.fill();

      g.strokeStyle = 'rgba(38, 68, 25, 0.36)';
      g.lineWidth = 2.0;
      g.stroke();

      // Realistic botanical veins
      g.beginPath();
      g.moveTo(size * 0.04, 0);
      g.lineTo(size * 0.97, 0);
      g.moveTo(size * 0.26, 0);
      g.lineTo(size * 0.55, -size * 0.36);
      g.moveTo(size * 0.26, 0);
      g.lineTo(size * 0.55, size * 0.36);
      g.moveTo(size * 0.52, 0);
      g.lineTo(size * 0.78, -size * 0.23);
      g.moveTo(size * 0.52, 0);
      g.lineTo(size * 0.78, size * 0.23);
      g.strokeStyle = 'rgba(198, 236, 150, 0.44)';
      g.lineWidth = 2.2;
      g.stroke();

      leafSprites.push(c);
    }

    // Morning glory velvety fluted trumpet sprites (one per colorway)
    const flowerSprites = [];
    const fs = 144;
    const r = 56;
    for (let p = 0; p < FLOWER_PALETTES.length; p++) {
      const pal = FLOWER_PALETTES[p];
      const c = document.createElement('canvas');
      c.width = fs;
      c.height = fs;
      const g = c.getContext('2d');
      g.translate(fs * 0.5, fs * 0.5);

      // Soft warm shadow beneath trumpet
      g.save();
      g.translate(3, 5);
      g.beginPath();
      g.arc(0, 0, r * 0.98, 0, Math.PI * 2);
      g.fillStyle = 'rgba(32, 46, 26, 0.2)';
      g.fill();
      g.restore();

      // 5-fold scalloped velvety trumpet silhouette
      g.beginPath();
      const lobes = 5;
      const steps = 64;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const flute = 1 + 0.085 * Math.cos(a * lobes);
        const px = Math.cos(a) * r * flute;
        const py = Math.sin(a) * r * flute;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();

      const grad = g.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.06);
      grad.addColorStop(0, pal.throat);
      grad.addColorStop(0.24, pal.throat);
      grad.addColorStop(0.52, pal.mid);
      grad.addColorStop(0.87, pal.outer);
      grad.addColorStop(1, pal.rim);
      g.fillStyle = grad;
      g.fill();

      // Subtle velvety petal crease shading between the 5 star folds
      for (let k = 0; k < 5; k++) {
        const a = ((k + 0.5) / 5) * Math.PI * 2;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
        g.strokeStyle = 'rgba(20, 16, 48, 0.09)';
        g.lineWidth = 2.2;
        g.stroke();
      }

      // Iconic 5-pointed pale star crease (朝顔の星模様)
      g.save();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a - 0.16) * r * 0.34, Math.sin(a - 0.16) * r * 0.34);
        g.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
        g.lineTo(Math.cos(a + 0.16) * r * 0.34, Math.sin(a + 0.16) * r * 0.34);
        g.closePath();
        g.fillStyle = pal.star;
        g.globalAlpha = 0.62;
        g.fill();
      }
      g.restore();

      // Translucent sunlit petal rim
      g.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      g.lineWidth = 2.2;
      g.stroke();

      // Warm golden-cream throat glow & delicate stamen center
      const throatGrad = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.28);
      throatGrad.addColorStop(0, '#ffefa0');
      throatGrad.addColorStop(0.62, '#fffef2');
      throatGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = throatGrad;
      g.beginPath();
      g.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = '#f2dd8a';
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2 + 0.3;
        g.beginPath();
        g.arc(Math.cos(a) * r * 0.08, Math.sin(a) * r * 0.08, 2.2, 0, Math.PI * 2);
        g.fill();
      }

      flowerSprites.push(c);
    }

    return { leafSprites, flowerSprites };
  }

  class VineSystem {
    constructor() {
      this.sprites = null;
      this.branches = [];
      this.flowers = [];
      this.leaves = [];
      this.tendrils = [];
      this.bloomTriggered = false;
      this.bloomTime = 0;
      this.bloomComplete = false;
      this.totalBloomed = 0;
      this.growthBoost = 0;
      this.visitedTargets = new Set();
      this.climbedObjects = new Set();
    }

    _ensureSprites() {
      if (!this.sprites) {
        this.sprites = buildBotanicalSprites();
      }
    }

    reset(pot, W, H, scale) {
      this._ensureSprites();
      this.branches = [];
      this.flowers = [];
      this.leaves = [];
      this.tendrils = [];
      this.bloomTriggered = false;
      this.bloomTime = 0;
      this.bloomComplete = false;
      this.totalBloomed = 0;
      this.growthBoost = 0;
      this.visitedTargets.clear();
      this.climbedObjects.clear();

      const root = pot.localToWorld(0, -86);

      // 6 vigorous initial runner shoots fanning outward from the terracotta pot
      const initialAngles = [
        -Math.PI * 0.84, // left toward broom & ladder
        -Math.PI * 0.68, // up-left up broom handle & fence
        -Math.PI * 0.54, // straight up toward cedar fence
        -Math.PI * 0.41, // up-right toward yellow boot & upper fence
        -Math.PI * 0.26, // right toward watering can & bicycle
        -Math.PI * 0.13, // low-right across bicycle & wooden chair
      ];

      initialAngles.forEach((ang, idx) => {
        const rx = root.x + (idx - 2.5) * 9 * scale;
        const ry = root.y + Math.abs(idx - 2.5) * 1.4 * scale;
        const br = this._createBranch(rx, ry, ang, 0, scale, idx === 2);
        for (let s = 0; s < 2; s++) {
          this._extendBranch(br, 15 * scale, scale, null, null, idx);
        }
        this.branches.push(br);
      });
    }

    _createBranch(x, y, angle, depth, scale, skySeeker = false, parentObjId = null, localX = 0, localY = 0) {
      return {
        nodes: [{
          x,
          y,
          objId: parentObjId,
          lx: localX,
          ly: localY,
          distFromRoot: depth * 80,
          thickness: Math.max(1.8, (4.2 - depth * 0.65) * scale),
        }],
        angle,
        depth,
        skySeeker,
        tipPhase: Math.random() * Math.PI * 2,
        growAccum: 0,
        maxNodes: depth === 0 ? 40 : depth === 1 ? 24 : 15,
        lockedObjId: parentObjId,
        lockedPathIdx: -1,
        lockedPointIdx: -1,
        done: false,
        stepLen: (15.5 + Math.random() * 3.5) * scale,
      };
    }

    addGrowthBurst(x, y, strength = 1.0) {
      this.growthBoost = Math.min(2.6, this.growthBoost + 0.85 * strength);
      for (let i = 0; i < this.branches.length; i++) {
        const b = this.branches[i];
        const tip = b.nodes[b.nodes.length - 1];
        if (Math.hypot(tip.x - x, tip.y - y) < 280) {
          b.growAccum += 0.5 * strength;
        }
      }
      for (let i = 0; i < this.leaves.length; i++) {
        const lf = this.leaves[i];
        if (Math.hypot(lf.wx - x, lf.wy - y) < 120) {
          lf.wiggle = Math.min(1.4, lf.wiggle + 0.9);
        }
      }
    }

    tapFlowerAt(x, y, scale, particles, audio) {
      let hit = null;
      let bestDist = 44 * scale;
      for (let i = this.flowers.length - 1; i >= 0; i--) {
        const fl = this.flowers[i];
        const d = Math.hypot(fl.wx - x, fl.wy - y);
        if (d < bestDist) {
          bestDist = d;
          hit = fl;
        }
      }
      if (hit) {
        hit.bounce = 1.0;
        if (hit.openProgress > 0.25) {
          particles.spawnDewBurst(hit.wx, hit.wy, scale, 7, hit.palette.rim);
          audio.playBloomPop(1.0);
        } else {
          particles.spawnDewBurst(hit.wx, hit.wy, scale, 3, 'rgba(210, 240, 200, 0.85)');
          audio.playWaterDrop(1.25, 0.1);
        }
        return true;
      }
      return false;
    }

    /**
     * THE ONE BIG CHANGE: Mass Synchronized Morning Glory Bloom Wave!
     */
    triggerBloomWave(scale, objects, audio) {
      if (this.bloomTriggered) return;
      this.bloomTriggered = true;
      this.bloomTime = 0;

      // Ensure lush flower coverage across EVERY climbed object and fence vine
      this._topUpBudsForSpectacle(scale);

      let maxDist = 1;
      for (let i = 0; i < this.flowers.length; i++) {
        if (this.flowers[i].distFromRoot > maxDist) {
          maxDist = this.flowers[i].distFromRoot;
        }
      }

      for (let i = 0; i < this.flowers.length; i++) {
        const fl = this.flowers[i];
        const normDist = fl.distFromRoot / maxDist;
        fl.bloomDelay = normDist * 3.9 + Math.random() * 0.35;
        fl.bloomDuration = 0.62 + Math.random() * 0.22;
      }

      if (audio) audio.playBloomWaveStart();
    }

    _topUpBudsForSpectacle(scale) {
      const existingNodes = new Set();
      for (let i = 0; i < this.flowers.length; i++) {
        existingNodes.add(`${this.flowers[i].branchIdx}:${this.flowers[i].nodeIdx}`);
      }

      for (let bi = 0; bi < this.branches.length; bi++) {
        const br = this.branches[bi];
        for (let ni = 2; ni < br.nodes.length; ni++) {
          const key = `${bi}:${ni}`;
          const node = br.nodes[ni];
          const chance = node.objId ? 0.78 : 0.48;
          if (!existingNodes.has(key) && Math.random() < chance && this.flowers.length < 135) {
            this._spawnBudOnNode(bi, ni, node, scale, true);
            existingNodes.add(key);
          }
        }
      }
    }

    _spawnBudOnNode(branchIdx, nodeIdx, node, scale, extraBig = false) {
      const paletteIdx = Math.floor(Math.random() * FLOWER_PALETTES.length);
      const palette = FLOWER_PALETTES[paletteIdx];
      const angle = (Math.random() - 0.5) * Math.PI * 1.4 - Math.PI * 0.5;
      const offsetDist = (9 + Math.random() * 14) * scale;
      this.flowers.push({
        branchIdx,
        nodeIdx,
        offX: Math.cos(angle) * offsetDist,
        offY: Math.sin(angle) * offsetDist,
        wx: node.x,
        wy: node.y,
        distFromRoot: node.distFromRoot,
        paletteIdx,
        palette,
        // Lush, varied velvety trumpet sizes so leaves & climbed objects peek through gracefully
        maxRadius: (extraBig ? 18 + Math.random() * 12 : 17 + Math.random() * 11) * scale,
        rot: Math.random() * Math.PI * 2,
        tiltX: (Math.random() - 0.5) * 0.36,
        tiltY: (Math.random() - 0.5) * 0.24,
        phase: Math.random() * Math.PI * 2,
        budGrowth: extraBig ? 0.88 : 0.08,
        openProgress: 0,
        bloomDelay: 999,
        bloomDuration: 0.65,
        poppedAudio: false,
        bounce: 0,
      });
    }

    _spawnLeafOnNode(branchIdx, nodeIdx, node, side, scale) {
      if (this.leaves.length >= 210) return;
      this.leaves.push({
        branchIdx,
        nodeIdx,
        side,
        angleOff: side * (0.68 + Math.random() * 0.52),
        size: (12.5 + Math.random() * 9.5) * scale,
        growth: 0.08,
        wx: node.x,
        wy: node.y,
        phase: Math.random() * Math.PI * 2,
        wiggle: 0,
        spriteIdx: Math.floor(Math.random() * 4),
      });
    }

    _spawnTendrilOnNode(branchIdx, nodeIdx, side, scale) {
      if (this.tendrils.length >= 80) return;
      this.tendrils.push({
        branchIdx,
        nodeIdx,
        side,
        len: (16 + Math.random() * 13) * scale,
        turns: 2.2 + Math.random() * 1.3,
        growth: 0.05,
        phase: Math.random() * Math.PI * 2,
      });
    }

    update(dt, time, W, H, scale, objects, bloomCharge, particles, audio, realDt = dt) {
      const objMap = {};
      for (let i = 0; i < objects.length; i++) {
        objMap[objects[i].id] = objects[i];
      }

      // 1. Sync object-bound vine nodes smoothly as child drags items around
      for (let bi = 0; bi < this.branches.length; bi++) {
        const br = this.branches[bi];
        for (let ni = 0; ni < br.nodes.length; ni++) {
          const n = br.nodes[ni];
          if (n.objId && objMap[n.objId]) {
            const wp = objMap[n.objId].localToWorld(n.lx, n.ly);
            n.x += (wp.x - n.x) * Math.min(1, dt * 22);
            n.y += (wp.y - n.y) * Math.min(1, dt * 22);
          }
        }
        for (let ni = 1; ni < br.nodes.length - 1; ni++) {
          const n = br.nodes[ni];
          if (!n.objId) {
            const prev = br.nodes[ni - 1];
            const next = br.nodes[ni + 1];
            const dist = Math.hypot(next.x - prev.x, next.y - prev.y);
            if (dist > 44 * scale) {
              n.x += ((prev.x + next.x) * 0.5 - n.x) * Math.min(1, dt * 6);
              n.y += ((prev.y + next.y) * 0.5 - n.y) * Math.min(1, dt * 6);
            }
          }
        }
      }

      // 2. Grow vines steadily (smooth natural timelapse + water burst, resilient to frame throttling!)
      const growDt = Math.min(0.4, realDt);
      this.growthBoost = Math.max(0, this.growthBoost - growDt * 0.85);
      const baseRate = this.bloomTriggered ? 0.9 : 1.55;
      const rate = baseRate + this.growthBoost * 1.9;

      const allClimbPoints = [];
      for (let i = 0; i < objects.length; i++) {
        if (objects[i].kind === 'pot') continue;
        const pts = objects[i].getWorldClimbPoints();
        for (let j = 0; j < pts.length; j++) allClimbPoints.push(pts[j]);
      }

      const fenceTopY = H * 0.24;

      for (let bi = 0; bi < this.branches.length; bi++) {
        const br = this.branches[bi];
        if (br.done) continue;
        if (br.nodes.length >= br.maxNodes) {
          br.done = true;
          continue;
        }

        br.tipPhase += growDt * 3.6;
        br.growAccum += growDt * rate;

        let steps = 0;
        while (br.growAccum >= 1.0 && !br.done && br.nodes.length < br.maxNodes && steps < 4) {
          br.growAccum -= 1.0;
          this._growStep(br, bi, W, H, fenceTopY, scale, allClimbPoints, objMap, audio);
          steps++;
        }
      }

      // 3. Update leaves & tendrils
      for (let i = 0; i < this.leaves.length; i++) {
        const lf = this.leaves[i];
        lf.growth = Math.min(1, lf.growth + dt * 1.45);
        if (lf.wiggle > 0.005) lf.wiggle *= Math.exp(-dt * 4.5);
        else lf.wiggle = 0;

        const br = this.branches[lf.branchIdx];
        if (br && br.nodes[lf.nodeIdx]) {
          lf.wx = br.nodes[lf.nodeIdx].x;
          lf.wy = br.nodes[lf.nodeIdx].y;
        }
      }

      for (let i = 0; i < this.tendrils.length; i++) {
        this.tendrils[i].growth = Math.min(1, this.tendrils[i].growth + dt * 1.7);
      }

      // 4. Update buds & Mass Bloom Wave using real elapsed delta so wave timing never stalls!
      if (this.bloomTriggered) {
        this.bloomTime += Math.min(0.5, realDt);
      }

      let openCount = 0;
      for (let i = 0; i < this.flowers.length; i++) {
        const fl = this.flowers[i];
        const br = this.branches[fl.branchIdx];
        if (br && br.nodes[fl.nodeIdx]) {
          const n = br.nodes[fl.nodeIdx];
          fl.wx = n.x + fl.offX;
          fl.wy = n.y + fl.offY;
        }

        const targetBud = 0.5 + bloomCharge * 0.5;
        fl.budGrowth = Math.min(targetBud, fl.budGrowth + dt * 0.45);

        if (fl.bounce > 0.005) fl.bounce *= Math.exp(-dt * 5.2);
        else fl.bounce = 0;

        if (this.bloomTriggered) {
          if (this.bloomTime >= fl.bloomDelay) {
            if (!fl.poppedAudio) {
              fl.poppedAudio = true;
              if (particles) {
                particles.spawnDewBurst(fl.wx, fl.wy, scale, 4, fl.palette.rim);
              }
              if (audio) {
                audio.playBloomPop(0.95);
              }
            }
            const t = Math.min(1, (this.bloomTime - fl.bloomDelay) / fl.bloomDuration);
            fl.openProgress = t;
          }
        }
        if (fl.openProgress > 0.85) openCount++;
      }

      this.totalBloomed = openCount;
      if (this.bloomTriggered && this.bloomTime > 4.6 && openCount >= Math.floor(this.flowers.length * 0.8)) {
        this.bloomComplete = true;
      }
    }

    _growStep(br, branchIdx, W, H, fenceTopY, scale, allClimbPoints, objMap, audio) {
      const tip = br.nodes[br.nodes.length - 1];
      let targetPt = null;
      let nextObjId = null;
      let nextLx = 0;
      let nextLy = 0;

      if (br.lockedObjId && objMap[br.lockedObjId]) {
        const obj = objMap[br.lockedObjId];
        const path = obj.climbPaths[br.lockedPathIdx];
        if (path && br.lockedPointIdx >= 0 && br.lockedPointIdx < path.length) {
          const wp = obj.localToWorld(path[br.lockedPointIdx].x, path[br.lockedPointIdx].y);
          const dist = Math.hypot(wp.x - tip.x, wp.y - tip.y);
          if (dist < 24 * scale) {
            const key = `${br.lockedObjId}:${br.lockedPathIdx}:${br.lockedPointIdx}`;
            this.visitedTargets.add(key);
            nextObjId = br.lockedObjId;
            nextLx = path[br.lockedPointIdx].x;
            nextLy = path[br.lockedPointIdx].y;
            br.lockedPointIdx++;
            if (br.lockedPointIdx >= path.length) {
              br.lockedObjId = null;
              br.lockedPathIdx = -1;
              br.lockedPointIdx = -1;
            }
          } else {
            targetPt = wp;
            if (dist < 46 * scale) {
              nextObjId = br.lockedObjId;
              const invS = 1 / obj.scale;
              nextLx = (tip.x + (wp.x - tip.x) * 0.45 - obj.x) * invS;
              nextLy = (tip.y + (wp.y - tip.y) * 0.45 - (obj.y - obj.lift * 26 * obj.scale)) * invS;
            }
          }
        } else {
          br.lockedObjId = null;
        }
      }

      // Non-sky-seeker branches eagerly seek everyday backyard objects!
      if (!targetPt && !br.skySeeker) {
        let best = null;
        let bestScore = Infinity;
        const senseRadius = 265 * scale;

        for (let i = 0; i < allClimbPoints.length; i++) {
          const pt = allClimbPoints[i];
          const key = `${pt.objectId}:${pt.pathIdx}:${pt.pointIdx}`;
          if (this.visitedTargets.has(key)) continue;
          const d = Math.hypot(pt.x - tip.x, pt.y - tip.y);
          if (d < senseRadius) {
            const unclimbedBonus = this.climbedObjects.has(pt.objectId) ? 1.0 : 0.55;
            const score = d * unclimbedBonus;
            if (score < bestScore) {
              bestScore = score;
              best = pt;
            }
          }
        }

        if (best) {
          targetPt = best;
          if (Math.hypot(best.x - tip.x, best.y - tip.y) < 54 * scale) {
            const wasNewObj = !this.climbedObjects.has(best.objectId);
            this.climbedObjects.add(best.objectId);
            br.lockedObjId = best.objectId;
            br.lockedPathIdx = best.pathIdx;
            br.lockedPointIdx = best.pointIdx;
            nextObjId = best.objectId;
            nextLx = best.localX;
            nextLy = best.localY;
            this._spawnTendrilOnNode(branchIdx, br.nodes.length - 1, Math.random() < 0.5 ? -1 : 1, scale);
            if (wasNewObj && audio) {
              audio.playTendrilLatch();
            }
          }
        }
      }

      let desiredAngle = br.angle;
      if (targetPt) {
        desiredAngle = Math.atan2(targetPt.y - tip.y, targetPt.x - tip.x);
      } else {
        // Climb upward onto the sunlit cedar fence, then drape left/right along the upper planks!
        const upBias = tip.y < fenceTopY + 55 * scale
          ? (tip.x < W * 0.52 ? -0.08 : Math.PI + 0.08)
          : -Math.PI * 0.5;
        const diffUp = Math.atan2(Math.sin(upBias - br.angle), Math.cos(upBias - br.angle));
        desiredAngle = br.angle + diffUp * 0.22 + Math.sin(br.tipPhase * 1.4) * 0.32;
      }

      if (tip.x < 46 * scale) desiredAngle = -Math.PI * 0.25;
      if (tip.x > W - 46 * scale) desiredAngle = -Math.PI * 0.75;
      if (tip.y < fenceTopY) desiredAngle = tip.x < W * 0.5 ? 0.1 : Math.PI - 0.1;
      if (tip.y > H * 0.87) desiredAngle = -Math.PI * 0.5;

      const diff = Math.atan2(Math.sin(desiredAngle - br.angle), Math.cos(desiredAngle - br.angle));
      br.angle += diff * 0.42;

      const step = br.stepLen;
      const nx = tip.x + Math.cos(br.angle) * step;
      const ny = tip.y + Math.sin(br.angle) * step;

      this._extendBranch(br, step, scale, nextObjId, { x: nx, y: ny, lx: nextLx, ly: nextLy }, branchIdx);

      const ni = br.nodes.length - 1;
      if (
        this.branches.length < 18 &&
        br.depth < 2 &&
        ni > 3 &&
        ni % 6 === 0 &&
        Math.random() < 0.75
      ) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const forkAngle = br.angle + side * (0.52 + Math.random() * 0.42);
        // Occasionally send a fork upward onto the sunlit wooden fence!
        const makeSkySeeker = br.depth === 0 && this.branches.length % 5 === 0;
        const child = this._createBranch(
          nx,
          ny,
          makeSkySeeker ? -Math.PI * 0.5 + (Math.random() - 0.5) * 0.4 : forkAngle,
          br.depth + 1,
          scale,
          makeSkySeeker,
          nextObjId,
          nextLx,
          nextLy
        );
        child.nodes[0].distFromRoot = br.nodes[ni].distFromRoot;
        this.branches.push(child);
      }
    }

    _extendBranch(br, step, scale, objId, posOverride, branchIdx) {
      const tip = br.nodes[br.nodes.length - 1];
      const nx = posOverride ? posOverride.x : tip.x + Math.cos(br.angle) * step;
      const ny = posOverride ? posOverride.y : tip.y + Math.sin(br.angle) * step;
      const dist = tip.distFromRoot + step;

      const node = {
        x: nx,
        y: ny,
        objId: objId || null,
        lx: posOverride ? posOverride.lx : 0,
        ly: posOverride ? posOverride.ly : 0,
        distFromRoot: dist,
        thickness: Math.max(1.6, tip.thickness * 0.985),
      };
      br.nodes.push(node);
      const ni = br.nodes.length - 1;

      // Well-spaced alternating heart-shaped leaves so the real everyday items shine through!
      if (ni >= 1 && ni % 2 === 1) {
        const side = (ni % 4 === 1) ? 1 : -1;
        this._spawnLeafOnNode(branchIdx, ni, node, side, scale);
      }

      // Curly helical tendrils
      if (ni >= 2 && ni % 4 === 0 && Math.random() < 0.72) {
        this._spawnTendrilOnNode(branchIdx, ni, Math.random() < 0.5 ? 1 : -1, scale);
      }

      // Understated tight spiral buds (stay closed until Mass Synchronized Bloom!)
      if (ni >= 2 && ni % 3 === 0 && this.flowers.length < 110) {
        this._spawnBudOnNode(branchIdx, ni, node, scale, false);
        if (this.bloomTriggered) {
          const newest = this.flowers[this.flowers.length - 1];
          newest.bloomDelay = this.bloomTime + 0.35;
          newest.bloomDuration = 0.65;
        }
      }
    }

    draw(ctx, time, scale, bloomCharge) {
      this._ensureSprites();

      // 1. Climbing green vine stems
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let bi = 0; bi < this.branches.length; bi++) {
        const br = this.branches[bi];
        const nodes = br.nodes;
        if (nodes.length < 2) continue;

        ctx.beginPath();
        ctx.moveTo(nodes[0].x, nodes[0].y);
        for (let i = 1; i < nodes.length - 1; i++) {
          const mx = (nodes[i].x + nodes[i + 1].x) * 0.5;
          const my = (nodes[i].y + nodes[i + 1].y) * 0.5;
          ctx.quadraticCurveTo(nodes[i].x, nodes[i].y, mx, my);
        }
        const last = nodes[nodes.length - 1];
        ctx.lineTo(last.x, last.y);

        ctx.strokeStyle = '#488231';
        ctx.lineWidth = nodes[0].thickness;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(178, 226, 120, 0.45)';
        ctx.lineWidth = Math.max(1, nodes[0].thickness * 0.34);
        ctx.stroke();

        // Living searching circumnutation tip!
        if (!br.done && nodes.length >= 2) {
          const prev = nodes[nodes.length - 2];
          const baseAng = Math.atan2(last.y - prev.y, last.x - prev.x);
          const swirl = Math.sin(time * 3.5 + br.tipPhase) * 0.55;
          const tipLen = 15 * scale;
          const tx = last.x + Math.cos(baseAng + swirl) * tipLen;
          const ty = last.y + Math.sin(baseAng + swirl) * tipLen;
          ctx.beginPath();
          ctx.moveTo(last.x, last.y);
          ctx.quadraticCurveTo(
            last.x + Math.cos(baseAng - swirl * 0.5) * tipLen * 0.55,
            last.y + Math.sin(baseAng - swirl * 0.5) * tipLen * 0.55,
            tx,
            ty
          );
          ctx.strokeStyle = '#7bb84c';
          ctx.lineWidth = 2.0 * scale;
          ctx.stroke();
        }
      }
      ctx.restore();

      // 2. Curly helical tendrils (巻きひげ)
      ctx.save();
      ctx.strokeStyle = '#6ba640';
      ctx.lineWidth = 1.45 * scale;
      ctx.lineCap = 'round';
      for (let i = 0; i < this.tendrils.length; i++) {
        const td = this.tendrils[i];
        const br = this.branches[td.branchIdx];
        if (!br || !br.nodes[td.nodeIdx]) continue;
        const n = br.nodes[td.nodeIdx];
        const prev = br.nodes[Math.max(0, td.nodeIdx - 1)];
        const stemAng = Math.atan2(n.y - prev.y, n.x - prev.x);
        const dirAng = stemAng + td.side * 1.1 + Math.sin(time * 1.8 + td.phase) * 0.08;

        ctx.save();
        ctx.translate(n.x, n.y);
        ctx.rotate(dirAng);
        ctx.beginPath();
        const steps = 12;
        const maxT = td.growth;
        for (let s = 0; s <= steps; s++) {
          const f = (s / steps) * maxT;
          const px = f * td.len;
          const py = Math.sin(f * Math.PI * 2 * td.turns) * (3.1 * scale * f);
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // 3. Cached veined heart-shaped leaves (blazing fast drawImage!)
      const leafSprites = this.sprites.leafSprites;
      for (let i = 0; i < this.leaves.length; i++) {
        const lf = this.leaves[i];
        const br = this.branches[lf.branchIdx];
        if (!br || !br.nodes[lf.nodeIdx]) continue;
        const n = br.nodes[lf.nodeIdx];
        const prev = br.nodes[Math.max(0, lf.nodeIdx - 1)];
        const stemAng = Math.atan2(n.y - prev.y, n.x - prev.x);
        const sway = Math.sin(time * 2.1 + lf.phase) * 0.09 + Math.sin(time * 19 + lf.phase) * lf.wiggle * 0.18;
        const angle = stemAng + lf.angleOff + sway;
        const drawSz = lf.size * lf.growth * 2.15;

        ctx.save();
        ctx.translate(n.x, n.y);
        ctx.rotate(angle);
        ctx.drawImage(leafSprites[lf.spriteIdx], -drawSz * 0.21, -drawSz * 0.5, drawSz, drawSz);
        ctx.restore();
      }

      // 4. Tight green pre-bloom buds -> Vivid sunlit morning glory trumpets!
      const flowerSprites = this.sprites.flowerSprites;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < this.flowers.length; i++) {
          const fl = this.flowers[i];
          const isOpen = fl.openProgress > 0.01;
          if ((pass === 0 && isOpen) || (pass === 1 && !isOpen)) continue;

          const breeze = Math.sin(time * 2.2 + fl.phase) * 0.065;
          const bounceScale = 1 + Math.sin(fl.bounce * Math.PI * 3) * fl.bounce * 0.18;

          if (!isOpen) {
            const tremble = bloomCharge > 0.82 ? Math.sin(time * 26 + fl.phase) * (bloomCharge - 0.82) * 0.52 : 0;
            drawSpiralBud(ctx, fl, scale, bloomCharge, breeze + tremble, bounceScale);
          } else {
            const p = easeOutBack(Math.min(1, fl.openProgress));
            const twist = (1 - Math.min(1, fl.openProgress)) * 0.9;
            const r = fl.maxRadius * Math.max(0.06, p) * bounceScale;
            const sprite = flowerSprites[fl.paletteIdx];
            const drawDiam = (r / 56) * 144;

            ctx.save();
            ctx.translate(fl.wx, fl.wy);
            ctx.rotate(fl.rot + swayOr(breeze) + twist);
            ctx.scale(1 - Math.abs(fl.tiltX) * 0.24, 1 - Math.abs(fl.tiltY) * 0.2);
            ctx.drawImage(sprite, -drawDiam * 0.5, -drawDiam * 0.5, drawDiam, drawDiam);
            ctx.restore();
          }
        }
      }
    }
  }

  function swayOr(v) {
    return v;
  }

  function drawSpiralBud(ctx, fl, scale, bloomCharge, sway, bounceScale) {
    // Understated natural green-and-tinted pointed bud BEFORE bloom so the
    // Before vs After contrast is unmistakably dramatic at a glance!
    const s = fl.budGrowth * bounceScale;
    const len = (8.5 + bloomCharge * 5.8) * scale * s;
    const wid = (3.0 + bloomCharge * 2.0) * scale * s;

    ctx.save();
    ctx.translate(fl.wx, fl.wy);
    ctx.rotate(fl.rot * 0.35 - Math.PI * 0.5 + sway);

    // Green calyx base
    ctx.beginPath();
    ctx.moveTo(-len * 0.35, 0);
    ctx.lineTo(len * 0.3, -wid * 0.95);
    ctx.lineTo(len * 0.2, 0);
    ctx.lineTo(len * 0.3, wid * 0.95);
    ctx.closePath();
    ctx.fillStyle = '#4e8a35';
    ctx.fill();

    // Tightly furled green-to-subtle-pigment spiral tip
    ctx.beginPath();
    ctx.moveTo(len * 0.12, -wid * 0.62);
    ctx.quadraticCurveTo(len * 0.68, -wid * 0.72, len * 1.15, 0);
    ctx.quadraticCurveTo(len * 0.68, wid * 0.72, len * 0.12, wid * 0.62);
    ctx.closePath();
    ctx.fillStyle = bloomCharge > 0.68 ? fl.palette.budTip : '#7fb358';
    ctx.fill();

    // Pale spiral fold highlight
    ctx.beginPath();
    ctx.moveTo(len * 0.22, -wid * 0.28);
    ctx.quadraticCurveTo(len * 0.6, wid * 0.18, len * 1.0, 0);
    ctx.strokeStyle = 'rgba(235, 248, 222, 0.55)';
    ctx.lineWidth = Math.max(0.75, 0.95 * scale);
    ctx.stroke();

    ctx.restore();
  }

  G.VineSystem = VineSystem;
})(window.GardenGame);
