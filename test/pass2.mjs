import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js');
load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;

function chance() {
  const m = new Match({ teamA: 0, teamB: 1, halfSeconds: 900, userTeam: 0, form: 0, tactic: 0 });
  let t = 0;
  while (t < 300) {
    m.step(1 / 60, { active: false, x: 0, y: 0 });
    t += 1 / 60;
    const b = m.ball;
    if (m.state === 'play' && b.owner && b.owner.team === 0) m.controlled = b.owner.idx;
    if (m.state === 'play' && b.owner && b.owner.team === 0 && b.owner === m.userPlayer() && b.x * m.dir[0] > 12) return m;
  }
  return null;
}

function trial(power, cone) {
  const m = chance();
  if (!m) return null;
  const p = m.userPlayer();
  const d = m.dir[p.team];
  // pick a mate inside the cone the game will use
  let mate = null, best = 1e9;
  for (const q of m.players) {
    if (q.team !== p.team || q === p || q.isGK || q.off) continue;
    const dx = q.x - p.x, dy = q.y - p.y, dist = Math.hypot(dx, dy);
    if (dist < 4 || dist > 32) continue;
    if ((dx * d) / dist < 0.5) continue;
    if (dist < best) { best = dist; mate = q; }
  }
  if (!mate) return null;
  const ux = (mate.x - p.x) / best, uy = (mate.y - p.y) / best;
  m.userPass(power, ux, uy);
  let minD = 1e9, received = false, t = 0;
  while (t < 3.2) {
    m.step(1 / 60, { active: false, x: 0, y: 0 });
    t += 1 / 60;
    const b = m.ball;
    const dd = Math.hypot(b.x - mate.x, b.y - mate.y);
    if (dd < minD) minD = dd;
    if (b.owner === mate) { received = true; break; }
  }
  return { minD: +minD.toFixed(2), received, dist: +best.toFixed(1) };
}

for (const pw of [0.35, 0.6, 1.0]) {
  const rows = [];
  for (let k = 0; k < 14; k++) { const r = trial(pw); if (r) rows.push(r); }
  const ds = rows.map(r => r.minD).sort((a, b) => a - b);
  console.log('power', pw, 'n', rows.length,
    'median closest approach', ds[ds.length >> 1],
    'worst', ds[ds.length - 1],
    'received', rows.filter(r => r.received).length + '/' + rows.length,
    'median pass length', rows.map(r => r.dist).sort((a, b) => a - b)[rows.length >> 1]);
}
