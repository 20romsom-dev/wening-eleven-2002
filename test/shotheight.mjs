import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js');
load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;

function chance() {
  const m = new Match({ teamA: 0, teamB: 1, halfSeconds: 900, userTeam: 0, form: 0, tactic: 0 });
  let t = 0;
  while (t < 260) {
    m.step(1 / 60, { active: false, x: 0, y: 0 });
    t += 1 / 60;
    const b = m.ball;
    if (m.state === 'play' && b.owner && b.owner.team === 0 && b.owner === m.userPlayer() && b.x * m.dir[0] > 25) return m;
  }
  return null;
}

for (const [label, h] of [['low', 0.0], ['mid', 0.5], ['high', 1.0]]) {
  const rows = [];
  for (let k = 0; k < 8; k++) {
    const m = chance();
    if (!m) continue;
    const p = m.userPlayer();
    const d = m.dir[0];
    m.userShoot(0.8, 0, 1, h);
    let t = 0, cross = null;
    while (t < 3) {
      const px = m.ball.x;
      m.step(1 / 60, { active: false, x: 0, y: 0 });
      t += 1 / 60;
      if ((px - 52.5) * d < 0 && (m.ball.x - 52.5) * d >= 0) { cross = { y: +m.ball.y.toFixed(2), z: +m.ball.z.toFixed(2) }; break; }
    }
    rows.push(cross);
  }
  const got = rows.filter(Boolean);
  console.log(label, 'crossed', got.length + '/' + rows.length,
    'heights', got.map(r => r.z).join(','),
    'lateral', got.map(r => r.y).join(','));
}
