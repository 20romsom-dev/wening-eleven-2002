import puppeteer from 'puppeteer-core';
const N = Number(process.env.N || 600);
const OUT = process.env.OUT || '/downloads/skin1.png';
const CAM = Number(process.env.CAM || 0);
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:1280, height:720 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
const out = await p.evaluate((N,CAM)=>{
  WE_GAME.startMatch();
  const m = WE_GAME.S.match;
  m.camMode = CAM;
  const pad = { active:true, x:1, y:0.15, sprint:true };
  for (let i=0;i<N;i++) m.step(1/60, pad);
  WE_GAME.frame(1.0);
  WE_GAME.frame(1.05);
  WE_GAME.frame(1.10);
  const pl = m.players[m.userTeam*11 + m.controlled];
  const mdl = WE_RENDER3D.players3 ? null : null;
  return { clock:m.clock, state:m.state, own:!!m.ball.owner,
    player:{ name:pl.name, x:+pl.x.toFixed(2), y:+pl.y.toFixed(2), sp:+Math.hypot(pl.vx,pl.vy).toFixed(2) },
    skinned: !!(window.WE_BODY) };
}, N, CAM);
console.log(JSON.stringify(out));
await p.screenshot({ path: OUT });
await b.close();
