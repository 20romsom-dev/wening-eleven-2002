import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js'); load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;
let holds = [], steals = 0, longHolds = 0, releases = { pass: 0, punt: 0, other: 0 };
for (let rep = 0; rep < 6; rep++) {
  const m = new Match({ teamA: rep % 16, teamB: (rep * 5 + 3) % 16, halfSeconds: 300, userTeam: 0, form: rep % 3, tactic: rep % 3 });
  let i = 0, holdP = null, holdStart = 0;
  while (m.state !== 'fulltime' && i < 60 * 700) {
    m.step(1 / 60, { active: false, x: 0, y: 0 }); i++;
    const o = m.ball.owner;
    if (o && o.isGK && o !== holdP) { holdP = o; holdStart = i / 60; }
    if (holdP && (!o || o !== holdP)) {
      const dur = i / 60 - holdStart;
      holds.push(dur);
      if (o && !o.isGK && o.team !== holdP.team) steals++;
      if (dur > 2.2) longHolds++;
      holdP = null;
    }
  }
}
holds.sort((a, b) => a - b);
const avg = holds.reduce((a, b) => a + b, 0) / Math.max(1, holds.length);
console.log('keeper possessions', holds.length, 'avg hold', avg.toFixed(2), 'median', holds[holds.length >> 1].toFixed(2),
  'p90', holds[Math.floor(holds.length * 0.9)].toFixed(2), 'max', holds[holds.length - 1].toFixed(2));
console.log('stolen by opponent', steals, 'holds over 2.2s', longHolds);
