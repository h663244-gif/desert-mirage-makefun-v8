// Desert Mirage — the rules of a run.
// Owns the maze, the player, scarabs, quicksand, oases, the water meter,
// the shifting sand drifts, fog-of-war reveal, and win / dried-out states.
// Rendering and input live elsewhere; this file never touches the DOM.
import { LEVELS, TUNING } from './config.js';
import { generateMaze, neighboursOpen, corridorCells, cellKey } from './maze.js';
import { findBridgeCells } from './bridges.js';
import { makeRng, shuffleInPlace } from './rng.js';

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function createWorld(levelIndex, seedOffset) {
  const level = LEVELS[levelIndex];
  const seed = level.seed + (seedOffset || 0);
  const { walls, start, exit } = generateMaze(level.cols, level.rows, seed);
  const rng = makeRng(seed + 77);
  const world = {
    levelIndex,
    level,
    cols: level.cols,
    rows: level.rows,
    walls,
    start: { ...start },
    exit: { ...exit },
    player: { ...start },
    playerPrev: { ...start },
    slideStart: 0,
    scarabs: [],
    scarabTotal: level.scarabs,
    scarabsFound: 0,
    quicksand: new Set(),
    oases: [],
    drifts: [],
    moves: 0,
    steps: 0,
    water: level.water,
    started: false,
    startedAt: 0,
    timePenaltyMs: 0,
    finishedMs: 0,
    movesSinceShift: 0,
    shiftCount: 0,
    shifting: false,
    shiftAnimT: 1,
    shiftHold: false,
    explored: new Set(),
    hintPath: [],
    hintUntil: 0,
    message: 'Find the scarabs. The pyramid opens when every scarab is yours.',
    messageUntil: 0,
    won: false,
    driedOut: false,
    paused: false,
    soundOn: true,
    lastEvent: '',
  };
  // Bridge cells (cut vertices) are computed before features are
  // placed, so sand drifts can be barred from them. The union of the
  // bridges of the full graph and of the graph with the sealed exit
  // removed covers both phases of a run: collecting scarabs, and
  // reaching the exit once it opens.
  const wallsNoExit = walls.map((row) => row.slice());
  wallsNoExit[exit.y][exit.x] = true;
  world.bridges = new Set([
    ...findBridgeCells(walls, level.cols, level.rows),
    ...findBridgeCells(wallsNoExit, level.cols, level.rows),
  ]);
  placeFeatures(world, rng);
  // Safety: never ask for more scarabs than were actually placed.
  world.scarabTotal = Math.max(1, world.scarabs.length);
  revealAround(world);
  return world;
}

