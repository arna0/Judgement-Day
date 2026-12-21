import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const [file,out,limit='6']=process.argv.slice(2);
if(!file||!out)throw Error('Usage: check-held-motion.mjs input.html outputDirectory [maxEyeToBelt]');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1152,height:648},offline:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(resolve(file)).href+'?test&fresh');
 await page.waitForFunction(()=>window.jd?.state.phase==='interview'&&!document.querySelector('#advance-caret').hidden);
 await page.screenshot({path:out+'/interview.png'});
 for(let i=0;i<8&&await page.evaluate(()=>window.jd.state.phase==='interview');i++){
  await page.waitForFunction(()=>!document.querySelector('#advance-caret').hidden);
  await page.keyboard.press('Enter');
 }
 await page.waitForFunction(()=>window.jd.state.phase==='memory'&&window.jd.state.room===0&&window.jd.hero.pose==='idle');
 const tracks={};
 for(const [side,key,target] of [['right','KeyD',164],['left','KeyA',54]]){
  await page.evaluate(side=>{
   const matches={};window.__heldFrames=matches;
   let movingSeen=false;
   const src=document.querySelector('#screen'), ctx=src.getContext('2d');
   const sign=side==='right'?1:-1;
   const start=performance.now();
   function collect(){
    const {state,hero}=window.jd;
    if(hero?.facing===sign){
     if(hero.pose==='walk'||hero.pose==='run')movingSeen=true;
    }
    if(movingSeen&&hero?.facing===sign&&['walk','run','brake','idle'].includes(hero.pose)){
     const key=hero.pose+'-'+hero.frame,px=Math.round(state.x),py=Math.round(state.y);
     if(!matches[key]){
      const colors=ctx.getImageData(px-18,py-40,36,39).data;
      const eye=[],belt=[];
      for(let i=0;i<colors.length;i+=4){
       const [r,g,b]=[colors[i],colors[i+1],colors[i+2]], x=i/4%36-18,y=Math.floor(i/144)-40;
       if(r===131&&g===200&&b===196&&y<=-23)eye.push(x);
       if(r===176&&g===157&&b===127&&y>-23&&y<-9)belt.push(x);
      }
      matches[key]={px,py,eye,belt,image:src.toDataURL('image/png').split(',')[1]};
     }
    }
    if(!matches['idle-0']&&performance.now()-start<3000)requestAnimationFrame(collect);
   }
   requestAnimationFrame(collect);
  },side);
  await page.keyboard.down(key);
  await page.waitForFunction(([target,right])=>right?window.jd.state.x>=target:window.jd.state.x<=target,[target,side==='right']);
  await page.keyboard.up(key);
  await page.waitForFunction(()=>window.jd.hero.pose==='idle');
  await page.waitForFunction(()=>window.__heldFrames['idle-0']);
  const samples=await page.evaluate(()=>window.__heldFrames);
  assert.equal(Object.keys(samples).filter(k=>k.startsWith('run-')).length,8,'capture complete sustained run cycle');
  assert.ok(Object.keys(samples).some(k=>k.startsWith('walk-')),'actual move starts with a walk');
  assert.ok(Object.keys(samples).some(k=>k.startsWith('brake-')),'actual move includes braking');
  tracks[side]={};
  for(const [name,mark] of Object.entries(samples)){
   assert.ok(mark.eye.length&&mark.belt.length,'detect both character anchors in '+side+' '+name);
   await writeFile(out+'/'+side+'-'+name+'.png',Buffer.from(mark.image,'base64'));
   tracks[side][name]={px:mark.px,py:mark.py,offset:Math.min(...mark.belt.map(x=>(mark.eye[0]-x)*(side==='right'?1:-1)))};
  }
 }
 assert.deepEqual(errors,[]);
 await writeFile(out+'/tracks.json',JSON.stringify(tracks,null,2)+'\n');
 const runOffsets=side=>Object.entries(tracks[side]).filter(([name])=>name.startsWith('run-')).map(([,item])=>item.offset);
 console.log('Sustained run x deltas (eye vs belt):',runOffsets('right'),runOffsets('left'));
 for(const side of ['right','left']){
  assert.ok(runOffsets(side).every(x=>Math.abs(x)<=Number(limit)),side+' torso offset exceeds '+limit+' native pixels on sustained movement');
  const braking=Object.entries(tracks[side]).filter(([name])=>name.startsWith('brake-')).map(([,item])=>item.offset);
  assert.ok(braking.every(x=>Math.abs(x)<=Number(limit)),side+' brake pose remains within the same alignment bound');
 }
}finally{await browser.close()}
