import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage();
await p.emulate({ viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36' });
const errs = [];
p.on('pageerror', e => errs.push('ERR ' + e.message));
p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)); });
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 2500));
const st = await p.evaluate(() => ({
  badge: !!document.getElementById('previewbadge'),
  badgeText: (document.getElementById('previewbadge') || {}).textContent || '',
  gl: !!window.WE_RENDER3D, game: !!window.WE_GAME,
  dpr: window.devicePixelRatio, w: innerWidth, h: innerHeight,
  canvas: (() => { const c = document.getElementById('gl'); return c ? [c.width, c.height] : null; })()
}));
await p.screenshot({ path: '/downloads/preview_mobile.png' });
console.log(JSON.stringify({ st, errs: errs.slice(0, 6) }));
await b.close();
