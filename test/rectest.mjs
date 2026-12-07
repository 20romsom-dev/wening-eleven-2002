import puppeteer from 'puppeteer-core';
const W = Number(process.env.W || 480), H = Number(process.env.H || 270);
const Q = Number(process.env.Q || 2);
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: W, height: H });
p.setDefaultTimeout(120000);
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,800));
await p.evaluate((Q)=>{ WE_GAME.startMatch(); const m = WE_GAME.S.match; m.camMode = 0; window.__M = m; WE_RENDER3D.setQuality(Q); }, Q);
const t0 = Date.now();
for (let f = 0; f < 12; f++) {
  const t1 = Date.now();
  const len = await p.evaluate((f)=>{ const m = window.__M; for (let k=0;k<2;k++) m.step(1/60, {active:false,x:0,y:0}); WE_GAME.frame(1.0+f/30); return document.querySelector('canvas').toDataURL('image/jpeg',0.8).length; }, f);
  console.log('frame', f, Date.now() - t1, 'ms len', len);
}
console.log('total', Date.now() - t0);
await b.close();
