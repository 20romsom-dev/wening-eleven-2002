import puppeteer from 'puppeteer-core';
import fs from 'fs';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,600));
const b64 = await page.evaluate(() => WE_AUDIO.renderOffline(8, [
  { t: 0.4, type: 'whistle' }, { t: 1.2, type: 'kick' }, { t: 2.4, type: 'save' },
  { t: 3.2, type: 'tackle' }, { t: 4.0, type: 'goal' }, { t: 7.0, type: 'whistle' }
]));
if (!b64) { console.log('NO OFFLINE AUDIO'); } else {
  fs.writeFileSync(process.env.OUT || '/downloads/audio_test.wav', Buffer.from(b64, 'base64'));
  console.log('wrote', Buffer.from(b64, 'base64').length, 'bytes');
}
await browser.close();
