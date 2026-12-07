import puppeteer from 'puppeteer-core';
const OUT = process.env.OUT || '/downloads/matchshot.png';
const CAM = Number(process.env.CAM || 0);
const MINX = Number(process.env.MINX || 10);
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:1280, height:720 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
const info = await p.evaluate((CAM, MINX)=>{
  WE_GAME.startMatch();
  const m = WE_GAME.S.match; m.camMode = CAM;
  const pad = { active:false, x:0, y:0 };
  let tick = 0;
  for (let i = 0; i < 5000; i++) {
    m.step(1/60, pad);
    tick = i;
    if (i > 240 && m.state === 'play' && Math.abs(m.ball.x) < MINX && Math.abs(m.ball.y) < 18) break;
  }
  WE_GAME.frame(1.0); WE_GAME.frame(1.02);
  window.__M = m;
  return { tick, ball: [Math.round(m.ball.x), Math.round(m.ball.y)], score: m.score.slice(), state: m.state, clock: m.clock };
}, CAM, MINX);
console.log(JSON.stringify(info));
await new Promise(r=>setTimeout(r,400));
await p.evaluate(()=>WE_GAME.frame(1.2));
await p.screenshot({ path: OUT });
await b.close();
