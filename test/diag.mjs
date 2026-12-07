import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); p.on('pageerror', e=>console.log('ERR', e.message));
p.on('console', m=>{ if(m.type()==='error') console.log('CONS', m.text()); });
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,800));
console.log(JSON.stringify(await p.evaluate(async ()=>{
  WE_GAME.startMatch(); WE_GAME.frame(1.0);
  const B = WE_PLAYER_BODY.parse();
  const counts = {};
  for (let i=0;i<B.region.length;i++) counts[B.region[i]] = (counts[B.region[i]]||0)+1;
  const pl = WE_PLAYER_BODY.make({ skin:'#8d5524', shirt:'#c8102e', shorts:'#ffffff', socks:'#c8102e', height:1.80 });
  WE_RENDER3D.addObject(pl.group);
  WE_GAME.frame(1.03);
  const mats = pl.mesh.material.map(m=>({ type:m.type, map: !!(m.map), vc: m.vertexColors,
    imgW: m.map && m.map.image ? m.map.image.width : null, flipY: m.map ? m.map.flipY : null }));
  // sample the colour attribute on a few regions
  const ca = pl.mesh.geometry.attributes.color;
  const firstOf = {};
  for (let i=0;i<B.region.length;i++){ const r=B.region[i]; if (firstOf[r]===undefined) firstOf[r]=i; }
  const sample = {};
  for (const r in firstOf){ const i=+firstOf[r]; sample[r] = [ca.getX(i),ca.getY(i),ca.getZ(i)].map(v=>+v.toFixed(2)); }
  return { regionNames: B.R, counts, mats, sample, groups: pl.mesh.geometry.groups };
})));
await b.close();
