import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js'); load('/home/sandbox/we1/src/sim.js');
const { Match, F } = globalThis.WE;

function fresh() {
  const m = new Match({ teamA: 0, teamB: 5, halfSeconds: 300, userTeam: 0, form: 0, tactic: 0 });
  m.state = 'play'; m.stateTimer = 0;
  return m;
}
function kickSpeed(m, fn) {
  fn();
  for (let i = 0; i < 30 && m.pending; i++) m.step(1 / 60, { active: false });
  const b = m.ball;
  return Math.hypot(b.vx, b.vy);
}
const out = [];
for (const pw of [0.3, 0.6, 1.0]) {
  const m = fresh();
  const p = m.players[6], mate = m.players[8];
  p.x = -10; p.y = 0; mate.x = 5; mate.y = 0; m.ball.owner = p; m.ball.x = p.x; m.ball.y = p.y;
  const sp = kickSpeed(m, () => m.pass(p, mate, 0.02, false, pw));
  out.push({ kind: 'pass15m', pw, speed: +sp.toFixed(1) });
}
for (const pw of [0.25, 0.7, 1.0]) {
  const m = fresh();
  const p = m.players[9];
  p.x = 30; p.y = 4; m.ball.owner = p; m.ball.x = p.x; m.ball.y = p.y;
  const sp = kickSpeed(m, () => m.userShoot(pw, null, null));
  const b = m.ball;
  out.push({ kind: 'shot', pw, speed: +sp.toFixed(1), lift: +(b.vz || 0).toFixed(1) });
}
console.log(JSON.stringify(out, null, 0));

// a full match: throw ins must leave the hands high, keepers must catch and hold
let throws = 0, catches = 0, maxThrowZ = 0, holds = 0, errs = 0;
for (let rep = 0; rep < 3; rep++) {
  const m = new Match({ teamA: rep, teamB: rep + 4, halfSeconds: 200, userTeam: 0, form: 0, tactic: 0 });
  const origThrow = m.throwIn.bind(m);
  m.throwIn = (p) => { throws++; origThrow(p); maxThrowZ = Math.max(maxThrowZ, m.ball.z); };
  let held = 0;
  for (let i = 0; i < 60 * 500 && m.state !== 'fulltime'; i++) {
    m.step(1 / 60, { active: false, x: 0, y: 0 });
    const b = m.ball;
    if (b.owner && b.owner.isGK) { held++; if (held === 1) holds++; }
    else held = 0;
    if (b.z > maxThrowZ) maxThrowZ = b.z;
  }
  if (m.state !== 'fulltime') errs++;
}
console.log(JSON.stringify({ throws, maxThrowZ: +maxThrowZ.toFixed(2), gkHoldStretches: holds, errs }));
