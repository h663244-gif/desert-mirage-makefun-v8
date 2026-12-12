// Desert Mirage — articulation points of the corridor graph.
// A corridor cell is a bridge (cut vertex) when removing it splits the
// maze: a sand drift sitting there would seal a whole wing. Drifts are
// barred from bridge cells, in placement and in movement, so the maze
// minus its drifts always stays connected.
import { cellKey } from './maze.js';

export function findBridgeCells(walls, cols, rows) {
  const neighbours = new Map();
  const nodes = [];
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      if (walls[y][x]) continue;
      const key = cellKey(x, y);
      nodes.push(key);
      const list = [];
      for (const d of [
        { dx: 0, dy: -1 },
        { dx: 0, dy: 1 },
        { dx: -1, dy: 0 },
        { dx: 1, dy: 0 },
      ]) {
        const nx = x + d.dx;
        const ny = y + d.dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || walls[ny][nx]) continue;
        list.push(cellKey(nx, ny));
      }
      neighbours.set(key, list);
    }
  }
  const bridges = new Set();
  const disc = new Map();
  const low = new Map();
  const parent = new Map();
  let timer = 0;
  function visit(node, isRoot) {
    disc.set(node, timer);
    low.set(node, timer);
    timer += 1;
    let children = 0;
    for (const next of neighbours.get(node) || []) {
      if (!disc.has(next)) {
        parent.set(next, node);
        children += 1;
        visit(next, false);
        low.set(node, Math.min(low.get(node), low.get(next)));
        if (!isRoot && low.get(next) >= disc.get(node)) bridges.add(node);
      } else if (next !== parent.get(node)) {
        low.set(node, Math.min(low.get(node), disc.get(next)));
      }
    }
    if (isRoot && children > 1) bridges.add(node);
  }
  for (const node of nodes) {
    if (!disc.has(node)) visit(node, true);
  }
  return bridges;
}
