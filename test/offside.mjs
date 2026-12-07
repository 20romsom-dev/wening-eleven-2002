import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
await page.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 900));
await page.evaluate(() => { WE_GAME.startMatch(); window.__WE_DT = 1 / 30; });
let t = 0;
for (let i = 0; i < 25; i++) { t += 1 / 30; await page.evaluate(tt => WE_GAME.frame(tt), t); }
// force an offside flag so the line and the zone are drawn
await page.evaluate(() => {
  const m = WE_GAME.S.match;
  m.offsideFlag = { team: 0, player: m.players[5], x: 18, y: 4 };
});
for (let i = 0; i < 12; i++) { t += 1 / 30; await page.evaluate(tt => WE_GAME.frame(tt), t); }
await page.screenshot({ path: '/downloads/offside.png' });
await browser.close();
console.log('ok');
