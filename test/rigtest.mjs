import puppeteer from 'puppeteer-core';
const CLIP = process.env.CLIP || 'run';
const T0 = Number(process.env.T0 || 0.35);
const OUT = process.env.OUT || '/downloads/rig_test.png';
const DIST = Number(process.env.DIST || 5.0);
const ANG = Number(process.env.ANG || 0.45);
const SKIN = process.env.SKIN || '#8d5524';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:1280, height:720 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
const out = await p.evaluate((CLIP,T0,DIST,ANG,SKIN)=>{
  WE_GAME.startMatch();
  WE_GAME.frame(1.0);
  const pl = WE_BODY.make({ skin: SKIN, hair:'#1a1208', hairStyle:'short',
    shirt:'#c8102e', sleeve:'#c8102e', shorts:'#ffffff', socks:'#c8102e', boots:'#111', height:1.80, build:1 });
  pl.group.position.set(0, pl.group.position.y, -9);
  WE_RENDER3D.addObject(pl.group);
  pl.setBlend({ [CLIP]: 1 });
  pl.mixer.update(T0);
  const c = pl.group.position;
  WE_RENDER3D.setPhotoCam([c.x + DIST*Math.sin(ANG), 1.30, c.z + DIST*Math.cos(ANG), c.x, 0.98, c.z]);
  WE_GAME.frame(1.033);
  pl.group.updateMatrixWorld(true);
  const T = window.THREE;
  const box = new T.Box3().setFromObject(pl.mesh);
  return { clip: CLIP, foot: +pl.footOffset.toFixed(3), verts: pl.mesh.geometry.attributes.position.count,
    box: [box.min.toArray(), box.max.toArray()].map(a=>a.map(v=>+v.toFixed(2))) };
}, CLIP, T0, DIST, ANG, SKIN);
console.log(JSON.stringify(out));
await p.screenshot({ path: OUT });
await b.close();
