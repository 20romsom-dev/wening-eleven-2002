import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:720 });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
await page.evaluate(()=>{ WE_GAME.S.screen='setup'; WE_GAME.S.step=1; WE_GAME.S.teamA=0; });
await new Promise(r=>setTimeout(r,400));
await page.screenshot({ path: '/downloads/teams_bars.png' });
console.log(JSON.stringify(await page.evaluate(()=>Object.fromEntries(Object.entries(WE.RATINGS).slice(0,3)))));
await browser.close();
