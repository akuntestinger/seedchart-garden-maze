// Draws the main garden: hedge walls, sandy corridors that bloom where
// you have walked, wilted dead ends, the pink exit gate and the
// gardener. The still layer (ground, flowers, hedges) is cached on an
// offscreen canvas and only regrown when exploration changes.
import { cellHash, cellKey } from './maze-generator.js';
import { gateOpenness } from './update.js';
import { scoreRun, formatTime, formatScore } from './scoring.js';
import { exploredPercent } from './garden-state.js';

export const LAYOUT = {
  width: 1280,
  height: 800,
  mazePanel: { x: 24, y: 84, w: 848, h: 648 },
  mapPanel: { x: 892, y: 84, w: 364, h: 648 },
};

const INK = '#24301f';
const HEDGE = '#2e6b34';
const HEDGE_DARK = '#1f4d26';
const SAND = '#f2e3c2';
const SAND_PALE = '#e8ddc8';
const EXIT_PINK = '#e83e7a';
const FLOWER_COLOURS = ['#ff7fa5', '#ffb84d', '#8ecbff', '#c39bff', '#ff8a66'];
const FONT = 'Arial, Helvetica, sans-serif';

export function mazeGeometry(state) {
  const panel = LAYOUT.mazePanel;
  const cell = Math.min((panel.w - 36) / state.maze.cols, (panel.h - 36) / state.maze.rows);
  return {
    cell,
    ox: panel.x + (panel.w - cell * state.maze.cols) / 2,
    oy: panel.y + (panel.h - cell * state.maze.rows) / 2,
  };
}

export function cellAtPoint(state, px, py) {
  const geo = mazeGeometry(state);
  const x = Math.floor((px - geo.ox) / geo.cell);
  const y = Math.floor((py - geo.oy) / geo.cell);
  if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) return null;
  return { x, y };
}

const stillCache = new WeakMap();

export function drawMaze(ctx, state) {
  drawBackdrop(ctx, state);
  ctx.drawImage(stillLayer(state), 0, 0);
  const geo = mazeGeometry(state);
  drawAutoPath(ctx, state, geo);
  for (const gate of state.gates) drawGate(ctx, state, geo, gate);
  for (const bee of state.bees) drawBee(ctx, state, geo, bee);
  drawGardener(ctx, state, geo);
  if (state.time < state.stingFlashUntil) {
    ctx.fillStyle = 'rgba(232,62,122,0.16)';
    roundedRect(ctx, LAYOUT.mazePanel.x, LAYOUT.mazePanel.y, LAYOUT.mazePanel.w, LAYOUT.mazePanel.h, 18);
    ctx.fill();
  }
  drawMessage(ctx, state);
  if (state.finished) drawFinishPanel(ctx, state);
}

function stillLayer(state) {
  const signature = state.explored.size + ':' + state.markers.size + ':' + state.wilted.size;
  const cached = stillCache.get(state);
  if (cached && cached.signature === signature) return cached.canvas;
  const canvas = document.createElement('canvas');
  canvas.width = LAYOUT.width;
  canvas.height = LAYOUT.height;
  const ctx = canvas.getContext('2d');
  const geo = mazeGeometry(state);
  const panel = LAYOUT.mazePanel;
  ctx.fillStyle = SAND_PALE;
  roundedRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
  ctx.fill();
  ctx.save();
  roundedRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
  ctx.clip();
  drawGround(ctx, state, geo);
  drawMud(ctx, state, geo);
  drawFlowers(ctx, state, geo);
  drawMarkers(ctx, state, geo);
  drawHedges(ctx, state, geo);
  drawStartSign(ctx, state, geo);
  drawExitGate(ctx, state, geo);
  ctx.restore();
  ctx.strokeStyle = HEDGE_DARK;
  ctx.lineWidth = 3;
  roundedRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
  ctx.stroke();
  stillCache.set(state, { canvas, signature });
  return canvas;
}

