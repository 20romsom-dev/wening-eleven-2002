import puppeteer from 'puppeteer-core';
const N = Number(process.env.N || 30);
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
for (let i = 0; i < N; i++) { t += 1 / 30; await page.evaluate(tt => WE_GAME.frame(tt), t); }
// park the camera 4 m from the nearest user player, at chest height, looking at him
const info = await page.evaluate(() => {
  const m = WE_GAME.S.match;
  const p = m.players[m.userTeam * 11 + m.controlled];
  // slow him to an idle so the pose is readable
  p.vx = 0; p.vy = 0;
  const cam = [p.x + 3.2, 1.35, -p.y - 2.2, p.x, 0.95, -p.y];
  WE_RENDER3D.setPhotoCam(cam);
  return { x: p.x, y: p.y, name: p.name, cam };
});
for (let i = 0; i < 3; i++) { t += 1 / 30; await page.evaluate(tt => WE_GAME.frame(tt), t); }
console.log(JSON.stringify(info));
await page.screenshot({ path: '/downloads/closeup.png' });
await browser.close();
