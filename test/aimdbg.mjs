import fs from 'fs';
const load = (p) => new Function(fs.readFileSync(p, 'utf8'))();
load('/home/sandbox/we1/src/squads.js');
load('/home/sandbox/we1/src/sim.js');
const { Match } = globalThis.WE;
const m = new Match({ teamA: 0, teamB: 1, halfSeconds: 900, userTeam: 0, form: 0, tactic: 0 });
m.step(1 / 60, { active: false, x: 0, y: 0 });
const me = m.userPlayer();
console.log('controlled idx', m.controlled, 'me idx', me.idx, 'same', me === m.userPlayer());
console.log('ball owner before', m.ball.owner && m.ball.owner.idx, 'kickCool', me.kickCool);
m.ball.owner = me; m.ball.x = me.x; m.ball.y = me.y;
console.log('owner set', m.ball.owner === me);
m.userShoot(0.8, 0, 1);
console.log('after shoot vx,vy,vz', m.ball.vx.toFixed(2), m.ball.vy.toFixed(2), m.ball.vz, 'owner', m.ball.owner ? m.ball.owner.idx : null);
let t = 0, maxx = -99;
while (t < 2) { m.step(1 / 60, { active: false, x: 0, y: 0 }); t += 1 / 60; maxx = Math.max(maxx, m.ball.x); }
console.log('ball x after 2 s', m.ball.x.toFixed(1), 'max', maxx.toFixed(1), 'state', m.state, 'owner', m.ball.owner ? m.ball.owner.idx : null);
