import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:720, deviceScaleFactor:1 });
const errs = [];
page.on('pageerror', e => errs.push(e.message));
page.on('console', m => { if (m.type()==='error') errs.push('console:'+m.text()); });
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,1200));
console.log('3D ready:', await page.evaluate(() => !!(window.WE_RENDER3D && WE_RENDER3D.ready)));
await page.evaluate(() => WE_GAME.startMatch());
await new Promise(r=>setTimeout(r,3000));
await page.screenshot({ path: '/downloads/gl1.png' });
console.log('errors', errs.slice(0,5));
await browser.close();
