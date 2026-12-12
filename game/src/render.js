// Desert Mirage — drawing the maze on the main canvas.
// Sand corridors, dune walls, quicksand, oases, scarabs, the pyramid
// exit, the sliding sand drifts, and the explorer. No images: every
// shape is drawn with canvas paths, so the game needs no assets.
import { PALETTE, TUNING } from './config.js';
import { cellKey } from './maze.js';
import { driftAt, scarabAt, oasisAt, exitSealed } from './world.js';

function hashSpeckle(x, y, i) {
  let h = (x * 374761393 + y * 668265263 + i * 974634211) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return h / 4294967296;
}

export function drawMaze(ctx, world, canvas, now) {
  const cols = world.cols;
  const rows = world.rows;
  const cell = Math.floor(Math.min((canvas.width - 16) / cols, (canvas.height - 16) / rows));
  const offsetX = Math.floor((canvas.width - cell * cols) / 2);
  const offsetY = Math.floor((canvas.height - cell * rows) / 2);
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#f7e3ae');
  gradient.addColorStop(1, '#e3bd72');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const px = offsetX + x * cell;
      const py = offsetY + y * cell;
      if (world.walls[y][x]) {
        drawDuneWall(ctx, px, py, cell, x, y);
      } else {
        drawSandFloor(ctx, px, py, cell, x, y);
      }
    }
  }
  for (const key of world.quicksand) {
    const [x, y] = key.split(',').map(Number);
    drawQuicksand(ctx, offsetX + x * cell, offsetY + y * cell, cell, now, x, y);
  }
  for (const oasis of world.oases) {
    drawOasis(ctx, offsetX + oasis.x * cell, offsetY + oasis.y * cell, cell, now);
  }
  for (const scarab of world.scarabs) {
    if (!scarab.taken) drawScarab(ctx, offsetX + scarab.x * cell, offsetY + scarab.y * cell, cell, now);
  }
  drawPyramidExit(ctx, world, offsetX + world.exit.x * cell, offsetY + world.exit.y * cell, cell, now);
  for (const drift of world.drifts) {
    const t = world.shifting ? Math.min(1, world.shiftAnimT) : 1;
    const drawX = drift.fromX + (drift.x - drift.fromX) * t;
    const drawY = drift.fromY + (drift.y - drift.fromY) * t;
    drawSandDrift(ctx, offsetX + drawX * cell, offsetY + drawY * cell, cell, now);
  }
  drawHintPath(ctx, world, offsetX, offsetY, cell, now);
  drawPlayer(ctx, world, offsetX, offsetY, cell, now);
  drawShiftBanner(ctx, world, canvas);
  return { cell, offsetX, offsetY };
}

function drawSandFloor(ctx, px, py, cell, x, y) {
  ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.sandLight : PALETTE.sand;
  ctx.fillRect(px, py, cell, cell);
  ctx.fillStyle = 'rgba(160, 120, 50, 0.18)';
  for (let i = 0; i < 3; i += 1) {
    const sx = px + 4 + hashSpeckle(x, y, i) * (cell - 8);
    const sy = py + 4 + hashSpeckle(x, y, i + 9) * (cell - 8);
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1, cell * 0.03), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDuneWall(ctx, px, py, cell, x, y) {
  ctx.fillStyle = PALETTE.wall;
  ctx.fillRect(px, py, cell, cell);
  ctx.fillStyle = PALETTE.wallTop;
  ctx.fillRect(px, py, cell, Math.max(3, cell * 0.16));
  ctx.fillStyle = PALETTE.wallShade;
  ctx.beginPath();
  ctx.moveTo(px, py + cell);
  ctx.lineTo(px + cell * 0.5, py + cell * 0.35);
  ctx.lineTo(px + cell, py + cell);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 38, 8, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px + cell * 0.2, py + cell * 0.62);
  ctx.quadraticCurveTo(px + cell * 0.5, py + cell * 0.5, px + cell * 0.8, py + cell * 0.62);
  ctx.stroke();
}

