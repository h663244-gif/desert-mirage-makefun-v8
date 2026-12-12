// Desert Mirage — deterministic screenshot scenes.
// Each ?shot= scene stages a fresh seeded world and plays the real
// rules forward, so every screenshot is exactly what real play shows:
// cover, mid-run, a sand wall caught mid-shift, and the win overlay.
import { createWorld, findPath, stepPlayer, shiftSand, waitStep, driftAt, isWallCell, exitSealed } from './world.js';
import { cellKey } from './maze.js';

// Breadth-first route that treats sand drifts as passable: used only to
// walk to the frontier when every drift-free route is blocked, so the
// walker waits beside the drift instead of at the start.
export function findPathThroughDrifts(world, from, to) {
  const startKey = cellKey(from.x, from.y);
  if (startKey === cellKey(to.x, to.y)) return [];
  const queue = [{ ...from }];
  const cameFrom = new Map([[startKey, null]]);
  const dirs = [
    { dx: 0, dy: -1 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
  ];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const d of dirs) {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;
      const key = cellKey(nx, ny);
      if (cameFrom.has(key)) continue;
      const isGoal = nx === to.x && ny === to.y;
      if (!isGoal && isWallCell(world, nx, ny)) continue;
      if (isGoal && isWallCell(world, nx, ny)) continue;
      if (!isGoal && nx === world.exit.x && ny === world.exit.y && exitSealed(world)) continue;
      cameFrom.set(key, { ...current });
      if (isGoal) {
        const path = [];
        let step = { x: nx, y: ny };
        while (step && cellKey(step.x, step.y) !== startKey) {
          path.unshift(step);
          step = cameFrom.get(cellKey(step.x, step.y));
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return [];
}

export function autopilotStep(world) {
  const targets = world.scarabs.filter((s) => !s.taken);
  const goals = targets.length > 0 ? targets : [world.exit];
  let best = null;
  for (const goal of goals) {
    const path = findPath(world, world.player, goal);
    if (path.length > 0 && (!best || path.length < best.length)) best = path;
  }
  if (best) {
    const next = best[0];
    stepPlayer(world, Math.sign(next.x - world.player.x), Math.sign(next.y - world.player.y));
    return !world.won && !world.driedOut;
  }
  // Every drift-free route is blocked: walk to the frontier, then wait
  // beside the drift for the dunes to shift and open the way.
  let frontier = null;
  for (const goal of goals) {
    const path = findPathThroughDrifts(world, world.player, goal);
    if (path.length > 0 && (!frontier || path.length < frontier.length)) frontier = path;
  }
  if (frontier) {
    const next = frontier[0];
    if (driftAt(world, next.x, next.y)) {
      waitStep(world);
    } else {
      stepPlayer(world, Math.sign(next.x - world.player.x), Math.sign(next.y - world.player.y));
    }
    return !world.won && !world.driedOut;
  }
  waitStep(world);
  return !world.won && !world.driedOut;
}

export function solveWorld(world, maxSteps) {
  let steps = 0;
  while (!world.won && !world.driedOut && steps < maxSteps) {
    if (!autopilotStep(world)) break;
    steps += 1;
  }
  return steps;
}

export function applyShot(world, shotName) {
  if (shotName === 'start') {
    return world;
  }
  if (shotName === 'play') {
    let guard = 0;
    while (world.scarabsFound < 1 && guard < 120) {
      autopilotStep(world);
      guard += 1;
    }
    guard = 0;
    while (world.steps < 14 && guard < 60) {
      autopilotStep(world);
      guard += 1;
    }
    if (world.started) world.startedAt = performance.now() - 83000;
    world.message = 'Scarab found! Quicksand ahead costs double moves — skirt it or pay.';
    world.messageUntil = performance.now() + 90000;
    return world;
  }
  if (shotName === 'shift') {
    let guard = 0;
    while (world.steps < 8 && guard < 60) {
      autopilotStep(world);
      guard += 1;
    }
    shiftSand(world);
    world.shiftAnimT = 0.5;
    world.shiftHold = true;
    if (world.started) world.startedAt = performance.now() - 127000;
    world.message = 'The dunes shift! A sand wall slides one tile.';
    world.messageUntil = performance.now() + 90000;
    return world;
  }
  if (shotName === 'win') {
    world.started = true;
    world.startedAt = performance.now() - 101000;
    solveWorld(world, 500);
    return world;
  }
  return world;
}

export function shotWorld(levelIndex, shotName) {
  const world = createWorld(levelIndex, 0);
  return applyShot(world, shotName);
}
