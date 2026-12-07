import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage();
await p.setContent('<canvas id=c width=64 height=64></canvas>');
const r = await p.evaluate(() => { const c=document.getElementById('c'); const gl=c.getContext('webgl2')||c.getContext('webgl'); return gl ? gl.getParameter(gl.VERSION) + ' | ' + gl.getParameter(gl.RENDERER) : 'NO WEBGL'; });
console.log('WEBGL:', r);
await b.close();
