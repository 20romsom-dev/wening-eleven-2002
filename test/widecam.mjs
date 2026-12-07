import puppeteer from 'puppeteer-core';
const OUT = process.env.OUT || '/downloads/widecam.png';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:1280, height:720 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
const info = await p.evaluate(()=>{
  WE_GAME.startMatch();
  const m = WE_GAME.S.match;
  const pad = { active:false, x:0, y:0 };
  for (let i=0;i<1500;i++) m.step(1/60, pad);
  WE_GAME.frame(1.0); WE_GAME.frame(1.02);
  // fixed wide side view from the halfway line: the whole pitch, both teams, the stands
  WE_RENDER3D.setPhotoCam([0, 24, 36.0, 0, 0, 0]);
  WE_GAME.frame(1.2);
  return { clock: m.clock, score: m.score.slice() };
});
console.log(JSON.stringify(info));
await new Promise(r=>setTimeout(r,400));
await p.evaluate(()=>WE_GAME.frame(1.4));
await p.screenshot({ path: OUT });
await b.close();
