import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js');
load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;
const m = new Match({ teamA: 0, teamB: 1, halfSeconds: 900, userTeam: 0, form: 0, tactic: 0 });
let t = 0;
while (t < 240) {
  m.step(1 / 60, { active: false, x: 0, y: 0 });
  t += 1 / 60;
  const b = m.ball;
  if (m.state === 'play' && b.owner && b.owner.team === 0 && b.owner === m.userPlayer() && b.x * m.dir[0] > 18) break;
}
const p = m.userPlayer();
console.log('owner is user', m.ball.owner === p, 'kickCool', p.kickCool, 'state', m.state, 'x', p.x.toFixed(1));
const mate = m.players.find(q => q.team === 0 && q !== p && !q.isGK);
console.log('mate', mate && mate.name, 'dist', mate ? Math.hypot(mate.x - p.x, mate.y - p.y).toFixed(1) : '-');
const ax = mate.x - p.x, ay = mate.y - p.y, L = Math.hypot(ax, ay);
m.userPass(0.6, ax / L, ay / L);
for (let i = 0; i < 8; i++) {
  m.step(1 / 60, { active: false, x: 0, y: 0 });
  console.log(i, 'v', m.ball.vx.toFixed(2), m.ball.vy.toFixed(2), 'owner', m.ball.owner ? m.ball.owner.idx : 'none', 'z', m.ball.z.toFixed(2));
}
