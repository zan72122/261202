// WebGL2 real-time optical glass window renderer:
// - Pre-rendered high-craft shallow-DOF sunlit winter morning neighborhood & garden (sharp + Gaussian frosted bokeh)
// - Live animated sunlit snow flurries & drifting morning bokeh glints
// - Per-pixel spherical-cap liquid water droplet refraction, internal caustics & specular highlights
// - Normal-mapped, anisotropic backlit dendritic window-frost crystals (窓霜) with sunlit micro-sparkles
// - Crafted warm natural oak home window frame with mitered corners & cold glass seal gasket.

(function () {
  'use strict';

  function createWinterOutsideTextures(W, H) {
    // 1. Paint a rich, painterly-photographic Japanese winter morning outside the home window
    const raw = document.createElement('canvas');
    raw.width = W;
    raw.height = H;
    const ctx = raw.getContext('2d');

    // Crisp winter dawn sky gradient
    const skyG = ctx.createLinearGradient(0, 0, 0, H * 0.85);
    skyG.addColorStop(0.0, '#2e5c94');
    skyG.addColorStop(0.32, '#6294c4');
    skyG.addColorStop(0.62, '#b6d1e3');
    skyG.addColorStop(0.82, '#f4d9ba');
    skyG.addColorStop(1.0, '#ffe8c9');
    ctx.fillStyle = skyG;
    ctx.fillRect(0, 0, W, H);

    // Soft backlit winter cirrus clouds
    const sunX = W * 0.29;
    const sunY = H * 0.30;
    for (let i = 0; i < 14; i++) {
      const cx = ((i * 173 + 60) % (W + 120)) - 60;
      const cy = H * (0.10 + (i % 5) * 0.085);
      const rx = 95 + (i % 4) * 55;
      const ry = 18 + (i % 3) * 14;
      const nearSun = Math.max(0, 1 - Math.hypot(cx - sunX, cy - sunY) / (W * 0.45));
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
      cg.addColorStop(0, nearSun > 0.35 ? 'rgba(255, 245, 224, 0.45)' : 'rgba(242, 246, 252, 0.32)');
      cg.addColorStop(1, 'rgba(242, 246, 252, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, -0.06, 0, Math.PI * 2);
      ctx.fill();
    }

    // Radiant low winter morning sun + wide golden atmospheric scattering halo
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, W * 0.48);
    halo.addColorStop(0.0, 'rgba(255, 253, 240, 0.96)');
    halo.addColorStop(0.11, 'rgba(255, 244, 212, 0.78)');
    halo.addColorStop(0.32, 'rgba(255, 224, 175, 0.32)');
    halo.addColorStop(0.7, 'rgba(255, 212, 165, 0.08)');
    halo.addColorStop(1.0, 'rgba(255, 212, 165, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    // Distant snowy winter mountain ridge
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) {
      const t = x / W;
      const y = H * (0.68 - Math.sin(t * 4.2 + 0.5) * 0.032 - Math.cos(t * 9.5) * 0.014 - Math.sin(t * 17) * 0.005);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    const mG = ctx.createLinearGradient(0, H * 0.62, 0, H * 0.85);
    mG.addColorStop(0, '#c6d6e6');
    mG.addColorStop(0.45, '#9cb2c9');
    mG.addColorStop(1, '#788da6');
    ctx.fillStyle = mG;
    ctx.fill();

    // Soft distant misty winter forest band along base of hills
    ctx.fillStyle = '#5c7288';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 12) {
      const y = H * (0.745 + Math.sin(x * 0.045) * 0.012 + Math.cos(x * 0.11) * 0.009);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Familiar Japanese residential gabled rooftops with snow-dusted eaves!
    const houses = [
      { x: 0.06, w: 0.19, y: 0.77, peak: 0.065, lit: true },
      { x: 0.24, w: 0.21, y: 0.79, peak: 0.072, lit: false },
      { x: 0.44, w: 0.18, y: 0.76, peak: 0.062, lit: true },
      { x: 0.61, w: 0.22, y: 0.78, peak: 0.074, lit: true },
      { x: 0.81, w: 0.20, y: 0.77, peak: 0.066, lit: false },
    ];
    for (const h of houses) {
      const hx = h.x * W;
      const hw = h.w * W;
      const hy = h.y * H;
      const hp = h.peak * H;

      // House wall
      ctx.fillStyle = '#5c616c';
      ctx.fillRect(hx + hw * 0.08, hy, hw * 0.84, H - hy);

      // Pitched dark-slate tiled roof
      ctx.fillStyle = '#384150';
      ctx.beginPath();
      ctx.moveTo(hx - hw * 0.04, hy + 6);
      ctx.lineTo(hx + hw * 0.5, hy - hp);
      ctx.lineTo(hx + hw * 1.04, hy + 6);
      ctx.closePath();
      ctx.fill();

      // Sunlit snow layer resting on the winter roof slopes!
      ctx.strokeStyle = 'rgba(255, 250, 244, 0.88)';
      ctx.lineWidth = Math.max(4, H * 0.011);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx - hw * 0.01, hy + 2);
      ctx.lineTo(hx + hw * 0.5, hy - hp);
      ctx.lineTo(hx + hw * 1.01, hy + 2);
      ctx.stroke();

      // Cozy warm glowing morning house window inside neighborhood silhouette
      if (h.lit) {
        const wx = hx + hw * 0.44;
        const wy = hy + H * 0.045;
        const glow = ctx.createRadialGradient(wx, wy, 2, wx, wy, 36);
        glow.addColorStop(0, 'rgba(255, 224, 152, 0.92)');
        glow.addColorStop(0.45, 'rgba(255, 188, 102, 0.35)');
        glow.addColorStop(1, 'rgba(255, 188, 102, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(wx, wy, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe2a6';
        ctx.fillRect(wx - 7, wy - 8, 14, 16);
      }
    }

    // Foreground winter garden evergreen pine/cedar boughs & delicate bare twigs on left & right!
    function drawPineCluster(cx, cy, r, sunWeight) {
      const g = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, 2, cx, cy, r);
      const dark = sunWeight > 0.5 ? 'rgba(54, 78, 56, 0.88)' : 'rgba(28, 48, 42, 0.90)';
      const rim  = sunWeight > 0.5 ? 'rgba(104, 134, 88, 0.65)' : 'rgba(46, 74, 64, 0.55)';
      g.addColorStop(0, rim);
      g.addColorStop(0.55, dark);
      g.addColorStop(1, 'rgba(28, 48, 42, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.2, r * 0.78, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bare delicate winter plum/garden branch reaching gently from upper-left with tiny sunlit snow puffs
    ctx.strokeStyle = 'rgba(56, 46, 42, 0.82)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, H * 0.22);
    ctx.quadraticCurveTo(W * 0.14, H * 0.19, W * 0.27, H * 0.11);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(W * 0.12, H * 0.19);
    ctx.quadraticCurveTo(W * 0.19, H * 0.24, W * 0.25, H * 0.23);
    ctx.stroke();
    // Soft snow dusting resting along top of winter branch
    ctx.strokeStyle = 'rgba(255, 250, 245, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.215);
    ctx.quadraticCurveTo(W * 0.14, H * 0.185, W * 0.26, H * 0.106);
    ctx.stroke();

    // Pine clusters framing upper-left corner & right garden side
    drawPineCluster(W * 0.05, H * 0.10, W * 0.13, 0.7);
    drawPineCluster(W * 0.14, H * 0.04, W * 0.10, 0.8);
    drawPineCluster(W * 0.96, H * 0.34, W * 0.13, 0.25);
    drawPineCluster(W * 0.93, H * 0.52, W * 0.15, 0.2);
    drawPineCluster(W * 0.97, H * 0.72, W * 0.16, 0.15);
    drawPineCluster(W * 0.87, H * 0.86, W * 0.12, 0.2);

    // Subtle soft bokeh pass for authentic shallow depth-of-field (camera focused on the glass pane!)
    const sharp = document.createElement('canvas');
    sharp.width = W;
    sharp.height = H;
    const sctx = sharp.getContext('2d');
    sctx.filter = 'blur(4.5px)';
    sctx.drawImage(raw, -8, -8, W + 16, H + 16);

    // Deeper smooth Gaussian frosted-glass bokeh pass (zero ghosting!)
    const blur = document.createElement('canvas');
    blur.width = W;
    blur.height = H;
    const bctx = blur.getContext('2d');
    bctx.filter = 'blur(20px)';
    bctx.drawImage(raw, -22, -22, W + 44, H + 44);

    return { sharp, blur };
  }

  const VERT_SRC = `#version 300 es
    precision highp float;
    const vec2 POS[3] = vec2[3](
      vec2(-1.0, -1.0),
      vec2( 3.0, -1.0),
      vec2(-1.0,  3.0)
    );
    out vec2 vUv;
    void main() {
      vec2 p = POS[gl_VertexID];
      vUv = p * 0.5 + 0.5;
      vUv.y = 1.0 - vUv.y;
      gl_Position = vec4(p, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `#version 300 es
    precision highp float;

    in vec2 vUv;
    out vec4 fragColor;

    uniform sampler2D uSimTex;
    uniform sampler2D uBgSharp;
    uniform sampler2D uBgBlur;
    uniform vec2 uResolution;
    uniform vec2 uSimSize;
    uniform float uTime;
    uniform vec2 uSunPos;

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float noise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    // Crafted natural oak home window frame with 45-degree mitered corners & cold glass seal gasket
    vec4 evalWindowFrame(vec2 uv) {
      float borderX = 0.026;
      float borderTop = 0.034;
      float borderBot = 0.054;

      float inL = uv.x - borderX;
      float inR = (1.0 - uv.x) - borderX;
      float inX = min(inL, inR);
      float inTop = uv.y - borderTop;
      float inBot = (1.0 - uv.y) - borderBot;
      float glassDist = min(inX, min(inTop, inBot));

      // Cold recessed dark rubber gasket seal where glass meets wooden sash
      float gasket = smoothstep(0.0085, 0.0015, glassDist) * step(0.0, glassDist);
      if (glassDist >= 0.0) {
        return vec4(0.13, 0.15, 0.18, gasket * 0.74);
      }

      // 45-degree miter seam between vertical stiles and horizontal rails
      bool horizRail = (inBot < inX && inBot < inTop) || (inTop < inX && inTop <= inBot);
      float miterDiff = abs(inX - min(inTop, inBot));
      float miterSeam = smoothstep(0.0022, 0.0004, miterDiff) * 0.34;

      vec2 gCoord = horizRail ? vec2(uv.x * 14.0, uv.y * 85.0) : vec2(uv.y * 14.0, uv.x * 85.0);
      float grain = sin(gCoord.y * 1.45 + noise2(gCoord * 0.35) * 6.0) * 0.5 + 0.5;
      vec3 woodBase = mix(vec3(0.45, 0.32, 0.21), vec3(0.62, 0.46, 0.32), grain);

      // Morning sunlight catching the bottom windowsill bevel & subtle shadow under top header
      float sillLit = smoothstep(-0.04, 0.0, inBot) * step(inBot, inX);
      float topShade = 1.0 - smoothstep(-0.032, 0.0, inTop) * 0.26;
      float innerBevel = smoothstep(-0.008, 0.0, glassDist);
      vec3 woodCol = woodBase * topShade + vec3(0.24, 0.18, 0.12) * sillLit * 0.9;
      woodCol = mix(woodCol, woodCol * 0.54, innerBevel * 0.65);
      woodCol *= (1.0 - miterSeam);

      return vec4(woodCol, 1.0);
    }

    void main() {
      vec2 uv = vUv;
      vec2 texel = 1.0 / uSimSize;

      vec4 frame = evalWindowFrame(uv);
      if (frame.a >= 0.999) {
        fragColor = vec4(frame.rgb, 1.0);
        return;
      }

      // Sample simulation field: R=frost, G=mist, B=crystalAngle, A=dropletHeight
      vec4 sim = texture(uSimTex, uv);
      float frost = sim.r;
      float mist  = sim.g;
      float cAng  = sim.b * 6.2831853;
      float dropH = sim.a;

      vec4 sL = texture(uSimTex, uv - vec2(texel.x, 0.0));
      vec4 sR = texture(uSimTex, uv + vec2(texel.x, 0.0));
      vec4 sU = texture(uSimTex, uv - vec2(0.0, texel.y));
      vec4 sD = texture(uSimTex, uv + vec2(0.0, texel.y));

      // 1. Spherical-cap liquid water droplet normal & real optical refraction!
      vec2 dropGrad = vec2(sR.a - sL.a, sD.a - sU.a);
      float dropMask = smoothstep(0.04, 0.14, dropH);
      vec3 dropN = normalize(vec3(-dropGrad * 4.6, 1.0));

      vec2 frostGrad = vec2(sR.r - sL.r, sD.r - sU.r);
      vec2 refrUv = clamp(uv - dropN.xy * 0.046 * dropMask + frostGrad * 0.012 * frost, 0.002, 0.998);

      // 2. Silky outdoor winter morning view (true Gaussian mist/frost blur via dual pre-baked textures!)
      vec3 sharpOut = texture(uBgSharp, refrUv).rgb;
      vec3 blurOut  = texture(uBgBlur,  refrUv).rgb;

      // Subtle live animated backlit winter snow flurries drifting outside the window
      float aspect = uResolution.x / max(1.0, uResolution.y);
      float sunProx = exp(-length((uv - uSunPos) * vec2(aspect, 1.0)) * 1.65);
      float snowGlow = 0.0;
      for (int i = 0; i < 10; i++) {
        float fi = float(i);
        float px = fract(hash21(vec2(fi, 7.1)) + uTime * (0.014 + hash21(vec2(fi, 3.7)) * 0.018) + sin(uTime * 0.7 + fi) * 0.02);
        float py = fract(hash21(vec2(fi, 9.4)) + uTime * (0.028 + hash21(vec2(fi, 1.3)) * 0.036));
        float d = length((refrUv - vec2(px, py)) * vec2(aspect, 1.0));
        float r = 0.009 + hash21(vec2(fi, 4.2)) * 0.016;
        snowGlow += smoothstep(r, r * 0.15, d) * (0.24 + sunProx * 0.36);
      }
      sharpOut += vec3(1.0, 0.98, 0.93) * min(0.55, snowGlow);
      blurOut  += vec3(1.0, 0.98, 0.93) * min(0.35, snowGlow * 0.65);

      // Blend sharp vs Gaussian frosted bokeh based on morning dew mist & frost crystals
      float scatterAmt = clamp(mist * 1.15 + frost * 0.95, 0.0, 1.0);
      vec3 dewTint = mix(vec3(0.87, 0.93, 0.98), vec3(1.0, 0.96, 0.89), sunProx);
      vec3 mistCol = mix(blurOut, dewTint, mist * 0.24);
      vec3 col = mix(sharpOut, mistCol, scatterAmt);

      // 3. Liquid water droplet crisp specular sunlight glint, internal focused caustic & Fresnel rim!
      vec3 lightDir = normalize(vec3(uSunPos.x - uv.x - 0.16, uSunPos.y - uv.y - 0.20, 0.72));
      vec3 viewDir  = vec3(0.0, 0.0, 1.0);
      vec3 halfVec  = normalize(lightDir + viewDir);

      if (dropMask > 0.01) {
        float spec = pow(max(dot(dropN, halfVec), 0.0), 82.0);
        float fresnel = pow(1.0 - max(dot(dropN, viewDir), 0.0), 2.3);
        float caustic = pow(max(dot(-dropN.xy, normalize(lightDir.xy)), 0.0), 2.8) * (1.0 - dropH * 0.4);
        col *= 1.0 - fresnel * 0.24 * dropMask;
        col += vec3(1.0, 0.97, 0.88) * caustic * 0.36 * dropMask;
        col += vec3(1.0, 0.99, 0.96) * spec * 1.18 * dropMask;
      }

      // 4. Anisotropic Backlit Dendritic Window Frost (窓霜)!
      if (frost > 0.01) {
        vec2 cDir = vec2(cos(cAng), sin(cAng));
        vec2 cPerp = vec2(-cDir.y, cDir.x);
        vec2 localP = vec2(dot(uv * uResolution, cDir), dot(uv * uResolution, cPerp));
        float striation = sin(localP.y * 0.85 + noise2(uv * 115.0) * 3.4) * 0.5 + 0.5;
        float microFacet = hash21(floor(uv * uResolution * 0.45));

        vec3 frostN = normalize(vec3(-frostGrad * 6.8 + cPerp * (striation - 0.5) * 0.35, 1.0));

        // Backlit winter sunrise transmission: warm glowing golden-ivory near sun, silver glacier-blue in shade!
        vec3 frostShadow = vec3(0.77, 0.87, 0.97);
        vec3 frostLit    = vec3(1.00, 0.98, 0.93);
        vec3 frostBase   = mix(frostShadow, frostLit, sunProx * 0.78 + 0.22);

        float ridgeDiff = max(dot(frostN, lightDir), 0.0);
        float ridgeEdge = clamp(length(frostGrad) * 4.8, 0.0, 1.0);
        vec3 crystalCol = frostBase * (0.85 + ridgeDiff * 0.25) + vec3(0.24, 0.26, 0.30) * ridgeEdge * 0.55;

        // Sunlit anisotropic micro-prisms twinkling gently on aligned crystal needles!
        float aniso = abs(dot(cDir, normalize(lightDir.xy)));
        float sparkle = pow(microFacet, 17.0) * (0.35 + aniso * 0.95) * (0.45 + sunProx * 1.1) * smoothstep(0.16, 0.72, frost);
        float glintWave = 0.65 + 0.35 * sin(uTime * 2.5 + microFacet * 42.0);
        vec3 prismCol = mix(vec3(1.0, 0.97, 0.85), vec3(0.84, 0.95, 1.0), fract(microFacet * 7.3));
        crystalCol += prismCol * sparkle * glintWave * 1.7;

        float frostAlpha = smoothstep(0.02, 0.86, frost) * (0.78 + ridgeEdge * 0.20);
        vec3 backlitFrost = mix(crystalCol, crystalCol * 0.76 + blurOut * 0.48, 0.34);
        col = mix(col, backlitFrost, clamp(frostAlpha, 0.0, 0.95));
      }

      // 5. Subtle cool edge vignette & cold rubber window gasket
      float edgeVig = smoothstep(0.0, 0.13, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
      col *= 0.91 + 0.09 * edgeVig;
      col = mix(col, frame.rgb, frame.a);

      // Gentle photographic filmic tone mapping
      col = col / (1.0 + col * 0.13);
      col = pow(clamp(col, 0.0, 1.0), vec3(0.96));

      fragColor = vec4(col, 1.0);
    }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('Shader compile error: ' + log);
    }
    return sh;
  }

  function makeTexture(gl, sourceOrNull, w, h) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (sourceOrNull) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceOrNull);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    return tex;
  }

  class WinterGlassRenderer {
    constructor(canvas, simW, simH) {
      this.canvas = canvas;
      this.simW = simW;
      this.simH = simH;

      const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: true,
      });
      if (!gl) {
        throw new Error('WebGL2 is required');
      }
      this.gl = gl;

      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error('Program link error: ' + gl.getProgramInfoLog(prog));
      }
      this.prog = prog;

      this.uSimTex = gl.getUniformLocation(prog, 'uSimTex');
      this.uBgSharp = gl.getUniformLocation(prog, 'uBgSharp');
      this.uBgBlur = gl.getUniformLocation(prog, 'uBgBlur');
      this.uResolution = gl.getUniformLocation(prog, 'uResolution');
      this.uSimSize = gl.getUniformLocation(prog, 'uSimSize');
      this.uTime = gl.getUniformLocation(prog, 'uTime');
      this.uSunPos = gl.getUniformLocation(prog, 'uSunPos');

      this.vao = gl.createVertexArray();
      this.simTex = makeTexture(gl, null, simW, simH);

      // Pre-render dual crisp + frosted-bokeh winter morning outdoor textures once at boot!
      const bgs = createWinterOutsideTextures(768, 536);
      this.bgSharpTex = makeTexture(gl, bgs.sharp);
      this.bgBlurTex = makeTexture(gl, bgs.blur);
    }

    resize(cssW, cssH, dpr) {
      const pw = Math.max(2, Math.round(cssW * dpr));
      const ph = Math.max(2, Math.round(cssH * dpr));
      if (this.canvas.width !== pw || this.canvas.height !== ph) {
        this.canvas.width = pw;
        this.canvas.height = ph;
      }
      this.gl.viewport(0, 0, pw, ph);
    }

    uploadSim(rgbaData) {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.simTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.simW, this.simH, gl.RGBA, gl.UNSIGNED_BYTE, rgbaData);
    }

    render(timeSec) {
      const gl = this.gl;
      gl.useProgram(this.prog);
      gl.bindVertexArray(this.vao);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.simTex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.bgSharpTex);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.bgBlurTex);

      gl.uniform1i(this.uSimTex, 0);
      gl.uniform1i(this.uBgSharp, 1);
      gl.uniform1i(this.uBgBlur, 2);
      gl.uniform2f(this.uResolution, this.canvas.width, this.canvas.height);
      gl.uniform2f(this.uSimSize, this.simW, this.simH);
      gl.uniform1f(this.uTime, timeSec);
      gl.uniform2f(this.uSunPos, 0.29, 0.30 - Math.sin(timeSec * 0.02) * 0.012);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  window.WinterGlassRenderer = WinterGlassRenderer;
})();
