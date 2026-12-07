import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
console.log(JSON.stringify(await p.evaluate(()=>{
  WE_GAME.startMatch(); WE_GAME.frame(1.0);
  const m = WE_GAME.S.match;
  const rows = m.players.map(pl => ({ n: pl.name, h: pl.height, b: pl.build, sk: pl.look && pl.look.sk, hc: pl.look && pl.look.hc }));
  const hs = [...new Set(rows.map(r=>r.h))].sort((a,b)=>a-b);
  const bs = [...new Set(rows.map(r=>r.b))];
  const sk = [...new Set(rows.map(r=>r.sk))];
  const models = WE_RENDER3D.players.filter(Boolean);
  const scales = models.map(md => +md.userData.body.group.scale.y.toFixed(3));
  const tints = models.slice(0,8).map(md => '#' + md.userData.body.headMesh.material.color.getHexString());
  const builds = models.slice(0,8).map(md => +md.userData.body.group.scale.x.toFixed(2));
  return { heights: hs, builds: bs, skins: sk, sample: rows.slice(0,6),
    modelScales: [...new Set(scales)], tints, buildScales: builds, skinned: models.filter(md=>md.userData.skinned).length };
})));
await b.close();
