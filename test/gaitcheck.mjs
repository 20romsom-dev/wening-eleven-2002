import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: 400, height: 300 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
const out = await p.evaluate(()=>{
  const P = window.WE_PLAYER_BODY;
  const pl = P.make({ skin:'#d8a678', shirt:'#c8102e', shorts:'#ffffff', socks:'#c8102e', height:1.78, build:1, number:9 });
  const li = pl.bones.findIndex(b => b.name === 'LeftUpLeg');
  const rows = [];
  for (let f = 0; f < 96; f++) {
    pl.apply(1/60, { speed: 7, dt: 1/60 });
    const q = pl.bones[li].quaternion;
    const d = new THREE.Vector3(0,-1,0).applyQuaternion(q);
    rows.push(-d.z);
  }
  const fwd = rows.map(v => +v.toFixed(3));
  // per-frame ground displacement in a real match, for the same stepping the recorder uses
  WE_GAME.startMatch();
  const m = WE_GAME.S.match;
  const prev = m.players.map(q => ({ x: q.x, y: q.y }));
  let maxStep = 0, maxSpeed = 0;
  for (let f = 0; f < 60; f++) {
    for (let k = 0; k < 2; k++) m.step(1/60, { active:false, x:0, y:0 });
    m.players.forEach((q, i) => {
      const d = Math.hypot(q.x - prev[i].x, q.y - prev[i].y);
      if (d > maxStep) maxStep = d;
      const sp = Math.hypot(q.vx, q.vy);
      if (sp > maxSpeed) maxSpeed = sp;
      prev[i] = { x: q.x, y: q.y };
    });
  }
  return { thighFwdMin: Math.min(...fwd), thighFwdMax: Math.max(...fwd), sample: fwd.slice(0, 12),
    maxStepPerFrame: +maxStep.toFixed(3), maxSpeed: +maxSpeed.toFixed(2) };
});
console.log(JSON.stringify(out));
await b.close();
