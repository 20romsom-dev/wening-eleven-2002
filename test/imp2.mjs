import puppeteer from 'puppeteer-core';
const OUT = process.env.OUT || '/downloads/imp2.png';
const SP = Number(process.env.SP || 0);
const DIST = Number(process.env.DIST || 4.2);
const ANG = Number(process.env.ANG || 0.35);
const POSE = process.env.POSE || '';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:1280, height:720 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
p.on('console', m => { if (m.type()==='error') console.log('CONS', m.text()); });
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
const out = await p.evaluate((SP,DIST,ANG,POSE)=>{
  WE_GAME.startMatch();
  WE_GAME.frame(1.0);
  const pl = WE_PLAYER_BODY.make({ skin:'#8d5524', hair:'#1a1208', shirt:'#c8102e', shorts:'#ffffff',
    socks:'#c8102e', boots:'#141419', height:1.80, build:1 });
  pl.group.position.set(0, 0, -9);
  pl.group.rotation.y = 0;
  WE_RENDER3D.addObject(pl.group);
  let t = 1.0;
  for (let i=0;i<20;i++){ t += 1/60; pl.pose(1/60, SP); }
  const c = pl.group.position;
  WE_RENDER3D.setPhotoCam([c.x + DIST*Math.sin(ANG), 1.35, c.z + DIST*Math.cos(ANG), c.x, 1.0, c.z]);
  WE_GAME.frame(t + 1/60);
  pl.group.updateMatrixWorld(true);
  const T = window.THREE;
  const box = new T.Box3().setFromObject(pl.mesh);
  return { verts: pl.mesh.geometry.attributes.position.count, tris: pl.mesh.geometry.index.count/3,
    box: [box.min.toArray(), box.max.toArray()].map(a=>a.map(v=>+v.toFixed(2))),
    groups: pl.mesh.geometry.groups.map(g=>({start:g.start,count:g.count,mat:g.materialIndex})) };
}, SP, DIST, ANG, POSE);
console.log(JSON.stringify(out));
await p.screenshot({ path: OUT });
await b.close();
