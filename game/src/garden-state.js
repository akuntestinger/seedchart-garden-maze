// Builds one level's full run state: the seeded maze, where the hedge
// gates, mud patches and bee patrols sit, and everything the HUD counts.
// Obstacles are placed on or near the real solution route so they change
// decisions instead of decorating corners nobody visits.
import { LEVELS } from './levels.js';
import { generateMaze, cellAt, cellKey, openNeighbors, mulberry32 } from './maze-generator.js';
import { findOpenPath } from './pathfinding.js';

export function createGardenState(levelIndex, carry) {
  const level = LEVELS[levelIndex];
  const maze = generateMaze(level.cols, level.rows, level.seed);
  const rand = mulberry32(level.seed ^ 0x5eed);
  const solution = findOpenPath(maze, maze.start, maze.exit) || [];
  const state = {
    levelIndex,
    level,
    maze,
    solution,
    player: { x: maze.start.x + 0.5, y: maze.start.y + 0.5 },
    velocity: { x: 0, y: 0 },
    facing: { x: 1, y: 0 },
    playerCell: { x: maze.start.x, y: maze.start.y },
    lastJunction: { x: maze.start.x, y: maze.start.y },
    explored: new Set(),
    wilted: new Set(),
    markers: new Set(),
    seedsLeft: level.seeds,
    steps: 0,
    time: 0,
    started: false,
    finished: false,
    gardenComplete: false,
    stings: 0,
    invulnerableUntil: 0,
    stingFlashUntil: 0,
    autoPath: [],
    keys: new Set(),
    events: [],
    frozen: false,
    message: level.note,
    messageUntil: 6,
    carry: carry || { time: 0, steps: 0, score: 0 },
    gates: placeGates(level, solution),
    mud: placeMud(level, maze, solution, rand),
    bees: placeBees(level, solution),
  };
  markExplored(state, state.playerCell);
  return state;
}

export function markExplored(state, cell) {
  const key = cellKey(cell.x, cell.y);
  const isNew = !state.explored.has(key);
  state.explored.add(key);
  const mazeCell = cellAt(state.maze, cell.x, cell.y);
  const isStart = cell.x === state.maze.start.x && cell.y === state.maze.start.y;
  const isExit = cell.x === state.maze.exit.x && cell.y === state.maze.exit.y;
  if (mazeCell && openNeighbors(state.maze, mazeCell).length === 1 && !isStart && !isExit) {
    state.wilted.add(key);
  }
  return isNew;
}

export function exploredPercent(state) {
  return Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
}

function placeGates(level, solution) {
  const gates = [];
  if (level.gates === 0 || solution.length < 12) return gates;
  for (let i = 0; i < level.gates; i++) {
    const at = Math.floor(((i + 1) / (level.gates + 1)) * (solution.length - 2)) + 1;
    const a = solution[at];
    const b = solution[at + 1];
    if (!a || !b) continue;
    gates.push({
      ax: a.x,
      ay: a.y,
      bx: b.x,
      by: b.y,
      period: 6.4,
      phase: i * 2.15,
    });
  }
  return gates;
}

function placeMud(level, maze, solution, rand) {
  const mud = new Set();
  if (level.mud === 0) return mud;
  const pool = solution.slice(4, -4);
  let guard = 0;
  while (mud.size < level.mud && guard < 400) {
    guard++;
    const pick =
      rand() < 0.72 && pool.length > 0
        ? pool[Math.floor(rand() * pool.length)]
        : { x: Math.floor(rand() * maze.cols), y: Math.floor(rand() * maze.rows) };
    if (pick.x === maze.start.x && pick.y === maze.start.y) continue;
    if (pick.x === maze.exit.x && pick.y === maze.exit.y) continue;
    mud.add(cellKey(pick.x, pick.y));
  }
  return mud;
}

function placeBees(level, solution) {
  const bees = [];
  if (level.bees === 0 || solution.length < 20) return bees;
  for (let i = 0; i < level.bees; i++) {
    const centre = Math.floor(((i + 1) / (level.bees + 1)) * solution.length);
    const from = Math.max(2, centre - 4);
    const route = solution.slice(from, centre + 5).map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 }));
    bees.push({ route, distance: i * 3.1, speed: 1.55 + i * 0.25, x: route[0].x, y: route[0].y });
  }
  return bees;
}
