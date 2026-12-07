import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: 640, height: 360 });
p.setDefaultTimeout(120000);
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,800));
const r = await p.evaluate(()=>{
  WE_GAME.startMatch(); const m = WE_GAME.S.match; m.camMode = 0;
  const t = [];
  for (let f = 0; f < 12; f++) {
    const t0 = performance.now();
    for (let k=0;k<2;k++) m.step(1/60, {active:false,x:0,y:0});
    WE_GAME.frame(1.0 + f/30);
    t.push(Math.round(performance.now() - t0));
  }
  return t;
});
console.log('render ms per frame', JSON.stringify(r));
await b.close();
