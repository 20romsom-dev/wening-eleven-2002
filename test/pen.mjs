import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js'); load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;
let goals = 0, shots = 0, n = 0, errs = 0;
for (let rep = 0; rep < 12; rep++) {
  const m = new Match({ teamA: rep % 16, teamB: (rep * 7 + 5) % 16, halfSeconds: 300, userTeam: 0, form: 1, tactic: 1 });
  for (let i = 0; i < 120; i++) m.step(1 / 60, { active: false, x: 0, y: 0 });
  try {
    const d = m.dir[0];
    const ownGoalX = -d * 52.5;
    m.setRestart('penalty', 0, ownGoalX + d * 11, 0);
  } catch (e) { errs++; console.log('ERR setRestart', e.message); continue; }
  const s0 = m.shots[0], g0 = m.score[0];
  let i = 0;
  while (i < 60 * 8) { m.step(1 / 60, { active: false, x: 0, y: 0 }); i++; }
  n++;
  if (m.shots[0] > s0) shots++;
  if (m.score[0] > g0) goals++;
  if (rep < 3) console.log('rep', rep, 'state', m.state, 'shots', m.shots[0] - s0, 'score', m.score.join('-'));
}
console.log('penalties taken', n, 'of which shots', shots, 'goals', goals, 'errors', errs);
