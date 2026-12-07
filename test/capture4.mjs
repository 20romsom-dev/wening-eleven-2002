import puppeteer from 'puppeteer-core';
import fs from 'fs';
const W = 1280, H = 720;
const N = Number(process.env.N || 420);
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
fs.rmSync('/tmp/f4', { recursive: true, force: true }); fs.mkdirSync('/tmp/f4', { recursive: true });
const PAD = { x: 134, y: 586, r: 100 };
const BTN = { shoot: [1146, 556], pass: [1006, 568] };
let touches = [];
async function sendTouch(type) {
  await client.send('Input.dispatchTouchEvent', { type, touchPoints: touches.map((t, i) => ({ x: t.x, y: t.y, id: i + 1, radiusX: 12, radiusY: 12, force: 1 })) }).catch(()=>{});
}
const DT = 1 / 30;
let t = 0, padActive = false, shootFrames = 0, shots = 0, goals = 0, log = [];
for (let i = 0; i < N; i++) {
  t += DT;
  await page.evaluate((tt) => { WE_GAME.frame(tt); }, t);
  const st = await page.evaluate(() => {
    const m = WE_GAME.S.match; if (!m) return null;
    const p = m.userPlayer(), b = m.ball;
    return { px: p.x, py: p.y, bx: b.x, by: b.y, d: m.dir[0], own: b.owner === p,
             score: m.score[0], state: m.state, ev: m.events.length ? m.events[m.events.length-1].text : '' };
  });
  if (st && st.state === 'play') {
    let tx, ty;
    if (st.own) { tx = st.d * 52.5; ty = 0; }
    else { tx = st.bx; ty = st.by; }
    let dx = tx - st.px, dy = ty - st.py;
    const l = Math.hypot(dx, dy) || 1;
    if (l > 1.0) { dx /= l; dy /= l; } else { dx = st.d; dy = 0; }
    const px = PAD.x + dx * PAD.r * 0.85, py = PAD.y + dy * PAD.r * 0.85;
    if (!padActive) { touches = [{ x: px, y: py }]; await sendTouch('touchStart'); padActive = true; }
    else { touches[0] = { x: px, y: py }; await sendTouch('touchMove'); }
    const distGoal = Math.hypot(st.d * 52.5 - st.px, st.py);
    if (st.own && distGoal < 24 && shootFrames <= 0) { shootFrames = 4; shots++; }
    if (shootFrames > 0) {
      shootFrames--;
      if (touches.length === 1) { touches.push({ x: BTN.shoot[0], y: BTN.shoot[1] }); await sendTouch('touchStart'); }
    } else if (touches.length === 2) { touches.pop(); await sendTouch('touchMove'); }
    if (st.score > goals) { goals = st.score; log.push('GOAL f' + i); }
  }
  await page.screenshot({ path: '/tmp/f4/f' + String(i).padStart(5, '0') + '.jpg', type: 'jpeg', quality: 90 });
}
await browser.close();
console.log('done', N, 'shots', shots, 'goals', goals, log.join(','));
