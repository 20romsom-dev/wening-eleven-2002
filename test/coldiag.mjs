import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
console.log(JSON.stringify(await p.evaluate(()=>{
  WE_GAME.startMatch(); WE_GAME.frame(1.0);
  const B = WE_PLAYER_BODY.parse();
  const pl = WE_PLAYER_BODY.make({ skin:'#c68642', headTint:'#ffffff', shirt:'#c8102e', shorts:'#ffffff',
    socks:'#c8102e', boots:'#141419', height:1.80, number:10 });
  const col = pl.mesh.geometry.getAttribute('color');
  const pos = pl.mesh.geometry.getAttribute('position');
  const rows = [];
  for (let i=0;i<pos.count;i++){
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r0 = col.getX(i);
    if (y > 1.10 && y < 1.55 && r0 < 0.45) {
      rows.push({ x:+x.toFixed(2), y:+y.toFixed(3), z:+z.toFixed(2), c:[+r0.toFixed(2), +col.getY(i).toFixed(2), +col.getZ(i).toFixed(2)],
        A: B.vA[i], B: B.vB[i], m: +B.vMix[i].toFixed(2) });
    }
  }
  rows.sort((a,b)=>a.y-b.y);
  return { n: rows.length, sample: rows.slice(0,30) };
})));
await b.close();
