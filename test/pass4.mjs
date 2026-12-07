import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js');
load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;

const m = new Match({ teamA: 0, teamB: 1, halfSeconds: 900, userTeam: 0, form: 0, tactic: 0 });
let t = 0;
while (t < 260) {
  m.step(1 / 60, { active: false, x: 0, y: 0 });
  t += 1 / 60;
  const b = m.ball;
  if (m.state === 'play' && b.owner && b.owner.team === 0 && b.owner === m.userPlayer() && b.x * m.dir[0] > 5) break;
}
const p = m.userPlayer();
const d = m.dir[p.team];
const mates = m.players.filter(q => q.team === p.team && q !== p && !q.isGK && !q.off)
  .map(q => ({ q, dist: Math.hypot(q.x - p.x, q.y - p.y), ahead: ((q.x - p.x) * d) / (Math.hypot(q.x - p.x, q.y - p.y) || 1) }))
  .filter(o => o.dist > 4 && o.dist < 32 && o.ahead > 0.5)
  .sort((a, b) => a.dist - b.dist);
console.log('candidates', mates.map(o => o.q.name + '@' + o.dist.toFixed(1)).join(', '));
for (const deg of [0, 30, -30, 60]) {
  const ux = Math.cos(deg * Math.PI / 180) * d, uy = Math.sin(deg * Math.PI / 180);
  const wantAng = Math.atan2(uy, ux);
  for (const pw of [0.5]) {
  const errs = [], spd = [];
  for (let k = 0; k < 12; k++) {
    // put the ball back on the passer's foot for each repetition, nothing else moves
    m.ball.owner = p; m.ball.x = p.x; m.ball.y = p.y; m.ball.z = 0.11; m.ball.vx = 0; m.ball.vy = 0; p.kickCool = 0;
    m.userPass(pw, ux, uy);
    let vx = 0, vy = 0;
    for (let i = 0; i < 6; i++) {
      m.step(1 / 60, { active: false, x: 0, y: 0 });
      if (Math.hypot(m.ball.vx, m.ball.vy) > 2) { vx = m.ball.vx; vy = m.ball.vy; break; }
    }
    if (Math.hypot(vx, vy) < 2) continue;
    let e = Math.abs(Math.atan2(vy, vx) - wantAng);
    if (e > Math.PI) e = 2 * Math.PI - e;
    errs.push(Math.sin(e) * 20);
    spd.push(Math.hypot(vx, vy));
  }
  errs.sort((a, b) => a - b); spd.sort((a, b) => a - b);
  console.log('stick', deg, 'deg n', errs.length,
    'lateral error per 20 m: median', errs.length ? errs[errs.length >> 1].toFixed(2) : '-',
    'worst', errs.length ? errs[errs.length - 1].toFixed(2) : '-',
    'speed', spd.length ? spd[spd.length >> 1].toFixed(1) : '-');
  }
}
