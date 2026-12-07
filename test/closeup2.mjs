import puppeteer from 'puppeteer-core';
const OUT = process.env.OUT || '/downloads/closeup2.png';
const N = Number(process.env.N || 900);
const DIST = Number(process.env.DIST || 3.2);
const ANG = Number(process.env.ANG || 0.5);
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:1280, height:720 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
await p.evaluate((N)=>{
  WE_GAME.startMatch();
  const m = WE_GAME.S.match;
  const pad = { active:true, x:0.6, y:0.1, sprint:true };
  for (let i=0;i<N;i++) m.step(1/60, pad);
  WE_GAME.frame(1.0);
  // time the pose update for all 22 players
  const models = WE_RENDER3D.players.filter(Boolean);
  const t0 = performance.now();
  for (let f=0; f<60; f++) for (const mdl of models) if (mdl.userData.skinned) mdl.userData.body.apply(1/60, { speed: 5 });
  window.__poseMs = (performance.now() - t0) / 60;
  window.__skinned = models.filter(m=>m.userData.skinned).length;
}, N);
await new Promise(r=>setTimeout(r,400));
const info = await p.evaluate((DIST,ANG)=>{
  const m = WE_GAME.S.match;
  const p0 = m.players[m.userTeam*11 + m.controlled];
  const c = { x: p0.x, y: p0.y };
  WE_RENDER3D.setPhotoCam([c.x + DIST*Math.sin(ANG), 1.35, -c.y + DIST*Math.cos(ANG), c.x, 1.0, -c.y]);
  WE_GAME.frame(1.4);
  return { name: p0.name, skinned: window.__skinned, poseMs: +window.__poseMs.toFixed(2),
    clock: m.clock, sp: +Math.hypot(p0.vx,p0.vy).toFixed(1) };
}, DIST, ANG);
console.log(JSON.stringify(info));
await p.screenshot({ path: OUT });
await b.close();
