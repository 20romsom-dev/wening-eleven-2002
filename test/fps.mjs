import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:720 });
page.on('pageerror', e=>console.log('ERR',e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html',{waitUntil:'load'});
await new Promise(r=>setTimeout(r,800));
await page.evaluate(()=>{ WE_GAME.startMatch(); });
await new Promise(r=>setTimeout(r,4000));
const r1 = await page.evaluate(()=>{
  const m=WE_GAME.S.match; const b=m.ball;
  const f = window.__fps||0;
  return {fps:f, ball:[b.x.toFixed(1),b.y.toFixed(1)], owner: b.owner? b.owner.team+':'+b.owner.idx : null,
    state:m.state, clock:m.clock.toFixed(1), userSp: Math.hypot(m.userPlayer().vx,m.userPlayer().vy).toFixed(2)};
});
console.log(JSON.stringify(r1));
const r2 = await page.evaluate(()=> new Promise(res=>{ let n=0; const t0=performance.now(); function f(){ n++; if(performance.now()-t0<2000) requestAnimationFrame(f); else res({fps: n/((performance.now()-t0)/1000)}); } requestAnimationFrame(f); }));
console.log('raf fps', JSON.stringify(r2));
await browser.close();
