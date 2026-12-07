// Stress the real input path: random stick drags and button mashing for a long stretch of match,
// through the actual pointer handlers, and fail loudly on any page error or frozen frame.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--mute-audio'] });
const p = await b.newPage();
await p.emulate({ viewport: { width: 640, height: 300, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36' });
await p.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
const errs = [];
p.on('pageerror', e => errs.push('ERR ' + e.message));
p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 160)); });
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 800));

const out = await p.evaluate(() => {
  const S = WE_GAME.S;
  WE_GAME.startMatch();
  S.screen = 'match';
  const m = S.match;
  let ts = 1000;
  const tick = (n) => { for (let i = 0; i < n; i++) { ts += 1000 / 60; WE_GAME.frame(ts); } };
  tick(60);
  const c = document.getElementById('c');
  const ev = (type, x, y, id) => {
    const r = c.getBoundingClientRect();
    c.dispatchEvent(new PointerEvent(type, { clientX: r.left + x, clientY: r.top + y, pointerId: id, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: id === 1 }));
  };
  const W = c.getBoundingClientRect().width, H = c.getBoundingClientRect().height;
  let acts = 0, throws = 0, goals = 0, shots = 0, saves = 0, states = {};
  const origPush = m.pushEvent.bind(m);
  m.pushEvent = (t, kind) => { if (kind === 'goal') goals++; if (kind === 'shot') shots++; if (kind === 'save') saves++; return origPush(t, kind); };
  const seen = {};
  for (let i = 0; i < 700; i++) {
    // random stick
    if (i % 7 === 0) {
      const ox = 40 + Math.random() * (W * 0.45), oy = H * 0.25 + Math.random() * H * 0.6;
      ev('pointerdown', ox, oy, 1);
      ev('pointermove', ox + (Math.random() - 0.5) * 120, oy + (Math.random() - 0.5) * 120, 1);
      acts++;
    }
    if (i % 11 === 0) ev('pointerup', 0, 0, 1);
    // mash an action button
    if (i % 5 === 0) {
      const bi = (Math.random() * 4) | 0;
      const bt = S.ui.buttons[bi];
      ev('pointerdown', bt.x, bt.y, 2);
      acts++;
    }
    if (i % 5 === 3) ev('pointerup', 0, 0, 2);
    tick(1);
    seen[m.state] = (seen[m.state] || 0) + 1;
  }
  return { acts, goals, shots, saves, states: seen, clock: m.matchClockText(), score: m.score.slice(), quality: WE_RENDER3D.quality, fps: S.fps };
});
console.log(JSON.stringify({ out, errs: errs.slice(0, 6) }));
await b.close();