export function placeFeatures(world, rng) {
  const { walls, cols, rows, start, exit, level } = world;
  // Scarabs must be reachable WITHOUT passing through the exit cell:
  // the exit stays sealed until every scarab is collected, so a scarab
  // in a spur behind the exit could never be collected at all.
  const reachable = new Set([cellKey(start.x, start.y)]);
  const frontier = [{ ...start }];
  while (frontier.length > 0) {
    const current = frontier.pop();
    for (const d of [
      { dx: 0, dy: -1 },
      { dx: 0, dy: 1 },
      { dx: -1, dy: 0 },
      { dx: 1, dy: 0 },
    ]) {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;
      if (nx === exit.x && ny === exit.y) continue;
      if (isWallCell(world, nx, ny)) continue;
      const key = cellKey(nx, ny);
      if (reachable.has(key)) continue;
      reachable.add(key);
      frontier.push({ x: nx, y: ny });
    }
  }
  const corridors = corridorCells(walls, cols, rows).filter(
    (c) =>
      reachable.has(cellKey(c.x, c.y)) &&
      manhattan(c, start) > 2 &&
      manhattan(c, exit) > 1 &&
      !(c.x === exit.x && c.y === exit.y),
  );
  const byDistance = corridors.slice().sort((a, b) => manhattan(b, start) - manhattan(a, start));
  const deadEnds = corridors.filter((c) => neighboursOpen(walls, c.x, c.y).length === 1);
  const farDeadEnds = deadEnds.slice().sort((a, b) => manhattan(b, start) - manhattan(a, start));
  const scarabSpots = [];
  for (const spot of farDeadEnds) {
    if (scarabSpots.length >= level.scarabs) break;
    if (manhattan(spot, start) < 4) continue;
    scarabSpots.push(spot);
  }
  for (const spot of byDistance) {
    if (scarabSpots.length >= level.scarabs) break;
    if (scarabSpots.some((s) => s.x === spot.x && s.y === spot.y)) continue;
    if (manhattan(spot, start) < 4) continue;
    scarabSpots.push(spot);
  }
  world.scarabs = scarabSpots.map((spot) => ({ ...spot, taken: false }));
  const taken = new Set(world.scarabs.map((s) => cellKey(s.x, s.y)));
  taken.add(cellKey(exit.x, exit.y));
  taken.add(cellKey(start.x, start.y));
  const shuffled = shuffleInPlace(rng, corridors.filter((c) => !taken.has(cellKey(c.x, c.y))));
  let quicksandLeft = level.quicksand;
  for (const spot of shuffled) {
    if (quicksandLeft <= 0) break;
    world.quicksand.add(cellKey(spot.x, spot.y));
    quicksandLeft -= 1;
  }
  const oasisSpots = shuffled
    .filter((c) => !world.quicksand.has(cellKey(c.x, c.y)))
    .filter((c, i) => i % 3 === 0)
    .slice(0, level.oases);
  world.oases = oasisSpots.map((spot) => ({ ...spot }));
  const oasisKeys = new Set(world.oases.map((o) => cellKey(o.x, o.y)));
  const driftBase = shuffled.filter(
    (c) => !world.quicksand.has(cellKey(c.x, c.y)) && !oasisKeys.has(cellKey(c.x, c.y)),
  );
  // Keep drifts separated so two of them cannot patrol the same
  // single-file corridor and trap the explorer behind a slow conga line.
  // Filters relax in stages — bridge cells stay barred at every stage —
  // so a level never ends up with no shifting sand at all.
  const driftSpots = [];
  const stages = [
    (c) => neighboursOpen(walls, c.x, c.y).length === 2 && !nearProtectedCell(world, c.x, c.y),
    (c) => neighboursOpen(walls, c.x, c.y).length === 2,
    (c) => true,
  ];
  for (const stage of stages) {
    if (driftSpots.length >= level.drifts) break;
    const stageCells = driftBase.filter(stage).filter((c) => !world.bridges.has(cellKey(c.x, c.y)));
    for (const minGap of [4, 3, 0]) {
      for (const spot of stageCells) {
        if (driftSpots.length >= level.drifts) break;
        if (driftSpots.some((s) => s.x === spot.x && s.y === spot.y)) continue;
        if (driftSpots.some((s) => manhattan(s, spot) < minGap)) continue;
        driftSpots.push(spot);
      }
      if (driftSpots.length >= level.drifts) break;
    }
  }
  const driftDirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];
  world.drifts = driftSpots.map((spot) => {
    // Point the drift at an open corridor neighbour, so it can move
    // from the very first shift instead of facing a wall forever.
    const openDir =
      driftDirs.find((d) => !isWallCell(world, spot.x + d.dx, spot.y + d.dy)) || driftDirs[0];
    return {
      x: spot.x,
      y: spot.y,
      fromX: spot.x,
      fromY: spot.y,
      dx: openDir.dx,
      dy: openDir.dy,
    };
  });
}

export function driftAt(world, x, y) {
  return world.drifts.find((d) => d.x === x && d.y === y) || null;
}

export function isWallCell(world, x, y) {
  if (x < 0 || y < 0 || x >= world.cols || y >= world.rows) return true;
  return world.walls[y][x];
}

export function scarabAt(world, x, y) {
  return world.scarabs.find((s) => !s.taken && s.x === x && s.y === y) || null;
}

export function oasisAt(world, x, y) {
  return world.oases.find((o) => o.x === x && o.y === y) || null;
}

