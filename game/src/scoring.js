// One transparent formula: fast, direct and tidy gardens score high.
// Wilted dead ends and bee stings are the visible cost of wrong turns.
export function scoreRun(state) {
  const exploredRatio = state.explored.size / (state.maze.cols * state.maze.rows);
  const base = 10000;
  const timeCost = Math.round(state.time * 18);
  const stepCost = state.steps * 4;
  const wiltCost = state.wilted.size * 180;
  const stingCost = state.stings * 350;
  const chartBonus = Math.round(exploredRatio * 1500);
  const seedBonus = state.seedsLeft * 120;
  return Math.max(
    250,
    base - timeCost - stepCost - wiltCost - stingCost + chartBonus + seedBonus,
  );
}

export function formatTime(seconds) {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return (
    String(minutes).padStart(2, '0') +
    ':' +
    String(whole).padStart(2, '0') +
    '.' +
    tenth
  );
}

export function formatScore(score) {
  return score.toLocaleString('en-US');
}
