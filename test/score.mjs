import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js'); load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;
let tot = 0, totA = 0, totB = 0, shots = 0, onT = 0, rows = [];
for (let rep = 0; rep < 8; rep++) {
  const m = new Match({ teamA: rep % 9, teamB: (rep * 3 + 4) % 9, halfSeconds: 300, userTeam: 0, form: rep % 3, tactic: rep % 3 });
  let i = 0;
  while (m.state !== 'fulltime' && i < 60 * 700) { m.step(1 / 60, { active: false, x: 0, y: 0 }); i++; }
  const s = m.score.slice();
  rows.push(s.join('-') + ' shots ' + m.shots.join('/') + ' onTarget ' + m.onTarget.join('/'));
  tot += s[0] + s[1]; totA += s[0]; totB += s[1];
  shots += m.shots[0] + m.shots[1]; onT += m.onTarget[0] + m.onTarget[1];
}
console.log(rows.join('\n'));
console.log('avg goals/match', (tot / 8).toFixed(1), 'per side', (totA / 8).toFixed(1), (totB / 8).toFixed(1), 'shots/match', (shots / 8).toFixed(1), 'on target', (onT / 8).toFixed(1));
