// The living garden: smooth movement with wall sliding, hedge gates on
// a timer, mud that drags, bees on patrol, and the counters the HUD
// shows. Keyboard input cancels click-to-walk; click-to-walk only ever
// follows explored cells (see pathfinding.js).
import { cellAt, cellKey, openNeighbors } from './maze-generator.js';
import { markExplored } from './garden-state.js';

export function updateGarden(state, dt) {
  if (state.frozen) return;
  if (state.finished) {
    state.finishAge = (state.finishAge || 0) + dt;
    return;
  }
  if (state.started) state.time += dt;

  const dir = inputDirection(state);
  let target = { x: 0, y: 0 };
  if (dir.x !== 0 || dir.y !== 0) {
    state.autoPath = [];
    state.started = true;
    const sprint = state.keys.has('shift') ? 7.3 : 4.6;
    target = { x: dir.x * sprint, y: dir.y * sprint };
  } else if (state.autoPath.length > 0) {
    state.started = true;
    target = followAutoPath(state);
  }
  if (state.mud.has(cellKey(state.playerCell.x, state.playerCell.y))) {
    target = { x: target.x * 0.45, y: target.y * 0.45 };
  }
  const blend = Math.min(1, dt * 13);
  state.velocity.x += (target.x - state.velocity.x) * blend;
  state.velocity.y += (target.y - state.velocity.y) * blend;
  if (Math.abs(state.velocity.x) < 0.01) state.velocity.x = 0;
  if (Math.abs(state.velocity.y) < 0.01) state.velocity.y = 0;

  moveWithCollision(state, state.velocity.x * dt, 0);
  moveWithCollision(state, 0, state.velocity.y * dt);

  const speed = Math.hypot(state.velocity.x, state.velocity.y);
  if (speed > 0.35) {
    state.facing = { x: state.velocity.x / speed, y: state.velocity.y / speed };
  }
  enterCell(state);
  updateBees(state, dt);
}

export function gateOpenness(gate, time) {
  const cycle = (((time + gate.phase) % gate.period) + gate.period) % gate.period / gate.period;
  if (cycle < 0.36) return 1;
  if (cycle < 0.5) return 1 - (cycle - 0.36) / 0.14;
  if (cycle < 0.86) return 0;
  return (cycle - 0.86) / 0.14;
}

export function plantMarker(state) {
  const key = cellKey(state.playerCell.x, state.playerCell.y);
  if (state.markers.has(key)) {
    state.markers.delete(key);
    state.seedsLeft++;
    state.events.push('unplant');
    return true;
  }
  if (state.seedsLeft <= 0) {
    state.message = 'No seed markers left — walk back and pick one up with Space.';
    state.messageUntil = state.time + 3.5;
    return false;
  }
  state.markers.add(key);
  state.seedsLeft--;
  state.events.push('plant');
  return true;
}

export function positionBee(bee) {
  const segments = bee.route.length - 1;
  if (segments <= 0) return;
  const cycle = ((bee.distance % (segments * 2)) + segments * 2) % (segments * 2);
  const along = cycle <= segments ? cycle : segments * 2 - cycle;
  const index = Math.min(segments - 1, Math.floor(along));
  const frac = along - index;
  const a = bee.route[index];
  const b = bee.route[index + 1];
  bee.x = a.x + (b.x - a.x) * frac;
  bee.y = a.y + (b.y - a.y) * frac;
  bee.heading = cycle <= segments ? 1 : -1;
}

