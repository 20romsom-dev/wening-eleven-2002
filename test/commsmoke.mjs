import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720, isMobile: true, hasTouch: true });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console:' + m.text()); });
await p.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 800));
const res = await p.evaluate(() => {
  WE_GAME.startMatch();
  let t = 0, lines = 0, gaps = [], last = -99, cues = {};
  for (let i = 0; i < 30 * 15; i++) {
    t += 1 / 30; WE_GAME.frame(t);
    const L = WE.comm && WE.comm.log ? WE.comm.log() : [];
    if (L.length > lines) {
      for (; lines < L.length; lines++) { const r = L[lines]; cues[r.cue.replace(/_\d+$/, '')] = (cues[r.cue.replace(/_\d+$/, '')] || 0) + 1; if (last > 0) gaps.push(+(r.start - last).toFixed(2)); last = r.start; }
    }
  }
  const mean = gaps.length ? gaps.reduce((a, c) => a + c, 0) / gaps.length : 0;
  const overlap = WE.comm.log().filter((r, i, a) => i && r.start < a[i - 1].end - 0.01).length;
  return { lines: WE.comm.log().length, meanGap: +mean.toFixed(2), overlap, cues, state: WE_GAME.S.match.state, score: WE_GAME.S.match.score.join('-') };
});
console.log(JSON.stringify(res));
console.log('errors', errs.slice(0, 6));
await b.close();
