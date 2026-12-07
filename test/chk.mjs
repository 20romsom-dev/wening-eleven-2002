import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
console.log(JSON.stringify(await p.evaluate(()=>({
  gltf: typeof window.GLTFLoader, bgu: typeof window.__BGU, sku: typeof window.__SKU,
  three: typeof window.THREE, r3d: !!(window.WE_RENDER3D && window.WE_RENDER3D.ready) }))));
await b.close();
