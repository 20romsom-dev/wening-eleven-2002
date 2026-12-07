import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js');
load('/home/sandbox/we1/src/sim.js');
const m = new globalThis.WE.Match({ teamA: 0, teamB: 1, halfSeconds: 900, userTeam: 0, form: 0, tactic: 0 });
let t = 0, goal = -1, last = '';
const states = {};
while (t < 130) {
  m.step(1 / 60, { active: false, x: 0, y: 0 });
  t += 1 / 60;
  const st = m.state + (m.ball.owner ? '+own' : '-loose');
  states[st] = (states[st] || 0) + 1;
  if (goal < 0 && m.score[0] + m.score[1] > 0) { goal = t; console.log('goal at', t.toFixed(1)); }
  if (goal > 0 && t - goal < 40 && st !== last) { console.log(t.toFixed(1), st); last = st; }
}
console.log(states);
