import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:720 });
await page.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,900));
await page.evaluate(() => { WE_GAME.S.stadium = 0; WE_GAME.startMatch(); window.__WE_DT = 1/30; });
// fast forward to a throw in, or a keeper hold
const which = process.env.WHAT || 'throwin';
const info = await page.evaluate((what) => {
  const m = WE_GAME.S.match;
  for (let i = 0; i < 60 * 400; i++) {
    m.step(1 / 60, { active: false, x: 0, y: 0 });
    if (what === 'throwin' && m.state === 'restart' && m.restartInfo && m.restartInfo.kind === 'throwin') return { hit: 'throwin', i };
    if (what === 'gk' && m.ball.owner && m.ball.owner.isGK && m.ball.owner.holdTimer > 0.25) return { hit: 'gk', i };
  }
  return { hit: 'none' };
}, which);
console.log(JSON.stringify(info));
// run a few frames so the pose and camera settle
if (process.env.CLOSE) await page.evaluate(() => { WE_GAME.S.cam = 3; });
let t = 0;
for (let i = 0; i < 12; i++) { t += 1/30; await page.evaluate(tt => WE_GAME.frame(tt), t); }
await page.screenshot({ path: '/downloads/' + which + '_shot.png' });
await browser.close();
