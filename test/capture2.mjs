import puppeteer from 'puppeteer-core';
import fs from 'fs';
const W = 1280, H = 720;
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H });
await page.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 900));
await page.evaluate(() => { WE_GAME.startMatch(); window.__WE_DT = 1/30; });
fs.rmSync('/tmp/f2', { recursive: true, force: true }); fs.mkdirSync('/tmp/f2', { recursive: true });
const N = 240, DT = 1 / 30;
let t = 0;
for (let i = 0; i < N; i++) {
  t += DT;
  await page.evaluate((tt) => { WE_GAME.frame(tt); }, t);
  await page.screenshot({ path: '/tmp/f2/f' + String(i).padStart(5, '0') + '.png' });
  if (i % 60 === 0) {
    const st = await page.evaluate(() => { const m = WE_GAME.S.match; return m ? m.stats() : null; });
    console.log('f' + i, JSON.stringify(st));
  }
}
await browser.close();
console.log('done');
