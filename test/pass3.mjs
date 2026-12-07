import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js');
load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;

function one(power, seedSec) {
  const m = new Match({ teamA: 0, teamB: 1, halfSeconds: 900, userTeam: 0, form: 0, tactic: 0 });
  let t = 0;
  let found = null;
  while (t < 260) {
    m.step(1 / 60, { active: false, x: 0, y: 0 });
    t += 1 / 60;
    const b = m.ball;
    if (m.state === 'play' && b.owner && b.owner.team === 0 && b.owner === m.userPlayer() && b.x * m.dir[0] > 5 && t > seedSec) { found = t; break; }
  }
  if (!found) return null;
  const p = m.userPlayer();
  const d = m.dir[p.team];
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
  let minD = 1e9, received = false, tt = 0;
  while (tt < 3.4) {
    m.step(1 / 60, { active: false, x: 0, y: 0 });
    tt += 1 / 60;
    const b = m.ball;
    const dd = Math.hypot(b.x - mate.x, b.y - mate.y);
    if (dd < minD) minD = dd;
    if (b.owner === mate) { received = true; break; }
  }
  return { minD: +minD.toFixed(2), received, dist: +best.toFixed(1), at: +t.toFixed(0) };
}

for (const pw of [0.35, 0.6, 1.0]) {
  const rows = [];
  for (let k = 0; k < 10; k++) { const r = one(pw, k * 8); if (r) rows.push(r); }
  if (!rows.length) { console.log('power', pw, 'no trials'); continue; }
  const ds = rows.map(r => r.minD).sort((a, b) => a - b);
  const lens = rows.map(r => r.dist).sort((a, b) => a - b);
  console.log('power', pw, 'n', rows.length,
    'median closest approach', ds[ds.length >> 1], 'worst', ds[ds.length - 1],
    'received', rows.filter(r => r.received).length + '/' + rows.length,
    'median length', lens[lens.length >> 1]);
}
