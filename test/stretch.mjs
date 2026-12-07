import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js');
load('/home/sandbox/we1/src/sim.js');
const m = new globalThis.WE.Match({ teamA: 0, teamB: 1, halfSeconds: 900, userTeam: 0, form: 0, tactic: 0 });
let t = 0, stretch = 0, best = 0, bestAt = 0, cur = '';
while (t < 240) {
  m.step(1 / 60, { active: false, x: 0, y: 0 });
  t += 1 / 60;
  if (m.state !== 'play') {
    if (stretch === 0) cur = m.state;
    stretch += 1 / 60;
    if (stretch > best) { best = stretch; bestAt = t - stretch; }
  } else stretch = 0;
}
console.log('longest non-play stretch', best.toFixed(1), 's starting at', bestAt.toFixed(1), 'state', cur, 'score', m.score.join('-'), 'state now', m.state);
