import puppeteer from 'puppeteer-core';
import fs from 'fs';
const W = 1280, H = 720;
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio','--force-device-scale-factor=1']
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 700));
const tap = async (x, y) => { await page.mouse.move(x,y); await page.mouse.down(); await new Promise(r=>setTimeout(r,60)); await page.mouse.up(); await new Promise(r=>setTimeout(r,280)); };

await page.screenshot({ path: '/downloads/g1_title.png' });
await tap(640, 460);
await tap(100, 160);   // BRA
await tap(240, 160);   // ARG
await page.screenshot({ path: '/downloads/g2_teams.png' });
await tap(160, 500);   // stadium 0
await page.screenshot({ path: '/downloads/g3_stadium.png' });
await tap(1135, 660);  // -> settings
await tap(1135, 660);  // kick off
await new Promise(r => setTimeout(r, 1400));

// multi-touch driver over CDP
const client = await page.createCDPSession();
const frames = [];
let capture = false;
client.on('Page.screencastFrame', async (f) => {
  if (capture) frames.push(f.data);
  try { await client.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch (e) {}
});
await client.send('Page.startScreencast', { format: 'jpeg', quality: 72, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
capture = true;

const touches = [];
async function sendTouch(type) {
  await client.send('Input.dispatchTouchEvent', { type, touchPoints: touches.map((t, i) => ({ x: t.x, y: t.y, id: i + 1, radiusX: 12, radiusY: 12, force: 1 })) }).catch(()=>{});
}
async function pressButton(x, y, ms) {
  touches.push({ x, y });
  await sendTouch('touchStart');
  await new Promise(r => setTimeout(r, ms));
  touches.pop();
  await sendTouch(touches.length ? 'touchMove' : 'touchEnd');
}

const PAD = { x: 134, y: 586, r: 100 };
const BTN = { shoot: [1146, 556], pass: [1006, 568], through: [1134, 406], sprint: [1014, 434] };
let padActive = false;
const t0 = Date.now();
let shots = 0, goals = 0;
while (Date.now() - t0 < 22000) {
  const st = await page.evaluate(() => {
    const m = WE_GAME.S.match; if (!m) return null;
    const p = m.userPlayer(); const b = m.ball;
    let nearest = null, nd = 1e9;
    for (const q of m.players) { if (q.team !== 0 || q.isGK) continue; const d = Math.hypot(q.x-b.x,q.y-b.y); if (d<nd){nd=d;nearest=q;} }
    return { px:p.x, py:p.y, bx:b.x, by:b.y, owner: b.owner ? b.owner.team : -1, dir: m.dir[0], state: m.state, score: m.score.slice(), clock: m.matchClockText(), nh: nd };
  });
  if (!st) break;
  const own = st.owner === 0;
  const gx = 52.5 * st.dir, gy = 0;
  const tx = own ? gx : st.bx, ty = own ? gy : st.by;
  let dx = tx - st.px, dy = ty - st.py;
  const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
  const px = PAD.x + dx * PAD.r * 0.85, py = PAD.y + dy * PAD.r * 0.85;
  if (!padActive) { touches.push({ x: px, y: py }); await sendTouch('touchStart'); padActive = true; }
  else { touches[0] = { x: px, y: py }; await sendTouch('touchMove'); }
  const distGoal = Math.hypot(gx - st.px, gy - st.py);
  if (own && distGoal < 26 && Math.random() < 0.72) { await pressButton(BTN.shoot[0], BTN.shoot[1], 90); shots++; }
  else if (own && Math.random() < 0.18) { await pressButton(BTN.pass[0], BTN.pass[1], 80); }
  else if (own && Math.random() < 0.10) { await pressButton(BTN.through[0], BTN.through[1], 80); }
  await new Promise(r => setTimeout(r, 110));
  if (st.score[0] > goals) { goals = st.score[0]; console.log('BRA goal at', st.clock); }
}
if (padActive) { touches.pop(); await sendTouch('touchEnd'); }
const fin = await page.evaluate(() => { const m = WE_GAME.S.match; return { stats: m.stats(), events: m.events.slice(-8) }; });
console.log('FINAL', JSON.stringify(fin.stats), 'errors', errors.slice(0,4));
await page.screenshot({ path: '/downloads/g4_match.png' });
capture = false;
await client.send('Page.stopScreencast').catch(()=>{});
fs.mkdirSync('/tmp/frames', { recursive: true });
console.log('frames', frames.length);
frames.forEach((d, i) => fs.writeFileSync('/tmp/frames/f' + String(i).padStart(5, '0') + '.jpg', Buffer.from(d, 'base64')));
await browser.close();
