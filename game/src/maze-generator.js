// Seeded recursive-backtracker maze. The same seed always grows the same
// garden, so every run of a level is the same puzzle and the screenshot
// mode can stage an honest mid-run state.

export function generateMaze(cols, rows, seed) {
  const rand = mulberry32(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);
  const stack = [at(0, rows - 1)];
  stack[0].seen = true;
  const dirs = [
    { dx: 0, dy: -1, wall: 'n', opposite: 's' },
    { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
    { dx: 0, dy: 1, wall: 's', opposite: 'n' },
    { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
  ];
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = dirs.filter((d) => {
      const next = at(current.x + d.dx, current.y + d.dy);
      return next && !next.seen;
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[Math.floor(rand() * options.length)];
    const next = at(current.x + pick.dx, current.y + pick.dy);
    current.walls[pick.wall] = false;
    next.walls[pick.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
  // Braid the maze: knock down a share of internal hedges so the garden
  // has real junctions and loop routes to choose between, instead of one
  // long winding corridor with rare branches.
  const braidAttempts = Math.floor(cols * rows * 0.16);
  for (let i = 0; i < braidAttempts; i++) {
    const cell = cells[Math.floor(rand() * cells.length)];
    const dir = dirs[Math.floor(rand() * dirs.length)];
    const next = at(cell.x + dir.dx, cell.y + dir.dy);
    if (!next) continue;
    cell.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
  }
  for (const cell of cells) delete cell.seen;
  return { cols, rows, cells, start: { x: 0, y: rows - 1 }, exit: { x: cols - 1, y: 0 } };
}

export function cellAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return maze.cells[y * maze.cols + x];
}

export function openNeighbors(maze, cell) {
  const out = [];
  if (!cell.walls.n) out.push(cellAt(maze, cell.x, cell.y - 1));
  if (!cell.walls.e) out.push(cellAt(maze, cell.x + 1, cell.y));
  if (!cell.walls.s) out.push(cellAt(maze, cell.x, cell.y + 1));
  if (!cell.walls.w) out.push(cellAt(maze, cell.x - 1, cell.y));
  return out.filter(Boolean);
}

export function cellKey(x, y) {
  return x + ',' + y;
}

// Small deterministic PRNG; identical sequence in every browser.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Stable per-cell hash for flower colours and hedge texture.
export function cellHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