function drawQuicksand(ctx, px, py, cell, now, x, y) {
  const pulse = 0.5 + 0.5 * Math.sin(now / 500 + x + y);
  ctx.fillStyle = PALETTE.quicksand;
  ctx.beginPath();
  ctx.ellipse(px + cell / 2, py + cell / 2, cell * 0.38, cell * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(90, 58, 10, ${0.45 + pulse * 0.3})`;
  ctx.lineWidth = Math.max(1.5, cell * 0.05);
  ctx.beginPath();
  ctx.ellipse(px + cell / 2, py + cell / 2, cell * 0.26, cell * 0.19, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(px + cell / 2, py + cell / 2, cell * 0.13, cell * 0.09, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawOasis(ctx, px, py, cell, now) {
  const wobble = Math.sin(now / 600) * cell * 0.02;
  ctx.fillStyle = PALETTE.oasis;
  ctx.beginPath();
  ctx.ellipse(px + cell / 2, py + cell / 2 + wobble, cell * 0.36, cell * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.oasisDeep;
  ctx.beginPath();
  ctx.ellipse(px + cell / 2, py + cell / 2 + wobble, cell * 0.2, cell * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.palm;
  ctx.lineWidth = Math.max(2, cell * 0.06);
  ctx.beginPath();
  ctx.moveTo(px + cell * 0.18, py + cell * 0.28);
  ctx.lineTo(px + cell * 0.18, py + cell * 0.08);
  ctx.stroke();
  ctx.fillStyle = PALETTE.palm;
  for (let i = 0; i < 4; i += 1) {
    const angle = -Math.PI / 2 + (i - 1.5) * 0.5;
    ctx.beginPath();
    ctx.ellipse(
      px + cell * 0.18 + Math.cos(angle) * cell * 0.14,
      py + cell * 0.08 + Math.sin(angle) * cell * 0.14,
      cell * 0.12,
      cell * 0.05,
      angle,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}

function drawScarab(ctx, px, py, cell, now) {
  const bob = Math.sin(now / 350 + px) * cell * 0.04;
  const cx = px + cell / 2;
  const cy = py + cell / 2 + bob;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 0.5);
  glow.addColorStop(0, 'rgba(255, 210, 63, 0.55)');
  glow.addColorStop(1, 'rgba(255, 210, 63, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px, py, cell, cell);
  ctx.fillStyle = PALETTE.goldDeep;
  ctx.beginPath();
  ctx.ellipse(cx, cy, cell * 0.22, cell * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.ellipse(cx, cy, cell * 0.13, cell * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(1.5, cell * 0.04);
  ctx.beginPath();
  ctx.moveTo(cx, cy - cell * 0.26);
  ctx.lineTo(cx, cy + cell * 0.26);
  ctx.stroke();
  for (const side of [-1, 1]) {
    for (let leg = 0; leg < 3; leg += 1) {
      ctx.beginPath();
      ctx.moveTo(cx + side * cell * 0.12, cy - cell * 0.14 + leg * cell * 0.14);
      ctx.lineTo(cx + side * cell * 0.32, cy - cell * 0.2 + leg * cell * 0.16);
      ctx.stroke();
    }
  }
}

function drawPyramidExit(ctx, world, px, py, cell, now) {
  const sealed = exitSealed(world);
  const pulse = sealed ? 0.35 : 0.6 + 0.4 * Math.sin(now / 300);
  const glow = ctx.createRadialGradient(px + cell / 2, py + cell / 2, 2, px + cell / 2, py + cell / 2, cell * 0.62);
  glow.addColorStop(0, sealed ? 'rgba(160, 130, 60, 0.4)' : `rgba(255, 210, 63, ${pulse})`);
  glow.addColorStop(1, 'rgba(255, 210, 63, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px, py, cell, cell);
  ctx.fillStyle = sealed ? '#8a6a2a' : PALETTE.pyramid;
  ctx.beginPath();
  ctx.moveTo(px + cell * 0.5, py + cell * 0.08);
  ctx.lineTo(px + cell * 0.84, py + cell * 0.68);
  ctx.lineTo(px + cell * 0.16, py + cell * 0.68);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = sealed ? '#5d4517' : '#c98a12';
  ctx.beginPath();
  ctx.moveTo(px + cell * 0.5, py + cell * 0.08);
  ctx.lineTo(px + cell * 0.84, py + cell * 0.68);
  ctx.lineTo(px + cell * 0.5, py + cell * 0.68);
  ctx.closePath();
  ctx.fill();
  // Label bar under the pyramid, full cell width so EXIT / SEALED
  // always fits and reads at a glance.
  ctx.fillStyle = 'rgba(43, 28, 10, 0.92)';
  ctx.fillRect(px + 1, py + cell * 0.72, cell - 2, cell * 0.24);
  ctx.fillStyle = sealed ? '#e8d9a8' : PALETTE.gold;
  ctx.font = `bold ${Math.max(8, Math.floor(cell * 0.17))}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sealed ? 'SEALED' : 'EXIT', px + cell * 0.5, py + cell * 0.84);
}

