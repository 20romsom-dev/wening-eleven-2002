import puppeteer from 'puppeteer-core';
import fs from 'fs';
const W = 1280, H = 720, N = Number(process.env.N || 240);
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H });
await page.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 900));
await page.evaluate(() => { WE_GAME.startMatch(); window.__WE_DT = 1/30; });
// pre-roll: step the sim without rendering until an attack reaches the final third
const pre = await page.evaluate(() => {
  const m = WE_GAME.S.match;
  for (let i = 0; i < 60 * 200; i++) {
    m.step(1/60, { active: false, x: 0, y: 0 });
    if (m.state === 'play' && Math.abs(m.ball.x) > 30 && Math.abs(m.ball.y) < 22) return { ok: true, at: i };
  }
  return { ok: false };
});
console.log('preroll', JSON.stringify(pre));
fs.rmSync('/tmp/f7', { recursive: true, force: true }); fs.mkdirSync('/tmp/f7', { recursive: true });
let t = 0, i = 0, goalFrame = -1, last = 0, extra = 0;
while (i < N + extra) {
  t += 1/30;
  const st = await page.evaluate(tt => {
    WE_GAME.frame(tt);
    const m = WE_GAME.S.match;
    return { score: m.score[0] + m.score[1], state: m.state };
  }, t);
  if (st.score > last) { last = st.score; goalFrame = i; extra = 120; console.log('GOAL at', i); }
  await page.screenshot({ path: '/tmp/f7/f' + String(i).padStart(5, '0') + '.jpg', type: 'jpeg', quality: 88 });
  i++;
}
await browser.close();
console.log('frames', i, 'goalFrame', goalFrame);
