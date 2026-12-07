import puppeteer from 'puppeteer-core';
const W = 1280, H = 720;
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio']
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 700));
const shot = async (n) => { await page.screenshot({ path: '/downloads/' + n + '.png' }); };
const tap = async (x, y) => { await page.mouse.move(x,y); await page.mouse.down(); await new Promise(r=>setTimeout(r,70)); await page.mouse.up(); await new Promise(r=>setTimeout(r,300)); };
const S = () => page.evaluate(() => ({ screen: WE_GAME.S.screen, step: WE_GAME.S.step, match: WE_GAME.S.match ? WE_GAME.S.match.stats() : null }));

await tap(640, 460);
await tap(100, 160);
await tap(240, 160);
await shot('02_teamselect');
await tap(160, 500);
await shot('03_stadium');
await tap(1135, 660);
await shot('04_settings');
await tap(1135, 660);
await new Promise(r => setTimeout(r, 1500));
console.log('state', JSON.stringify(await S()));
await shot('05_match');
async function hold(x, y, ms, tx, ty) {
  await page.mouse.move(x, y); await page.mouse.down();
  if (tx !== undefined) { for (let i=1;i<=6;i++) { await page.mouse.move(x + (tx-x)*i/6, y + (ty-y)*i/6); await new Promise(r=>setTimeout(r, ms/6)); } }
  else await new Promise(r=>setTimeout(r, ms));
  await page.mouse.up();
}
for (let k = 0; k < 10; k++) {
  await hold(148, 612, 900, 260, 540);
  await tap(1150, 565);
  await new Promise(r => setTimeout(r, 300));
  if (k === 3) await shot('06_match_play');
}
console.log('after play', JSON.stringify(await S()));
await shot('07_match_late');
console.log('errors', errors.slice(0,6));
await browser.close();
