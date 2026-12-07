import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:1280, height:720 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
console.log(JSON.stringify(await p.evaluate(()=>{
  WE_GAME.startMatch();
  const m = WE_GAME.S.match;
  for (let i=0;i<300;i++) m.step(1/60, { active:true, x:0.5, y:0.1, sprint:true });
  WE_GAME.frame(1.0);
  const info = WE_RENDER3D.info ? WE_RENDER3D.info() : null;
  // sim cost
  const t0 = performance.now();
  for (let i=0;i<600;i++) m.step(1/60, { active:true, x:0.5, y:0.1, sprint:true });
  const simMs = (performance.now() - t0) / 600;
  // pose cost for 22
  const models = WE_RENDER3D.players.filter(Boolean);
  const t1 = performance.now();
  for (let f=0;f<60;f++) for (const mdl of models) if (mdl.userData.skinned) mdl.userData.body.apply(1/60, { speed: 5 });
  const poseMs = (performance.now() - t1) / 60;
  let tris = 0; for (const mdl of models) { const g = mdl.userData.skinned ? mdl.userData.body.mesh.geometry : mdl.geometry; if (g && g.index) tris += g.index.count/3; if (mdl.userData.skinned) { const h = mdl.userData.body.headMesh.geometry; if (h && h.index) tris += h.index.count/3; } }
  return { info, simMs: +simMs.toFixed(3), poseMs: +poseMs.toFixed(2), playerTris: tris, models: models.length };
})));
await b.close();
