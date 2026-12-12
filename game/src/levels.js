// The three gardens, each harder for a different reason: size first,
// then timing (moving hedge gates and mud), then patrols (bees) with
// fewer seed markers to lean on.
export const LEVELS = [
  {
    name: 'First Bloom',
    cols: 15,
    rows: 11,
    seed: 20261212,
    seeds: 6,
    gates: 0,
    mud: 0,
    bees: 0,
    note: 'Learn the garden: walk, bloom the path, reach the pink gate.',
  },
  {
    name: 'Hedge Gates',
    cols: 21,
    rows: 15,
    seed: 20261213,
    seeds: 5,
    gates: 3,
    mud: 9,
    bees: 0,
    note: 'Hedge gates open and close. Mud slows your boots.',
  },
  {
    name: 'Bee Patrol',
    cols: 27,
    rows: 19,
    seed: 20261214,
    seeds: 4,
    gates: 4,
    mud: 11,
    bees: 2,
    note: 'Bees patrol the rows. A sting sends you back to the last junction.',
  },
];
