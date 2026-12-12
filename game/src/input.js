// Desert Mirage — keyboard and mouse input.
// Arrow keys / WASD step one cell; clicking a reachable square walks
// the shortest route there, one step at a time through the same rules.
import { findPath, stepPlayer } from './world.js';
import { cellFromPoint } from './render.js';

const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  w: { dx: 0, dy: -1 },
  W: { dx: 0, dy: -1 },
  s: { dx: 0, dy: 1 },
  S: { dx: 0, dy: 1 },
  a: { dx: -1, dy: 0 },
  A: { dx: -1, dy: 0 },
  d: { dx: 1, dy: 0 },
  D: { dx: 1, dy: 0 },
};

export function createInput(state, callbacks) {
  const input = { clickPath: [], lastClickAt: 0 };
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') return;
    const world = state.world;
    if (!world) return;
    if (event.key === 'p' || event.key === 'P') {
      callbacks.onPause();
      event.preventDefault();
      return;
    }
    if (event.key === 'r' || event.key === 'R') {
      callbacks.onRestart();
      event.preventDefault();
      return;
    }
    if (event.key === 'n' || event.key === 'N') {
      callbacks.onNewMaze();
      event.preventDefault();
      return;
    }
    if (event.key === 'h' || event.key === 'H') {
      callbacks.onHint();
      event.preventDefault();
      return;
    }
    if (event.key === ' ') {
      callbacks.onWait();
      event.preventDefault();
      return;
    }
    const dir = KEY_DIRS[event.key];
    if (dir) {
      input.clickPath = [];
      const before = world.lastEvent;
      const moved = stepPlayer(world, dir.dx, dir.dy);
      if (moved || world.lastEvent !== before) callbacks.onStep(world.lastEvent);
      event.preventDefault();
    }
  });
  state.canvas.addEventListener('click', (event) => {
    const world = state.world;
    if (!world || world.won || world.driedOut || world.paused) return;
    const geometry = state.geometry;
    if (!geometry) return;
    const cell = cellFromPoint(world, geometry, event.clientX, event.clientY, state.canvas.getBoundingClientRect());
    if (!cell) return;
    const path = findPath(world, world.player, cell);
    if (path.length > 0) {
      input.clickPath = path;
      input.lastClickAt = performance.now();
    } else {
      callbacks.onBlockedClick();
    }
  });
  return input;
}

export function pumpClickPath(state, input, onStep, now) {
  const world = state.world;
  if (!world || input.clickPath.length === 0) return;
  if (world.won || world.driedOut || world.paused) {
    input.clickPath = [];
    return;
  }
  if (now - input.lastClickAt < 130) return;
  const next = input.clickPath[0];
  const dx = Math.sign(next.x - world.player.x);
  const dy = Math.sign(next.y - world.player.y);
  const before = { x: world.player.x, y: world.player.y };
  const moved = stepPlayer(world, dx, dy);
  input.lastClickAt = now;
  if (moved) {
    onStep(world.lastEvent);
    if (world.player.x === next.x && world.player.y === next.y) input.clickPath.shift();
    else input.clickPath = [];
  } else {
    const stuck = world.player.x === before.x && world.player.y === before.y;
    if (stuck) input.clickPath = [];
  }
}