function drawBackdrop(ctx, state) {
  ctx.fillStyle = '#f7ecd2';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  ctx.fillStyle = 'rgba(46,107,52,0.10)';
  for (let x = 18; x < LAYOUT.width; x += 46) {
    for (let y = 14; y < LAYOUT.height; y += 46) {
      ctx.beginPath();
      ctx.arc(x + ((y / 46) % 2) * 20, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '900 40px ' + FONT;
  ctx.fillText('SEEDCHART GARDEN', 26, 48);
  ctx.font = '600 17px ' + FONT;
  ctx.fillStyle = '#5a6b4d';
  ctx.fillText('the maze that blooms as you walk', 28, 72);
  const label = 'LEVEL ' + (state.levelIndex + 1) + '/3 · ' + state.level.name;
  ctx.font = '800 19px ' + FONT;
  const w = ctx.measureText(label).width + 34;
  ctx.fillStyle = HEDGE;
  roundedRect(ctx, LAYOUT.width - 24 - w, 18, w, 40, 20);
  ctx.fill();
  ctx.fillStyle = '#fff8ea';
  ctx.textAlign = 'center';
  ctx.fillText(label, LAYOUT.width - 24 - w / 2, 45);
  ctx.fillStyle = INK;
  ctx.font = '700 17px ' + FONT;
  ctx.fillText(
    'WASD / Arrows move · Click explored path to walk · Space / Right-click plant marker · Shift sprint · R restart',
    LAYOUT.width / 2,
    772,
  );
}

function drawGround(ctx, state, geo) {
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      const explored = state.explored.has(cellKey(x, y));
      ctx.fillStyle = explored ? SAND : SAND_PALE;
      ctx.fillRect(geo.ox + x * geo.cell, geo.oy + y * geo.cell, geo.cell + 1, geo.cell + 1);
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = explored ? 'rgba(255,255,255,0.14)' : 'rgba(120,100,60,0.05)';
        ctx.fillRect(geo.ox + x * geo.cell, geo.oy + y * geo.cell, geo.cell + 1, geo.cell + 1);
      }
    }
  }
}

