import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js'); load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;
const m = new Match({ teamA: 0, teamB: 1, halfSeconds: 300, userTeam: 0, form: 0, tactic: 0 });
const lines = [];
let t = 0;
const cueMap = [
  ['GOAL!', 'goal'], ['SHOT', 'shot'], ['SAVE', 'save'], ['THROW IN', 'throwin'],
  ['CORNER', 'corner'], ['FREE KICK', 'freekick'], ['GOAL KICK', 'goalkick'],
  ['OFFSIDE', 'offside'], ['FOUL', 'foul'], ['YELLOW', 'yellow'], ['RED CARD', 'red']
];
const orig = m.pushEvent.bind(m);
m.pushEvent = (text, kind) => {
  orig(text, kind);
  for (const [k, cue] of cueMap) {
    if (text.indexOf(k) === 0) {
      lines.push({ t: +t.toFixed(2), cue });
      if (k === 'GOAL!') {
        const gt = m.teams[m.goalTeam];
        lines.push({ t: +(t + 1.15).toFixed(2), cue: 'teamgoal_' + (gt && gt.id ? gt.id : 'bra') });
        lines.push({ t: +t.toFixed(2), cheer: 1 });
      }
      break;
    }
  }
};
let lastAmb = -99;
while (t < 150) {
  m.step(1 / 60, { active: false, x: 0, y: 0 });
  t += 1 / 60;
  if (m.state === 'play' && t - lastAmb > 9) {
    const b = m.ball;
    const dir = b.owner ? m.dir[b.owner.team] : m.dir[0];
    const adv = (b.x * dir) / 52.5;
    if (b.owner) {
      lines.push({ t: +t.toFixed(2), cue: adv > 0.6 ? 'danger' : adv > 0.25 ? 'attack' : 'pass' });
      lastAmb = t;
    }
  }
}
fs.writeFileSync('/tmp/lines.json', JSON.stringify(lines));
console.log('lines', lines.length, 'score', m.score.join('-'));
console.log(lines.slice(0, 8).map(l => l.t + ' ' + (l.cue || ('cheer' + l.cheer))).join(' | '));
