import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js');
load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;

// reach a live state where the user's player has the ball
function chance() {
  const m = new Match({ teamA: 0, teamB: 1, halfSeconds: 900, userTeam: 0, form: 0, tactic: 0 });
  let t = 0;
  while (t < 260) {
    m.step(1 / 60, { active: false, x: 0, y: 0 });
    t += 1 / 60;
    const b = m.ball;
    if (m.state === 'play' && b.owner && b.owner.team === 0 && b.owner === m.userPlayer() && b.x * m.dir[0] > 5) return m;
  }
  return null;
}

const m = chance();
if (!m) { console.log('no chance state found'); process.exit(0); }
const p0 = m.userPlayer();
const d = m.dir[0];
console.log('passer', p0.name, 'at', p0.x.toFixed(1), p0.y.toFixed(1));

function fire(kind, pw, ax, ay) {
  const p = m.userPlayer();
  m.ball.owner = p; m.ball.x = p.x; m.ball.y = p.y; m.ball.z = 0.11; m.ball.vx = 0; m.ball.vy = 0;
  p.kickCool = 0; m.lastKick = null;
  if (kind === 'pass') m.userPass(pw, ax, ay);
  else if (kind === 'through') m.userThrough(pw, ax, ay);
  else m.userShoot(pw, ax, ay);
  return m.lastKick;
}

// ---- pass aim: does the kick go where the stick points? ----
console.log('--- passes (lateral error per 20 m of travel) ---');
for (const deg of [0, 15, 30, 45, -30, 90]) {
  const errs = [], spd = [];
  for (let k = 0; k < 10; k++) {
    const ux = Math.cos(deg * Math.PI / 180) * d, uy = Math.sin(deg * Math.PI / 180);
    const lk = fire('pass', 0.6, ux, uy);
    if (!lk) continue;
    let e = Math.abs(Math.atan2(lk.vy, lk.vx) - Math.atan2(uy, ux));
    if (e > Math.PI) e = 2 * Math.PI - e;
    errs.push(Math.sin(e) * 20); spd.push(Math.hypot(lk.vx, lk.vy));
  }
  errs.sort((a, b) => a - b);
  console.log('stick', deg, 'n', errs.length, 'median', errs.length ? errs[errs.length >> 1].toFixed(2) : '-',
    'worst', errs.length ? errs[errs.length - 1].toFixed(2) : '-',
    'speed', spd.length ? (spd.reduce((a, c) => a + c, 0) / spd.length).toFixed(1) : '-');
}

console.log('--- pass power -> distance (space pass, no mate in the cone) ---');
for (const pw of [0.3, 0.5, 0.7, 1.0]) {
  const lk = fire('pass', pw, d, 0);
  if (!lk) { console.log('pw', pw, 'no kick'); continue; }
  console.log('pw', pw, 'speed', Math.hypot(lk.vx, lk.vy).toFixed(1));
}

// ---- shot aim: where does it cross the goal line, and how high ----
console.log('--- shots ---');
for (const [label, ax, ay] of [['centre', 0, 0], ['right', 0, 1], ['left', 0, -1], ['high right', 1, 1], ['high', 1, 0]]) {
  const rows = [];
  for (let k = 0; k < 8; k++) {
    const lk = fire('shoot', 0.75, ax, ay);
    if (!lk) continue;
    let vx = lk.vx, vy = lk.vy, vz = lk.vz, x = p0.x, y = p0.y, z = 0.11, t = 0, cross = null;
    // simple ballistic integration against the goal plane
    while (t < 3 && (52.5 - x) * d > 0) {
      const dt = 1 / 120;
      vx *= (1 - 0.9 * dt); vy *= (1 - 0.9 * dt);
      vz -= 9.8 * dt;
      x += vx * dt; y += vy * dt; z += vz * dt;
      if (z < 0.11) { z = 0.11; vz = -vz * 0.5; }
      t += dt;
    }
    cross = { y: y, z: z };
    rows.push(cross);
  }
  const ys = rows.map(r => r.y), zs = rows.map(r => r.z);
  const avg = a => a.length ? a.reduce((x, c) => x + c, 0) / a.length : NaN;
  console.log(label, 'crossing y', avg(ys).toFixed(2), 'z', avg(zs).toFixed(2),
    'on target', rows.filter(r => Math.abs(r.y) < 3.66 && r.z < 2.44).length + '/' + rows.length);
}
