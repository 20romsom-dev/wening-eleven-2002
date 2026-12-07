import puppeteer from 'puppeteer-core';
import fs from 'fs';
const secs = Number(process.env.SECS || 12.5);
const cues = JSON.parse(process.env.CUES || '[]');
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('ERR', e.message));
await page.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,600));
const b64 = await page.evaluate((s, c) => WE_AUDIO.renderOffline(s, c), secs, cues);
if (!b64) { console.log('NO AUDIO'); } else {
  fs.writeFileSync('/downloads/final_audio.wav', Buffer.from(b64, 'base64'));
  console.log('audio bytes', Buffer.from(b64, 'base64').length);
}
await browser.close();
