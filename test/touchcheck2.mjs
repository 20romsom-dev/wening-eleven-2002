import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--touch-events=enabled'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:720, isMobile:true, hasTouch:true });
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,600));
await page.evaluate(() => {
  window.__ev = [];
  const c = document.getElementById('c');
  ['pointerdown','pointermove','pointerup','touchstart','mousedown'].forEach(t => c.addEventListener(t, e => window.__ev.push(t + ':' + (e.pointerType||''))));
  WE_GAME.startMatch();
});
await new Promise(r=>setTimeout(r,600));
const client = await page.createCDPSession();
await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
const pts = [{ x: 220, y: 586, id: 1, radiusX: 12, radiusY: 12, force: 1 }];
await client.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints: pts });
await new Promise(r=>setTimeout(r,400));
console.log('cdp touch ->', JSON.stringify(await page.evaluate(() => ({ ev: window.__ev.slice(0,6), dirx: WE_GAME.S.ui.dirx, vx: WE_GAME.S.match.userPlayer().vx }))));
await client.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints: [] });
await page.touchscreen.touchStart(1176, 616);
await new Promise(r=>setTimeout(r,150));
await page.touchscreen.touchEnd();
await new Promise(r=>setTimeout(r,200));
console.log('tap ->', JSON.stringify(await page.evaluate(() => ({ ev: window.__ev.slice(-6), shots: WE_GAME.S.match.shots }))));
await browser.close();
