import puppeteer from 'puppeteer-core';
const F = process.env.F || '/downloads/models/Soldier.glb';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio','--allow-file-access-from-files'] });
const p = await b.newPage(); p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,600));
const out = await p.evaluate(async (url) => {
  const L = new window.GLTFLoader();
  const g = await new Promise((res, rej) => L.load(url, res, undefined, rej));
  const clips = g.animations.map(a => ({ name: a.name, dur: +a.duration.toFixed(2), tracks: a.tracks.length }));
  const bones = []; g.scene.traverse(o => { if (o.isBone) bones.push(o.name); });
  const meshes = []; g.scene.traverse(o => { if (o.isMesh) meshes.push({ n:o.name, v:o.geometry.attributes.position.count, skinned: !!o.isSkinnedMesh }); });
  const box = new window.THREE.Box3().setFromObject(g.scene); const sz = box.getSize(new window.THREE.Vector3());
  return { clips, bones: bones.length, boneSample: bones.slice(0, 12), meshes, height: +sz.y.toFixed(2), mats: g.scene.children.length };
}, 'file://' + F);
console.log(JSON.stringify(out, null, 1));
await b.close();
