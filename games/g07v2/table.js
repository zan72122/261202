(function () {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class DiningTableScene {
    constructor() {
      this.w = 1194;
      this.h = 834;
      this.dpr = 1;

      this.bgCanvas = document.createElement('canvas');
      this.bgCtx = this.bgCanvas.getContext('2d');

      this.layout = {};

      // Dynamic physical prop states
      this.shakerAnim = 0; // 0..1 shake/tilt burst
      this.spoonAnim = 0;  // 0..1 swing to strike rim
      this.glassRipple = 0; // 0..1 manual tap ripple on water glass
      this.lidPulse = 0;   // 0..1 metallic strike pulse
      this.ringWaves = []; // expanding subtle metallic acoustic wave glints on tap
    }

    reset() {
      this.shakerAnim = 0;
      this.spoonAnim = 0;
      this.glassRipple = 0;
      this.lidPulse = 0;
      this.ringWaves = [];
    }

    resize(w, h, dpr) {
      this.w = w;
      this.h = h;
      this.dpr = dpr;
      this._computeLayout();

      this.bgCanvas.width = Math.max(1, Math.floor(w * dpr));
      this.bgCanvas.height = Math.max(1, Math.floor(h * dpr));
      this.bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this._renderStaticTable(this.bgCtx);
    }

    _computeLayout() {
      const w = this.w;
      const h = this.h;
      const lidR = Math.min(w * 0.325, h * 0.435);
      const lidCx = w * 0.50;
      const lidCy = h * 0.505;
      const scale = Math.min(w / 1194, h / 834);

      this.layout = {
        scale,
        lid: {
          cx: lidCx,
          cy: lidCy,
          outerR: lidR,
          innerR: lidR * 0.915
        },
        shaker: {
          x: w * 0.125,
          y: h * 0.255,
          r: 44 * scale
        },
        glass: {
          x: w * 0.132,
          y: h * 0.745,
          r: 56 * scale,
          coasterR: 72 * scale
        },
        napkin: {
          x: w * 0.878,
          y: h * 0.52,
          w: 158 * scale,
          h: 350 * scale
        },
        spoon: {
          x: w * 0.872,
          y: h * 0.52,
          len: 235 * scale
        }
      };
    }

    addLidWave(x, y, strength = 1) {
      this.ringWaves.push({ x, y, r: 6, maxR: this.layout.lid.innerR * 1.45, alpha: 0.42 * strength });
      this.lidPulse = Math.min(1, this.lidPulse + 0.65 * strength);
    }

    triggerShaker() {
      this.shakerAnim = 1.0;
    }

    triggerSpoon() {
      this.spoonAnim = 1.0;
    }

    triggerGlass() {
      this.glassRipple = 1.0;
    }

    hitTest(x, y) {
      const L = this.layout;
      if (Math.hypot(x - L.lid.cx, y - L.lid.cy) <= L.lid.outerR) {
        return 'lid';
      }
      if (Math.hypot(x - L.shaker.x, y - L.shaker.y) <= L.shaker.r * 1.65) {
        return 'shaker';
      }
      if (Math.hypot(x - L.glass.x, y - L.glass.y) <= L.glass.coasterR * 1.15) {
        return 'glass';
      }
      if (Math.abs(x - L.napkin.x) <= L.napkin.w * 0.68 && Math.abs(y - L.napkin.y) <= L.napkin.h * 0.58) {
        return 'spoon';
      }
      return 'table';
    }

    _renderStaticTable(ctx) {
      const w = this.w;
      const h = this.h;
      const L = this.layout;
      const rand = mulberry32(20261202);

      // 1. Photorealistic warm sunlit natural oak tabletop planks
      const plankCount = 5;
      const plankH = h / plankCount;
      const plankBases = [
        [191, 146, 98],
        [182, 136, 89],
        [196, 151, 103],
        [176, 130, 84],
        [188, 142, 95]
      ];

      for (let p = 0; p < plankCount; p++) {
        const y0 = Math.floor(p * plankH);
        const y1 = Math.ceil((p + 1) * plankH);
        const [br, bg, bb] = plankBases[p % plankBases.length];

        // Subtle longitudinal tonal sweep along each oak board
        const bGrad = ctx.createLinearGradient(0, y0, w, y1);
        bGrad.addColorStop(0, `rgb(${br + 14}, ${bg + 12}, ${bb + 9})`);
        bGrad.addColorStop(0.5, `rgb(${br}, ${bg}, ${bb})`);
        bGrad.addColorStop(1, `rgb(${br - 16}, ${bg - 15}, ${bb - 13})`);
        ctx.fillStyle = bGrad;
        ctx.fillRect(0, y0, w, y1 - y0);

        // Layered natural oak wood grain fibers (smooth warped waves)
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, y0, w, y1 - y0);
        ctx.clip();

        const knotX = w * (0.18 + rand() * 0.65);
        const knotY = y0 + plankH * (0.25 + rand() * 0.5);
        const grainLines = 36;
        for (let g = 0; g < grainLines; g++) {
          const gy = y0 + (g / grainLines) * plankH;
          const dark = g % 3 === 0;
          ctx.strokeStyle = dark
            ? `rgba(92, 56, 26, ${(0.07 + rand() * 0.08).toFixed(3)})`
            : `rgba(232, 198, 152, ${(0.05 + rand() * 0.06).toFixed(3)})`;
          ctx.lineWidth = 0.8 + rand() * 1.9;
          ctx.beginPath();
          const phase = rand() * Math.PI * 2;
          const amp = 2.5 + rand() * 5.5;
          for (let x = 0; x <= w; x += 24) {
            const dx = x - knotX;
            const dy = gy - knotY;
            const d2 = dx * dx + dy * dy * 4;
            const knotPush = (dy * 260) / (d2 + 12000);
            const y = gy + Math.sin(x * 0.0045 + phase) * amp + knotPush;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }

        // Fine natural oak wood pore flecks
        ctx.fillStyle = 'rgba(78, 46, 20, 0.12)';
        for (let i = 0; i < 160; i++) {
          const px = rand() * w;
          const py = y0 + rand() * plankH;
          ctx.fillRect(px, py, 4 + rand() * 12, 0.9);
        }
        ctx.restore();

        // Crisp bevelled plank seam
        if (p > 0) {
          ctx.fillStyle = 'rgba(64, 38, 16, 0.42)';
          ctx.fillRect(0, y0 - 1, w, 2);
          ctx.fillStyle = 'rgba(255, 234, 200, 0.16)';
          ctx.fillRect(0, y0 + 1, w, 1.2);
        }
      }

      // 2. Diagonal morning window sunlight & soft mullion shadows across the oak table!
      ctx.save();
      const sunGrad = ctx.createLinearGradient(0, 0, w, h);
      sunGrad.addColorStop(0, 'rgba(255, 248, 224, 0.28)');
      sunGrad.addColorStop(0.48, 'rgba(255, 240, 202, 0.10)');
      sunGrad.addColorStop(1, 'rgba(54, 38, 26, 0.24)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);

      // Soft warm sunlit window beam diagonal band with smooth penumbra gradient
      const beamGrad = ctx.createLinearGradient(w * 0.05, h * 0.85, w * 0.85, h * 0.12);
      beamGrad.addColorStop(0.0, 'rgba(255, 246, 214, 0)');
      beamGrad.addColorStop(0.24, 'rgba(255, 246, 214, 0.14)');
      beamGrad.addColorStop(0.55, 'rgba(255, 248, 222, 0.18)');
      beamGrad.addColorStop(0.78, 'rgba(255, 246, 214, 0.08)');
      beamGrad.addColorStop(1.0, 'rgba(255, 246, 214, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 0, w, h);

      // Gentle vignette at far edges for natural camera lens depth
      const vig = ctx.createRadialGradient(w * 0.48, h * 0.48, Math.min(w, h) * 0.35, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(42, 24, 12, 0.26)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // 3. Folded natural oatmeal woven linen napkin on right
      this._drawLinenNapkin(ctx, L.napkin, rand);

      // 4. Natural cork coaster + glass caustic patch under water glass (bottom-left)
      this._drawCoasterAndCaustic(ctx, L.glass, rand);

      // 5. Stray sparkling salt crystals on the oak wood near the salt shaker
      ctx.save();
      for (let i = 0; i < 55; i++) {
        const ang = rand() * Math.PI * 2;
        const dist = L.shaker.r * (0.95 + rand() * 1.45);
        const sx = L.shaker.x + Math.cos(ang) * dist;
        const sy = L.shaker.y + Math.sin(ang) * dist;
        const sz = 0.8 + rand() * 1.5;
        ctx.fillStyle = 'rgba(60, 38, 18, 0.22)';
        ctx.fillRect(sx + 0.8, sy + 0.8, sz, sz);
        ctx.fillStyle = `rgba(255, 253, 248, ${(0.65 + rand() * 0.35).toFixed(2)})`;
        ctx.fillRect(sx, sy, sz, sz);
      }
      ctx.restore();

      // 6. Hero Dark Midnight-Slate Round Tin Cookie Lid (center)
      this._drawTinLid(ctx, L.lid);
    }

    _drawLinenNapkin(ctx, nap, rand) {
      const x = nap.x - nap.w * 0.5;
      const y = nap.y - nap.h * 0.5;
      ctx.save();
      ctx.translate(nap.x, nap.y);
      ctx.rotate(-0.045);
      ctx.translate(-nap.x, -nap.y);

      // Soft cast shadow on wood
      ctx.fillStyle = 'rgba(48, 28, 12, 0.24)';
      ctx.beginPath();
      ctx.roundRect(x + 9, y + 12, nap.w, nap.h, 8);
      ctx.fill();

      // Warm unbleached linen fabric base
      const lGrad = ctx.createLinearGradient(x, y, x + nap.w, y + nap.h);
      lGrad.addColorStop(0, '#ebe2d2');
      lGrad.addColorStop(0.55, '#dfd3be');
      lGrad.addColorStop(1, '#cfc0a7');
      ctx.fillStyle = lGrad;
      ctx.beginPath();
      ctx.roundRect(x, y, nap.w, nap.h, 6);
      ctx.fill();

      // Fine procedural warp & weft linen cross-weave
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, nap.w, nap.h, 6);
      ctx.clip();
      ctx.strokeStyle = 'rgba(130, 108, 82, 0.085)';
      ctx.lineWidth = 1;
      for (let lx = x; lx < x + nap.w; lx += 5) {
        ctx.beginPath();
        ctx.moveTo(lx, y);
        ctx.lineTo(lx, y + nap.h);
        ctx.stroke();
      }
      for (let ly = y; ly < y + nap.h; ly += 5) {
        ctx.beginPath();
        ctx.moveTo(x, ly);
        ctx.lineTo(x + nap.w, ly);
        ctx.stroke();
      }
      // Subtle muted terracotta woven stripe near left edge of napkin
      ctx.fillStyle = 'rgba(168, 114, 92, 0.26)';
      ctx.fillRect(x + 18, y, 7, nap.h);
      ctx.fillRect(x + 29, y, 2.5, nap.h);

      // Stitched hem inset
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(122, 102, 78, 0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 8, y + 8, nap.w - 16, nap.h - 16);
      ctx.restore();
      ctx.restore();
    }

    _drawCoasterAndCaustic(ctx, gl, rand) {
      ctx.save();
      // Coaster drop shadow
      ctx.fillStyle = 'rgba(46, 26, 12, 0.26)';
      ctx.beginPath();
      ctx.arc(gl.x + 6, gl.y + 8, gl.coasterR, 0, Math.PI * 2);
      ctx.fill();

      // Natural cork coaster base
      const cGrad = ctx.createRadialGradient(gl.x - 16, gl.y - 16, 4, gl.x, gl.y, gl.coasterR);
      cGrad.addColorStop(0, '#c89e6e');
      cGrad.addColorStop(0.8, '#b38554');
      cGrad.addColorStop(1, '#8c6238');
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.arc(gl.x, gl.y, gl.coasterR, 0, Math.PI * 2);
      ctx.fill();

      // Granular cork texture
      ctx.save();
      ctx.beginPath();
      ctx.arc(gl.x, gl.y, gl.coasterR - 1, 0, Math.PI * 2);
      ctx.clip();
      for (let i = 0; i < 240; i++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * gl.coasterR;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(84, 52, 24, 0.16)' : 'rgba(238, 210, 170, 0.14)';
        ctx.fillRect(gl.x + Math.cos(a) * r, gl.y + Math.sin(a) * r, 2.2, 2.2);
      }
      ctx.restore();

      // Refracted morning sunlight crescent caustic on table down-right of the water glass!
      const caust = ctx.createRadialGradient(
        gl.x + gl.r * 1.15, gl.y + gl.r * 0.95, 2,
        gl.x + gl.r * 1.15, gl.y + gl.r * 0.95, gl.r * 0.95
      );
      caust.addColorStop(0, 'rgba(255, 252, 224, 0.52)');
      caust.addColorStop(0.45, 'rgba(255, 242, 198, 0.22)');
      caust.addColorStop(1, 'rgba(255, 242, 198, 0)');
      ctx.fillStyle = caust;
      ctx.beginPath();
      ctx.ellipse(gl.x + gl.r * 1.1, gl.y + gl.r * 0.9, gl.r * 0.9, gl.r * 0.55, 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawTinLid(ctx, lid) {
      const { cx, cy, outerR, innerR } = lid;
      ctx.save();

      // Multi-layered soft sunlight drop shadow on oak table
      for (let s = 3; s >= 1; s--) {
        ctx.fillStyle = `rgba(38, 22, 10, ${(0.11 * (4 - s)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx + s * 6, cy + s * 7.5, outerR + s * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer rolled brushed-steel cookie-tin rim (directional sunlight from upper-left)
      const rimGrad = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
      rimGrad.addColorStop(0, '#eef1f5');
      rimGrad.addColorStop(0.22, '#bcc4cf');
      rimGrad.addColorStop(0.52, '#697382');
      rimGrad.addColorStop(0.82, '#3d4552');
      rimGrad.addColorStop(1, '#788291');
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fill();

      // Rolled inner rim lip bevel
      const innerBevel = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
      innerBevel.addColorStop(0, '#38404d');
      innerBevel.addColorStop(0.5, '#687382');
      innerBevel.addColorStop(1, '#cfd6e0');
      ctx.fillStyle = innerBevel;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR * 0.955, 0, Math.PI * 2);
      ctx.fill();

      // Deep matte midnight-slate / dark enameled steel interior bed (high contrast for white salt!)
      const bedGrad = ctx.createRadialGradient(
        cx - innerR * 0.28, cy - innerR * 0.28, innerR * 0.05,
        cx, cy, innerR * 1.05
      );
      bedGrad.addColorStop(0, '#2c3543');
      bedGrad.addColorStop(0.52, '#202733');
      bedGrad.addColorStop(1, '#151a23');
      ctx.fillStyle = bedGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
      ctx.fill();

      // Concentric spun-metal lathe micro-grooves inside the tin lid
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, innerR - 1, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
      ctx.lineWidth = 1;
      for (let r = 14; r < innerR; r += 6) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Soft diagonal morning-window specular sheen on dark enameled metal
      const sheen = ctx.createLinearGradient(cx - innerR, cy - innerR, cx + innerR * 0.7, cy + innerR * 0.7);
      sheen.addColorStop(0, 'rgba(255, 248, 232, 0.085)');
      sheen.addColorStop(0.45, 'rgba(255, 248, 232, 0.015)');
      sheen.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
      ctx.fillStyle = sheen;
      ctx.fillRect(cx - innerR, cy - innerR, innerR * 2, innerR * 2);

      // Subtle inner rim ambient occlusion shadow
      const rimAO = ctx.createRadialGradient(cx, cy, innerR * 0.87, cx, cy, innerR);
      rimAO.addColorStop(0, 'rgba(0, 0, 0, 0)');
      rimAO.addColorStop(1, 'rgba(5, 8, 12, 0.56)');
      ctx.fillStyle = rimAO;
      ctx.beginPath();
      ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Bright top-left sunlit metallic specular arc on the rolled rim
      ctx.strokeStyle = 'rgba(255, 252, 242, 0.65)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, outerR * 0.978, Math.PI * 0.95, Math.PI * 1.52);
      ctx.stroke();

      ctx.restore();
    }

    update(dt) {
      if (this.shakerAnim > 0) this.shakerAnim = Math.max(0, this.shakerAnim - dt * 2.2);
      if (this.spoonAnim > 0) this.spoonAnim = Math.max(0, this.spoonAnim - dt * 2.5);
      if (this.glassRipple > 0) this.glassRipple = Math.max(0, this.glassRipple - dt * 0.85);
      if (this.lidPulse > 0) this.lidPulse = Math.max(0, this.lidPulse - dt * 2.4);

      for (let i = this.ringWaves.length - 1; i >= 0; i--) {
        const rw = this.ringWaves[i];
        rw.r += dt * 420;
        rw.alpha *= Math.exp(-3.4 * dt);
        if (rw.alpha < 0.01 || rw.r > rw.maxR) {
          this.ringWaves.splice(i, 1);
        }
      }
    }

    // Draw background table + tin lid + subtle metallic acoustic waves (before salt layer)
    drawTableAndLid(ctx, time, resonanceVisual) {
      ctx.drawImage(this.bgCanvas, 0, 0, this.w, this.h);

      const lid = this.layout.lid;
      ctx.save();
      ctx.beginPath();
      ctx.arc(lid.cx, lid.cy, lid.innerR, 0, Math.PI * 2);
      ctx.clip();

      // Subtle shimmering acoustic waves on the dark metal when tapped
      for (const rw of this.ringWaves) {
        ctx.strokeStyle = `rgba(220, 232, 248, ${rw.alpha.toFixed(3)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(rw.x, rw.y, rw.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Very subtle metallic vibration glint along the tin rim when humming in resonance
      if (resonanceVisual > 0.05) {
        const shimmer = (0.04 + 0.03 * Math.sin(time * 24)) * resonanceVisual;
        ctx.strokeStyle = `rgba(255, 248, 230, ${shimmer.toFixed(3)})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(lid.cx, lid.cy, lid.innerR - 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw interactive everyday dining-table props on top (salt shaker, water glass with live ripples, wooden spoon)
    drawProps(ctx, time, resonanceVisual) {
      this._drawWaterGlass(ctx, time, resonanceVisual);
      this._drawSaltShaker(ctx);
      this._drawWoodenSpoon(ctx);
    }

    _drawSaltShaker(ctx) {
      const sh = this.layout.shaker;
      const a = this.shakerAnim;
      // Smooth hop & tilt toward the tin lid when shaken
      const hop = Math.sin(a * Math.PI);
      const shakeJiggle = Math.sin(a * Math.PI * 4) * a * 9;
      const sx = sh.x + hop * 34 + shakeJiggle;
      const sy = sh.y + hop * 18;
      const scale = 1 + hop * 0.14;
      const r = sh.r;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(scale, scale);

      // Soft directional shadow on oak table
      ctx.fillStyle = 'rgba(42, 24, 10, 0.28)';
      ctx.beginPath();
      ctx.arc(8 + hop * 10, 10 + hop * 10, r * 1.04, 0, Math.PI * 2);
      ctx.fill();

      // Faceted glass body edge showing white salt inside
      ctx.fillStyle = '#edf1f2';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Fluted octagonal glass rim facets
      ctx.strokeStyle = 'rgba(175, 192, 198, 0.72)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const px = Math.cos(ang) * (r * 0.96);
        const py = Math.sin(ang) * (r * 0.96);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // Brushed stainless-steel screw cap
      const capR = r * 0.74;
      const capGrad = ctx.createLinearGradient(-capR, -capR, capR, capR);
      capGrad.addColorStop(0, '#f7f8fa');
      capGrad.addColorStop(0.35, '#cfd5dc');
      capGrad.addColorStop(0.75, '#89929e');
      capGrad.addColorStop(1, '#bcc4ce');
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.arc(0, 0, capR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(65, 72, 82, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Authentic perforated shaker holes (center + 6-ring)
      ctx.fillStyle = '#2d323a';
      ctx.beginPath();
      ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * capR * 0.44, Math.sin(ang) * capR * 0.44, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp specular glint on chrome cap
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.ellipse(-capR * 0.34, -capR * 0.34, capR * 0.28, capR * 0.14, -0.75, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _drawWaterGlass(ctx, time, resonanceVisual) {
      const gl = this.layout.glass;
      const r = gl.r;

      ctx.save();
      ctx.translate(gl.x, gl.y);

      // Subtle shadow of tumbler onto cork coaster
      ctx.fillStyle = 'rgba(46, 26, 12, 0.22)';
      ctx.beginPath();
      ctx.arc(5, 7, r * 1.03, 0, Math.PI * 2);
      ctx.fill();

      // Clear water volume showing subtle warm cork tint underneath
      const wGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 4, 0, 0, r);
      wGrad.addColorStop(0, 'rgba(224, 242, 246, 0.44)');
      wGrad.addColorStop(0.65, 'rgba(182, 214, 222, 0.30)');
      wGrad.addColorStop(1, 'rgba(130, 168, 178, 0.42)');
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.fill();

      // LIVE SYMPATHETIC VIBRATION RIPPLES (Faraday standing waves in the water glass!)
      const rippleEnergy = Math.min(1, resonanceVisual * 0.92 + this.glassRipple);
      if (rippleEnergy > 0.04) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.89, 0, Math.PI * 2);
        ctx.clip();

        const rings = 5;
        for (let i = 0; i < rings; i++) {
          const phase = ((time * (1.8 + resonanceVisual * 1.6) + i / rings) % 1);
          const rr = r * (0.12 + phase * 0.78);
          const alpha = (1 - Math.abs(phase - 0.5) * 1.7) * rippleEnergy * 0.52;
          if (alpha > 0.01) {
            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.4 + (1 - phase) * 1.1;
            ctx.beginPath();
            ctx.arc(0, 0, rr, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Thick glass tumbler wall & rim refraction
      ctx.strokeStyle = 'rgba(228, 242, 244, 0.78)';
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(110, 140, 148, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.99, 0, Math.PI * 2);
      ctx.stroke();

      // Crisp curved window highlight on the glass rim
      ctx.strokeStyle = 'rgba(255, 255, 252, 0.88)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, Math.PI * 0.98, Math.PI * 1.46);
      ctx.stroke();

      ctx.restore();
    }

    _drawWoodenSpoon(ctx) {
      const sp = this.layout.spoon;
      const a = this.spoonAnim;
      // Smooth swing leftward to tap the metallic tin rim!
      const swing = Math.sin(a * Math.PI);
      const tx = sp.x - swing * 68;
      const ty = sp.y - swing * 12;
      const rot = -0.06 - swing * 0.42;
      const len = sp.len;

      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(rot);

      // Soft shadow on linen napkin
      ctx.save();
      ctx.translate(7 + swing * 8, 9 + swing * 6);
      ctx.fillStyle = 'rgba(54, 34, 16, 0.22)';
      this._spoonPath(ctx, len);
      ctx.fill();
      ctx.restore();

      // Carved warm beechwood spoon body
      const woodGrad = ctx.createLinearGradient(-22, -len * 0.5, 22, len * 0.5);
      woodGrad.addColorStop(0, '#e3be8f');
      woodGrad.addColorStop(0.5, '#cf9f68');
      woodGrad.addColorStop(1, '#b17e49');
      ctx.fillStyle = woodGrad;
      this._spoonPath(ctx, len);
      ctx.fill();

      // Concave spoon bowl inner shadow
      const bowlY = -len * 0.34;
      const bowlGrad = ctx.createRadialGradient(4, bowlY + 4, 3, 0, bowlY, 22);
      bowlGrad.addColorStop(0, 'rgba(116, 74, 34, 0.34)');
      bowlGrad.addColorStop(0.7, 'rgba(138, 90, 44, 0.14)');
      bowlGrad.addColorStop(1, 'rgba(255, 238, 206, 0.25)');
      ctx.fillStyle = bowlGrad;
      ctx.beginPath();
      ctx.ellipse(0, bowlY, 17, 29, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle wood outline & rim highlight
      ctx.strokeStyle = 'rgba(110, 72, 34, 0.28)';
      ctx.lineWidth = 1.2;
      this._spoonPath(ctx, len);
      ctx.stroke();

      ctx.restore();
    }

    _spoonPath(ctx, len) {
      const bowlY = -len * 0.34;
      const handleBot = len * 0.48;
      ctx.beginPath();
      ctx.moveTo(0, bowlY - 36);
      ctx.bezierCurveTo(26, bowlY - 36, 26, bowlY + 26, 8, bowlY + 44);
      ctx.lineTo(7, handleBot - 10);
      ctx.quadraticCurveTo(7, handleBot, 0, handleBot);
      ctx.quadraticCurveTo(-7, handleBot, -7, handleBot - 10);
      ctx.lineTo(-8, bowlY + 44);
      ctx.bezierCurveTo(-26, bowlY + 26, -26, bowlY - 36, 0, bowlY - 36);
      ctx.closePath();
    }
  }

  window.G07V2Table = DiningTableScene;
})();
