// Desert Mirage — boot, game loop, HUD, panels and overlays.
// Wires the world, renderer, minimap, input and sounds together, and
// exposes the game's own functions for scripted play-testing.
import { LEVELS, TUNING } from './config.js';
import { createWorld, stepPlayer, waitStep, hintFor, elapsedMs, formatTime, mapPercent, exitSealed, findPath } from './world.js';
import { drawMaze } from './render.js';
import { drawMinimap } from './minimap.js';
import { playSound, setSoundEnabled, isSoundEnabled, unlockAudio } from './audio.js';
import { createInput, pumpClickPath } from './input.js';
import { shotWorld, autopilotStep } from './shots.js';

const canvas = document.getElementById('maze-canvas');
const minimapCanvas = document.getElementById('minimap-canvas');
const ctx = canvas.getContext('2d');
const minimapCtx = minimapCanvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

const state = {
  canvas,
  world: null,
  levelIndex: 0,
  seedOffset: 0,
  geometry: null,
  input: null,
  lastShiftTick: 0,
};

function el(id) {
  return document.getElementById(id);
}

function newWorld(levelIndex, seedOffset) {
  state.levelIndex = levelIndex;
  state.seedOffset = seedOffset;
  if (shotName && levelIndex === 0 && seedOffset === 0) {
    state.world = shotWorld(0, shotName);
  } else {
    state.world = createWorld(levelIndex, seedOffset);
  }
  state.world.soundOn = isSoundEnabled();
  syncLevelPanel();
  hideOverlay();
  updateHud(performance.now());
}

function syncLevelPanel() {
  const world = state.world;
  el('hud-level').textContent = `LEVEL ${state.levelIndex + 1} / ${LEVELS.length}`;
  el('level-note').textContent = world.level.note;
  el('scarab-legend').textContent = `Scarabs to wake the pyramid: ${world.scarabTotal} — collect them all, then reach the EXIT.`;
}

function updateHud(now) {
  const world = state.world;
  if (!world) return;
  el('hud-time').textContent = formatTime(elapsedMs(world));
  el('hud-moves').textContent = String(world.moves);
  el('hud-scarabs').textContent = `${world.scarabsFound}/${world.scarabTotal}`;
  el('hud-map').textContent = `${mapPercent(world)}%`;
  const waterBar = el('water-fill');
  waterBar.style.width = `${Math.max(0, world.water)}%`;
  waterBar.style.background = world.water > 40 ? '#2e9db4' : world.water > 20 ? '#d99a16' : '#c0392b';
  el('hud-water').textContent = `${Math.max(0, Math.round(world.water))}%`;
  const untilShift = Math.max(0, world.level.shiftEvery - world.movesSinceShift);
  el('hud-shift').textContent = world.shifting ? 'SHIFTING…' : `${untilShift} move${untilShift === 1 ? '' : 's'}`;
  el('hud-shift').parentElement.classList.toggle('hot', untilShift <= 2);
  const message = el('message-bar');
  if (now < world.messageUntil) {
    message.textContent = world.message;
    message.style.visibility = 'visible';
  } else {
    message.style.visibility = 'hidden';
  }
  el('hud-exit').textContent = exitSealed(world) ? 'SEALED' : 'OPEN';
  el('hud-exit').parentElement.classList.toggle('exit-stat', !exitSealed(world));
}

function showOverlay(title, body, buttonLabel) {
  el('overlay-title').textContent = title;
  el('overlay-body').textContent = body;
  el('overlay-button').textContent = buttonLabel;
  el('overlay').style.display = 'flex';
}

function hideOverlay() {
  el('overlay').style.display = 'none';
}

function checkEndStates() {
  const world = state.world;
  if (world.won) {
    showOverlay(
      'PYRAMID REACHED!',
      `Level ${state.levelIndex + 1} cleared in ${formatTime(elapsedMs(world))} with ${world.moves} moves, ${world.scarabsFound}/${world.scarabTotal} scarabs, map ${mapPercent(world)}% explored and ${Math.round(world.water)}% water left.`,
      state.levelIndex + 1 < LEVELS.length ? 'NEXT LEVEL →' : 'PLAY AGAIN FROM LEVEL 1',
    );
  } else if (world.driedOut) {
    showOverlay(
      'YOUR CANTEEN RAN DRY',
      `The desert wins this run: ${world.moves} moves, ${world.scarabsFound}/${world.scarabTotal} scarabs. Drink at every oasis — and remember quicksand costs double.`,
      'TRY THIS LEVEL AGAIN',
    );
  }
}

