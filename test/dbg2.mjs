import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
  args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width:900, height:420 });
await p.evaluateOnNewDocument(()=>{ window.requestAnimationFrame=()=>0; });
p.on('pageerror', e=>console.log('ERR', e.message));
await p.goto('file:///home/sandbox/we1/dist/index.html', { waitUntil:'load' });
await new Promise(r=>setTimeout(r,900));
console.log(JSON.stringify(await p.evaluate(()=>{
  const S=WE_GAME.S; WE_GAME.startMatch(); S.screen='match'; const m=S.match;
  let ts=1000; const tick=n=>{for(let i=0;i<n;i++){ts+=1000/60;WE_GAME.frame(ts);}};
  tick(60);
  const c=document.getElementById('c');
  const ev=(t,x,y)=>{const r=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent(t,{clientX:r.left+x,clientY:r.top+y,pointerId:1,bubbles:true,cancelable:true,pointerType:'touch',isPrimary:true}));};
  const dp=S.ui.dpad, R=dp.r*0.82;
  for (const q of m.players){q.off=false;q.vx=0;q.vy=0;}
  const p1=m.userPlayer(); for(const q of m.players) if(q!==p1){q.x=300;q.y=300;q.off=true;}
  p1.x=-12;p1.y=6;p1.vx=0;p1.vy=0;p1.stun=0;
  m.state='play'; m.stateTimer=0; m.ball.owner=null; m.ball.x=40;m.ball.y=0;m.ball.z=0.13;m.ball.vx=0;m.ball.vy=0;m.ball.vz=0; m.switchLock=9999;
  tick(3);
  const basis = WE_RENDER3D.groundBasis();
  const before={x:p1.x,y:p1.y};
  ev('pointerdown',dp.x,dp.y); ev('pointermove',dp.x+R,dp.y);
  const ui1={dirx:S.ui.dirx,diry:S.ui.diry};
  tick(20);
  const after={x:+p1.x.toFixed(2),y:+p1.y.toFixed(2),vx:+p1.vx.toFixed(2),vy:+p1.vy.toFixed(2),facing:+p1.facing.toFixed(2)};
  return { basis, ui1, before, after, ctl: m.controlled, same: m.userPlayer()===p1, state: m.state };
})));
await b.close();