function inputDirection(state) {
  let x = 0;
  let y = 0;
  if (state.keys.has('left')) x -= 1;
  if (state.keys.has('right')) x += 1;
  if (state.keys.has('up')) y -= 1;
  if (state.keys.has('down')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

function followAutoPath(state) {
  const next = state.autoPath[0];
  const tx = next.x + 0.5;
  const ty = next.y + 0.5;
  const dx = tx - state.player.x;
  const dy = ty - state.player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.09) {
    state.autoPath.shift();
    return { x: 0, y: 0 };
  }
  const speed = state.keys.has('shift') ? 7.0 : 5.1;
  return { x: (dx / dist) * speed, y: (dy / dist) * speed };
}

const RADIUS = 0.3;
const HEDGE = 0.24;

function moveWithCollision(state, dx, dy) {
  state.player.x += dx;
  state.player.y += dy;
  for (let pass = 0; pass < 3; pass++) {
    for (const rect of nearbyWallRects(state)) {
      pushCircleOut(state.player, rect);
    }
  }
  state.player.x = Math.max(RADIUS, Math.min(state.maze.cols - RADIUS, state.player.x));
  state.player.y = Math.max(RADIUS, Math.min(state.maze.rows - RADIUS, state.player.y));
}

function nearbyWallRects(state) {
  const rects = [];
  const cx = Math.floor(state.player.x);
  const cy = Math.floor(state.player.y);
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      const cell = cellAt(state.maze, x, y);
      if (!cell) continue;
      if (cell.walls.n) rects.push({ x: x - HEDGE / 2, y: y - HEDGE / 2, w: 1 + HEDGE, h: HEDGE });
      if (cell.walls.s) rects.push({ x: x - HEDGE / 2, y: y + 1 - HEDGE / 2, w: 1 + HEDGE, h: HEDGE });
      if (cell.walls.w) rects.push({ x: x - HEDGE / 2, y: y - HEDGE / 2, w: HEDGE, h: 1 + HEDGE });
      if (cell.walls.e) rects.push({ x: x + 1 - HEDGE / 2, y: y - HEDGE / 2, w: HEDGE, h: 1 + HEDGE });
    }
  }
  for (const gate of state.gates) {
    if (gateOpenness(gate, state.time) > 0.55) continue;
    const mx = (gate.ax + gate.bx) / 2;
    const my = (gate.ay + gate.by) / 2;
    if (Math.abs(mx + 0.5 - state.player.x) > 1.6 || Math.abs(my + 0.5 - state.player.y) > 1.6) {
      continue;
    }
    if (gate.ax === gate.bx) {
      const edgeY = Math.max(gate.ay, gate.by);
      rects.push({ x: gate.ax - HEDGE / 2, y: edgeY - HEDGE / 2, w: 1 + HEDGE, h: HEDGE });
    } else {
      const edgeX = Math.max(gate.ax, gate.bx);
      rects.push({ x: edgeX - HEDGE / 2, y: gate.ay - HEDGE / 2, w: HEDGE, h: 1 + HEDGE });
    }
  }
  return rects;
}

function pushCircleOut(player, rect) {
  const nearX = Math.max(rect.x, Math.min(rect.x + rect.w, player.x));
  const nearY = Math.max(rect.y, Math.min(rect.y + rect.h, player.y));
  const dx = player.x - nearX;
  const dy = player.y - nearY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= RADIUS * RADIUS) return;
  if (distSq > 0.000001) {
    const dist = Math.sqrt(distSq);
    player.x = nearX + (dx / dist) * RADIUS;
    player.y = nearY + (dy / dist) * RADIUS;
    return;
  }
  const left = player.x - rect.x;
  const right = rect.x + rect.w - player.x;
  const top = player.y - rect.y;
  const bottom = rect.y + rect.h - player.y;
  const smallest = Math.min(left, right, top, bottom);
  if (smallest === left) player.x = rect.x - RADIUS;
  else if (smallest === right) player.x = rect.x + rect.w + RADIUS;
  else if (smallest === top) player.y = rect.y - RADIUS;
  else player.y = rect.y + rect.h + RADIUS;
}

function enterCell(state) {
  const cell = {
    x: Math.max(0, Math.min(state.maze.cols - 1, Math.floor(state.player.x))),
    y: Math.max(0, Math.min(state.maze.rows - 1, Math.floor(state.player.y))),
  };
  if (cell.x === state.playerCell.x && cell.y === state.playerCell.y) return;
  state.playerCell = cell;
  state.steps++;
  const isNew = markExplored(state, cell);
  if (isNew) state.events.push('flower');
  const mazeCell = cellAt(state.maze, cell.x, cell.y);
  if (mazeCell && openNeighbors(state.maze, mazeCell).length >= 3) {
    state.lastJunction = { x: cell.x, y: cell.y };
  }
  if (cell.x === state.maze.exit.x && cell.y === state.maze.exit.y) {
    state.finished = true;
    state.gardenComplete = state.levelIndex === 2;
    state.finishAge = 0;
    state.autoPath = [];
    state.velocity = { x: 0, y: 0 };
    state.events.push('finish');
  }
}

function updateBees(state, dt) {
  for (const bee of state.bees) {
    bee.distance += bee.speed * dt;
    positionBee(bee);
    const dist = Math.hypot(bee.x - state.player.x, bee.y - state.player.y);
    if (dist < 0.44 && state.time > state.invulnerableUntil && state.started) {
      state.stings++;
      state.time += 5;
      state.invulnerableUntil = state.time + 2.5;
      state.stingFlashUntil = state.time + 0.45;
      state.player = { x: state.lastJunction.x + 0.5, y: state.lastJunction.y + 0.5 };
      state.playerCell = { x: state.lastJunction.x, y: state.lastJunction.y };
      state.velocity = { x: 0, y: 0 };
      state.autoPath = [];
      state.message = 'Stung! +5s — back to the last junction.';
      state.messageUntil = state.time + 3.5;
      state.events.push('sting');
    }
  }
}
