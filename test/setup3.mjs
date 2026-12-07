import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:720 });
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
await page.evaluate(()=>{ WE_GAME.S.screen='setup'; WE_GAME.S.step=3; WE_GAME.S.teamA=0; WE_GAME.S.teamB=1; WE_GAME.S.stadium=0; });
await new Promise(r=>setTimeout(r,400));
await page.screenshot({ path: '/downloads/setup3.png' });
const r = await page.evaluate(()=>{
  const out=[];
  for (const f of [0,1,2]) {
    const m = new WE.Match({teamA:0, teamB:1, userTeam:0, halfSeconds:120, form:f, ball:f%3});
    for (let i=0;i<60*90;i++) m.step(1/60,{active:false,x:0,y:0});
    out.push({form:m.formLabel, ball:m.ballStyle, score:m.score.slice(), shots:m.shots.slice()});
  }
  return out;
});
console.log(JSON.stringify(r));
await browser.close();