function onStep(eventName) {
  if (eventName) playSound(eventName);
  checkEndStates();
}

function frame(now) {
  const world = state.world;
  if (world) {
    if (world.shifting && !world.shiftHold) {
      world.shiftAnimT += 16 / TUNING.shiftMs;
      if (world.shiftAnimT >= 1) {
        world.shiftAnimT = 1;
        world.shifting = false;
      }
    }
    pumpClickPath(state, state.input, onStep, now);
    state.geometry = {
      ...drawMaze(ctx, world, canvas, now),
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
    };
    drawMinimap(minimapCtx, world, minimapCanvas);
    updateHud(now);
    checkEndStates();
  }
  requestAnimationFrame(frame);
}

function bindButtons() {
  el('btn-new').addEventListener('click', () => {
    unlockAudio();
    newWorld(state.levelIndex, state.seedOffset + 1);
  });
  el('btn-restart').addEventListener('click', () => {
    unlockAudio();
    newWorld(state.levelIndex, state.seedOffset);
  });
  el('btn-hint').addEventListener('click', () => {
    unlockAudio();
    const path = hintFor(state.world);
    if (path.length > 0) playSound('hint');
  });
  el('btn-wait').addEventListener('click', () => {
    unlockAudio();
    if (waitStep(state.world)) onStep(state.world.lastEvent);
  });
  el('btn-pause').addEventListener('click', togglePause);
  el('btn-sound').addEventListener('click', () => {
    setSoundEnabled(!isSoundEnabled());
    el('btn-sound').textContent = isSoundEnabled() ? 'SOUND: ON' : 'SOUND: OFF';
  });
  el('btn-prev-level').addEventListener('click', () => {
    newWorld((state.levelIndex + LEVELS.length - 1) % LEVELS.length, 0);
  });
  el('btn-next-level').addEventListener('click', () => {
    newWorld((state.levelIndex + 1) % LEVELS.length, 0);
  });
  el('overlay-button').addEventListener('click', () => {
    unlockAudio();
    if (state.world.won) {
      if (state.levelIndex + 1 < LEVELS.length) newWorld(state.levelIndex + 1, 0);
      else newWorld(0, state.seedOffset + 1);
    } else if (state.world.driedOut) {
      newWorld(state.levelIndex, state.seedOffset);
    }
  });
  document.addEventListener('pointerdown', unlockAudio, { once: true });
}

function togglePause() {
  const world = state.world;
  if (!world || world.won || world.driedOut) return;
  world.paused = !world.paused;
  el('pause-badge').style.display = world.paused ? 'block' : 'none';
  el('btn-pause').textContent = world.paused ? '▶ RESUME (P)' : '⏸ PAUSE (P)';
  if (world.paused) {
    world.pauseStartedAt = performance.now();
  } else if (world.pauseStartedAt && world.started) {
    world.startedAt += performance.now() - world.pauseStartedAt;
  }
}

const callbacks = {
  onPause: togglePause,
  onRestart: () => newWorld(state.levelIndex, state.seedOffset),
  onNewMaze: () => newWorld(state.levelIndex, state.seedOffset + 1),
  onHint: () => {
    const path = hintFor(state.world);
    if (path.length > 0) playSound('hint');
  },
  onWait: () => {
    if (waitStep(state.world)) onStep(state.world.lastEvent);
  },
  onStep,
  onBlockedClick: () => {
    state.world.message = 'No open route there — the dunes or a sand wall block the way.';
    state.world.messageUntil = performance.now() + 2200;
  },
};

newWorld(0, 0);
state.input = createInput(state, callbacks);
bindButtons();
requestAnimationFrame(frame);

window.DESERT_MIRAGE = {
  getWorld: () => state.world,
  findPath: (from, to) => findPath(state.world, from, to),
  stepPlayer,
  waitStep,
  autopilotStep,
  newWorld,
  createWorld,
};