export function exitSealed(world) {
  return world.scarabsFound < world.scarabTotal;
}

// True when a cell touches a scarab, an oasis, the exit or the start:
// sand drifts never sit there, so one can never be trapped beside a
// scarab with walls on its other sides, sealing the only corridor.
export function nearProtectedCell(world, x, y) {
  const protectedCells = [
    ...world.scarabs.filter((s) => !s.taken),
    ...world.oases,
    world.exit,
    world.start,
  ];
  return protectedCells.some((c) => Math.abs(c.x - x) + Math.abs(c.y - y) <= 1);
}

export function isPassable(world, x, y, forPath) {
  if (isWallCell(world, x, y)) return false;
  if (driftAt(world, x, y)) return false;
  if (forPath && x === world.exit.x && y === world.exit.y && exitSealed(world)) return false;
  return true;
}

export function findPath(world, from, to) {
  const startKey = cellKey(from.x, from.y);
  const goalKey = cellKey(to.x, to.y);
  if (startKey === goalKey) return [];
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
      if (!isGoal && !isPassable(world, nx, ny, true)) continue;
      if (isGoal && isWallCell(world, nx, ny)) continue;
      if (isGoal && driftAt(world, nx, ny)) continue;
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

export function revealAround(world) {
  const radius = TUNING.revealRadius;
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      if (Math.abs(dx) + Math.abs(dy) > radius) continue;
      const x = world.player.x + dx;
      const y = world.player.y + dy;
      if (x < 0 || y < 0 || x >= world.cols || y >= world.rows) continue;
      if (!world.walls[y][x] || Math.abs(dx) + Math.abs(dy) <= 1) {
        world.explored.add(cellKey(x, y));
      }
    }
  }
}

export function mapPercent(world) {
  let total = 0;
  for (let y = 0; y < world.rows; y += 1) {
    for (let x = 0; x < world.cols; x += 1) {
      if (!world.walls[y][x]) total += 1;
    }
  }
  let found = 0;
  for (const key of world.explored) {
    const [x, y] = key.split(',').map(Number);
    if (!world.walls[y][x]) found += 1;
  }
  return total === 0 ? 0 : Math.round((found / total) * 100);
}

export function shiftSand(world) {
  world.shiftCount += 1;
  world.shifting = true;
  world.shiftAnimT = 0;
  for (const drift of world.drifts) {
    drift.fromX = drift.x;
    drift.fromY = drift.y;
    // Try the current direction, then reverse, then each turn: a drift
    // facing walls on both sides turns instead of sealing its corridor
    // forever, so a blocked bridge always opens again.
    const candidates = [
      { dx: drift.dx, dy: drift.dy },
      { dx: -drift.dx, dy: -drift.dy },
      { dx: drift.dy, dy: drift.dx },
      { dx: -drift.dy, dy: -drift.dx },
    ];
    for (const dir of candidates) {
      const nx = drift.x + dir.dx;
      const ny = drift.y + dir.dy;
      const blocked =
        isWallCell(world, nx, ny) ||
        driftAt(world, nx, ny) ||
        nearProtectedCell(world, nx, ny) ||
        world.bridges.has(cellKey(nx, ny)) ||
        (nx === world.player.x && ny === world.player.y) ||
        (nx === world.exit.x && ny === world.exit.y) ||
        scarabAt(world, nx, ny) ||
        oasisAt(world, nx, ny);
      if (blocked) continue;
      drift.dx = dir.dx;
      drift.dy = dir.dy;
      drift.x = nx;
      drift.y = ny;
      break;
    }
  }
  world.message = 'The dunes shift! A sand wall slides one tile.';
  world.messageUntil = performance.now() + 2600;
  world.lastEvent = 'shift';
}

