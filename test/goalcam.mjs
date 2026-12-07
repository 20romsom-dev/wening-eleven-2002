import puppeteer from 'puppeteer-core';
const OUT = process.env.OUT || '/downloads/goalcam.png';
const N = Number(process.env.N || 600);
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:1280, height:720 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
const info = await p.evaluate((N)=>{
  WE_GAME.startMatch();
  const m = WE_GAME.S.match;
  for (let i=0;i<N;i++) m.step(1/60, { active:false, x:0, y:0 });
  WE_GAME.frame(1.0); WE_GAME.frame(1.02);
  const HL = WE.F.HL;
  // stand behind the goal, looking back at the net
  WE_RENDER3D.setPhotoCam([HL - 9, 2.6, 2.5, HL + 1.0, 1.2, 0]);
  WE_GAME.frame(1.2);
  return { state: m.state, clock: m.clock };
}, N);
console.log(JSON.stringify(info));
await new Promise(r=>setTimeout(r,400));
await p.evaluate(()=>WE_GAME.frame(1.4));
await p.screenshot({ path: OUT });
await b.close();