function drawSandDrift(ctx, px, py, cell, now) {
  const sway = Math.sin(now / 700) * cell * 0.02;
  ctx.fillStyle = PALETTE.drift;
  ctx.beginPath();
  ctx.moveTo(px + cell * 0.06, py + cell * 0.9);
  ctx.quadraticCurveTo(px + cell * 0.5, py + cell * 0.05 + sway, px + cell * 0.94, py + cell * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.driftShade;
  ctx.lineWidth = Math.max(1.5, cell * 0.04);
  ctx.beginPath();
  ctx.moveTo(px + cell * 0.22, py + cell * 0.62);
  ctx.quadraticCurveTo(px + cell * 0.5, py + cell * 0.5, px + cell * 0.78, py + cell * 0.62);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px + cell * 0.34, py + cell * 0.42);
  ctx.quadraticCurveTo(px + cell * 0.5, py + cell * 0.34, px + cell * 0.66, py + cell * 0.42);
  ctx.stroke();
  ctx.fillStyle = '#6b4a12';
  ctx.font = `bold ${Math.max(8, Math.floor(cell * 0.18))}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SAND', px + cell * 0.5, py + cell * 0.72);
}

function drawHintPath(ctx, world, offsetX, offsetY, cell, now) {
  if (!world.hintPath || world.hintPath.length === 0) return;
  if (now > world.hintUntil) {
    world.hintPath = [];
    return;
  }
  const blink = 0.45 + 0.35 * Math.sin(now / 180);
  ctx.fillStyle = `rgba(46, 157, 180, ${blink})`;
  for (const step of world.hintPath) {
    const px = offsetX + step.x * cell;
    const py = offsetY + step.y * cell;
    ctx.beginPath();
    ctx.arc(px + cell / 2, py + cell / 2, cell * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, world, offsetX, offsetY, cell, now) {
  const t = Math.min(1, (now - world.slideStart) / TUNING.slideMs);
  const ease = t * t * (3 - 2 * t);
  const drawX = world.playerPrev.x + (world.player.x - world.playerPrev.x) * ease;
  const drawY = world.playerPrev.y + (world.player.y - world.playerPrev.y) * ease;
  const cx = offsetX + drawX * cell + cell / 2;
  const cy = offsetY + drawY * cell + cell / 2;
  const bob = Math.sin(now / 240) * cell * 0.02;
  ctx.fillStyle = 'rgba(60, 38, 8, 0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + cell * 0.34, cell * 0.26, cell * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(cx, cy + bob, cell * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.hat;
  ctx.beginPath();
  ctx.ellipse(cx, cy + bob - cell * 0.1, cell * 0.34, cell * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy + bob - cell * 0.14, cell * 0.18, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#2b1c0a';
  ctx.beginPath();
  ctx.arc(cx - cell * 0.09, cy + bob - cell * 0.02, cell * 0.035, 0, Math.PI * 2);
  ctx.arc(cx + cell * 0.09, cy + bob - cell * 0.02, cell * 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b1c0a';
  ctx.lineWidth = Math.max(1.5, cell * 0.04);
  ctx.beginPath();
  ctx.arc(cx, cy + bob + cell * 0.06, cell * 0.08, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

function drawShiftBanner(ctx, world, canvas) {
  if (!world.shifting) return;
  ctx.fillStyle = 'rgba(43, 28, 10, 0.85)';
  ctx.fillRect(0, 0, canvas.width, 30);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('~ THE DUNES ARE SHIFTING ~', canvas.width / 2, 16);
}

export function cellFromPoint(world, geometry, clientX, clientY, rect) {
  const scaleX = geometry.canvasWidth / rect.width;
  const scaleY = geometry.canvasHeight / rect.height;
  const canvasX = (clientX - rect.left) * scaleX;
  const canvasY = (clientY - rect.top) * scaleY;
  const gx = Math.floor((canvasX - geometry.offsetX) / geometry.cell);
  const gy = Math.floor((canvasY - geometry.offsetY) / geometry.cell);
  if (gx < 0 || gy < 0 || gx >= world.cols || gy >= world.rows) return null;
  return { x: gx, y: gy };
}
