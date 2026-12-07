import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:720, isMobile:true, hasTouch:true });
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,600));
await page.evaluate(() => WE_GAME.startMatch());
await new Promise(r=>setTimeout(r,700));
const client = await page.createCDPSession();
await client.send('Emulation.setTouchEmulationEnabled', { enabled:true, maxTouchPoints:5 });
const b = await page.evaluate(() => WE_GAME.S.ui.buttons.map(x => ({ id:x.id, x:x.x, y:x.y, r:x.r })));
console.log('buttons', JSON.stringify(b));
async function tapAt(x,y){
  await client.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{x,y,id:1,radiusX:12,radiusY:12,force:1}] });
  await new Promise(r=>setTimeout(r,80));
  await client.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
  await new Promise(r=>setTimeout(r,150));
}
// give the user player the ball in the attacking third
await page.evaluate(() => { const m=WE_GAME.S.match; const p=m.userPlayer(); p.x=30; p.y=0; m.ball.x=30.5; m.ball.y=0; m.ball.owner=p; m.ball.z=0.12; p.kickCool=0; });
const sh = b.find(x=>x.id==='shoot');
await tapAt(sh.x, sh.y);
console.log('after shoot tap', JSON.stringify(await page.evaluate(() => ({ shots: WE_GAME.S.match.shots, owner: WE_GAME.S.match.ball.owner }))));
// pass button
await page.evaluate(() => { const m=WE_GAME.S.match; const p=m.userPlayer(); p.x=30; p.y=0; m.ball.x=30.5; m.ball.y=0; m.ball.owner=p; p.kickCool=0; });
const pa = b.find(x=>x.id==='pass');
await tapAt(pa.x, pa.y);
console.log('after pass tap', JSON.stringify(await page.evaluate(() => ({ owner: WE_GAME.S.match.ball.owner, vx: +WE_GAME.S.match.ball.vx.toFixed(1) }))));
// pause button
await tapAt(1240, 40);
console.log('pause screen', await page.evaluate(() => WE_GAME.S.screen));
await browser.close();
