import puppeteer from 'puppeteer-core';
const OUT = process.env.OUT || '/downloads/dbgmat.png';
const MODE = process.env.MODE || 'basic';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:1280, height:720 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
await p.evaluate((MODE)=>{
  WE_GAME.startMatch(); WE_GAME.frame(1.0);
  WE_RENDER3D.hideOld(true);
  const pl = WE_PLAYER_BODY.make({ skin:'#c68642', headTint:'#ffffff', hair:'#1a1208', shirt:'#c8102e',
    shorts:'#ffffff', socks:'#c8102e', boots:'#141419', height:1.80, number: 10 });
  pl.group.position.set(0, 0, -9);
  WE_RENDER3D.addObject(pl.group);
  for (let f=0;f<4;f++) pl.apply(1/60, { speed: 0 });
  if (MODE === 'novc2') {
    pl.mesh.material = new THREE.MeshLambertMaterial({ color: 0xb01a1a });
  }
  if (MODE === 'novc') {
    pl.mesh.material = new THREE.MeshLambertMaterial({ color: 0xcc2222 });
  }
  if (MODE === 'noshadow') { WE_RENDER3D.setShadows(false); }
  if (MODE === 'normal') {
    pl.mesh.material = new THREE.MeshNormalMaterial({ vertexColors: false });
    pl.headMesh.material = new THREE.MeshNormalMaterial({ vertexColors: false });
  }
  if (MODE === 'nosmooth') { window.WE_NO_SMOOTH = 1; }
  if (MODE === 'basic') {
    pl.mesh.material = new THREE.MeshBasicMaterial({ vertexColors: true });
    pl.headMesh.material = new THREE.MeshBasicMaterial({ map: pl.headMesh.material.map, vertexColors: true });
  }
  pl.group.updateMatrixWorld(true);
  WE_RENDER3D.setPhotoCam([0.9, 1.35, -9 + 4.2, 0, 1.0, -9]);
  WE_GAME.frame(1.05);
}, MODE);
await new Promise(r=>setTimeout(r,400));
await p.evaluate(()=>WE_GAME.frame(1.2));
await p.screenshot({ path: OUT });
await b.close();
