// Keyboard and mouse, both first-class: WASD/arrows walk smoothly,
// clicking explored ground walks there along charted cells only,
// Space or right-click plants a seed marker, Shift sprints.
import { cellAtPoint, LAYOUT } from './render-maze.js';
import { findExploredPath } from './pathfinding.js';
import { cellKey } from './maze-generator.js';

export function bindKeyboardAndMouse(game) {
  const keyMap = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'shift', ShiftRight: 'shift',
  };
  window.addEventListener('keydown', (event) => {
    game.wakeAudio();
    if (keyMap[event.code]) {
      game.state.keys.add(keyMap[event.code]);
      if (event.code.startsWith('Arrow')) event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'Space') {
      event.preventDefault();
      game.plant();
    } else if (event.code === 'KeyR') {
      game.restart();
    } else if (event.code === 'Enter' || event.code === 'KeyN') {
      if (game.state.finished) game.next();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (keyMap[event.code]) game.state.keys.delete(keyMap[event.code]);
  });
  window.addEventListener('blur', () => game.state.keys.clear());

  game.canvas.addEventListener('pointerdown', (event) => {
    game.wakeAudio();
    if (event.button === 2) {
      game.plant();
      return;
    }
    if (event.button !== 0) return;
    const point = canvasPoint(game.canvas, event);
    if (game.state.finished) {
      if (insideFinishButton(game.state, point)) game.next();
      return;
    }
    const cell = cellAtPoint(game.state, point.x, point.y);
    if (!cell) return;
    if (!game.state.explored.has(cellKey(cell.x, cell.y))) {
      game.state.message = 'That ground is not charted yet — walk there first, then click to retrace.';
      game.state.messageUntil = game.state.time + 3.5;
      return;
    }
    const path = findExploredPath(game.state, cell);
    if (path && path.length > 1) {
      game.state.autoPath = path.slice(1);
      game.state.started = true;
    }
  });
  game.canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  game.buttons.restart.addEventListener('click', () => { game.wakeAudio(); game.restart(); });
  game.buttons.plant.addEventListener('click', () => { game.wakeAudio(); game.plant(); });
  game.buttons.next.addEventListener('click', () => { game.wakeAudio(); game.next(); });
}

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * LAYOUT.width,
    y: ((event.clientY - rect.top) / rect.height) * LAYOUT.height,
  };
}

function insideFinishButton(state, point) {
  const panel = LAYOUT.mazePanel;
  const h = state.gardenComplete ? 424 : 388;
  const cy = panel.y + (panel.h - h) / 2 + h - 37;
  return Math.abs(point.x - (panel.x + panel.w / 2)) < 170 && Math.abs(point.y - cy) < 26;
}
