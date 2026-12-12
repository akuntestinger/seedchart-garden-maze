# seedchart-garden-maze

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/akuntestinger/seedchart-garden-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/akuntestinger/seedchart-garden-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Seedchart Garden — the maze that blooms as you walk.**

A sunny hedge maze where every corridor you walk bursts into flowers, and
the paper garden map beside it fills in green exactly where you have been.
Dead ends wilt grey-purple, so your wrong turns stay visible on the chart.
Reach the pink flower gate before the clock and your step count eat your
score.

Three gardens, each harder for a different reason:

1. **First Bloom** (15×11) — learn to walk, bloom and chart.
2. **Hedge Gates** (21×15) — hedge gates open and close on a timer, and
   mud patches slow your boots.
3. **Bee Patrol** (27×19) — bees patrol the rows; a sting costs +5 seconds
   and sends you back to the last junction. Fewer seed markers, too.

Every run is timed and counted: TIME, STEPS, EXPLORED %, wilted dead ends
and stings all feed one transparent score at the gate.

## How to play

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Walk (smooth, with wall sliding) |
| Mouse click on explored ground | Walk there along charted cells only |
| Space / Right-click / Plant button | Plant or pick up a seed marker (limited stock) |
| Shift | Sprint |
| R / Restart button | Restart the level |
| Enter / N | Next level after finishing |

Seed markers are your memory: drop one at a junction you have already
tried, and the map remembers it too. Click-to-walk never crosses
uncharted ground, so the mouse retraces — it does not reveal.

## Run it

The game is static files with no network requests and no libraries.
Serve the `game/` folder and open it in a desktop browser:

```sh
python3 -m http.server --directory game 8000
# then open http://localhost:8000/
```

Opening `game/index.html` directly also works in most browsers, but a
static server is the reliable route for ES modules.

To build the entry output (copies `game/` and `screenshots/` and writes
`dossier.json`), with Node 22+:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/seedchart-out node main.ts
```

Deterministic screenshot states are available for review:
`index.html?shot=cover`, `?shot=level1`, `?shot=level3`, `?shot=finish`.
Each one honestly walks the gardener along the solution route with real
detours, so the flowers, map, steps and explored % all agree.

## Layout

- `game/src/maze-generator.js` — seeded, braided recursive-backtracker mazes
- `game/src/garden-state.js` — level state, gates, mud and bee placement
- `game/src/update.js` — movement, collision, gates, bees, counters
- `game/src/pathfinding.js` — BFS, restricted to explored cells for clicks
- `game/src/render-maze.js` / `render-map.js` — the garden and the filling map + HUD
- `game/src/input.js`, `scoring.js`, `levels.js`, `shot-mode.js`, `main.js`

MIT licensed. See `LICENSE`.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
