import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(new URL(p, import.meta.url), 'utf8'))();
load('../src/squads.js'); load('../src/sim.js');
const { Match } = globalThis.WE;
function run(opts, label, verbose) {
  const m = new Match(opts);
  const dt = 1/60; let steps=0;
  while (m.state !== 'fulltime' && steps < 60*600) { m.step(dt, {active:false,x:0,y:0}); steps++; }
  const s = m.stats();
  console.log(label, JSON.stringify({score:s.score, shots:m.shots, onT:m.onTarget, poss:s.possession, secs:(steps/60).toFixed(0)}));
  if (verbose) console.log(m.events.filter(e=>['goal','shot','save'].includes(e.kind)).map(e=>e.t+' '+e.text).join('\n'));
  return m;
}
for (let i=0;i<4;i++) run({teamA:i, teamB:i+4, halfSeconds:120, userTeam:0, stadium:i%4}, 'm'+i, i===0);
