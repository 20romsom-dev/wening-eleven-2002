// Pass through the REAL on-screen button and touch events, in the three cases the user described:
// stick neutral, stick pointing at a teammate, stick pointing at empty space.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--mute-audio'] });
const p = await b.newPage();
await p.emulate({ viewport: { width: 844, height: 390, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36' });
await p.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
const errs = [];
p.on('pageerror', e => errs.push('ERR ' + e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 800));

const out = await p.evaluate(() => {
  const S = WE_GAME.S;
  WE_GAME.startMatch();
  S.screen = 'match';
  const m = S.match;
  let ts = 1000;
  const tick = (n) => { for (let i = 0; i < n; i++) { ts += 1000 / 60; WE_GAME.frame(ts); } };
  tick(40);
  const c = document.getElementById('c');
  const ev = (type, x, y, id) => {
    const r = c.getBoundingClientRect();
    c.dispatchEvent(new PointerEvent(type, { clientX: r.left + x, clientY: r.top + y, pointerId: id || 1, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true }));
  };
  const btn = (id) => S.ui.buttons.find(b => b.id === id);
  const rows = [];

  function setup() {
    m.state = 'play'; m.stateTimer = 0; m.clock = 60;
    for (const q of m.players) { q.off = false; q.vx = 0; q.vy = 0; q.stun = 0; q.kickCool = 0; if (q.baseSpeed0 == null) q.baseSpeed0 = q.baseSpeed; q.baseSpeed = 0; }
    const me = m.players[m.userTeam * 11 + 6];
    m.controlled = 6;
    me.baseSpeed = me.baseSpeed0 || 6.9;
    me.x = -10; me.y = 4; me.facing = 0;
    // a mate straight ahead, 14 m up the pitch
    const mate = m.players[m.userTeam * 11 + 9];
    mate.x = 4; mate.y = 4; mate.vx = 0; mate.vy = 0;
    // and one off to the side
    const mate2 = m.players[m.userTeam * 11 + 7];
    mate2.x = -10; mate2.y = -10;
    m.ball.owner = me; m.ball.x = me.x + 0.5; m.ball.y = me.y; m.ball.z = 0.13; m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
    m.ball.lastTouch = me;
    m.passTarget = null; m.passAge = 9; m.pending = null;
    return { me, mate };
  }

  function run(label, stick) {
    const { me, mate } = setup();
    tick(4);
    // hold the stick (or not)
    if (stick) {
      const dp = S.ui.dpad;
      ev('pointerdown', dp.x, dp.y, 3);
      ev('pointermove', dp.x + stick[0] * dp.r * 0.8, dp.y + stick[1] * dp.r * 0.8, 3);
    }
    tick(2);
    const b1 = btn('pass');
    const before = { owner: m.ball.owner ? m.ball.owner.idx : -1, x: +m.ball.x.toFixed(1), y: +m.ball.y.toFixed(1) };
    ev('pointerdown', b1.x, b1.y, 2);
    const chargeDown = !!S.charge;
    tick(8);
    const chargeHeld = !!S.charge;
    ev('pointerup', b1.x, b1.y, 2);
    const chargeUp = !!S.charge;
    const kickKind = m.lastKick ? m.lastKick.kind : null;
    tick(70);
    const after = {
      owner: m.ball.owner ? m.ball.owner.idx : -1,
      ownerTeam: m.ball.owner ? m.ball.owner.team : -1,
      x: +m.ball.x.toFixed(1), y: +m.ball.y.toFixed(1),
      target: m.passTarget ? m.passTarget.idx : -1,
      mateX: +mate.x.toFixed(1), mateY: +mate.y.toFixed(1),
      ballSpeed: +Math.hypot(m.ball.vx, m.ball.vy).toFixed(1),
      pending: !!m.pending
    };
    if (stick) ev('pointerup', S.ui.dpad.x, S.ui.dpad.y, 3);
    rows.push({ label, chargeDown, chargeHeld, chargeUp, kickKind, before, after, reachedMate: after.owner === mate.idx });
  }

  run('neutral stick', null);
  run('stick at mate', [1, 0]);
  run('stick at empty space', [0, -1]);
  return rows;
});
console.log(JSON.stringify(out, null, 1));
if (errs.length) console.log('ERRS', errs.slice(0, 4));
await b.close();
