import puppeteer from 'puppeteer-core';
const OUT = process.env.OUT || '/downloads/match.png';
const N = Number(process.env.N || 900);
const CAM = Number(process.env.CAM || 0);
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:1280, height:720 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
const info = await p.evaluate((N,CAM)=>{
  WE_GAME.startMatch();
  const m = WE_GAME.S.match;
  m.camMode = CAM;
  const pad = { active:true, x:0.7, y:0.2, sprint:true };
  for (let i=0;i<N;i++) m.step(1/60, pad);
  window.__M = m;
  WE_GAME.frame(1.0);
  WE_GAME.frame(1.02);
  return { clock: m.clock, state: m.state, stats: m.stats() };
}, N, CAM);
await new Promise(r=>setTimeout(r,400));
await p.evaluate(()=>{ WE_GAME.frame(1.2); });
console.log(JSON.stringify(info));
await p.screenshot({ path: OUT });
await b.close();
