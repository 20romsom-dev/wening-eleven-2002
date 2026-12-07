import puppeteer from 'puppeteer-core';
import fs from 'fs';
const DIR = '/tmp/frames';
const W = 480, H = 270;
const MAXF = Number(process.env.MAXF || 360);
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: W, height: H });
p.setDefaultTimeout(240000);
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,800));
const t0 = Date.now();
const res = await p.evaluate((MAXF) => {
  WE_GAME.startMatch(); const m = WE_GAME.S.match; m.camMode = 0;
  const cv = document.querySelector('canvas');
  const out = [];
  const t0 = Date.now();
  for (let f = 0; f < MAXF; f++) {
    if (Date.now() - t0 > 88000) break;
    const bb = m.ball, d = m.dir[m.userTeam], gx = d * 52.5;
    const pad = { active: true, x: 0, y: 0, sprint: true };
    if (bb.owner && bb.owner.team === m.userTeam) {
      const tx = gx - bb.owner.x, ty = -bb.owner.y;
      const l = Math.hypot(tx, ty) || 1;
      pad.x = tx / l; pad.y = ty / l;
      const dist = Math.hypot(gx - bb.owner.x, bb.owner.y);
      if (dist < 24 && Math.random() < 0.07) m.userShoot(0.85, 0, 0.2);
      else if (Math.random() < 0.02) m.userPass(0.6, tx / l, ty / l);
    } else pad.active = false;
    for (let k = 0; k < 2; k++) m.step(1/60, pad);
    WE_GAME.frame(1.0 + f / 30);
    out.push(cv.toDataURL('image/jpeg', 0.82));
  }
  return out;
}, MAXF);
for (let i = 0; i < res.length; i++) fs.writeFileSync(DIR + '/v' + String(i).padStart(4, '0') + '.jpg', Buffer.from(res[i].split(',')[1], 'base64'));
console.log('captured', res.length, 'in', Math.round((Date.now()-t0)/1000), 's');
await b.close();
