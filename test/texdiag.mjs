import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); p.on('pageerror', e=>console.log('ERR', e.message));
p.on('console', m=>console.log('CONS', m.type(), m.text().slice(0,200)));
p.on('requestfailed', r=>console.log('REQFAIL', r.url().slice(0,80), r.failure() && r.failure().errorText));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{ WE_GAME.startMatch(); WE_GAME.frame(1.0);
  const pl = WE_PLAYER_BODY.make({number:9}); WE_RENDER3D.addObject(pl.group); window.__M = pl.mesh; });
await new Promise(r=>setTimeout(r,900));
console.log(JSON.stringify(await p.evaluate(()=>{
  const m = window.__M.material[0];
  return { texType: typeof window.WE_PLAYERTEX, texLen: (window.WE_PLAYERTEX||'').length,
    hasMap: !!m.map, img: m.map && m.map.image ? { w: m.map.image.width, h: m.map.image.height, tag: m.map.image.tagName||'?' } : null,
    version: m.map ? m.map.version : null };
})));
await b.close();
