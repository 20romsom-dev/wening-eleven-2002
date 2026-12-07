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
  const T = window.THREE;
  pl.group.updateMatrixWorld(true);
  const v = new T.Vector3(); pl.mesh.getVertexPosition(0, v);
  const raw = new T.Vector3().fromBufferAttribute(pl.mesh.geometry.attributes.position, 0);
  const inv = pl.skeleton.boneInverses[0];
  const bw = pl.bones[0].matrixWorld;
  return { raw: raw.toArray().map(x=>+x.toFixed(2)), skinned: v.toArray().map(x=>+x.toFixed(2)),
    bone0World: new T.Vector3().setFromMatrixPosition(bw).toArray().map(x=>+x.toFixed(2)),
    inv0: inv.elements.map(x=>+x.toFixed(3)),
    bm: pl.mesh.bindMatrix.elements.map(x=>+x.toFixed(3)),
    bmi: pl.mesh.bindMatrixInverse.elements.map(x=>+x.toFixed(3)),
    w: [0,1,2,3].map(i=>pl.mesh.geometry.attributes.skinWeight.getX(i)),
    si: [0,1,2,3].map(i=>pl.mesh.geometry.attributes.skinIndex.getX(i)) };
})));
await b.close();
