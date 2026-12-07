import puppeteer from 'puppeteer-core';
const F = process.env.F || '/downloads/models/Michelle.glb';
const OUT = process.env.OUT || '/downloads/imp1.png';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio','--allow-file-access-from-files'] });
const p = await b.newPage(); await p.setViewport({ width:1280, height:720 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,700));
const out = await p.evaluate(async (url)=>{
  WE_GAME.startMatch(); WE_GAME.frame(1.0);
  const L = new window.GLTFLoader();
  const gltf = await new Promise((res, rej) => L.load(url, res, undefined, rej));
  const T = window.THREE;
  const root = gltf.scene;
  const bones = []; root.traverse(o=>{ if(o.isBone) bones.push(o.name); });
  const meshes = []; root.traverse(o=>{ if(o.isMesh) meshes.push({ n:o.name, v:o.geometry.attributes.position.count,
    skinned:!!o.isSkinnedMesh, mat:o.material && o.material.type, map: !!(o.material && o.material.map), vc: !!(o.material && o.material.vertexColors) }); });
  const box = new T.Box3().setFromObject(root); const sz = box.getSize(new T.Vector3());
  const s = 1.80 / sz.y;
  root.scale.setScalar(s);
  root.updateMatrixWorld(true);
  const box2 = new T.Box3().setFromObject(root);
  root.position.set(0, -box2.min.y, -9);
  root.rotation.y = Math.PI;
  WE_RENDER3D.addObject(root);
  WE_RENDER3D.setPhotoCam([0.8, 1.3, -9 + 4.2, 0, 1.0, -9]);
  WE_GAME.frame(1.033);
  return { bones: bones.length, boneSample: bones.slice(0,8), meshes, heightRaw:+sz.y.toFixed(2),
    scale:+s.toFixed(3), clips: gltf.animations.map(a=>a.name) };
}, 'file://' + F);
console.log(JSON.stringify(out, null, 1));
await p.screenshot({ path: OUT });
await b.close();
