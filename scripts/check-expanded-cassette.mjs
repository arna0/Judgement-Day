import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const file=process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html',out=process.env.JD_OUTPUT||'evidence/cassette-i';
const url=new URL(pathToFileURL(resolve(file)));url.search='?test=expanded&fresh';
await mkdir(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
const bat=async(p,n)=>{for(let i=0;i<n;i+=24)await p.evaluate(k=>window.__chapterTestFrames(k),Math.min(24,n-i))};
const snap=p=>p.evaluate(()=>window.judgementCassette);
const keyMap={D:'KeyD',A:'KeyA',W:'KeyW',S:'KeyS',J:'KeyJ',K:'KeyK',E:'KeyE',Shift:'ShiftLeft'};
const initialize=async(p,at=url.href)=>{
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
  // Manual display clock in test browser only. The app gets normal DOM key events
  // and executes the same production frame loop, its rendering and room transitions.
  let at=0,id=0,pending=new Map();
  Object.defineProperty(performance,'now',{value:()=>at});
  window.requestAnimationFrame=fn=>{pending.set(++id,fn);return id};
  window.cancelAnimationFrame=i=>pending.delete(i);
  window.__chapterTestFrames=n=>{for(let j=0;j<n;j++){
   at+=1000/60+1e-6;
   const batch=pending;pending=new Map();for(const fn of batch.values())fn(at);
  }}
 });
 await p.goto(at);await bat(p,2);
 return errors;
};
async function setup(p,chip,full){
 const errors=await initialize(p);assert.equal((await snap(p)).chapter,'prologue');
 if(full)await shot(p,'01-prologue');
 await p.keyboard.press('Enter');await bat(p,2);
 for(let i=0;i<12&&(await snap(p)).chapter==='intro';i++){await p.keyboard.press('Enter');await bat(p,1)}
 assert.equal((await snap(p)).chapter,'interrupt');
 if(full)await shot(p,'02-interrogation');
 if(chip==='quiet')await p.keyboard.press('Digit2');else {await bat(p,182);assert.equal((await snap(p)).chapter,'intro')}
 await bat(p,1);
 for(let i=0;i<8&&(await snap(p)).chapter==='intro';i++){await p.keyboard.press('Enter');await bat(p,1)}
 assert.equal((await snap(p)).chapter,'implant');
 await p.keyboard.press(chip==='quiet'?'Digit1':'Digit2');await bat(p,2);
 assert.equal((await snap(p)).chip,chip);assert.equal((await snap(p)).chapter,'street');
 return errors;
}
async function shot(p,name){
 const data=await p.evaluate(()=>document.querySelector('#a1-screen').toDataURL('image/png'));
 await writeFile(out+'/'+name+'-native.png',Buffer.from(data.split(',')[1],'base64'));
 await p.screenshot({path:out+'/'+name+'.png',animations:'disabled'});
}
async function goStreet(p,target){
 await p.keyboard.down('KeyD');
 try{for(let i=0;i<110;i++){if((await snap(p)).x>=target)break;await bat(p,6)}}
 finally{await p.keyboard.up('KeyD')}
 await bat(p,1);
 assert.ok(Math.abs((await snap(p)).x-target)<17,'hit street marker '+target);
}
const tap=async(p,key)=>{await p.keyboard.down(key);await bat(p,1);await p.keyboard.up(key);await bat(p,1)};
async function steps(p,seq,flags={}){
 let held=[];
 try{
  for(const [keys,n] of seq){
   const next=keys?keys.split('+').map(k=>keyMap[k]):[];
   for(const key of held)if(!next.includes(key))await p.keyboard.up(key);
   for(const key of next)if(!held.includes(key))await p.keyboard.down(key);
   held=next;
   if(!flags.monitor){await bat(p,n);continue}
   for(let i=0;i<n;i++){
    await bat(p,1);
    const q=await snap(p);
    if(q.chapter==='talk'&&q.combat){
     for(const key of held)await p.keyboard.up(key);
     await drain(p);
     break;
    }
   }
  }
 }finally{for(const key of held)await p.keyboard.up(key)}
}
async function drain(p,max=24){
 for(let i=0;i<max;i++){
  const q=await snap(p);
  if(!['talk','rewind','review','intro'].includes(q.chapter))break;
  if(await p.locator('#a1-choices button').count())break;
  await p.keyboard.press('Enter');await bat(p,1);
 }
}
try{
 const c=await b.newContext({viewport:{width:1152,height:648},reducedMotion:'reduce',offline:true});
 const p=await c.newPage();const errors=await setup(p,'quiet',true);
 await goStreet(p,167);await tap(p,'KeyE');assert.equal((await snap(p)).news,true);await drain(p);
 await goStreet(p,425);await tap(p,'KeyE');assert.equal((await snap(p)).pack,true);await drain(p);
 await goStreet(p,675);await shot(p,'03-street');await tap(p,'KeyE');await drain(p);
 await p.keyboard.press('Digit3');await bat(p,2);await drain(p);assert.equal((await snap(p)).ada,true);
 await goStreet(p,1014);await tap(p,'KeyE');assert.equal((await snap(p)).chapter,'door');
 await bat(p,180);assert.equal((await snap(p)).chapter,'heat');
 await shot(p,'04-airlock');
 // Keep the exact initial room checkpoint after verifying reload preserves the chapter and chip.
 const launch=new URL(url);launch.search='?test=expanded';
 await p.goto(launch.href);await bat(p,2);assert.equal((await snap(p)).chapter,'heat');assert.equal((await snap(p)).combat.room,0);
 // The domain test also proves the detailed branches with exact 60 Hz fixed inputs.
 await steps(p,[['D',76],['D+S',62],['D+S+J',3],['D+S',59],['D',67]]);
 assert.ok((await snap(p)).combat.player.x>415);
 await tap(p,'KeyE');assert.equal((await snap(p)).combat.room,1);
 await shot(p,'05-surveillance');
 await steps(p,[['D',63],['E',66],['D',230]]);
 await tap(p,'KeyE');assert.equal((await snap(p)).combat.room,2);
 await shot(p,'06-switchboard');
 await c.close();assert.deepEqual(errors,[]);
 console.log('Expanded cassette browser: prologue, interrogation/choice, all 3 street interactions, saved room reload, onboarding and surveillance exercised.');
}finally{await b.close()}
