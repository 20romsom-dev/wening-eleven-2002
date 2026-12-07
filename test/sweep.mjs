import fs from 'fs';
import { createCanvas } from '@napi-rs/canvas';
const load = (p) => new Function(fs.readFileSync(new URL(p, import.meta.url), 'utf8'))();
load('../src/squads.js'); load('../src/sim.js'); load('../src/render.js');
const { Match } = globalThis.WE; const R = globalThis.WE_RENDER;
const W=1280,H=720;
const variants = [
 {y:-52,z:16,ty:8,fov:14},
 {y:-56,z:20,ty:6,fov:13},
 {y:-50,z:12,ty:10,fov:15},
 {y:-58,z:24,ty:4,fov:12},
];
variants.forEach((v,idx)=>{
  Object.assign(R.CAM, v);
  const m = new Match({teamA:0, teamB:1, halfSeconds:150, userTeam:0, stadium:idx});
  for (let i=0;i<60*40;i++) m.step(1/60,{active:false,x:0,y:0});
  const canvas = createCanvas(W,H); const ctx = canvas.getContext('2d');
  R.drawMatch(ctx, m, W, H, null, 1.2);
  fs.writeFileSync('/downloads/sw'+idx+'.png', canvas.toBuffer('image/png'));
});
console.log('done');
