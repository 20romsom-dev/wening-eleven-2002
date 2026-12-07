import puppeteer from 'puppeteer-core';
const N = Number(process.env.N || 600);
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
const info = await page.evaluate((N,MODE)=>{
  WE_GAME.startMatch(); window.__WE_DT = 1/60;
  const m = WE_GAME.S.match;
  // advance the sim without rendering: cheap, thousands of ticks a second
  const pad = { active:true, x:0, y:0, sprint:false };
  for (let i=0;i<N;i++) m.step(1/60, pad);
  let t = 1.0;
  WE_GAME.frame(t);                       // one render of the current state
  const snap = () => ({ clock:m.clock, state:m.state, own: !!m.ball.owner, ball:{x:+m.ball.x.toFixed(1), y:+m.ball.y.toFixed(1)} });
  if (MODE === 'close') {
    const p = m.players[m.userTeam*11 + m.controlled];
    p.vx = 0; p.vy = 0;
    const h = p.facing || 0, d = 4.2;
    const fx = Math.cos(h)*d, fz = -Math.sin(h)*d;
    WE_RENDER3D.setPhotoCam([p.x + fx + 0.6, 1.55, -p.y + fz + 0.5, p.x, 1.02, -p.y]);
    t += 0.033; WE_GAME.frame(t);
    return { mode:'close', name:p.name, x:+p.x.toFixed(1), y:+p.y.toFixed(1), ...snap() };
  }
  if (MODE === 'group') {
    const P = m.players; let best=null, bd=99;
    for (const p of P) for (const q of P) {
      if (p===q || p.team===q.team) continue;
      const d = Math.hypot(p.x-q.x, p.y-q.y);
      if (d < 1.0 || d > 5) continue;
      const score = d + Math.abs((p.y+q.y)/2) * 0.05;
      if (score < bd) { bd = score; best = [p,q]; }
    }
    const c = best ? { x:(best[0].x+best[1].x)/2, y:(best[0].y+best[1].y)/2 } : { x:m.ball.x, y:m.ball.y };
    WE_RENDER3D.setPhotoCam([c.x + 1.0, 1.7, -c.y - 7.5, c.x, 1.05, -c.y]);
    t += 0.033; WE_GAME.frame(t);
    return { mode:'group', names: best ? [best[0].name, best[1].name] : null, c, ...snap() };
  }
  return { mode:'game', ...snap() };
}, N, MODE);
console.log(JSON.stringify(info));
await page.screenshot({ path: OUT });
await browser.close();
