import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:720 });
await page.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,800));
await page.evaluate(()=>{ WE_GAME.startMatch(); window.__WE_DT = 1/30; });
let t = 0;
for (let i=0;i<90;i++){ t += 1/30; await page.evaluate(tt=>WE_GAME.frame(tt), t); }
const res = await page.evaluate(()=>{
  const m = WE_GAME.S.match;
  for (let i=0;i<60*240;i++) {
    m.step(1/60, {active:true,x:0,y:0});
    if (m.state === 'goal') return {goal:true, score:m.score.slice(), at:i};
  }
  return {goal:false};
});
console.log(JSON.stringify(res));
if (res.goal) {
  for (let k=0;k<3;k++) {
    for (let i=0;i<15;i++){ t += 1/30; await page.evaluate(tt=>WE_GAME.frame(tt), t); }
    await page.screenshot({ path: '/downloads/goal' + k + '.png' });
  }
}
await browser.close();
