import puppeteer from 'puppeteer-core';
import fs from 'fs';
const W = 1280, H = 720;
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, isMobile: true, hasTouch: true });
await page.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 900));
await page.evaluate(() => { WE_GAME.startMatch(); window.__WE_DT = 1/30; });
const client = await page.createCDPSession();
fs.rmSync('/tmp/f3', { recursive: true, force: true }); fs.mkdirSync('/tmp/f3', { recursive: true });
const PAD = { x: 134, y: 586, r: 100 };
const BTN = { shoot: [1146, 556], pass: [1006, 568] };
let touches = [];
async function sendTouch(type) {
  await client.send('Input.dispatchTouchEvent', { type, touchPoints: touches.map((t, i) => ({ x: t.x, y: t.y, id: i + 1, radiusX: 12, radiusY: 12, force: 1 })) }).catch(()=>{});
}
const N = 360, DT = 1 / 30;
let t = 0, padActive = false, shootFrames = 0, shots = 0, goals = 0;
for (let i = 0; i < N; i++) {
  t += DT;
  await page.evaluate((tt) => { WE_GAME.frame(tt); }, t);
  const st = await page.evaluate(() => {
    const m = WE_GAME.S.match; if (!m) return null;
    const p = m.userPlayer(), b = m.ball;
    const d = m.dir[0];
    return { px: p.x, py: p.y, bx: b.x, by: b.y, d: d, own: b.owner === p, score: m.score[0], state: m.state };
  });
  if (st && st.state === 'play') {
    let dx = st.bx - st.px, dy = st.by - st.py;
    const l = Math.hypot(dx, dy) || 1;
    if (l > 1.2) { dx /= l; dy /= l; } else { dx = st.d; dy = 0; }
    const px = PAD.x + dx * PAD.r * 0.85, py = PAD.y + dy * PAD.r * 0.85;
    if (!padActive) { touches = [{ x: px, y: py }]; await sendTouch('touchStart'); padActive = true; }
    else { touches[0] = { x: px, y: py }; await sendTouch('touchMove'); }
    const distGoal = Math.hypot(st.d * 52.5 - st.px, st.py);
    if (st.own && distGoal < 26 && shootFrames <= 0) { shootFrames = 4; shots++; }
    if (shootFrames > 0) {
      shootFrames--;
      if (touches.length === 1) { touches.push({ x: BTN.shoot[0], y: BTN.shoot[1] }); await sendTouch('touchStart'); }
    } else if (touches.length === 2) { touches.pop(); await sendTouch('touchMove'); }
    if (st.score > goals) { goals = st.score; console.log('GOAL at frame', i); }
  }
  await page.screenshot({ path: '/tmp/f3/f' + String(i).padStart(5, '0') + '.png' });
}
await browser.close();
console.log('done frames', N, 'shots', shots, 'goals', goals);
