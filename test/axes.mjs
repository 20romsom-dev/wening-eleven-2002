import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,600));
console.log(JSON.stringify(await p.evaluate(()=>{
  const T = window.THREE, D = window.WE_PLAYER;
  const bones = D.bones.map(b=>{ const bn=new T.Bone(); bn.name=b[0];
    bn.position.set(b[2],b[3],b[4]); bn.quaternion.set(b[5],b[6],b[7],b[8]); bn.scale.set(b[9],b[10],b[11]); return bn; });
  D.bones.forEach((b,i)=>{ if(b[1]>=0) bones[b[1]].add(bones[i]); });
  const g = new T.Group(); g.add(bones[0]); g.updateMatrixWorld(true);
  const out = {};
  const want = ['Hips','Spine01','Spine02','neck','Head','headfront','LeftShoulder','LeftArm','LeftForeArm','RightArm','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase'];
  D.bones.forEach((b,i)=>{
    if (!want.includes(b[0])) return;
    const m = bones[i].matrixWorld;
    const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m));
    const ax = (v)=>{ const w=v.clone().applyQuaternion(q); return [ +w.x.toFixed(2), +w.y.toFixed(2), +w.z.toFixed(2) ]; };
    const pos = new T.Vector3().setFromMatrixPosition(m);
    out[b[0]] = { pos:[+pos.x.toFixed(3),+pos.y.toFixed(3),+pos.z.toFixed(3)],
      X: ax(new T.Vector3(1,0,0)), Y: ax(new T.Vector3(0,1,0)), Z: ax(new T.Vector3(0,0,1)) };
  });
  return out;
}), null, 0));
await b.close();
