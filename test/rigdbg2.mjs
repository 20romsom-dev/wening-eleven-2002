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
  const pl = WE_BODY.make({ height:1.80 });
  pl.group.position.set(8, pl.group.position.y, 0);
  WE_GAME.frame(1.0);
  WE_RENDER3D.addObject(pl.group);
  pl.actions.run.play(); pl.mixer.update(0.35);
  WE_GAME.frame(1.033);
  pl.group.updateMatrixWorld(true);
  const T = window.THREE;
  const box = new T.Box3().setFromObject(pl.mesh);
  const sp = new T.Vector3().setFromMatrixPosition(pl.mesh.matrixWorld);
  const proj = WE_RENDER3D.project ? WE_RENDER3D.project(sp) : null;
  return { parent: !!pl.group.parent, visible: pl.mesh.visible,
    box: [box.min.toArray(), box.max.toArray()].map(a=>a.map(v=>+v.toFixed(2))),
    meshPos: sp.toArray().map(v=>+v.toFixed(2)),
    groupPos: pl.group.position.toArray().map(v=>+v.toFixed(3)),
    scale: pl.group.scale.x, proj,
    skinApplied: pl.mesh.geometry.attributes.skinWeight.count,
    inScene: (function(){ let n=0; pl.group.traverse(o=>{ if(o.isMesh) n++; }); return n; })() };
})));
await p.screenshot({ path: '/downloads/rig_dbg2.png' });
await b.close();
