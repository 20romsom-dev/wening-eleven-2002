import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio','--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('ERR', e.message));
await page.setViewport({ width:1280, height:720 });
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,1200));
await page.evaluate(() => { try { WE_GAME.startMatch(); } catch(e) { console.log('start fail', e.message); } });
await new Promise(r=>setTimeout(r,1500));
const st = await page.evaluate(() => ({ status: WE_AUDIO.packStatus(), hasSay: typeof WE_AUDIO.say === 'function' }));
console.log(JSON.stringify(st));
await new Promise(r=>setTimeout(r,4000));
const st2 = await page.evaluate(() => WE_AUDIO.packStatus());
console.log('after wait', JSON.stringify(st2));
const played = await page.evaluate(() => {
  const ok = [];
  ['goal','pass','attack','kickoff','save','corner'].forEach(c => { if (WE_AUDIO.say(c)) ok.push(c); });
  return ok;
});
console.log('played', JSON.stringify(played));
await browser.close();
