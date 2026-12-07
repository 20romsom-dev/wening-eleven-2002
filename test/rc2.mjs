import puppeteer from 'puppeteer-core';
import fs from 'fs';
const W = 1280, H = 720, N = Number(process.env.N || 190);
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, isMobile: true, hasTouch: true });
await page.evaluateOnNewDocument((st) => { window.requestAnimationFrame = () => 0; window.__STAD = st; }, Number(process.env.STAD || 2));
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 900));
await page.evaluate(() => { WE_GAME.S.stadium = Number(window.__STAD || 2); WE_GAME.startMatch(); window.__WE_DT = 1/30; });
// fast-forward the sim until our team has the ball in the attacking third, so a goal lands inside the capture window
await page.evaluate(() => {
  const m = WE_GAME.S.match;
  for (let i = 0; i < 60 * 150; i++) {
    m.step(1 / 60, { active: false, x: 0, y: 0 });
    const b = m.ball;
    if (m.state === 'play' && b.owner && b.owner.team === 0 && b.x * m.dir[0] > 26) break;
  }
});
const client = await page.createCDPSession();
fs.rmSync('/tmp/f8', { recursive: true, force: true }); fs.mkdirSync('/tmp/f8', { recursive: true });
const PAD = { x: 134, y: 586, r: 100 };
const BTN = { shoot: [1146, 556] };
let touches = [], padActive = false, shootFrames = 0, goals = 0, goalFrame = -1, lastScore = 0, extra = 0;
const evLog = []; let lastSeq = 0;
async function sendTouch(type) {
  await client.send('Input.dispatchTouchEvent', { type, touchPoints: touches.map((t, i) => ({ x: t.x, y: t.y, id: i + 1, radiusX: 12, radiusY: 12, force: 1 })) }).catch(()=>{});
}
let t = 0, i = 0;
while (i < N + extra) {
  t += 1/30;
  await page.evaluate(tt => WE_GAME.frame(tt), t);
  const st = await page.evaluate(() => {
    const m = WE_GAME.S.match; if (!m) return null;
    const p = m.userPlayer(), b = m.ball;
    return { px: p.x, py: p.y, bx: b.x, by: b.y, d: m.dir[0], own: b.owner === p, score: m.score[0] + m.score[1], state: m.state };
  });
  if (st && st.state === 'play') {
    let tx = st.own ? st.d * 52.5 : st.bx, ty = st.own ? 0 : st.by;
    let dx = tx - st.px, dy = ty - st.py;
    const l = Math.hypot(dx, dy) || 1;
    if (l > 1.0) { dx /= l; dy /= l; } else { dx = st.d; dy = 0; }
    const px = PAD.x + dx * PAD.r * 0.85, py = PAD.y + dy * PAD.r * 0.85;
    if (!padActive) { touches = [{ x: px, y: py }]; await sendTouch('touchStart'); padActive = true; }
    else { touches[0] = { x: px, y: py }; await sendTouch('touchMove'); }
    const dg = Math.hypot(st.d * 52.5 - st.px, st.py);
    if (st.own && dg < 34 && shootFrames <= 0) shootFrames = 5;
    if (shootFrames > 0) { shootFrames--; if (touches.length === 1) { touches.push({ x: BTN.shoot[0], y: BTN.shoot[1] }); await sendTouch('touchStart'); } }
    else if (touches.length === 2) { touches.pop(); await sendTouch('touchMove'); }
  }
  const ev = await page.evaluate(() => { const m = WE_GAME.S.match; return { seq: m.eventSeq || 0, last: m.events && m.events.length ? m.events[m.events.length - 1] : null, scorer: m.goalScorer ? m.goalScorer.name : null, team: m.teams[m.goalTeam] ? m.teams[m.goalTeam].id : null }; });
  if (ev.seq > lastSeq && ev.last) { lastSeq = ev.seq; evLog.push({ frame: i, t: +(i / 30).toFixed(2), text: ev.last.text, kind: ev.last.kind, scorer: ev.scorer, team: ev.team }); }
  if (st && st.score > lastScore) { lastScore = st.score; goalFrame = i; extra = 95; console.log('GOAL at frame', i); }
  await page.screenshot({ path: '/tmp/f8/f' + String(i).padStart(5, '0') + '.jpg', type: 'jpeg', quality: 88 });
  i++;
}
fs.writeFileSync('/tmp/ev.json', JSON.stringify(evLog));
await browser.close();
console.log('frames', i, 'goalFrame', goalFrame, 'events', evLog.length);
