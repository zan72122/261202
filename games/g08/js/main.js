(function () {
  window.VerandaGame = window.VerandaGame || {};

  const {
    SoundEngine,
    BalconyScene,
    BalsamPlant,
    CurledPodValve,
    BalsamSeed,
    WateringCan
  } = window.VerandaGame;

  class VerandaApp {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.sound = new SoundEngine();
      this.scene = new BalconyScene();
      this.wateringCan = new WateringCan();

      this.W = window.innerWidth;
      this.H = window.innerHeight;
      this.dpr = Math.min(2, window.devicePixelRatio || 1);

      this.plants = [];
      this.seeds = [];
      this.valves = [];
      this.waterDrops = [];
      this.pollenBursts = [];

      // Active pointers for multi-touch drag/swipe popping & watering
      this.pointers = new Map();

      // Core timing & Big Change state
      this.time = 0;
      this.elapsed = 0;
      this.phase = 'before'; // 'before' | 'blooming' | 'bloomed'
      this.bigChangeStartTime = null;
      this.bigChangeCompleteTime = null;
      this.germinationEnergy = 0; // 0..100 triggers Big Change
      this.popCount = 0;
      this.playerInteractions = 0;
      this.autoPopTimer = 3.2;

      this._setupUI();
      this._setupInput();
      this._resize();
      window.addEventListener('resize', () => this._resize());

      this.resetGame();
      this._lastFrame = performance.now();
      requestAnimationFrame((t) => this._loop(t));
    }

    _setupUI() {
      const btnSound = document.getElementById('btn-sound');
      const btnReset = document.getElementById('btn-reset');
      const icoOn = btnSound.querySelector('.ico-sound-on');
      const icoOff = btnSound.querySelector('.ico-sound-off');

      btnSound.addEventListener('pointerdown', (e) => e.stopPropagation());
      btnSound.addEventListener('click', (e) => {
        e.stopPropagation();
        this.sound.unlock();
        const nextMuted = !this.sound.muted;
        this.sound.setMuted(nextMuted);
        icoOn.style.display = nextMuted ? 'none' : 'block';
        icoOff.style.display = nextMuted ? 'block' : 'none';
      });

      btnReset.addEventListener('pointerdown', (e) => e.stopPropagation());
      btnReset.addEventListener('click', (e) => {
        e.stopPropagation();
        this.sound.unlock();
        this.resetGame();
      });
    }

    _resize() {
      this.W = window.innerWidth;
      this.H = window.innerHeight;
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.canvas.width = Math.round(this.W * this.dpr);
      this.canvas.height = Math.round(this.H * this.dpr);
      this.canvas.style.width = this.W + 'px';
      this.canvas.style.height = this.H + 'px';
      this.scene.resize(this.W, this.H, this.dpr);
    }

    resetGame() {
      this.plants = [];
      this.seeds = [];
      this.valves = [];
      this.waterDrops = [];
      this.pollenBursts = [];
      this.wateringCan.reset();
      this.scene.clearWetness();

      this.elapsed = 0;
      this.phase = 'before';
      this.bigChangeStartTime = null;
      this.bigChangeCompleteTime = null;
      this.germinationEnergy = 0;
      this.popCount = 0;
      this.playerInteractions = 0;
      this.autoPopTimer = 3.0;

      // Single lush starter Impatiens balsamina (ホウセンカ) in the left terracotta pot!
      const sp = this.scene.layout.starterPot;
      const starter = new BalsamPlant({
        x: sp.x,
        y: sp.y,
        baseZ: sp.h,
        habitat: 'starter',
        isStarter: true,
        paletteIdx: 0,
        scale: 1.15,
        stemCount: 4,
        lean: 0.08
      });
      this.plants.push(starter);
      this._exposeState();
    }

    _setupInput() {
      const c = this.canvas;
      const toNorm = (e) => {
        const rect = c.getBoundingClientRect();
        return {
          x: (e.clientX - rect.left) / rect.width,
          y: (e.clientY - rect.top) / rect.height,
          px: e.clientX - rect.left,
          py: e.clientY - rect.top
        };
      };

      c.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        c.setPointerCapture(e.pointerId);
        this.sound.unlock();
        const pt = toNorm(e);
        this.playerInteractions++;

        // 1. Check watering can grab / tap
        if (!this.wateringCan.dragging && this.wateringCan.hitTest(pt.x, pt.y, this.W, this.H)) {
          this.wateringCan.dragging = true;
          this.wateringCan.pointerId = e.pointerId;
          this.pointers.set(e.pointerId, {
            type: 'can',
            startX: pt.x,
            startY: pt.y,
            moved: false
          });
          return;
        }

        this.pointers.set(e.pointerId, {
          type: 'touch',
          lastX: pt.x,
          lastY: pt.y
        });

        // 2. Try popping any nearby ripe seed pod (very generous 60px touch radius!)
        const popped = this._tryPopNear(pt.px, pt.py, 64);
        if (popped > 0) return;

        // 3. Otherwise delight with realistic balcony prop reactions!
        this._interactProps(pt.x, pt.y, pt.px, pt.py);
      });

      c.addEventListener('pointermove', (e) => {
        const info = this.pointers.get(e.pointerId);
        if (!info) return;
        const pt = toNorm(e);

        if (info.type === 'can' && this.wateringCan.pointerId === e.pointerId) {
          if (Math.hypot(pt.x - info.startX, pt.y - info.startY) > 0.025) {
            info.moved = true;
          }
          // Keep watering can smoothly positioned over the balcony
          this.wateringCan.x = Math.max(0.16, Math.min(0.94, pt.x + 0.04));
          this.wateringCan.y = Math.max(0.48, Math.min(0.92, pt.y + 0.05));
          return;
        }

        // Swiping finger across plants pops ripe pods effortlessly & sways stems!
        this._tryPopNear(pt.px, pt.py, 56);
        this._brushPlants(pt.x, pt.y, pt.x - info.lastX);
        this._flickSeedsNear(pt.x, pt.y, pt.x - info.lastX, pt.y - info.lastY);
        info.lastX = pt.x;
        info.lastY = pt.y;
      });

      const endPointer = (e) => {
        const info = this.pointers.get(e.pointerId);
        if (!info) return;
        if (info.type === 'can' && this.wateringCan.pointerId === e.pointerId) {
          this.wateringCan.dragging = false;
          this.wateringCan.pointerId = null;
          // If the child simply TAPPED the watering can without dragging, pour automatically!
          if (!info.moved) {
            this.wateringCan.triggerAutoPour();
          }
        }
        this.pointers.delete(e.pointerId);
      };

      c.addEventListener('pointerup', endPointer);
      c.addEventListener('pointercancel', endPointer);
    }

    _tryPopNear(px, py, radiusPx) {
      let count = 0;
      for (const pl of this.plants) {
        if (pl.growth < 0.94) continue;
        for (const pod of pl.pods) {
          if (pod.ripeness < 0.85) continue;
          const d = Math.hypot(px - pod.screenX, py - pod.screenY);
          if (d <= radiusPx) {
            this._popPod(pod, true);
            count++;
          }
        }
      }
      return count;
    }

    _popPod(pod, byPlayer) {
      pod.ripeness = 0;
      pod.regrowDelay = pod.plant.isStarter ? (1.8 + Math.random() * 1.4) : (3.5 + Math.random() * 2.5);
      pod.plant.nudge((Math.random() - 0.5) * 0.52);

      this.popCount++;
      this.sound.playPodSnap(byPlayer ? 1.0 : 0.72);

      // Visual crisp air-pop mist fleck (subtle & natural)
      this.pollenBursts.push({
        x: pod.screenX,
        y: pod.screenY,
        r: 4,
        maxR: 26,
        alpha: 0.65
      });

      // Spawn 5 curled elastic green pod shell valves
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + Math.random() * 0.5;
        this.valves.push(new CurledPodValve(
          pod.worldX,
          pod.worldY,
          pod.worldZ,
          Math.cos(a) * (0.08 + Math.random() * 0.14),
          Math.sin(a) * 0.04,
          0.16 + Math.random() * 0.18,
          a,
          (Math.random() > 0.5 ? 1 : -1) * (12 + Math.random() * 10)
        ));
      }

      // Launch 7-8 realistic seeds in a wide joyful balcony scatter!
      const seedCount = 7 + (Math.random() > 0.5 ? 1 : 0);
      const targets = this._pickNaturalTargets(seedCount, pod.worldX);
      for (let i = 0; i < seedCount; i++) {
        const tgt = targets[i];
        // Ballistic impulse roughly aimed toward target zone with real physics scatter!
        const flightTime = 0.62 + Math.random() * 0.34;
        const vx = (tgt.x - pod.worldX) / flightTime + (Math.random() - 0.5) * 0.1;
        const vy = (tgt.y - pod.worldY) / flightTime + (Math.random() - 0.5) * 0.06;
        const vz = (0.5 * 0.92 * flightTime * flightTime - pod.worldZ) / flightTime + 0.08 + Math.random() * 0.16;

        this.seeds.push(new BalsamSeed(
          pod.worldX,
          pod.worldY,
          Math.max(0.05, pod.worldZ),
          vx,
          vy,
          Math.max(0.18, vz)
        ));
      }

      // Keep seed array clean & performant
      if (this.seeds.length > 180) {
        const removeIdx = this.seeds.findIndex((s) => s.settled && !s.sprouted);
        if (removeIdx >= 0) this.seeds.splice(removeIdx, 1);
      }

      // Feed organic germination causality before the Big Change
      if (this.phase === 'before') {
        this.germinationEnergy = Math.min(100, this.germinationEnergy + (byPlayer ? 5.2 : 6.6));
      }
    }

    // Natural real-world scatter destinations across the balcony so every corner gets seeds!
    _pickNaturalTargets(count, originX) {
      const L = this.scene.layout;
      const pools = [
        () => ({ x: L.emptyPot1.x + (Math.random() - 0.5) * 0.05, y: L.emptyPot1.y }),
        () => ({ x: L.emptyPot2.x + (Math.random() - 0.5) * 0.04, y: L.emptyPot2.y }),
        () => ({ x: L.sandalL.x + (Math.random() - 0.5) * 0.03, y: L.sandalL.y }),
        () => ({ x: L.sandalR.x + (Math.random() - 0.5) * 0.03, y: L.sandalR.y }),
        () => ({ x: L.duckboard.x + Math.random() * L.duckboard.w, y: L.duckboard.y + Math.random() * L.duckboard.h }),
        () => ({ x: L.waterDish.x + (Math.random() - 0.5) * 0.05, y: L.waterDish.y }),
        () => ({ x: L.bucket.x - 0.02, y: L.bucket.y }),
        () => ({ x: 0.20 + Math.random() * 0.72, y: L.floorTop + 0.025 }), // gutter / railing
        () => {
          const cr = this.scene.cracks[Math.floor(Math.random() * this.scene.cracks.length)];
          const pt = cr[Math.floor(Math.random() * cr.length)];
          return { x: pt.x + (Math.random() - 0.5) * 0.04, y: pt.y + (Math.random() - 0.5) * 0.03 };
        },
        () => ({
          x: Math.max(0.16, Math.min(0.92, originX + (Math.random() - 0.22) * 0.72)),
          y: 0.50 + Math.random() * 0.42
        })
      ];

      const out = [];
      for (let i = 0; i < count; i++) {
        const pick = pools[(this.popCount * 3 + i) % pools.length];
        out.push(pick());
      }
      return out;
    }

    _brushPlants(nx, ny, dx) {
      let touched = false;
      for (const pl of this.plants) {
        if (pl.growth < 0.4) continue;
        const dist = Math.hypot(nx - pl.x, ny - (pl.y - pl.baseZ - 0.08));
        if (dist < 0.11) {
          pl.nudge(Math.max(-0.5, Math.min(0.5, dx * 18)));
          touched = true;
        }
      }
      if (touched && Math.random() < 0.25) {
        this.sound.playLeafRustle();
      }
    }

    _flickSeedsNear(nx, ny, dx, dy) {
      for (const sd of this.seeds) {
        if (!sd.settled || sd.sprouted) continue;
        if (Math.hypot(nx - sd.x, ny - sd.y) < 0.05) {
          sd.settled = false;
          sd.vx = dx * 8 + (Math.random() - 0.5) * 0.14;
          sd.vy = dy * 8 + (Math.random() - 0.5) * 0.08;
          sd.vz = 0.14 + Math.random() * 0.08;
          sd.bounces = 2;
        }
      }
    }

    _interactProps(nx, ny, px, py) {
      const L = this.scene.layout;

      // Tap sparrow on railing
      if (Math.hypot(nx - this.scene.sparrow.x, ny - (this.scene.sparrow.y - 0.02)) < 0.065) {
        this.scene.exciteSparrow(nx, this.sound);
        return;
      }

      // Tap clothespins on laundry rod
      if (Math.abs(ny - 0.115) < 0.05) {
        this.scene.clothespins.forEach((pin, idx) => {
          if (Math.abs(nx - pin.x) < 0.05) {
            this.scene.nudgeClothespin(idx, (Math.random() > 0.5 ? 1 : -1) * 2.4);
            this.sound.playSeedHit('wood', 0.55);
          }
        });
        return;
      }

      // Tap metal bucket -> crisp tinny clang!
      if (Math.hypot((nx - L.bucket.x) / 0.075, (ny - (L.bucket.y - 0.07)) / 0.11) < 1) {
        this.scene.nudgeBucket(0.42);
        this.sound.playSeedHit('metal', 0.95);
        return;
      }

      // Tap water dish -> ripples + splash!
      if (Math.hypot((nx - L.waterDish.x) / (L.waterDish.rx * 1.4), (ny - L.waterDish.y) / (L.waterDish.ry * 2.2)) < 1) {
        this.scene.addWaterRipple(nx, ny, 1.0);
        this.sound.playSeedHit('water', 0.9);
        return;
      }

      // Tap terracotta pots
      for (const pot of [L.starterPot, L.emptyPot1, L.emptyPot2]) {
        if (Math.hypot((nx - pot.x) / (pot.rx * 1.25), (ny - (pot.y - pot.h * 0.5)) / (pot.h * 0.7)) < 1) {
          this.sound.playSeedHit('terracotta', 0.85);
          if (pot === L.starterPot) {
            // Shaking the starter pot gently pops a ripe pod if available!
            const ripe = this.plants[0].pods.find((p) => p.ripeness >= 0.85);
            if (ripe) this._popPod(ripe, true);
            else this.plants[0].nudge(0.45);
          }
          return;
        }
      }

      // Tap any bloomed plant to rustle & bounce flowers
      for (const pl of this.plants) {
        if (pl.growth > 0.7 && Math.hypot(nx - pl.x, ny - (pl.y - pl.baseZ - 0.08)) < 0.085) {
          pl.nudge((Math.random() > 0.5 ? 1 : -1) * 0.48);
          this.sound.playLeafRustle();
          return;
        }
      }

      // Tap resting seeds to bounce them playfully
      let flicked = false;
      for (const sd of this.seeds) {
        if (sd.settled && !sd.sprouted && Math.hypot(nx - sd.x, ny - sd.y) < 0.06) {
          sd.settled = false;
          sd.vx = (Math.random() - 0.5) * 0.22;
          sd.vy = (Math.random() - 0.5) * 0.14;
          sd.vz = 0.16 + Math.random() * 0.1;
          sd.bounces = 2;
          flicked = true;
        }
      }
      if (flicked) {
        this.sound.playSeedHit('concrete', 0.65);
        return;
      }

      // Tap anywhere on concrete floor: playful gentle pebble/tap sound
      if (ny > L.floorTop) {
        this.sound.playSeedHit('concrete', 0.35);
      }
    }

    // THE ONE BIG CHANGE: Balcony-wide high-speed sprouting & full bloom of all scattered seeds!
    _triggerBigChange() {
      if (this.phase !== 'before') return;
      this.phase = 'blooming';
      this.bigChangeStartTime = this.elapsed;

      const L = this.scene.layout;
      const chosenSpots = [];

      // Prevent floor-level sprouts from clipping through solid vertical walls of pots, bucket, or standing water
      const isBlockedByProp = (x, y, habitat) => {
        if (habitat === 'pot1' || habitat === 'pot2' || habitat === 'sandalL' || habitat === 'sandalR') {
          return false;
        }
        // Solid front body of terracotta pots
        for (const pot of [L.starterPot, L.emptyPot1, L.emptyPot2]) {
          if (Math.abs(x - pot.x) < pot.rx * 1.12 && y >= pot.y - pot.h * 0.95 && y <= pot.y + 0.025) {
            return true;
          }
        }
        // Solid body of galvanized metal bucket
        const b = L.bucket;
        if (Math.abs(x - b.x) < b.rx * 1.25 && y >= b.y - b.h * 1.05 && y <= b.y + 0.03) {
          return true;
        }
        // Open water inside ceramic water dish
        const wd = L.waterDish;
        if (Math.hypot((x - wd.x) / (wd.rx * 1.1), (y - wd.y) / (wd.ry * 1.25)) < 1.0) {
          return true;
        }
        // Keep breathing room around sandals so sandal-blooms stand out hilariously!
        const dL = Math.hypot(x - L.sandalL.x, y - L.sandalL.y);
        const dR = Math.hypot(x - L.sandalR.x, y - L.sandalR.y);
        return dL < 0.055 || dR < 0.055;
      };

      const addSpot = (x, y, baseZ, habitat, scale) => {
        if (isBlockedByProp(x, y, habitat)) return false;
        const minDist = habitat === 'pot1' || habitat === 'pot2' || habitat === 'sandalL' || habitat === 'sandalR' ? 0.022 : 0.044;
        for (const s of chosenSpots) {
          if (Math.hypot(s.x - x, s.y - y) < minDist) return false;
        }
        chosenSpots.push({ x, y, baseZ, habitat, scale });
        return true;
      };

      // 1. First, sprout directly from the REAL seeds that actually landed around the balcony!
      const settledSeeds = this.seeds.filter((s) => s.settled && !s.sprouted);
      for (const sd of settledSeeds) {
        const sc = sd.habitat === 'gutter' ? 0.78 : (sd.habitat === 'sandalL' || sd.habitat === 'sandalR' ? 0.85 : 0.92 + Math.random() * 0.25);
        if (addSpot(sd.x, sd.y, sd.baseZ, sd.habitat, sc)) {
          sd.sprouted = true;
        }
      }

      // 2. Ensure iconic balcony spots (empty pots, cracks, slats, gutter, BOTH sandals!)
      // always show breathtaking before-vs-after transformation even if seeds bounced elsewhere!
      const guaranteedSpots = [
        // Empty Pot 1 overflowing with blooms!
        { x: L.emptyPot1.x - 0.015, y: L.emptyPot1.y, z: L.emptyPot1.h, h: 'pot1', s: 1.08 },
        { x: L.emptyPot1.x + 0.018, y: L.emptyPot1.y + 0.002, z: L.emptyPot1.h, h: 'pot1', s: 1.02 },
        // Empty Pot 2 overflowing!
        { x: L.emptyPot2.x - 0.01, y: L.emptyPot2.y, z: L.emptyPot2.h, h: 'pot2', s: 0.98 },
        { x: L.emptyPot2.x + 0.014, y: L.emptyPot2.y + 0.002, z: L.emptyPot2.h, h: 'pot2', s: 0.94 },
        // Kid's balcony sandals blooming straight out of the footbed!!
        { x: L.sandalL.x + 0.004, y: L.sandalL.y, z: 0.016, h: 'sandalL', s: 0.92 },
        { x: L.sandalR.x - 0.002, y: L.sandalR.y, z: 0.016, h: 'sandalR', s: 0.88 },
        // Wooden duckboard slat gaps
        { x: L.duckboard.x + 0.055, y: L.duckboard.y + 0.048, z: 0, h: 'slat', s: 0.88 },
        { x: L.duckboard.x + 0.145, y: L.duckboard.y + 0.075, z: 0, h: 'slat', s: 0.92 },
        { x: L.duckboard.x + 0.195, y: L.duckboard.y + 0.048, z: 0, h: 'slat', s: 0.85 },
        // Drainage gutter along the back
        { x: 0.30, y: L.floorTop + 0.032, z: 0, h: 'gutter', s: 0.84 },
        { x: 0.43, y: L.floorTop + 0.034, z: 0, h: 'gutter', s: 0.86 },
        { x: 0.62, y: L.floorTop + 0.032, z: 0, h: 'gutter', s: 0.84 },
        { x: 0.80, y: L.floorTop + 0.034, z: 0, h: 'gutter', s: 0.82 },
        // Concrete cracks across the entire floor!
        { x: 0.18, y: 0.82, z: 0, h: 'crack', s: 0.95 },
        { x: 0.28, y: 0.83, z: 0, h: 'crack', s: 0.98 },
        { x: 0.36, y: 0.79, z: 0, h: 'crack', s: 0.92 },
        { x: 0.33, y: 0.68, z: 0, h: 'crack', s: 0.92 },
        { x: 0.45, y: 0.67, z: 0, h: 'crack', s: 0.95 },
        { x: 0.59, y: 0.67, z: 0, h: 'crack', s: 0.96 },
        { x: 0.67, y: 0.71, z: 0, h: 'crack', s: 0.95 },
        { x: 0.78, y: 0.73, z: 0, h: 'crack', s: 0.92 },
        { x: 0.89, y: 0.74, z: 0, h: 'crack', s: 0.88 },
        { x: 0.24, y: 0.92, z: 0, h: 'crack', s: 1.02 },
        { x: 0.42, y: 0.93, z: 0, h: 'crack', s: 0.98 },
        { x: 0.56, y: 0.94, z: 0, h: 'crack', s: 0.96 }
      ];

      for (const g of guaranteedSpots) {
        addSpot(g.x, g.y, g.z, g.h, g.s);
      }

      // Cap total sprouted plants cleanly at 44 for gorgeous composition & rock-solid 60fps
      const finalSpots = chosenSpots.slice(0, 44);

      // Sort outward from the starter plant so the bloom sweeps organically across the balcony!
      const ox = L.starterPot.x;
      const oy = L.starterPot.y;
      finalSpots.sort((a, b) => Math.hypot(a.x - ox, a.y - oy) - Math.hypot(b.x - ox, b.y - oy));

      finalSpots.forEach((spot, idx) => {
        const waveRatio = idx / Math.max(1, finalSpots.length - 1);
        const plant = new BalsamPlant({
          x: spot.x,
          y: spot.y,
          baseZ: spot.baseZ,
          habitat: spot.habitat,
          isStarter: false,
          paletteIdx: (idx * 2 + Math.floor(Math.random() * 2)) % 5,
          scale: spot.scale,
          stemCount: (spot.habitat === 'pot1' || spot.habitat === 'pot2') ? 2 : (Math.random() > 0.45 ? 2 : 1),
          growDelay: waveRatio * 2.3 + Math.random() * 0.25,
          growSpeed: 0.44 + Math.random() * 0.14
        });
        this.plants.push(plant);
      });

      // Mark remaining nearby seeds as sprouted too so floor looks clean
      for (const sd of this.seeds) {
        if (sd.settled) sd.sprouted = true;
      }

      // Perched sparrow chirps excitedly watching the balcony burst into bloom!
      this.scene.exciteSparrow(0.5, this.sound);
    }

    _findHighlightPod() {
      // Gently highlight one ripe pod on the starter plant until the child has popped a few
      if (this.popCount >= 4 || this.phase !== 'before') return null;
      const starter = this.plants[0];
      if (!starter) return null;
      return starter.pods.find((p) => p.ripeness >= 0.85) || null;
    }

    _update(dt) {
      this.time += dt;
      this.elapsed += dt;

      this.scene.update(dt);
      this.wateringCan.update(dt, this.time, this.waterDrops, this.sound);

      // Pouring water accelerates germination energy before the Big Change!
      if (this.phase === 'before' && this.wateringCan.pouring) {
        this.germinationEnergy = Math.min(100, this.germinationEnergy + dt * 7.8);
      }

      // Update water droplets
      for (let i = this.waterDrops.length - 1; i >= 0; i--) {
        const wd = this.waterDrops[i];
        wd.update(dt, this.scene, this.seeds, this.plants);
        if (!wd.alive) this.waterDrops.splice(i, 1);
      }

      // Update seeds
      for (const sd of this.seeds) {
        sd.update(dt, this.scene, this.sound);
      }

      // Update curled pod shell valves
      for (let i = this.valves.length - 1; i >= 0; i--) {
        const v = this.valves[i];
        v.update(dt);
        if (v.life <= 0) this.valves.splice(i, 1);
      }

      // Update subtle pop air-bursts
      for (let i = this.pollenBursts.length - 1; i >= 0; i--) {
        const b = this.pollenBursts[i];
        b.r += dt * 95;
        b.alpha -= dt * 2.8;
        if (b.alpha <= 0) this.pollenBursts.splice(i, 1);
      }

      // Update all plants
      let allBloomed = true;
      for (const pl of this.plants) {
        pl.update(dt, this.time, this.sound);
        if (pl.growth < 0.99) allBloomed = false;
      }

      // BEFORE phase: warm sun auto-ripening & auto-pop insurance (guarantees Big Change < 60s even with 0 touches!)
      if (this.phase === 'before') {
        this.germinationEnergy = Math.min(100, this.germinationEnergy + dt * 0.75);
        this.autoPopTimer -= dt;
        if (this.autoPopTimer <= 0) {
          this.autoPopTimer = 3.2 + Math.random() * 0.6;
          const starter = this.plants[0];
          if (starter) {
            const ripe = starter.pods.find((p) => p.ripeness >= 0.85);
            if (ripe) {
              this._popPod(ripe, false);
            }
          }
        }

        // Trigger the ONE Big Change when germination causality hits 100% (or hard insurance at 43s!)
        if (this.germinationEnergy >= 100 || this.elapsed >= 43) {
          this._triggerBigChange();
        }
      } else if (this.phase === 'blooming') {
        if (allBloomed) {
          this.phase = 'bloomed';
          this.bigChangeCompleteTime = this.elapsed;
        }
      }

      this._exposeState();
    }

    _exposeState() {
      window.__GAME_STATE__ = {
        elapsed: Number(this.elapsed.toFixed(2)),
        phase: this.phase,
        germinationEnergy: Number(this.germinationEnergy.toFixed(1)),
        popCount: this.popCount,
        playerInteractions: this.playerInteractions,
        plantCount: this.plants.length,
        bloomedPlantCount: this.plants.filter((p) => p.growth >= 0.95).length,
        seedCount: this.seeds.length,
        bigChangeStartTime: this.bigChangeStartTime !== null ? Number(this.bigChangeStartTime.toFixed(2)) : null,
        bigChangeCompleteTime: this.bigChangeCompleteTime !== null ? Number(this.bigChangeCompleteTime.toFixed(2)) : null
      };
    }

    _draw() {
      const ctx = this.ctx;
      const W = this.W;
      const H = this.H;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 1. Balcony backdrop, sky, clouds, railing, sparrow, wet floor, water dish, wooden duckboard
      this.scene.drawBackdrop(ctx);

      // 2. Back bodies of pots, metal bucket, and sandals
      this.scene.drawPropsBackLayer(ctx);

      // 3. Resting & bouncing seeds (behind plants if settled on floor)
      const preBloomRatio = this.phase === 'before' ? (this.germinationEnergy / 100) : 1;
      for (const sd of this.seeds) {
        if (sd.settled) sd.draw(ctx, W, H, preBloomRatio);
      }

      // 4. Plants sorted back-to-front by floor depth (y) for natural 3D overlap!
      const highlightPod = this._findHighlightPod();
      const sortedPlants = [...this.plants].sort((a, b) => a.y - b.y);
      for (const pl of sortedPlants) {
        pl.draw(ctx, W, H, this.time, highlightPod);
      }

      // 5. Front collars of terracotta pots & translucent sandal straps (so plants emerge cleanly from inside!)
      this.scene.drawPropsFrontRims(ctx);

      // 6. Airborne seeds, curled elastic pod valves, and subtle pop rings
      for (const sd of this.seeds) {
        if (!sd.settled) sd.draw(ctx, W, H, preBloomRatio);
      }
      for (const v of this.valves) {
        v.draw(ctx, W, H);
      }
      for (const b of this.pollenBursts) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 252, 232, ${b.alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 7. Water droplets & galvanized tin watering can
      for (const wd of this.waterDrops) {
        wd.draw(ctx, W, H);
      }
      const showWaterHint = this.phase === 'before' && this.popCount >= 3 && !this.wateringCan.hasBeenUsed;
      this.wateringCan.draw(ctx, W, H, this.time, showWaterHint);

      ctx.restore();
    }

    _loop(now) {
      const realDt = Math.min(0.25, Math.max(0.001, (now - this._lastFrame) / 1000));
      this._lastFrame = now;
      // Sub-step physics at <= 0.04s so trajectories stay rock-solid AND wall-clock timing stays exact even on low-FPS devices
      let remaining = realDt;
      while (remaining > 0.0001) {
        const step = Math.min(0.04, remaining);
        this._update(step);
        remaining -= step;
      }
      this._draw();
      requestAnimationFrame((t) => this._loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.verandaApp = new VerandaApp();
  });
})();
