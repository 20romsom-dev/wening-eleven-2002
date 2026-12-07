import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width:480, height:270 });
page.on('pageerror', e => console.log('ERR', e.message));
await page.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r => setTimeout(r, 800));
for (const cam of [0,1,2,3]) {
  const res = await page.evaluate((cam) => {
    WE_GAME.S.cam = cam; WE_GAME.S.stadium = 3; WE_GAME.S.halfSeconds = 150;
    WE_GAME.startMatch();
    const m = WE_GAME.S.match;
    let minx=1,maxx=0,miny=1,maxy=0,out=0,frames=0,worst=0;
    for (let i=0;i<60*340 && m.state!=='fulltime';i++) {
      m.step(1/60,{active:false,x:0,y:0});
      WE_RENDER3D.updateCamera(m, 1/60);
      const b=m.ball;
      const p = WE_RENDER3D.project(b.x, Math.max(0.13,b.z), -b.y);
      if (!p || !p.visible) { out++; frames++; continue; }
      const nx=p.x/(window.innerWidth||1280), ny=p.y/(window.innerHeight||720);
      minx=Math.min(minx,nx); maxx=Math.max(maxx,nx); miny=Math.min(miny,ny); maxy=Math.max(maxy,ny);
      const dev = Math.max(Math.abs(nx-0.5), Math.abs(ny-0.5));
      worst = Math.max(worst, dev);
      if (nx<0.05||nx>0.95||ny<0.07||ny>0.93) out++;
      frames++;
    }
    return {cam, frames, out, worst:+worst.toFixed(3), minx:+minx.toFixed(3), maxx:+maxx.toFixed(3), miny:+miny.toFixed(3), maxy:+maxy.toFixed(3), score:m.score};
  }, cam);
  console.log(JSON.stringify(res));
}
await browser.close();
