// Boot and wiring: owns the current run state, the animation loop,
// level transitions, and the small procedural WebAudio sounds.
import { createGardenState } from './garden-state.js';
import { updateGarden, plantMarker } from './update.js';
import { drawMaze } from './render-maze.js';
import { drawGardenMap } from './render-map.js';
import { bindKeyboardAndMouse } from './input.js';
import { applyShotMode } from './shot-mode.js';
import { scoreRun } from './scoring.js';

export function startGame() {
  const canvas = document.getElementById('garden');
  const ctx = canvas.getContext('2d');
  const shot = new URLSearchParams(window.location.search).get('shot');
  const game = {
    canvas,
    state: shot ? applyShotMode(shot) : createGardenState(0),
    buttons: {
      restart: document.getElementById('btn-restart'),
      plant: document.getElementById('btn-plant'),
      next: document.getElementById('btn-next'),
    },
    audio: null,
    wakeAudio() {
      try {
        if (!game.audio) {
          const AudioCtor = window.AudioContext || window.webkitAudioContext;
          if (AudioCtor) game.audio = new AudioCtor();
        }
        if (game.audio && game.audio.state === 'suspended') game.audio.resume();
      } catch (error) {
        game.audio = null;
      }
    },
    plant() {
      if (!game.state.finished) plantMarker(game.state);
    },
    restart() {
      game.state = createGardenState(game.state.levelIndex, game.state.carry);
    },
    next() {
      const state = game.state;
      if (!state.finished) return;
      if (state.gardenComplete) {
        game.state = createGardenState(0);
        return;
      }
      game.state = createGardenState(state.levelIndex + 1, {
        time: state.carry.time + state.time,
        steps: state.carry.steps + state.steps,
        score: state.carry.score + scoreRun(state),
      });
    },
  };
  bindKeyboardAndMouse(game);
  window.__seedchart = game;

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    updateGarden(game.state, dt);
    playQueuedSounds(game);
    drawMaze(ctx, game.state);
    drawGardenMap(ctx, game.state);
    game.buttons.next.hidden = !game.state.finished;
    game.buttons.plant.hidden = game.state.finished;
    game.buttons.next.textContent = game.state.gardenComplete ? 'Play Again' : 'Next Level';
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return game;
}

function playQueuedSounds(game) {
  const events = game.state.events.splice(0);
  if (!game.audio || events.length === 0) return;
  const notes = [523.25, 587.33, 659.25, 783.99, 880];
  for (const event of events) {
    if (event === 'flower') tone(game, notes[game.state.steps % notes.length], 0.09, 'sine', 0.05);
    else if (event === 'plant') tone(game, 440, 0.12, 'triangle', 0.09);
    else if (event === 'unplant') tone(game, 330, 0.1, 'triangle', 0.07);
    else if (event === 'sting') tone(game, 155, 0.28, 'sawtooth', 0.08);
    else if (event === 'finish') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) =>
        tone(game, freq, 0.22, 'triangle', 0.1, i * 0.11),
      );
    }
  }
}

function tone(game, freq, seconds, type, volume, delay) {
  const start = game.audio.currentTime + (delay || 0);
  const osc = game.audio.createOscillator();
  const gain = game.audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(game.audio.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

startGame();
