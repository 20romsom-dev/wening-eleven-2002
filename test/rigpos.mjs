import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage();
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,600));
console.log(JSON.stringify(await p.evaluate(()=>{
  const T = window.THREE, RIG = window.WE_RIG;
  const bones = RIG.bones.map(b=>{ const bn=new T.Bone(); bn.name=b[0];
    bn.position.set(b[2]*0.01,b[3]*0.01,b[4]*0.01); bn.quaternion.set(b[5],b[6],b[7],b[8]); bn.scale.set(b[9],b[10],b[11]); return bn; });
  RIG.bones.forEach((b,i)=>{ if(b[1]>=0) bones[b[1]].add(bones[i]); });
  const root = new T.Group(); root.add(bones[0]); root.updateMatrixWorld(true);
  const names = ['Hips','Spine','Spine1','Spine2','Neck','Head','HeadTop_End','LeftEye','RightEye',
    'LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand',
    'LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase'];
  const out = {};
  RIG.bones.forEach((b,i)=>{ if(names.includes(b[0])) out[b[0]] = new T.Vector3().setFromMatrixPosition(bones[i].matrixWorld).toArray().map(v=>+v.toFixed(3)); });
  return out;
}), null, 1));
await b.close();
