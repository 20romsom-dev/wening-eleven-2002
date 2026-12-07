import puppeteer from 'puppeteer-core';
const N = Number(process.env.N || 40);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
await page.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 900));
await page.evaluate((cam) => { WE_GAME.startMatch(); window.__WE_DT = 1 / 30; WE_GAME.S.match.camMode = cam; }, Number(process.env.CAM || 2));
let t = 0;
for (let i = 0; i < N; i++) { t += 1 / 30; await page.evaluate(tt => WE_GAME.frame(tt), t); }
const res = await page.evaluate(() => {
  const f = WE_RENDER3D.debugFeet();
  const bad = f.filter(v => v != null && (v < -0.02 || v > 0.05));
  return { n: f.length, min: Math.min(...f.filter(v => v != null)), max: Math.max(...f.filter(v => v != null)), bad: bad.length, sample: f.slice(0, 12) };
});
console.log(JSON.stringify(res));
await page.screenshot({ path: '/downloads/ground.png' });
await browser.close();
