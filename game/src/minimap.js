// Desert Mirage — the fog-of-war minimap.
// Only cells the explorer has walked near are drawn; everything else
// stays dark sand, so the map visibly fills in as the run goes on.
import { PALETTE } from './config.js';
import { cellKey } from './maze.js';
import { driftAt, scarabAt, oasisAt } from './world.js';

export function drawMinimap(ctx, world, canvas) {
  const cols = world.cols;
  const rows = world.rows;
  const cell = Math.min(canvas.width / cols, canvas.height / rows);
  const offsetX = (canvas.width - cell * cols) / 2;
  const offsetY = (canvas.height - cell * rows) / 2;
  ctx.fillStyle = '#1d1408';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (!world.explored.has(cellKey(x, y))) continue;
      const px = offsetX + x * cell;
      const py = offsetY + y * cell;
      if (world.walls[y][x]) {
        ctx.fillStyle = PALETTE.wallShade;
      } else if (world.quicksand.has(cellKey(x, y))) {
        ctx.fillStyle = PALETTE.quicksand;
      } else {
        ctx.fillStyle = PALETTE.sand;
      }
      ctx.fillRect(px, py, Math.ceil(cell), Math.ceil(cell));
    }
  }
  for (const scarab of world.scarabs) {
    if (scarab.taken) continue;
    if (!world.explored.has(cellKey(scarab.x, scarab.y))) continue;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(offsetX + scarab.x * cell, offsetY + scarab.y * cell, cell, cell);
  }
  for (const oasis of world.oases) {
    if (!world.explored.has(cellKey(oasis.x, oasis.y))) continue;
    ctx.fillStyle = PALETTE.oasis;
    ctx.fillRect(offsetX + oasis.x * cell, offsetY + oasis.y * cell, cell, cell);
  }
  for (const drift of world.drifts) {
    if (!world.explored.has(cellKey(drift.x, drift.y))) continue;
    ctx.fillStyle = PALETTE.driftShade;
    ctx.fillRect(offsetX + drift.x * cell, offsetY + drift.y * cell, cell, cell);
  }
  const exitSeen = world.explored.has(cellKey(world.exit.x, world.exit.y));
  if (exitSeen) {
    ctx.fillStyle = PALETTE.pyramid;
    ctx.fillRect(offsetX + world.exit.x * cell, offsetY + world.exit.y * cell, cell, cell);
    ctx.fillStyle = '#3a2405';
    ctx.font = `bold ${Math.max(7, Math.floor(cell * 0.7))}px Verdana, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E', offsetX + world.exit.x * cell + cell / 2, offsetY + world.exit.y * cell + cell / 2);
  }
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#3a2405';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(
    offsetX + world.player.x * cell + cell / 2,
    offsetY + world.player.y * cell + cell / 2,
    Math.max(3, cell * 0.45),
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 210, 63, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(offsetX, offsetY, cell * cols, cell * rows);
}
