import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js'); load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;
const m = new Match({ teamA: 0, teamB: 1, halfSeconds: 300, userTeam: 0, form: 1, tactic: 1 });
for (let i = 0; i < 120; i++) m.step(1 / 60, { active: false, x: 0, y: 0 });
const d = m.dir[0];
m.setRestart('penalty', 0, -d * 52.5 + d * 11, 0);
let evn = 0;
for (let i = 0; i < 60 * 12; i++) {
  m.step(1 / 60, { active: false, x: 0, y: 0 });
  if (m.events.length > evn) { evn = m.events.length; console.log(i, 'EV', m.events[evn - 1].text); }
  if ((i > 250 && i % 6 === 0) || i % 60 === 0) console.log(i, m.state, 'b', m.ball.x.toFixed(1), m.ball.y.toFixed(1), m.ball.z.toFixed(2), 'v', Math.hypot(m.ball.vx, m.ball.vy).toFixed(1), 'owner', m.ball.owner ? m.ball.owner.name : '-', 'score', m.score.join('-'));
}
