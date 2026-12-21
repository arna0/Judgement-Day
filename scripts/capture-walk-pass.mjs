import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const [file,out]=process.argv.slice(2);
if(!file||!out)throw Error('Usage: capture-walk-pass.mjs input.html outputDirectory');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1152,height:648},offline:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(resolve(file)).href+'?test&fresh');
 for(let i=0;i<8&&await page.evaluate(()=>window.jd.state.phase==='interview');i++){
  await page.waitForFunction(()=>!document.querySelector('#advance-caret').hidden);
  await page.keyboard.press('Enter');
 }
 await page.waitForFunction(()=>window.jd.state.phase==='memory'&&window.jd.state.room===0&&window.jd.hero.pose==='idle');
 await page.evaluate(()=>{
  window.__walkFrames=[];
  const canvas=document.querySelector('#screen');
  function collect(){
   const {state,hero}=window.jd;
   if(hero?.pose==='walk'&&!window.__walkFrames[hero.frame]){
    window.__walkFrames[hero.frame]={px:Math.round(state.x),data:canvas.toDataURL('image/png').split(',')[1]};
   }
   if(window.__walkFrames.filter(Boolean).length<6)requestAnimationFrame(collect);
  }
  requestAnimationFrame(collect);
 });
 await page.keyboard.down('KeyD');
 await page.waitForFunction(()=>window.jd.hero.pose==='run');
 await page.keyboard.up('KeyD');
 await page.waitForFunction(()=>window.jd.hero.pose==='idle');
 const samples=await page.evaluate(()=>window.__walkFrames);
 assert.equal(samples.filter(Boolean).length,6,'capture all native walking poses in order');
 assert.ok(samples.every((sample,index)=>index===0||sample.px>samples[index-1].px),'walking advances forward');
 assert.deepEqual(errors,[]);
 for(const [i,s] of samples.entries())await writeFile(resolve(out,i+'.png'),Buffer.from(s.data,'base64'));
 await writeFile(resolve(out,'positions.json'),JSON.stringify(samples.map(s=>s.px)));
 console.log('Captured all six walking poses, followed by run and return to idle.');
}finally{await browser.close()}
