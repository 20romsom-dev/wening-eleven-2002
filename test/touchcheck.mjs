import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:720, isMobile:true, hasTouch:true });
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,600));
await page.evaluate(() => { WE_GAME.startMatch(); });
await new Promise(r=>setTimeout(r,800));
const client = await page.createCDPSession();
const pad = { x: 134, y: 586 };
const pts = [{ x: pad.x + 85, y: pad.y, id: 1, radiusX: 12, radiusY: 12, force: 1 }];
await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts });
await new Promise(r=>setTimeout(r,500));
const a = await page.evaluate(() => ({ dirx: WE_GAME.S.ui.dirx, diry: WE_GAME.S.ui.diry, vx: WE_GAME.S.match.userPlayer().vx, name: WE_GAME.S.match.userPlayer().name, state: WE_GAME.S.match.state }));
console.log('after pad touch', JSON.stringify(a));
// button
const btn = [{ x: 1176, y: 616, id: 2, radiusX: 12, radiusY: 12, force: 1 }];
await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts.concat(btn) });
await new Promise(r=>setTimeout(r,300));
const b = await page.evaluate(() => ({ shots: WE_GAME.S.match.shots, owner: WE_GAME.S.match.ball.owner ? WE_GAME.S.match.ball.owner.name : null, buttons: WE_GAME.S.ui.buttons.map(x=>x.id) }));
console.log('after shoot touch', JSON.stringify(b));
await client.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints: [] });
// direct API check
const c = await page.evaluate(() => { const m = WE_GAME.S.match; m.ball.owner = m.userPlayer(); const before = m.shots[0]; m.userShoot(); return { before, after: m.shots[0] }; });
console.log('direct userShoot', JSON.stringify(c));
await browser.close();
