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
  pl.group.updateMatrixWorld(true);
  const T = window.THREE;
  const box = new T.Box3().setFromObject(pl.mesh);
  const sz = box.getSize(new T.Vector3());
  const pos = pl.mesh.geometry.attributes.position;
  const sk = pl.mesh.geometry.attributes.skinIndex, sw = pl.mesh.geometry.attributes.skinWeight;
  const rows = [];
  for (let i=0;i<6;i++) rows.push({ p:[pos.getX(i),pos.getY(i),pos.getZ(i)].map(v=>+v.toFixed(3)),
    si:[sk.getX(i),sk.getY(i),sk.getZ(i),sk.getW(i)], sw:[sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)].map(v=>+v.toFixed(2)) });
  const boneWorld = pl.bones.slice(0,3).map(x=>new T.Vector3().setFromMatrixPosition(x.matrixWorld).toArray().map(v=>+v.toFixed(2)));
  return { size:[sz.x,sz.y,sz.z].map(v=>+v.toFixed(2)), box:[box.min.toArray(),box.max.toArray()].map(a=>a.map(v=>+v.toFixed(2))),
    verts: pos.count, boneWorld, rows, bindMode: pl.mesh.bindMode, skelBones: pl.skeleton.bones.length,
    boneInv0: pl.skeleton.boneInverses[0].elements.map(v=>+v.toFixed(2)) };
})));
await b.close();
