import puppeteer from 'puppeteer-core';
import fs from 'fs';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: 960, height: 540 });
p.setDefaultTimeout(120000);
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,800));
await p.evaluate(()=>{ WE_GAME.startMatch(); const m = WE_GAME.S.match; m.camMode = 0; window.__M = m; });
const t0 = Date.now();
for (let f = 0; f < 12; f++) {
  const t1 = Date.now();
  await p.evaluate((f)=>{ const m = window.__M; for (let k=0;k<2;k++) m.step(1/60, {active:false,x:0,y:0}); WE_GAME.frame(1.0+f/30); }, f);
  await p.screenshot({ path: '/tmp/frames/t' + String(f).padStart(4,'0') + '.jpg', type: 'jpeg', quality: 85 });
  console.log('frame', f, Date.now() - t1, 'ms');
}
console.log('total', Date.now() - t0);
await b.close();
