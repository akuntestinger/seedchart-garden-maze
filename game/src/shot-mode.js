// Deterministic screenshot staging (?shot=cover|level1|level3|finish).
// Nothing here draws a mockup: it honestly walks the gardener along the
// solution route with real detours into dead-end branches, so flowers,
// wilted ends, the filling map, steps and explored % all agree.
import { createGardenState, markExplored, exploredPercent } from './garden-state.js';
import { cellAt, cellKey, openNeighbors } from './maze-generator.js';
import { findExploredPath } from './pathfinding.js';
import { positionBee } from './update.js';

export function applyShotMode(shotName) {
  if (shotName === 'level1') return stageLevelOne();
  if (shotName === 'level3') return stageLevelThree();
  if (shotName === 'finish') return stageFinish();
  return stageCover();
}

function stageCover() {
  const state = createGardenState(1);
  const history = simulateRun(state, 0.58, 0.46);
  plantMarkersAt(state, history, [0.22, 0.52, 0.84]);
  state.time = 86.2;
  return freeze(state);
}

function stageLevelOne() {
  const state = createGardenState(0);
  const history = walkCells(state, state.solution.slice(1, 22));
  plantMarkersAt(state, history, [0.45]);
  state.time = 9.2;
  state.messageUntil = state.time + 4;
  return freeze(state);
}

function stageLevelThree() {
  const state = createGardenState(2);
  const history = simulateRun(state, 0.64, 0.58);
  plantMarkersAt(state, history, [0.18, 0.47, 0.8]);
  state.time = 168.8;
  state.bees.forEach((bee, i) => {
    bee.distance = [2.3, 5.9][i] || 1.5;
    positionBee(bee);
  });
  return freeze(state);
}

function stageFinish() {
  const state = createGardenState(2, { time: 202.1, steps: 318, score: 0 });
  const history = simulateRun(state, 1, 0.62);
  plantMarkersAt(state, history, [0.2, 0.55]);
  state.time = 158.9;
  state.finished = true;
  state.gardenComplete = true;
  state.finishAge = 1.4;
  state.bees.forEach((bee) => positionBee(bee));
  return freeze(state);
}

function freeze(state) {
  state.started = true;
  state.frozen = true;
  if (state.messageUntil <= 6) state.messageUntil = 0;
  return state;
}

// Walk the solution route, pausing for charting excursions into nearby
// uncharted ground (and back) until the explored share reaches the
// target or the route fraction ends — like a player mapping as they go.
function simulateRun(state, solutionFraction, targetRatio) {
  const solution = state.solution;
  const stop = Math.min(solution.length - 1, Math.floor(solution.length * solutionFraction));
  const onSolution = new Set(solution.map((c) => cellKey(c.x, c.y)));
  const history = [{ x: state.playerCell.x, y: state.playerCell.y }];
  let sinceExcursion = 0;
  for (let i = 1; i <= stop; i++) {
    history.push(...walkCells(state, [solution[i]]));
    sinceExcursion++;
    const ratio = state.explored.size / (state.maze.cols * state.maze.rows);
    if (sinceExcursion >= 4 && ratio < targetRatio && i < stop - 2) {
      const branch = branchRoute(state, solution[i], onSolution, 45);
      if (branch.length > 0) {
        sinceExcursion = 0;
        history.push(...walkCells(state, branch));
      }
    }
  }
  let guard = 0;
  while (exploredPercent(state) / 100 < targetRatio - 0.02 && guard < 30) {
    guard++;
    const here = { x: state.playerCell.x, y: state.playerCell.y };
    const before = state.explored.size;
    history.push(...chartExcursion(state, here, 40));
    if (state.explored.size === before) break;
  }
  return history;
}

// Depth-first route into side branches off the solution, transiting
// already-charted branch cells to reach the frontier, always returning
// to the junction it started from. Budget counts newly charted cells.
function branchRoute(state, from, onSolution, budget) {
  const route = [];
  const planned = new Set([cellKey(from.x, from.y)]);
  let spent = 0;
  const visit = (cell, parentKey) => {
    const mazeCell = cellAt(state.maze, cell.x, cell.y);
    const neighbours = openNeighbors(state.maze, mazeCell).sort(
      (a, b) =>
        Number(state.explored.has(cellKey(a.x, a.y))) -
        Number(state.explored.has(cellKey(b.x, b.y))),
    );
    for (const next of neighbours) {
      if (spent >= budget) return;
      const key = cellKey(next.x, next.y);
      if (key === parentKey || onSolution.has(key) || planned.has(key)) continue;
      planned.add(key);
      if (!state.explored.has(key)) spent++;
      route.push({ x: next.x, y: next.y });
      visit(next, cellKey(cell.x, cell.y));
      route.push({ x: cell.x, y: cell.y });
    }
  };
  visit(from, '');
  return spent > 0 ? route : [];
}

// Walk to the nearest uncharted cells until the budget of newly charted
// cells is spent, then retrace explored ground back to the route.
function chartExcursion(state, returnCell, budget) {
  const history = [];
  let charted = 0;
  while (charted < budget) {
    const path = pathToNearestUncharted(state);
    if (!path || path.length > 18) break;
    const before = state.explored.size;
    history.push(...walkCells(state, path.slice(1)));
    charted += state.explored.size - before;
    if (state.explored.size === before) break;
  }
  const back = findExploredPath(state, returnCell);
  if (back && back.length > 1) history.push(...walkCells(state, back.slice(1)));
  return history;
}

function pathToNearestUncharted(state) {
  const start = state.playerCell;
  const cameFrom = new Map([[cellKey(start.x, start.y), null]]);
  const queue = [cellAt(state.maze, start.x, start.y)];
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of openNeighbors(state.maze, cell)) {
      const key = cellKey(next.x, next.y);
      if (cameFrom.has(key)) continue;
      cameFrom.set(key, cellKey(cell.x, cell.y));
      if (!state.explored.has(key)) {
        const path = [];
        let cursor = key;
        while (cursor !== null) {
          const [x, y] = cursor.split(',').map(Number);
          path.push({ x, y });
          cursor = cameFrom.get(cursor);
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}

function walkCells(state, cells) {
  const history = [];
  for (const cell of cells) {
    if (cell.x === state.playerCell.x && cell.y === state.playerCell.y) continue;
    state.facing = {
      x: Math.sign(cell.x - state.playerCell.x),
      y: Math.sign(cell.y - state.playerCell.y),
    };
    state.playerCell = { x: cell.x, y: cell.y };
    state.player = { x: cell.x + 0.5, y: cell.y + 0.5 };
    state.steps++;
    markExplored(state, cell);
    const mazeCell = cellAt(state.maze, cell.x, cell.y);
    if (mazeCell && openNeighbors(state.maze, mazeCell).length >= 3) {
      state.lastJunction = { x: cell.x, y: cell.y };
    }
    history.push({ x: cell.x, y: cell.y });
  }
  return history;
}

function plantMarkersAt(state, history, fractions) {
  for (const fraction of fractions) {
    let index = Math.floor(history.length * fraction);
    while (index < history.length) {
      const cell = history[index];
      const mazeCell = cellAt(state.maze, cell.x, cell.y);
      const key = cellKey(cell.x, cell.y);
      if (mazeCell && openNeighbors(state.maze, mazeCell).length >= 3 && !state.markers.has(key)) {
        state.markers.add(key);
        state.seedsLeft--;
        break;
      }
      index++;
    }
  }
}
