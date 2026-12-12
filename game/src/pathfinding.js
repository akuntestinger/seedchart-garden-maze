// Breadth-first search over maze cells. Click-to-walk deliberately
// restricts itself to explored cells, so the mouse can retrace known
// ground but never reveals or crosses uncharted garden.
import { cellAt, cellKey, openNeighbors } from './maze-generator.js';

export function findExploredPath(state, targetCell) {
  return search(state.maze, state.playerCell, targetCell, (cell) =>
    state.explored.has(cellKey(cell.x, cell.y)),
  );
}

// Unrestricted search: used for the solution route when staging
// screenshot states and when placing gates, mud and bees on real paths.
export function findOpenPath(maze, fromCell, toCell) {
  return search(maze, fromCell, toCell, () => true);
}

function search(maze, from, to, allowed) {
  if (!from || !to || !allowed(to)) return null;
  const startKey = cellKey(from.x, from.y);
  const goalKey = cellKey(to.x, to.y);
  if (startKey === goalKey) return [{ x: from.x, y: from.y }];
  const cameFrom = new Map([[startKey, null]]);
  const queue = [cellAt(maze, from.x, from.y)];
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of openNeighbors(maze, cell)) {
      const key = cellKey(next.x, next.y);
      if (cameFrom.has(key) || !allowed(next)) continue;
      cameFrom.set(key, cellKey(cell.x, cell.y));
      if (key === goalKey) {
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
