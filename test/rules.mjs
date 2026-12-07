import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js'); load('/home/sandbox/we1/src/sim.js');
const { Match, TEAMS, F } = globalThis.WE;
let problems = 0, counts = {};
for (let rep = 0; rep < 5; rep++) {
  const m = new Match({ teamA: rep, teamB: rep + 5, halfSeconds: 240, userTeam: 0, form: rep % 3, tactic: rep % 3 });
  const log = [];
  const orig = m.setRestart.bind(m);
  m.setRestart = (kind, team, x, y) => {
    log.push({ kind, team, last: m.ball.lastTouch ? m.ball.lastTouch.team : null, x: +x.toFixed(1), y: +y.toFixed(1), dir: m.dir[team], half: m.half });
    orig(kind, team, x, y);
  };
  let steps = 0, goalStates = 0, prevState = m.state, kickoffs = 0, koTeamOk = 0, koTeamBad = 0, lastGoalTeam = null;
  while (m.state !== 'fulltime' && steps < 60 * 700) {
    m.step(1 / 60, { active: false, x: 0, y: 0 });
    if (m.state !== prevState) {
      if (m.state === 'goal') goalStates++;
      if (m.state === 'kickoff') {
        kickoffs++;
        if (lastGoalTeam !== null && m.half === 1) { if (m.kickoffTeam === 1 - lastGoalTeam) koTeamOk++; else koTeamBad++; }
      }
      if (m.state === 'goal') lastGoalTeam = m.goalTeam;
      prevState = m.state;
    }
    steps++;
  }
  const bad = [];
  for (const r of log) {
    counts[r.kind] = (counts[r.kind] || 0) + 1;
    if (['throwin', 'corner', 'goalkick'].includes(r.kind)) {
      if (r.team === r.last) bad.push(['wrong team', r]);
    }
    if (r.kind === 'corner' && Math.sign(r.x) !== Math.sign(r.dir)) bad.push(['corner at wrong end', r]);
    if (r.kind === 'goalkick' && Math.sign(r.x) === Math.sign(r.dir)) bad.push(['goal kick at wrong end', r]);
    if (r.kind === 'throwin' && Math.abs(Math.abs(r.y) - F.HW) > 1.2) bad.push(['throw in not on the touchline', r]);
  }
  problems += bad.length;
  if (m.half !== 2) { console.log('never reached half 2'); problems++; }
  if (m.state !== 'fulltime') { console.log('never reached full time'); problems++; }
  console.log('kickoff-after-goal correct', koTeamOk, 'wrong', koTeamBad);
  problems += koTeamBad;
  console.log('match' + rep, 'score', m.score.join('-'), 'restarts', log.length, 'kickoffs', kickoffs, 'goalStates', goalStates,
    'problems', bad.length, bad.slice(0, 3).map(b => b[0] + ' ' + JSON.stringify(b[1])).join(' | '));
}
console.log('restart counts', JSON.stringify(counts), 'total problems', problems);
