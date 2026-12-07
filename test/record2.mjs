import puppeteer from 'puppeteer-core';
import fs from 'fs';
const DIR = '/tmp/frames';
const W = Number(process.env.W || 640), H = Number(process.env.H || 360);
const MAXF = Number(process.env.MAXF || 240);
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: W, height: H });
p.setDefaultTimeout(240000);
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,800));
await p.evaluate(()=>{ WE_GAME.startMatch(); const m = WE_GAME.S.match; m.camMode = 0; window.__M = m; });
const t0 = Date.now();
for (let f = 0; f < MAXF; f++) {
  const url = await p.evaluate((f) => {
    const m = window.__M;
    const b = m.ball, d = m.dir[m.userTeam], gx = d * 52.5;
    const pad = { active: true, x: 0, y: 0, sprint: true };
    if (b.owner && b.owner.team === m.userTeam) {
      const tx = gx - b.owner.x, ty = -b.owner.y;
      const l = Math.hypot(tx, ty) || 1;
      pad.x = tx / l; pad.y = ty / l;
      const dist = Math.hypot(gx - b.owner.x, b.owner.y);
      if (dist < 24 && Math.random() < 0.08) m.userShoot(0.85, 0, 0.2);
      else if (Math.random() < 0.02) m.userPass(0.6, tx / l, ty / l);
    } else pad.active = false;
    for (let k = 0; k < 2; k++) m.step(1/60, pad);
    WE_GAME.frame(1.0 + f / 30);
    return document.querySelector('canvas').toDataURL('image/jpeg', 0.85);
  }, f);
  fs.writeFileSync(DIR + '/v' + String(f).padStart(4, '0') + '.jpg', Buffer.from(url.split(',')[1], 'base64'));
  if (f % 20 === 0) console.log('frame', f, Math.round((Date.now()-t0)/1000) + 's');
}
fs.writeFileSync(DIR + '/DONE', String(Date.now() - t0));
await b.close();
console.log('done', MAXF, Math.round((Date.now()-t0)/1000) + 's');
