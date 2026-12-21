import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const [file,out,mode]=process.argv.slice(2);
const sustained=mode==='held';
if(!file||!out)throw Error('Usage: capture-night-district.mjs input.html outputDirectory [held]');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1152,height:648},offline:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(12000);
 await page.goto(pathToFileURL(resolve(file)).href+'?test&fresh');
 for(let i=0;i<8&&await page.evaluate(()=>window.jd.state.phase==='interview');i++){
  await page.waitForFunction(()=>!document.querySelector('#advance-caret').hidden);
  await page.keyboard.press('Enter');
 }
 await page.waitForFunction(()=>window.jd.state.phase==='memory'&&window.jd.state.room===0);
 // Read the native canvas at render time; scale by nearest-neighbour at encoding.
 const capture=page.evaluate(()=>new Promise(resolve=>{
  const src=document.querySelector('#screen'),frame=[];
  const start=performance.now(); let prev=-1;
  function step(now){
   const n=Math.floor((now-start)*.024);
   if(n>prev){frame.push(src.toDataURL('image/png').split(',')[1]);prev=n;}
   if(n<150)requestAnimationFrame(step);else resolve(frame);
  }
  requestAnimationFrame(step);
 }));
 await page.waitForTimeout(950);
 await page.keyboard.down('KeyD');
 await page.waitForFunction(n=>window.jd.state.x>=n,sustained?165:77);
 await page.keyboard.up('KeyD');
 await page.waitForFunction(()=>window.jd.hero.pose==='idle');
 await page.waitForTimeout(1150);
 const second=sustained?'KeyA':'KeyD';
 await page.keyboard.down(second);
 await page.waitForFunction(left=>left?window.jd.state.x<=68:window.jd.state.x>=132,sustained);
 await page.keyboard.up(second);
 await page.waitForFunction(()=>window.jd.hero.pose==='idle');
 const frames=await capture;
 assert.ok(frames.length>=130, 'capture kept near 24 frames/second');
 assert.ok(new Set(frames).size>=90,'scene animates in place');
 assert.equal(await page.evaluate(()=>window.jd.state.room),0);
 assert.deepEqual(errors,[]);
 await Promise.all(frames.map((jpeg,i)=>writeFile(resolve(out,String(i).padStart(4,'0')+'.png'),Buffer.from(jpeg,'base64'))));
 console.log('Captured',frames.length,'frames in a real kiosk scene; no page errors.');
}finally{await browser.close()}
