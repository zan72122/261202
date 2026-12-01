// Main entry point for ポン！ポン！ガラスなべ (iPad Pro landscape responsive loop + touch/mouse input)

import { KitchenAudio } from './audio.js';
import { KitchenTextures } from './textures.js';
import { PopcornSimulation } from './simulation.js';
import { KitchenRenderer } from './renderer.js';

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
const audio = new KitchenAudio();
const sim = new PopcornSimulation(logicalSize.width, logicalSize.height, audio);
let textures = new KitchenTextures(logicalSize.width, logicalSize.height, sim.layout);
const renderer = new KitchenRenderer(canvas, sim, textures);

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
    textures = new KitchenTextures(logicalSize.width, logicalSize.height, sim.layout);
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
  sim.onPointerUp(e.pointerId);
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

// Lightweight state inspection hook for automated playtest verification
window.__GAME__ = {
  getState() {
    const poppedCount = sim.countPopped();
    const overflowCount = sim.bodies.filter((b) => b.kind === 'popcorn' && b.escapedPot).length;
    return {
      elapsed: Number(sim.elapsed.toFixed(2)),
      heat: Number(sim.heat.toFixed(3)),
      phase: sim.phase,
      avalancheTriggerTime:
        sim.avalancheTriggerTime !== null ? Number(sim.avalancheTriggerTime.toFixed(2)) : null,
      poppedCount,
      overflowCount,
      totalBodies: sim.bodies.length,
      lidDetached: sim.lid.detached,
      lidY: Number(sim.lid.y.toFixed(1)),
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

  if (sim.phase === 'mountain' && !btnReset.classList.contains('ready')) {
    btnReset.classList.add('ready');
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
