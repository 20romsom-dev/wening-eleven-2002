import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage();
await p.emulate({ viewport: { width: 844, height: 390, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36' });
const errs=[]; p.on('pageerror',e=>errs.push('ERR '+e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,600));
await p.evaluate(()=>{ WE_GAME.startMatch(); });
await new Promise(r=>setTimeout(r,4000));
const st = await p.evaluate(()=>({ q: WE_RENDER3D.quality, info: WE_RENDER3D.info(), fps: WE_GAME.S.fps }));
await p.screenshot({ path: '/downloads/mob_land1.png' });
console.log(JSON.stringify({st, errs: errs.slice(0,3)}));
await b.close();