export function stepPlayer(world, dx, dy) {
  if (world.won || world.driedOut || world.paused) return false;
  const nx = world.player.x + dx;
  const ny = world.player.y + dy;
  if (isWallCell(world, nx, ny)) {
    world.lastEvent = 'bump';
    return false;
  }
  if (driftAt(world, nx, ny)) {
    world.message = 'A shifting sand wall blocks that corridor. Wait for the dunes, or go around.';
    world.messageUntil = performance.now() + 2600;
    world.lastEvent = 'blocked';
    return false;
  }
  if (nx === world.exit.x && ny === world.exit.y && exitSealed(world)) {
    world.message = `The pyramid is sealed — ${world.scarabTotal - world.scarabsFound} scarab(s) still sleep in the ruins.`;
    world.messageUntil = performance.now() + 2600;
    world.lastEvent = 'sealed';
    return false;
  }
  if (!world.started) {
    world.started = true;
    world.startedAt = performance.now();
  }
  const onQuicksand = world.quicksand.has(cellKey(nx, ny));
  world.playerPrev = { ...world.player };
  world.slideStart = performance.now();
  world.player = { x: nx, y: ny };
  world.steps += 1;
  world.moves += onQuicksand ? 2 : 1;
  world.water -= onQuicksand ? TUNING.waterPerQuicksand : TUNING.waterPerStep;
  world.movesSinceShift += 1;
  world.lastEvent = onQuicksand ? 'quicksand' : 'step';
  revealAround(world);
  const scarab = scarabAt(world, nx, ny);
  if (scarab) {
    scarab.taken = true;
    world.scarabsFound += 1;
    world.lastEvent = 'scarab';
    world.message =
      world.scarabsFound >= world.scarabTotal
        ? 'Every scarab is yours! The pyramid exit stands open.'
        : `Scarab ${world.scarabsFound} of ${world.scarabTotal}! The pyramid stirs.`;
    world.messageUntil = performance.now() + 2600;
  }
  const oasis = oasisAt(world, nx, ny);
  if (oasis && world.water < world.level.water) {
    world.water = Math.min(world.level.water, world.water + TUNING.oasisRestore);
    world.lastEvent = 'oasis';
    world.message = 'Oasis water! Your canteen refills.';
    world.messageUntil = performance.now() + 2600;
  }
  if (nx === world.exit.x && ny === world.exit.y && !exitSealed(world)) {
    const ms = elapsedMs(world);
    world.won = true;
    world.finishedMs = ms;
    world.message = 'You reached the pyramid!';
    world.lastEvent = 'win';
    return true;
  }
  if (world.water <= 0) {
    world.water = 0;
    const ms = elapsedMs(world);
    world.driedOut = true;
    world.finishedMs = ms;
    world.message = 'Your canteen ran dry in the desert.';
    world.lastEvent = 'dry';
    return true;
  }
  if (world.movesSinceShift >= world.level.shiftEvery) {
    world.movesSinceShift = 0;
    shiftSand(world);
  }
  return true;
}

export function waitStep(world) {
  // Waiting is the counterplay to shifting dunes: it counts as a move
  // and slides every sand wall one tile at once, but it costs no
  // water — the canteen drains only when the explorer actually walks.
  if (world.won || world.driedOut || world.paused) return false;
  if (!world.started) {
    world.started = true;
    world.startedAt = performance.now();
  }
  world.steps += 1;
  world.moves += 1;
  world.movesSinceShift = 0;
  world.lastEvent = 'wait';
  shiftSand(world);
  return true;
}

export function elapsedMs(world) {
  if (!world.started) return 0;
  if (world.won || world.driedOut) return world.finishedMs;
  return Math.max(0, performance.now() - world.startedAt + world.timePenaltyMs);
}

export function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function hintFor(world) {
  const target =
    world.scarabs.find((s) => !s.taken) ||
    (exitSealed(world) ? null : world.exit);
  if (!target) return [];
  const path = findPath(world, world.player, target);
  if (path.length > 0) {
    world.hintPath = path;
    world.hintUntil = performance.now() + 4000;
    world.timePenaltyMs += TUNING.hintPenaltyMs;
  }
  return path;
}

export function nearestTarget(world) {
  const open = world.scarabs.filter((s) => !s.taken);
  if (open.length > 0) return open;
  return [world.exit];
}
