// The right-hand panel: a paper garden map that fills in green and
// flowers exactly where the gardener has walked, plus the big timed
// and counted HUD numbers (time, steps, explored, seeds).
import { LAYOUT, roundedRect } from './render-maze.js';
import { cellKey } from './maze-generator.js';
import { exploredPercent } from './garden-state.js';
import { formatTime } from './scoring.js';

const INK = '#24301f';
const HEDGE = '#2e6b34';
const PAPER = '#fff8ea';
const EXIT_PINK = '#e83e7a';
const FONT = 'Arial, Helvetica, sans-serif';

export function drawGardenMap(ctx, state) {
  const panel = LAYOUT.mapPanel;
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = HEDGE;
  ctx.lineWidth = 3;
  roundedRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '900 30px ' + FONT;
  ctx.fillText('GARDEN MAP', panel.x + panel.w / 2, panel.y + 42);
  ctx.fillStyle = '#5a6b4d';
  ctx.font = '600 15px ' + FONT;
  ctx.fillText('fills in as you walk', panel.x + panel.w / 2, panel.y + 64);
  const mapBottom = drawMapCells(ctx, state);
  drawHud(ctx, state, mapBottom + 26);
}

function drawMapCells(ctx, state) {
  const panel = LAYOUT.mapPanel;
  const cell = Math.min(308 / state.maze.cols, 224 / state.maze.rows);
  const w = cell * state.maze.cols;
  const h = cell * state.maze.rows;
  const ox = panel.x + (panel.w - w) / 2;
  const oy = panel.y + 78;
  ctx.fillStyle = '#f3e8cf';
  roundedRect(ctx, ox - 8, oy - 8, w + 16, h + 16, 10);
  ctx.fill();
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      const key = cellKey(x, y);
      const explored = state.explored.has(key);
      ctx.fillStyle = explored ? '#58a05c' : PAPER;
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      if (explored && cell >= 9) {
        ctx.fillStyle = state.wilted.has(key) ? '#9a8fa8' : '#ffd7e6';
        ctx.beginPath();
        ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, Math.max(1.6, cell * 0.16), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.strokeStyle = 'rgba(46,107,52,0.55)';
  ctx.lineWidth = Math.max(1, cell * 0.09);
  ctx.beginPath();
  for (const mazeCell of state.maze.cells) {
    if (!state.explored.has(cellKey(mazeCell.x, mazeCell.y))) continue;
    const x0 = ox + mazeCell.x * cell;
    const y0 = oy + mazeCell.y * cell;
    if (mazeCell.walls.n) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
    if (mazeCell.walls.s) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
    if (mazeCell.walls.w) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
    if (mazeCell.walls.e) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,107,77,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(ox, oy, w, h);
  for (const key of state.markers) {
    const [x, y] = key.split(',').map(Number);
    ctx.fillStyle = '#ffd23e';
    ctx.strokeStyle = '#8a5a33';
    ctx.beginPath();
    ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, Math.max(3, cell * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  const exitX = ox + (state.maze.exit.x + 0.5) * cell;
  const exitY = oy + (state.maze.exit.y + 0.5) * cell;
  star(ctx, exitX, exitY, Math.max(8, cell * 0.62), EXIT_PINK);
  for (const bee of state.bees) {
    ctx.fillStyle = '#ffd23e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ox + bee.x * cell, oy + bee.y * cell, Math.max(3.5, cell * 0.28), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd23e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(ox + state.player.x * cell, oy + state.player.y * cell, Math.max(5, cell * 0.4), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  return oy + h + 8;
}

function drawHud(ctx, state, top) {
  const panel = LAYOUT.mapPanel;
  const left = panel.x + 28;
  const mid = panel.x + 208;
  hudNumber(ctx, left, top, 'TIME', formatTime(state.time));
  hudNumber(ctx, mid, top, 'STEPS', String(state.steps));
  const exploredY = top + 92;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5a6b4d';
  ctx.font = '800 15px ' + FONT;
  ctx.fillText('EXPLORED', left, exploredY);
  ctx.fillStyle = INK;
  ctx.font = '900 40px ' + FONT;
  ctx.fillText(exploredPercent(state) + '%', left, exploredY + 42);
  const barX = left + 128;
  const barW = panel.x + panel.w - 28 - barX;
  ctx.fillStyle = '#e8ddc8';
  roundedRect(ctx, barX, exploredY + 16, barW, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#58a05c';
  const fillW = Math.max(0, (barW * exploredPercent(state)) / 100);
  if (fillW > 4) {
    roundedRect(ctx, barX, exploredY + 16, fillW, 18, 9);
    ctx.fill();
  }
  const rowY = exploredY + 82;
  ctx.fillStyle = '#5a6b4d';
  ctx.font = '800 15px ' + FONT;
  ctx.fillText('SEEDS', left, rowY);
  ctx.fillText('WILTED', mid, rowY);
  for (let i = 0; i < state.level.seeds; i++) {
    const cx = left + 12 + i * 26;
    const cy = rowY + 26;
    if (i < state.seedsLeft) {
      ctx.fillStyle = '#ffd23e';
      ctx.strokeStyle = '#8a5a33';
    } else {
      ctx.fillStyle = '#e8ddc8';
      ctx.strokeStyle = '#b8a888';
    }
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 9, 12, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#9a8fa8';
  ctx.font = '900 34px ' + FONT;
  ctx.fillText(String(state.wilted.size), mid, rowY + 38);
  ctx.fillStyle = '#5a6b4d';
  ctx.font = '600 14px ' + FONT;
  ctx.fillText('Pink star = exit · Yellow dot = you / seed marker', left, rowY + 72);
}

function hudNumber(ctx, x, y, label, value) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5a6b4d';
  ctx.font = '800 15px ' + FONT;
  ctx.fillText(label, x, y);
  ctx.fillStyle = INK;
  ctx.font = '900 41px ' + FONT;
  ctx.fillText(value, x, y + 48);
}

function star(ctx, cx, cy, r, colour) {
  ctx.fillStyle = colour;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = cx + Math.cos(a) * radius;
    const py = cy + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}
