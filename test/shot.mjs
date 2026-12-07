import puppeteer from 'puppeteer-core';
const N = Number(process.env.N || 130);
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:720 });
await page.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,900));
await page.evaluate((st,cam)=>{ WE_GAME.S.stadium = st; WE_GAME.startMatch(); window.__WE_DT = 1/30; WE_GAME.S.match.camMode = cam; }, Number(process.env.STAD || 0), Number(process.env.CAM || 0));
let t = 0;
for (let i=0;i<N;i++){ t += 1/30; await page.evaluate(tt=>WE_GAME.frame(tt), t); }
const st = await page.evaluate(()=>{ const m=WE_GAME.S.match; return {st:m.stats(), b:{x:m.ball.x,y:m.ball.y}, own: !!m.ball.owner}; });
console.log(JSON.stringify(st));
await page.screenshot({ path: '/downloads/shot1.png' });
await browser.close();
