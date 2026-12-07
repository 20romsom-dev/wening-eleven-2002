import puppeteer from 'puppeteer-core';
const OUT = process.env.OUT || '/downloads/poses.png';
const SHEET = JSON.parse(process.env.SHEET || '[{"action":"stance"}]');
const VIEW = process.env.VIEW || 'side';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:1280, height:720 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
// pass 1: build the scene and the players
await p.evaluate((SHEET)=>{
  WE_GAME.startMatch(); WE_GAME.frame(1.0);
  // hide the old built players and the ball so the sheet is only the imported model
  if (window.WE_RENDER3D && WE_RENDER3D.hideOld) WE_RENDER3D.hideOld(true);
  window.__PL = [];
  const P = window.WE_PLAYER_BODY;
  SHEET.forEach((s, i) => {
    const pl = P.make({ skin:'#d8a678', hair:'#1a1208', shirt:'#c8102e', shorts:'#ffffff',
      socks:'#c8102e', boots:'#141419', height:1.78, build:1, number: 10 });
    pl.group.position.set(0, 0, -10 + i * 2.4);
    WE_RENDER3D.addObject(pl.group);
    window.__PL.push({ pl, s });
  });
  WE_GAME.frame(1.02);
}, SHEET);
await new Promise(r=>setTimeout(r,500));
// pass 2: pose, then render with the texture loaded
const info = await p.evaluate((SHEET, VIEW)=>{
  const t0 = 1.02;
  window.__PL.forEach(({ pl, s }) => {
    const k = { speed: s.speed || 0, action: s.action === 'stance' ? null : s.action, t: s.t === undefined ? 0.5 : s.t,
      side: s.side, dir: s.dir, high: s.high };
    for (let f = 0; f < 6; f++) pl.apply(1/60, k);
    pl.group.updateMatrixWorld(true);
  });
  const cz = -10 + (SHEET.length - 1) * 2.4 / 2;
  if (VIEW === 'side') WE_RENDER3D.setPhotoCam([5.6, 1.35, cz, 0, 0.95, cz]);
  else if (VIEW === 'back') WE_RENDER3D.setPhotoCam([0.4, 1.45, cz - 5.2, 0, 0.95, cz]);
  else WE_RENDER3D.setPhotoCam([0.4, 1.45, cz + 6.4, 0, 0.95, cz]);
  WE_GAME.frame(t0 + 0.2);
  return SHEET.map(s => s.action + (s.t !== undefined ? '@' + s.t : ''));
}, SHEET, VIEW);
console.log(JSON.stringify(info));
await p.screenshot({ path: OUT });
await b.close();
