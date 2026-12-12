// Desert Mirage — maze generation.
// Recursive-backtracker carving on an odd grid, then braiding: a few
// extra walls are opened so every maze has loops and no single blocked
// corridor can seal the route when a sand drift slides across it.
import { makeRng, shuffleInPlace } from './rng.js';

export function cellKey(x, y) {
  return `${x},${y}`;
}

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  // true = dune wall, false = open sand corridor.
  const walls = Array.from({ length: rows }, () => Array(cols).fill(true));
  const stack = [{ x: 1, y: 1 }];
  walls[1][1] = false;
  const seen = new Set([cellKey(1, 1)]);
  const directions = [
    { dx: 0, dy: -2 },
    { dx: 0, dy: 2 },
    { dx: -2, dy: 0 },
    { dx: 2, dy: 0 },
  ];
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = shuffleInPlace(rng, directions.slice()).filter((d) => {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;
      return nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && !seen.has(cellKey(nx, ny));
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[0];
    const midX = current.x + pick.dx / 2;
    const midY = current.y + pick.dy / 2;
    const nx = current.x + pick.dx;
    const ny = current.y + pick.dy;
    walls[midY][midX] = false;
    walls[ny][nx] = false;
    seen.add(cellKey(nx, ny));
    stack.push({ x: nx, y: ny });
  }
  braidMaze(walls, cols, rows, rng);
  return { walls, start: { x: 1, y: 1 }, exit: { x: cols - 2, y: rows - 2 } };
}

export function braidMaze(walls, cols, rows, rng) {
  // Open a wall between two corridors wherever a dead end can gain a loop.
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      if (walls[y][x]) continue;
      const open = neighboursOpen(walls, x, y);
      if (open.length !== 1) continue;
      const wallSides = [
        { dx: 0, dy: -1 },
        { dx: 0, dy: 1 },
        { dx: -1, dy: 0 },
        { dx: 1, dy: 0 },
      ].filter((d) => {
        const wx = x + d.dx;
        const wy = y + d.dy;
        const bx = x + d.dx * 2;
        const by = y + d.dy * 2;
        return bx > 0 && by > 0 && bx < cols - 1 && by < rows - 1 && walls[wy][wx] && !walls[by][bx];
      });
      if (wallSides.length > 0 && rng() < 0.45) {
        const pick = wallSides[Math.floor(rng() * wallSides.length)];
        walls[y + pick.dy][x + pick.dx] = false;
      }
    }
  }
}

export function neighboursOpen(walls, x, y) {
  const found = [];
  const dirs = [
    { dx: 0, dy: -1 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
  ];
  for (const d of dirs) {
    if (!walls[y + d.dy][x + d.dx]) found.push({ x: x + d.dx, y: y + d.dy });
  }
  return found;
}

export function corridorCells(walls, cols, rows) {
  const cells = [];
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      if (!walls[y][x]) cells.push({ x, y });
    }
  }
  return cells;
}
