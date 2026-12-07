import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js'); load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;
let shots=0, saves=0, goals=0, onT=0;
const causes = {};
for (let k=0;k<8;k++){
  const m = new Match({ teamA:k%9, teamB:(k*3+4)%9, halfSeconds:300, userTeam:0, form:k%3, tactic:k%3 });
  const orig = m.pushEvent.bind(m);
  m.pushEvent = (t,kind)=>{ if(kind==='shot') shots++; if(kind==='save') saves++; if(kind==='goal') goals++; return orig(t,kind); };
  let n=0;
  while (m.state !== 'fulltime' && n < 60*700) { m.step(1/60, {active:false,x:0,y:0}); n++; }
  onT += m.onTarget[0]+m.onTarget[1];
}
const per = v => +(v/8).toFixed(1);
console.log(JSON.stringify({ shots: per(shots), onTarget: per(onT), saves: per(saves), goals: per(goals) }));
