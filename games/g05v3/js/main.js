// Entry point for おとのしおあそび (iPad Pro landscape responsive loop + touch/mouse routing)

import { ResonanceAudio } from './audio.js';
import { TableTextures } from './textures.js';
import { ChladniSimulation } from './simulation.js';
import { ResonanceRenderer } from './renderer.js';

const canvas = document.getElementById('game-canvas');
const btnSound = document.getElementById('btn-sound');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const btnReset = document.getElementById('btn-reset');

function computeLogicalSize() {
  const vw = Math.max(320, window.innerWidth);
  const vh = Math.max(320, window.innerHeight);
  const baseH = 840;
  const aspect = vw / vh;
  const logicalW = Math.round(Math.max(960, Math.min(1680, baseH * aspect)));
  return { width: logicalW, height: baseH };
}

let logicalSize = computeLogicalSize();
const audio = new ResonanceAudio();
const sim = new ChladniSimulation(logicalSize.width, logicalSize.height, audio);
let textures = new TableTextures(logicalSize.width, logicalSize.height, sim.layout);
const renderer = new ResonanceRenderer(canvas, sim, textures);

function resizeCanvas() {
  const vw = Math.max(320, window.innerWidth);
  const vh = Math.max(320, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const nextSize = computeLogicalSize();
  const sizeChanged = nextSize.width !== logicalSize.width || nextSize.height !== logicalSize.height;
  logicalSize = nextSize;

  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);

  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / logicalSize.width, 0, 0, canvas.height / logicalSize.height, 0, 0);

  if (sizeChanged) {
    sim.resize(logicalSize.width, logicalSize.height);
    textures = new TableTextures(logicalSize.width, logicalSize.height, sim.layout);
    renderer.setTextures(textures);
  }
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 150));

function toLogicalCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * logicalSize.width,
    y: ((e.clientY - rect.top) / rect.height) * logicalSize.height,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // ignore synthetic pointer capture errors
  }
  const { x, y } = toLogicalCoords(e);
  sim.onPointerDown(e.pointerId, x, y);
});

canvas.addEventListener('pointermove', (e) => {
  if (!sim.pointers.has(e.pointerId)) return;
  e.preventDefault();
  const { x, y } = toLogicalCoords(e);
  sim.onPointerMove(e.pointerId, x, y);
});

function handlePointerEnd(e) {
  if (!sim.pointers.has(e.pointerId)) return;
  e.preventDefault();
  const { x, y } = toLogicalCoords(e);
  sim.onPointerUp(e.pointerId, x, y);
}

canvas.addEventListener('pointerup', handlePointerEnd);
canvas.addEventListener('pointercancel', handlePointerEnd);

// Subtle icon-only sound & reset controls
btnSound.addEventListener('click', (e) => {
  e.stopPropagation();
  audio.unlock();
  const nextMuted = !audio.muted;
  audio.setMuted(nextMuted);
  iconSoundOn.style.display = nextMuted ? 'none' : 'block';
  iconSoundOff.style.display = nextMuted ? 'block' : 'none';
});

btnReset.addEventListener('click', (e) => {
  e.stopPropagation();
  audio.unlock();
  sim.reset();
  btnReset.classList.remove('ready');
});

// Lightweight read-only inspection hook for automated playtest verification
window.__GAME__ = {
  getState() {
    const mode = sim.getCurrentMode();
    return {
      elapsed: Number(sim.elapsed.toFixed(2)),
      resonance: Number(sim.resonance.toFixed(3)),
      activeDrive: Number(sim.activeDrive.toFixed(3)),
      phase: sim.phase,
      bloomTriggerTime: sim.bloomTriggerTime !== null ? Number(sim.bloomTriggerTime.toFixed(2)) : null,
      modeName: mode.name,
      modeIndex: sim.modeIndex,
      orderScore: Number(sim.computeOrderScore().toFixed(3)),
      grainCount: sim.grainCount,
      playerInteractions: sim.playerInteractions,
      layout: sim.layout,
    };
  },
  reset() {
    sim.reset();
    btnReset.classList.remove('ready');
  },
};

let lastTime = performance.now();
function frame(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  sim.update(dt);
  renderer.render();

  if (sim.phase === 'resonant' && !btnReset.classList.contains('ready')) {
    btnReset.classList.add('ready');
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
