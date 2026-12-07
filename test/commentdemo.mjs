import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js'); load('/home/sandbox/we1/src/sim.js'); load('/home/sandbox/we1/src/commentary.js');
const { Match } = globalThis.WE; const C = globalThis.WE.comm;
const D = JSON.parse(fs.readFileSync('/tmp/durs.json', 'utf8'));
const slug = (n) => (n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const nameSet = new Set(D.names);
const hasName = (n) => nameSet.has(slug(n));
C.init({ durOf: (c) => (c.indexOf('name_') === 0 ? 1.05 : (D.dur[c] || 1.5)), gapMin: 2.2, gapMax: 3.6 });

const m = new Match({ teamA: 0, teamB: 1, halfSeconds: 900, userTeam: 0, form: 0, tactic: 0 });
console.log('teams', m.teams[0].id, m.teams[1].id);
let t = 0;
const map = [['GOAL!','goal'],['SHOT','shot'],['SAVE','save'],['THROW IN','throwin'],['CORNER','corner'],
  ['FREE KICK','freekick'],['GOAL KICK','goalkick'],['OFFSIDE','offside'],['FOUL','foul'],['YELLOW','yellow'],['RED CARD','red']];
const events = [];
const orig = m.pushEvent.bind(m);
m.pushEvent = (text, kind) => {
  orig(text, kind);
  for (const [k, cue] of map) {
    if (text.indexOf(k) === 0) {
      C.event(cue, t);
      if (k === 'GOAL!') {
        const gt = m.teams[m.goalTeam];
        C.event('teamgoal_' + (gt && gt.id ? gt.id : 'bra'), t + 1.2);
        const sc = m.goalScorer && m.goalScorer.name;
        const fn = m.goalScorer && (m.goalScorer.fullName || m.goalScorer.name); const s2 = fn && hasName(fn) ? 'name_' + slug(fn) : null;
        if (s2) C.event(s2, t + 2.7);
        events.push({ t: +t.toFixed(2), kind: 'goal', team: gt && gt.id, scorer: sc });
      }
      break;
    }
  }
};
while (t < 300 && (!events.length || t < events[0].t + 45)) {
  m.step(1 / 60, { active: false, x: 0, y: 0 });
  t += 1 / 60;
  const b = m.ball;
  if (m.state === 'play') {
    const dir = b.owner ? m.dir[b.owner.team] : m.dir[0];
    C.tick(t, { state: 'play', adv: (b.x * dir) / 52.5,
      carrier: b.owner ? { name: b.owner.name, slug: hasName(b.owner.fullName || b.owner.name) ? slug(b.owner.fullName || b.owner.name) : null } : null });
  }
}
const all = C.log();
const g = events[0];
const ws = Math.max(0, g.t - 45);
const we = Math.min(t - 0.5, ws + 78);
const lines = all.filter(l => l.start >= ws && l.start <= we).map(l => ({ cue: l.cue, start: +(l.start - ws).toFixed(2) }));
fs.writeFileSync('/tmp/clines.json', JSON.stringify({ window: [ws, we], len: +(we - ws).toFixed(1), goal: +(g.t - ws).toFixed(2), lines }, null, 0));
console.log('total lines', all.length, 'in window', lines.length, 'len', (we - ws).toFixed(1), 'goal at', (g.t - ws).toFixed(1), 'score', m.score.join('-'));
console.log('cues', [...new Set(lines.map(l => l.cue.replace(/_[0-9]+$/, '')))].join(' '));