function drawMud(ctx, state, geo) {
  for (const key of state.mud) {
    const [x, y] = key.split(',').map(Number);
    const cx = geo.ox + (x + 0.5) * geo.cell;
    const cy = geo.oy + (y + 0.5) * geo.cell;
    ctx.fillStyle = 'rgba(122,84,50,0.88)';
    for (const [dx, dy, r] of [[-0.16, 0.05, 0.3], [0.17, -0.08, 0.27], [0.02, 0.18, 0.24]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * geo.cell, cy + dy * geo.cell, r * geo.cell, r * 0.72 * geo.cell, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,240,210,0.5)';
    ctx.beginPath();
    ctx.ellipse(cx - 0.12 * geo.cell, cy - 0.08 * geo.cell, 0.1 * geo.cell, 0.05 * geo.cell, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFlowers(ctx, state, geo) {
  for (const key of state.explored) {
    const [x, y] = key.split(',').map(Number);
    const cx = geo.ox + (x + 0.5) * geo.cell;
    const cy = geo.oy + (y + 0.5) * geo.cell;
    if (state.wilted.has(key)) {
      drawWilted(ctx, cx, cy, geo.cell);
      continue;
    }
    if (x === state.maze.exit.x && y === state.maze.exit.y) continue;
    const r = Math.max(3.2, geo.cell * 0.115);
    const colourA = FLOWER_COLOURS[Math.floor(cellHash(x, y, 1) * FLOWER_COLOURS.length)];
    const colourB = FLOWER_COLOURS[Math.floor(cellHash(x, y, 2) * FLOWER_COLOURS.length)];
    flower(ctx, cx - geo.cell * 0.17, cy - geo.cell * 0.13, r, colourA);
    flower(ctx, cx + geo.cell * 0.18, cy + geo.cell * 0.16, r * 0.82, colourB);
    ctx.fillStyle = '#6fae5e';
    ctx.beginPath();
    ctx.ellipse(cx + geo.cell * 0.05, cy - geo.cell * 0.22, geo.cell * 0.09, geo.cell * 0.045, 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function flower(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.52, 0, Math.PI * 2);
  ctx.fill();
}

function drawWilted(ctx, cx, cy, cell) {
  ctx.strokeStyle = '#7d7468';
  ctx.lineWidth = Math.max(2, cell * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx, cy + cell * 0.28);
  ctx.quadraticCurveTo(cx + cell * 0.05, cy, cx + cell * 0.2, cy - cell * 0.08);
  ctx.stroke();
  ctx.fillStyle = '#9a8fa8';
  ctx.beginPath();
  ctx.ellipse(cx + cell * 0.24, cy - cell * 0.02, cell * 0.15, cell * 0.2, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(154,143,168,0.65)';
  ctx.beginPath();
  ctx.ellipse(cx - cell * 0.2, cy + cell * 0.24, cell * 0.13, cell * 0.06, -0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawMarkers(ctx, state, geo) {
  for (const key of state.markers) {
    const [x, y] = key.split(',').map(Number);
    const cx = geo.ox + (x + 0.5) * geo.cell;
    const cy = geo.oy + (y + 0.5) * geo.cell;
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = Math.max(2.5, geo.cell * 0.07);
    ctx.beginPath();
    ctx.moveTo(cx, cy + geo.cell * 0.3);
    ctx.lineTo(cx, cy - geo.cell * 0.08);
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy - geo.cell * 0.2, Math.max(6, geo.cell * 0.19), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath();
    ctx.ellipse(cx, cy - geo.cell * 0.2, geo.cell * 0.055, geo.cell * 0.09, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function wallSegments(state, geo) {
  const segments = [];
  for (const cell of state.maze.cells) {
    const x0 = geo.ox + cell.x * geo.cell;
    const y0 = geo.oy + cell.y * geo.cell;
    const x1 = x0 + geo.cell;
    const y1 = y0 + geo.cell;
    if (cell.walls.n) segments.push([x0, y0, x1, y0, cell.x, cell.y, 0]);
    if (cell.walls.w) segments.push([x0, y0, x0, y1, cell.x, cell.y, 1]);
    if (cell.x === state.maze.cols - 1 && cell.walls.e) segments.push([x1, y0, x1, y1, cell.x, cell.y, 2]);
    if (cell.y === state.maze.rows - 1 && cell.walls.s) segments.push([x0, y1, x1, y1, cell.x, cell.y, 3]);
  }
  return segments;
}

function drawHedges(ctx, state, geo) {
  const segments = wallSegments(state, geo);
  ctx.lineCap = 'round';
  for (const [width, colour] of [[0.36, HEDGE_DARK], [0.28, HEDGE]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(5, geo.cell * width);
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of segments) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();
  }
  for (const [x0, y0, x1, y1, cx, cy, side] of segments) {
    for (let i = 0; i < 3; i++) {
      const t = 0.18 + i * 0.32 + cellHash(cx, cy, side * 7 + i) * 0.12;
      const off = (cellHash(cx, cy, side * 13 + i) - 0.5) * geo.cell * 0.14;
      const px = x0 + (x1 - x0) * t + (y1 === y0 ? 0 : off);
      const py = y0 + (y1 - y0) * t + (x1 === x0 ? 0 : off);
      ctx.fillStyle = i % 2 ? '#4c9455' : '#79b96f';
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.6, geo.cell * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStartSign(ctx, state, geo) {
  const { start } = state.maze;
  const cx = geo.ox + (start.x + 0.5) * geo.cell;
  const cy = geo.oy + (start.y + 0.86) * geo.cell;
  pill(ctx, cx, cy, 'START', '#fff8ea', HEDGE, Math.max(11, geo.cell * 0.3));
}

function drawExitGate(ctx, state, geo) {
  const { exit } = state.maze;
  const cx = geo.ox + (exit.x + 0.5) * geo.cell;
  const cy = geo.oy + (exit.y + 0.55) * geo.cell;
  const r = geo.cell * 0.42;
  ctx.fillStyle = 'rgba(232,62,122,0.16)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = Math.max(3, geo.cell * 0.09);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.82, cy + r * 0.95);
  ctx.lineTo(cx - r * 0.82, cy - r * 0.25);
  ctx.moveTo(cx + r * 0.82, cy + r * 0.95);
  ctx.lineTo(cx + r * 0.82, cy - r * 0.25);
  ctx.stroke();
  ctx.strokeStyle = EXIT_PINK;
  ctx.lineWidth = Math.max(4, geo.cell * 0.13);
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.2, r * 0.88, Math.PI, 0);
  ctx.stroke();
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    flower(
      ctx,
      cx + Math.cos(a) * r * 0.88,
      cy - r * 0.2 + Math.sin(a) * r * 0.88,
      Math.max(3, geo.cell * 0.1),
      i % 2 ? '#ff7fa5' : '#ffd23e',
    );
  }
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.05);
  ctx.lineTo(cx, cy - r * 2.05);
  ctx.stroke();
  ctx.fillStyle = EXIT_PINK;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 2.05);
  ctx.lineTo(cx - r * 1.15, cy - r * 1.78);
  ctx.lineTo(cx, cy - r * 1.5);
  ctx.closePath();
  ctx.fill();
  pill(ctx, cx, cy + r * 1.28, 'EXIT', EXIT_PINK, '#ffffff', Math.max(13, geo.cell * 0.36));
}

function pill(ctx, cx, cy, text, bg, fg, fontSize) {
  ctx.font = '900 ' + fontSize + 'px ' + FONT;
  const w = ctx.measureText(text).width + fontSize * 1.1;
  const h = fontSize * 1.45;
  ctx.fillStyle = bg;
  roundedRect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawAutoPath(ctx, state, geo) {
  if (state.autoPath.length === 0) return;
  ctx.fillStyle = 'rgba(36,48,31,0.55)';
  for (const cell of state.autoPath) {
    ctx.beginPath();
    ctx.arc(geo.ox + (cell.x + 0.5) * geo.cell, geo.oy + (cell.y + 0.5) * geo.cell, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGate(ctx, state, geo, gate) {
  const openness = gateOpenness(gate, state.time);
  const horizontal = gate.ay === gate.by;
  const edgeX = geo.ox + Math.max(gate.ax, gate.bx) * geo.cell;
  const edgeY = geo.oy + Math.max(gate.ay, gate.by) * geo.cell;
  const startX = horizontal ? edgeX : geo.ox + gate.ax * geo.cell;
  const startY = horizontal ? geo.oy + gate.ay * geo.cell : edgeY;
  const closed = (1 - openness) * geo.cell;
  ctx.lineCap = 'round';
  if (closed > 2) {
    for (const [width, colour] of [[0.36, '#5d4426'], [0.28, '#7fae4c']]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = Math.max(5, geo.cell * width);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      if (horizontal) ctx.lineTo(startX, startY + closed);
      else ctx.lineTo(startX + closed, startY);
      ctx.stroke();
    }
    const midX = horizontal ? startX : startX + closed / 2;
    const midY = horizontal ? startY + closed / 2 : startY;
    flower(ctx, midX, midY, Math.max(3, geo.cell * 0.1), '#ffffff');
  }
  ctx.fillStyle = '#8a5a33';
  const post = Math.max(5, geo.cell * 0.16);
  const ends = horizontal
    ? [[startX, startY], [startX, startY + geo.cell]]
    : [[startX, startY], [startX + geo.cell, startY]];
  for (const [px, py] of ends) {
    roundedRect(ctx, px - post / 2, py - post / 2, post, post, 2);
    ctx.fill();
  }
}

function drawBee(ctx, state, geo, bee) {
  const x = geo.ox + bee.x * geo.cell;
  const y = geo.oy + bee.y * geo.cell + Math.sin(state.time * 9 + bee.distance * 4) * 2;
  const r = Math.max(8, geo.cell * 0.3);
  ctx.fillStyle = 'rgba(36,48,31,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.95, r * 0.85, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  const flap = 0.55 + Math.abs(Math.sin(state.time * 26 + bee.distance * 8)) * 0.5;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + side * r * 0.42, y - r * 0.72, r * 0.52, r * 0.3 * flap, side * -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd23e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  for (const off of [-0.38, 0.05]) {
    ctx.beginPath();
    ctx.ellipse(x + off * r, y, r * 0.16, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x + r * 0.62, y - r * 0.18, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
}

function drawGardener(ctx, state, geo) {
  const x = geo.ox + state.player.x * geo.cell;
  const y = geo.oy + state.player.y * geo.cell;
  const r = Math.max(11, geo.cell * 0.4);
  const bob = Math.hypot(state.velocity.x, state.velocity.y) > 0.4 ? Math.sin(state.time * 14) * 1.6 : 0;
  ctx.save();
  if (state.time < state.invulnerableUntil && Math.floor(state.time * 10) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }
  ctx.fillStyle = 'rgba(36,48,31,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.92, r * 0.9, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  const fx = state.facing.x;
  const fy = state.facing.y;
  ctx.fillStyle = '#1f7a8c';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.34 + bob * 0.4, r * 0.72, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6c453';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x - fy * side * r * 0.72 + fx * r * 0.18, y + r * 0.3 + fx * side * r * 0.72 + fy * r * 0.18, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f2b98a';
  ctx.beginPath();
  ctx.arc(x + fx * r * 0.14, y - r * 0.28 + bob, r * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.strokeStyle = '#c98f12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x + fx * r * 0.1, y - r * 0.52 + bob, r * 0.98, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f6c453';
  ctx.beginPath();
  ctx.arc(x + fx * r * 0.1, y - r * 0.52 + bob, r * 0.58, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = EXIT_PINK;
  ctx.fillRect(x + fx * r * 0.1 - r * 0.58, y - r * 0.6 + bob, r * 1.16, r * 0.16);
  ctx.restore();
}

function drawMessage(ctx, state) {
  if (state.finished) return;
  if (state.started && state.time >= state.messageUntil) return;
  const panel = LAYOUT.mazePanel;
  ctx.font = '700 17px ' + FONT;
  const w = Math.min(panel.w - 60, ctx.measureText(state.message).width + 40);
  ctx.fillStyle = 'rgba(255,248,234,0.94)';
  ctx.strokeStyle = HEDGE;
  ctx.lineWidth = 2;
  roundedRect(ctx, panel.x + (panel.w - w) / 2, panel.y + 14, w, 38, 19);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(state.message, panel.x + panel.w / 2, panel.y + 39);
}

function drawFinishPanel(ctx, state) {
  const panel = LAYOUT.mazePanel;
  ctx.fillStyle = 'rgba(255,248,234,0.42)';
  roundedRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
  ctx.fill();
  const age = state.finishAge || 0;
  for (let i = 0; i < 42; i++) {
    const seed = cellHash(i, 7, 3);
    const px = panel.x + seed * panel.w + Math.sin(age * 2 + i) * 14;
    const py = panel.y + ((seed * 977 + age * 62) % panel.h);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(age * 2.4 + i);
    ctx.fillStyle = FLOWER_COLOURS[i % FLOWER_COLOURS.length];
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const w = 560;
  const h = state.gardenComplete ? 424 : 388;
  const x = panel.x + (panel.w - w) / 2;
  const y = panel.y + (panel.h - h) / 2;
  ctx.fillStyle = '#fff8ea';
  ctx.strokeStyle = HEDGE;
  ctx.lineWidth = 4;
  roundedRect(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = EXIT_PINK;
  ctx.font = '900 42px ' + FONT;
  ctx.fillText(state.gardenComplete ? 'GARDEN COMPLETE' : 'LEVEL COMPLETE', x + w / 2, y + 62);
  ctx.fillStyle = '#5a6b4d';
  ctx.font = '700 18px ' + FONT;
  ctx.fillText(
    state.gardenComplete ? 'All three gardens charted in bloom.' : 'The pink gate is open. Onward!',
    x + w / 2,
    y + 92,
  );
  const rows = [
    ['Time', formatTime(state.time)],
    ['Steps', String(state.steps)],
    ['Explored', exploredPercent(state) + '%'],
    ['Wilted dead ends', String(state.wilted.size)],
    ['Bee stings', String(state.stings)],
  ];
  ctx.font = '700 22px ' + FONT;
  rows.forEach(([label, value], i) => {
    const ry = y + 132 + i * 31;
    ctx.fillStyle = '#5a6b4d';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 78, ry);
    ctx.fillStyle = INK;
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w - 78, ry);
  });
  let cursor = y + 132 + rows.length * 31 + 14;
  if (state.gardenComplete) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5a6b4d';
    ctx.font = '700 19px ' + FONT;
    ctx.fillText(
      'Total  ' + formatTime(state.carry.time + state.time) + '  ·  ' + (state.carry.steps + state.steps) + ' steps',
      x + w / 2,
      cursor,
    );
    cursor += 32;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = HEDGE;
  ctx.font = '900 34px ' + FONT;
  ctx.fillText('SCORE  ' + formatScore(scoreRun(state)), x + w / 2, cursor + 8);
  ctx.fillStyle = '#ffffff';
  const label = state.gardenComplete ? 'Play Again (Enter)' : 'Next Level (Enter)';
  ctx.font = '900 21px ' + FONT;
  const bw = ctx.measureText(label).width + 52;
  ctx.fillStyle = EXIT_PINK;
  roundedRect(ctx, x + (w - bw) / 2, y + h - 58, bw, 42, 21);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, x + w / 2, y + h - 30);
}

export function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
