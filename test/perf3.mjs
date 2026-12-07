// Phone-profile cost breakdown: what the frame actually costs and which parts are the money.
// Emulates a 390x844 phone at DPR 3 with 4x CPU throttling, then times the frame with each heavy
// part switched off, so the cuts are chosen from numbers instead of guesses.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--mute-audio'] });
const p = await b.newPage();
await p.emulate({ viewport: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36' });
await p.evaluateOnNewDocument(() => { window.requestAnimationFrame = () => 0; });
const errs = [];
p.on('pageerror', e => errs.push('ERR ' + e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 800));
const cdp = await p.target().createCDPSession();
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

const out = await p.evaluate(async () => {
  const S = WE_GAME.S; WE_GAME.startMatch(); S.screen = 'match'; const m = S.match;
  let ts = 1000;
  const t0 = performance.now();
  ts += 16.7; WE_GAME.frame(ts);                 // cold: builds the scene and compiles shaders
  const coldMs = performance.now() - t0;
  for (let i = 0; i < 20; i++) { ts += 16.7; WE_GAME.frame(ts); }
  const R3 = WE_RENDER3D, scene = R3.scene, rend = R3.renderer;

  const time = (n) => { const a = performance.now(); for (let i = 0; i < n; i++) { ts += 16.7; WE_GAME.frame(ts); } return (performance.now() - a) / n; };
  const base = time(30);
  const info = R3.info();
  const px = { w: rend.domElement.width, h: rend.domElement.height, dpr: rend.getPixelRatio() };

  const inst = []; scene.traverse(o => { if (o.isInstancedMesh) inst.push(o); });
  const crowdInst = inst.filter(o => o.count > 400);
  const crowdVis = crowdInst.map(o => o.visible);

  R3.setShadows(false); const noShadow = time(20); R3.setShadows(true);
  crowdInst.forEach(o => o.visible = false); const noCrowd = time(20);
  crowdInst.forEach((o, i) => o.visible = crowdVis[i]);
  const players = R3.players.filter(Boolean);
  const pv = players.map(o => o.visible); players.forEach(o => o.visible = false);
  const noPlayers = time(20); players.forEach((o, i) => o.visible = pv[i]);
  rend.setPixelRatio(1); rend.setSize(rend.domElement.clientWidth, rend.domElement.clientHeight, false);
  const dpr1 = time(20);
  rend.setPixelRatio(3); rend.setSize(rend.domElement.clientWidth, rend.domElement.clientHeight, false);
  const info2 = R3.info();

  // where the triangles are
  let byKind = {};
  scene.traverse(o => {
    if (!o.isMesh && !o.isInstancedMesh) return;
    const g = o.geometry; let t = 0;
    if (g && g.index) t = g.index.count / 3; else if (g && g.attributes && g.attributes.position) t = g.attributes.position.count / 3;
    if (o.isInstancedMesh) t *= o.count;
    const k = o.isInstancedMesh ? 'instanced' : 'mesh';
    byKind[k] = byKind[k] || { tris: 0, n: 0 };
    byKind[k].tris += t; byKind[k].n++;
  });
  let playerTris = 0;
  for (const mdl of players) { const ud = mdl.userData; const bd = ud.skinned ? ud.body : null;
    if (bd && bd.mesh && bd.mesh.geometry && bd.mesh.geometry.index) playerTris += bd.mesh.geometry.index.count / 3; }
  return { coldMs: Math.round(coldMs), msPerFrame: +base.toFixed(2), noShadow: +noShadow.toFixed(2), noCrowd: +noCrowd.toFixed(2),
    noPlayers: +noPlayers.toFixed(2), dpr1: +dpr1.toFixed(2), info, info2, px, crowdInstances: crowdInst.map(o => o.count),
    byKind, playerTris, quality: R3.quality };
});
console.log(JSON.stringify(out, null, 1));
if (errs.length) console.log('ERR', errs.slice(0, 4));
await b.close();
