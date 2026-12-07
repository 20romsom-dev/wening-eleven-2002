import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: 960, height: 540 });
p.setDefaultTimeout(120000);
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,800));
const r = await p.evaluate(()=>{
  WE_GAME.startMatch(); const m = WE_GAME.S.match; m.camMode = 0;
  const cv = document.querySelector('canvas');
  const t = [];
  for (let f = 0; f < 10; f++) {
    const t0 = performance.now();
    for (let k=0;k<2;k++) m.step(1/60, {active:false,x:0,y:0});
    WE_GAME.frame(1.0 + f/30);
    const t1 = performance.now();
    const d = cv.toDataURL('image/jpeg', 0.85);
    t.push({ render: Math.round(t1-t0), dataurl: Math.round(performance.now()-t1), kb: Math.round(d.length/1024) });
  }
  return t;
});
console.log(JSON.stringify(r));
await b.close();
