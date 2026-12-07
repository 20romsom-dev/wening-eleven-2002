// Stick-direction test: every one of 8 thumb directions must move the player the same way on SCREEN.
// It presses the real on-screen pad (synthetic PointerEvents on the game canvas), steps the real
// loop, and projects the player's pitch position to screen pixels before and after.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--mute-audio'] });
const p = await b.newPage();
await p.emulate({ viewport: { width: 900, height: 420, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36' });
const errs = [];
p.on('pageerror', e => errs.push('ERR ' + e.message));
await p.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 900));

const out = await p.evaluate(() => {
  const S = WE_GAME.S;
  WE_GAME.startMatch();
  S.screen = 'match';
  const m = S.match;
  let ts = 1000;
  const tick = (n) => { for (let i = 0; i < n; i++) { ts += 1000 / 60; WE_GAME.frame(ts); } };
  // let the camera settle and the scene build
  tick(90);

  const c = document.getElementById('c');
  function ev(type, x, y, id) {
    const r = c.getBoundingClientRect();
    c.dispatchEvent(new PointerEvent(type, { clientX: r.left + x, clientY: r.top + y, pointerId: id || 1, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true }));
  }
  const dp = S.ui.dpad;
  const R = dp.r * 0.82;

  const names = ['E(right)', 'NE', 'N(up)', 'NW', 'W(left)', 'SW', 'S(down)', 'SE'];
  const vecs = [[1, 0], [0.7071, -0.7071], [0, -1], [-0.7071, -0.7071], [-1, 0], [-0.7071, 0.7071], [0, 1], [0.7071, 0.7071]];
  const rows = [];
  for (let i = 0; i < 8; i++) {
    // clean pitch: only the man under control
    for (const q of m.players) { q.off = false; q.vx = 0; q.vy = 0; }
    const p1 = m.userPlayer();
    for (const q of m.players) if (q !== p1) { q.x = 300; q.y = 300; q.off = true; }
    p1.x = -12; p1.y = 6; p1.vx = 0; p1.vy = 0; p1.stun = 0;
    m.state = 'play'; m.stateTimer = 0; m.ball.owner = null;
    m.ball.x = 40; m.ball.y = 0; m.ball.z = 0.13; m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
    m.switchLock = 9999;
    tick(40);
    const a = WE_RENDER3D.project(p1.x, 1.0, -p1.y);
    ev('pointerdown', dp.x, dp.y, 1);
    ev('pointermove', dp.x + vecs[i][0] * R, dp.y + vecs[i][1] * R, 1);
    tick(24);
    const bb = WE_RENDER3D.project(p1.x, 1.0, -p1.y);
    const sdx = bb.x - a.x, sdy = bb.y - a.y;
    const wdx = Math.cos(p1.facing), wdy = Math.sin(p1.facing);
    rows.push({ dir: names[i], stick: vecs[i], screenDx: +sdx.toFixed(1), screenDy: +sdy.toFixed(1),
      worldFacing: [ +wdx.toFixed(2), +wdy.toFixed(2) ], ok: Math.hypot(sdx, sdy) > 8 });
    ev('pointerup', dp.x + vecs[i][0] * R, dp.y + vecs[i][1] * R, 1);
    tick(2);
  }
  // screen axes as the renderer sees them
  const o = WE_RENDER3D.project(0, 0, 0), px = WE_RENDER3D.project(10, 0, 0), pz = WE_RENDER3D.project(0, 0, -10);
  return { rows, axes: { x10: [ +(px.x - o.x).toFixed(1), +(px.y - o.y).toFixed(1) ], z10: [ +(pz.x - o.x).toFixed(1), +(pz.y - o.y).toFixed(1) ] }, errs: [] };
});
console.log(JSON.stringify(out, null, 1));
if (errs.length) console.log('PAGE ERRORS', errs.slice(0, 4));
await b.close();
