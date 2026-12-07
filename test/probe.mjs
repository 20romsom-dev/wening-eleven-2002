import puppeteer from 'puppeteer-core';
const OUT = process.env.OUT || '/downloads/probe.png';
const PROBES = JSON.parse(process.env.PROBES || '[]');
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:1280, height:720 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
const out = await p.evaluate((PROBES)=>{
  WE_GAME.startMatch(); WE_GAME.frame(1.0);
  const P = window.WE_PLAYER_BODY;
  const res = [];
  PROBES.forEach((pr, i) => {
    const pl = P.make({ skin:'#8d5524', hair:'#1a1208', shirt:'#c8102e', shorts:'#ffffff',
      socks:'#c8102e', boots:'#141419', height:1.80, build:1 });
    pl.group.position.set(-4.5 + i * 3.0, 0, -9);
    pl.group.rotation.y = 0;
    WE_RENDER3D.addObject(pl.group);
    const ax = pr.ax === 'x' ? P.AX : pr.ax === 'y' ? P.AY : P.AZ;
    for (let k=0;k<3;k++) pl.pose(1/60, 0, { over: [{ j: pr.j, ax, a: pr.a }] });
    pl.group.updateMatrixWorld(true);
    res.push({ i, j: pr.j, ax: pr.ax, a: pr.a });
  });
  WE_RENDER3D.setPhotoCam([0, 1.5, -9 + 9.5, 0, 1.0, -9]);
  WE_GAME.frame(1.05);
  return res;
}, PROBES);
console.log(JSON.stringify(out));
await p.screenshot({ path: OUT });
await b.close();
