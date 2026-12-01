// Entry point: iPad Pro landscape canvas setup, pointer input routing, and 60fps loop.

import { ParkAudio } from './audio.js';
import { ParkTextures } from './textures.js';
import { ParkSimulation } from './simulation.js';
import { ParkRenderer } from './renderer.js';

const canvas = document.getElementById('game-canvas');
const btnSound = document.getElementById('btn-sound');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const btnReset = document.getElementById('btn-reset');

// Logical coordinate space scaled cleanly to viewport aspect (optimized for iPad Pro landscape)
function computeLogicalSize() {
  const vw = Math.max(320, window.innerWidth);
  const vh = Math.max(320, window.innerHeight);
  const baseH = 840;
  const aspect = vw / vh;
  const logicalW = Math.round(Math.max(960, Math.min(1680, baseH * aspect)));
  return { width: logicalW, height: baseH };
}

let logicalSize = computeLogicalSize();
const audio = new ParkAudio();
const sim = new ParkSimulation(logicalSize.width, logicalSize.height, audio);
let textures = new ParkTextures(logicalSize.width, logicalSize.height, sim.layout);
const renderer = new ParkRenderer(canvas, sim, textures);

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
    textures = new ParkTextures(logicalSize.width, logicalSize.height, sim.layout);
    renderer.setTextures(textures);
  }
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 150));

// Map client pointer coordinates into logical canvas coordinates
function toLogicalCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * logicalSize.width,
    y: ((e.clientY - rect.top) / rect.height) * logicalSize.height,
  };
}

// Prevent default Safari touch gestures (scroll/zoom/selection) on canvas
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  const { x, y } = toLogicalCoords(e);
  sim.onPointerDown(e.pointerId, x, y);
});

canvas.addEventListener('pointermove', (e) => {
  if (!sim.drags.has(e.pointerId)) return;
  e.preventDefault();
  const { x, y } = toLogicalCoords(e);
  sim.onPointerMove(e.pointerId, x, y);
});

function handlePointerEnd(e) {
  if (!sim.drags.has(e.pointerId)) return;
  e.preventDefault();
  const { x, y } = toLogicalCoords(e);
  sim.onPointerUp(e.pointerId, x, y);
}

canvas.addEventListener('pointerup', handlePointerEnd);
canvas.addEventListener('pointercancel', handlePointerEnd);

// Subtle icon-only sound toggle & reset controls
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

// Expose lightweight read-only state hook for automated verification
window.__GAME__ = {
  getState() {
    return {
      elapsed: Number(sim.elapsed.toFixed(2)),
      clogAmount: Number(sim.clogAmount.toFixed(3)),
      waterLevel: Number(sim.waterLevel.toFixed(3)),
      overflowState: sim.overflowState,
      overflowProgress: Number(sim.overflowProgress.toFixed(3)),
      overflowTriggerTime: sim.overflowTriggerTime !== null ? Number(sim.overflowTriggerTime.toFixed(2)) : null,
      pinnedCount: sim.items.filter((i) => i.pinnedOnDrain).length,
      totalItems: sim.items.length,
      playerInteractions: sim.playerInteractions,
      layout: sim.layout,
    };
  },
  reset() {
    sim.reset();
    btnReset.classList.remove('ready');
  },
};

// Main animation loop
let lastTime = performance.now();
function frame(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  sim.update(dt);
  renderer.render();

  if (sim.overflowState === 'mirror' && !btnReset.classList.contains('ready')) {
    btnReset.classList.add('ready');
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
