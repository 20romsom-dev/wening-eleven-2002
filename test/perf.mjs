import puppeteer from 'puppeteer-core';
const N = Number(process.env.N || 120);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
await page.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 900));
await page.evaluate(() => { WE_GAME.startMatch(); window.__WE_DT = 1 / 60; });
let t = 0;
for (let i = 0; i < 20; i++) { t += 1 / 60; await page.evaluate(tt => WE_GAME.frame(tt), t); }
const res = await page.evaluate((n) => {
  const m = WE_GAME.S.match;
  // sim cost: pure CPU, no rendering
  const t0 = performance.now();
  for (let i = 0; i < n; i++) m.step(1 / 60, { active: true, x: 0.3, y: 0 });
  const simMs = (performance.now() - t0) / n;
  return { simMs: +simMs.toFixed(3) };
}, N);
// render cost per frame (software GL, so only a relative number)
const r = await page.evaluate((n) => {
  const t0 = performance.now();
  let tt = 0;
  for (let i = 0; i < n; i++) { tt += 1 / 60; WE_GAME.frame(tt); }
  return { frameMs: +((performance.now() - t0) / n).toFixed(2) };
}, 30);
const levels = {};
for (const q of [0, 1, 2]) {
  levels[q] = await page.evaluate((qq) => {
    WE_RENDER3D.setQuality(qq);
    let tt = 1000;
    for (let i = 0; i < 6; i++) { tt += 1 / 60; WE_GAME.frame(tt); }
    return { ...WE_RENDER3D.info(), frameMs: 0 };
  }, q);
}
console.log(JSON.stringify({ ...res, ...r, levels }));
await browser.close();
