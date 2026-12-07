import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:800, height:450 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('console', m => console.log('CONSOLE', m.type(), m.text().slice(0,1500)));
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
await p.evaluate(()=>{ WE_GAME.startMatch(); WE_GAME.frame(1.0); });
await new Promise(r=>setTimeout(r,600));
await b.close();
