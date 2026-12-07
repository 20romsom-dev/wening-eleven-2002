import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js');
load('/home/sandbox/we1/src/sim.js');
const D = JSON.parse(fs.readFileSync('/tmp/durs.json', 'utf8'));
const set = new Set(D.names);
const slug = (n) => (n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const m = new globalThis.WE.Match({ teamA: 0, teamB: 1, halfSeconds: 900, userTeam: 0, form: 0, tactic: 0 });
const miss = new Map();
const hit = new Set();
let t = 0;
while (t < 90) {
  m.step(1 / 60, { active: false, x: 0, y: 0 });
  t += 1 / 60;
  const b = m.ball;
  if (b.owner) {
    const s = slug(b.owner.fullName || b.owner.name);
    if (set.has(s)) hit.add(s); else miss.set(b.owner.name, (miss.get(b.owner.name) || 0) + 1);
  }
}
console.log('hit', hit.size, 'miss', [...miss.keys()].slice(0, 25).join(' | '));

console.log('name files sample', [...set].slice(0, 8).join(','));
