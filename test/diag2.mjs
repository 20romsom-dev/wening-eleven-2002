import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(new URL(p, import.meta.url), 'utf8'))();
load('../src/squads.js'); load('../src/sim.js');
const { Match } = globalThis.WE;
const m = new Match({teamA:0, teamB:1, halfSeconds:120, userTeam:0});
let shootCalls=0, passCalls=0, carrierFrames=0, inRangeFrames=0;
const origShoot=m.shoot.bind(m), origPass=m.pass.bind(m);
m.shoot=(p,a)=>{shootCalls++; return origShoot(p,a);};
m.pass=(f,t,e,th)=>{passCalls++; return origPass(f,t,e,th);};
const dt=1/60; let steps=0; const zone=[0,0,0,0];
while(m.state!=='fulltime' && steps<60*600){
  m.step(dt,{active:false,x:0,y:0}); steps++;
  const o=m.ball.owner;
  if(o && !o.isGK){ carrierFrames++; const gx=m.dir[o.team]*52.5; const d=Math.hypot(gx-o.x,o.y);
    const z=d<20?3:d<30?2:d<45?1:0; zone[z]++; if(d<27) inRangeFrames++; }
}
console.log({shootCalls,passCalls,carrierFrames,inRangeFrames,zone,score:m.score,shots:m.shots});
console.log('owner changes', m.events.filter(e=>e.kind==='shot'||e.kind==='goal').length);
console.log(m.events.slice(-12).map(e=>e.t+' '+e.text).join('\n'));
