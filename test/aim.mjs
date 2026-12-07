import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js');
load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;

// play the real match until our team has the ball in the attacking third, then act.
// (teleporting players breaks the sim's own possession and out-of-play state, so we do not)
function untilChance(maxSec = 240) {
  const m = new Match({ teamA: 0, teamB: 1, halfSeconds: 900, userTeam: 0, form: 0, tactic: 0 });
  let t = 0;
  while (t < maxSec) {
    m.step(1 / 60, { active: false, x: 0, y: 0 });
    t += 1 / 60;
    const b = m.ball;
    if (m.state === 'play' && b.owner && b.owner.team === 0 && b.owner === m.userPlayer() && b.x * m.dir[0] > 18) {
      return { m, t };
    }
  }
  return null;
}

function passAim(power, n = 10) {
  const rows = [];
  for (let k = 0; k < n; k++) {
    const got = untilChance();
    if (!got) continue;
    const { m } = got;
    const p = m.userPlayer();
    const b = m.ball;
    // the teammate the pass is aimed at: nearest forward option
    const d = m.dir[p.team];
    let mate = null, best = 1e9;
    for (const q of m.players) {
      if (q.team !== p.team || q === p || q.isGK) continue;
      const ahead = (q.x - p.x) * d;
      if (ahead < 3) continue;
      const dist = Math.hypot(q.x - p.x, q.y - p.y);
      if (dist < best) { best = dist; mate = q; }
    }
    if (!mate) { for (const q of m.players) { if (q.team !== p.team || q === p || q.isGK) continue; const dist = Math.hypot(q.x - p.x, q.y - p.y); if (dist < best) { best = dist; mate = q; } } }
    if (!mate) continue;
    const ax = mate.x - p.x, ay = mate.y - p.y;
    const wantAng = Math.atan2(ay, ax);
    m.userPass(power, ax / Math.hypot(ax, ay), ay / Math.hypot(ax, ay));
    let vx = 0, vy = 0;
    for (let i = 0; i < 10; i++) { m.step(1 / 60, { active: false, x: 0, y: 0 }); if (Math.hypot(m.ball.vx, m.ball.vy) > 1) { vx = m.ball.vx; vy = m.ball.vy; break; } }
    if (Math.hypot(vx, vy) < 1) { rows.push({ fired: false }); continue; }
    let e = Math.abs(Math.atan2(vy, vx) - wantAng);
    if (e > Math.PI) e = 2 * Math.PI - e;
    rows.push({ fired: true, dist: +best.toFixed(1), lateral: +(Math.sin(e) * best).toFixed(2), speed: +Math.hypot(vx, vy).toFixed(1) });
  }
  const fired = rows.filter(r => r.fired);
  if (!fired.length) return { fired: 0 };
  const lat = fired.map(r => Math.abs(r.lateral)).sort((a, b) => a - b);
  return {
    fired: fired.length + '/' + rows.length,
    medianLateralErr: +lat[lat.length >> 1].toFixed(2),
    worstLateralErr: +lat[lat.length - 1].toFixed(2),
    medianSpeed: +fired.map(r => r.speed).sort((a, b) => a - b)[fired.length >> 1].toFixed(1)
  };
}

function shotAim(side, power, n = 10) {
  const rows = [];
  for (let k = 0; k < n; k++) {
    const got = untilChance();
    if (!got) continue;
    const { m } = got;
    const d = m.dir[0];
    m.userShoot(power, 0, side === 0 ? 0 : Math.sign(side));
    let t = 0, cross = null, fired = false;
    while (t < 2.4) {
      const px = m.ball.x;
      m.step(1 / 60, { active: false, x: 0, y: 0 });
      t += 1 / 60;
      if (Math.hypot(m.ball.vx, m.ball.vy) > 4) fired = true;
      if ((px - 52.5) * d < 0 && (m.ball.x - 52.5) * d >= 0) { cross = { y: +m.ball.y.toFixed(2), z: +m.ball.z.toFixed(2) }; break; }
    }
    rows.push({ fired, cross, onTarget: cross ? Math.abs(cross.y) < 3.66 && cross.z < 2.44 : false });
  }
  const f = rows.filter(r => r.fired);
  const c = rows.filter(r => r.cross);
  return {
    fired: f.length + '/' + rows.length,
    crossed: c.length + '/' + rows.length,
    onTarget: rows.filter(r => r.onTarget).length,
    ys: c.map(r => r.cross.y),
    zs: c.map(r => r.cross.z)
  };
}

console.log('PASS 0.6:', JSON.stringify(passAim(0.6)));
console.log('PASS 0.3:', JSON.stringify(passAim(0.3)));
console.log('SHOT centre 0.7:', JSON.stringify(shotAim(0, 0.7)));
console.log('SHOT right 0.7:', JSON.stringify(shotAim(1, 0.7)));
console.log('SHOT left 0.7:', JSON.stringify(shotAim(-1, 0.7)));
