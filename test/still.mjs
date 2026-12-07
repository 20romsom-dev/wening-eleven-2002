import puppeteer from 'puppeteer-core';
const N = Number(process.env.N || 300);
const CAM = Number(process.env.CAM || 0);
const OUT = process.env.OUT || '/downloads/shot1.png';
const MODE = process.env.MODE || 'game';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:720 });
await page.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
page.on('pageerror', e=>console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,900));
const info = await page.evaluate((N,CAM,MODE)=>{
  WE_GAME.startMatch(); window.__WE_DT = 1/30; WE_GAME.S.match.camMode = CAM;
  let t = 0;
  for (let i=0;i<N;i++){ t += 1/30; WE_GAME.frame(t); }
  const m = WE_GAME.S.match;
  if (MODE === 'close') {
    const p = m.players[m.userTeam*11 + m.controlled];
    p.vx = 0; p.vy = 0;
    WE_RENDER3D.setPhotoCam([p.x+2.6, 1.5, -p.y-1.9, p.x, 1.0, -p.y]);
    for (let i=0;i<3;i++){ t += 1/30; WE_GAME.frame(t); }
    return { name:p.name, x:p.x, y:p.y };
  }
  if (MODE === 'group') {
    // frame the two nearest opposing players from 7 m so the figures read in context
    const P = m.players; let best=null;
    for (const p of P) { for (const q of P) { if (p===q||p.team===q.team) continue;
      const d=Math.hypot(p.x-q.x,p.y-q.y); if (d<1.6||d>4) continue;
      if (!best || Math.abs(p.y)<Math.abs(best[0].y)) best=[p,q]; } }
    const c = best ? { x:(best[0].x+best[1].x)/2, y:(best[0].y+best[1].y)/2 } : { x:m.ball.x, y:m.ball.y };
    WE_RENDER3D.setPhotoCam([c.x+1.2, 1.6, -c.y-7.0, c.x, 1.0, -c.y]);
    for (let i=0;i<3;i++){ t += 1/30; WE_GAME.frame(t); }
    return { c, names: best ? [best[0].name, best[1].name] : null };
  }
  return { clock: WE_GAME.S.match.clock, state: WE_GAME.S.match.state, ball:{x:m.ball.x,y:m.ball.y}, own: !!m.ball.owner, stats: m.stats() };
}, N, CAM, MODE);
console.log(JSON.stringify(info));
await page.screenshot({ path: OUT });
await browser.close();
