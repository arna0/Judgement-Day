import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const file=process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html';
const out=process.env.JD_OUTPUT||'evidence/service-071';
const u=new URL(pathToFileURL(resolve(file)));u.search='?test';
await mkdir(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
const state=p=>p.evaluate(()=>window.jd.state);
const step=(p,n)=>p.evaluate(n=>window.__serviceFrames(n),n);
async function go(p,to){
 await p.keyboard.down('KeyD');
 try{
  for(let i=0;i<90;i++){
   const s=await state(p);
   assert.equal(s.phase,'memory','should not rewind');
   if(s.x>=to)return;
   await step(p,2);
  }
  throw Error('failed to move');
 }finally{await p.keyboard.up('KeyD')}
}
async function press(p,key){await p.keyboard.press(key);await step(p,1)}
try{
 for(const chip of ['quiet','force']){
  const c=await b.newContext({viewport:{width:1152,height:648},offline:true}),p=await c.newPage();
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(which=>{
   let clock=0,serial=0,pending=new Map();
   Object.defineProperty(performance,'now',{value:()=>clock});
   window.requestAnimationFrame=f=>{pending.set(++serial,f);return serial};
   window.cancelAnimationFrame=i=>pending.delete(i);
   window.__serviceFrames=n=>{for(let i=0;i<n;i++){clock+=1000/60+1e-6;const job=pending;pending=new Map();for(const f of job.values())f(clock);}};
   if(!localStorage.getItem('judgement-day:save:a'))localStorage.setItem('judgement-day:save:a',JSON.stringify({version:1,revision:1,data:{phase:'memory',room:1,chip:which,ledger:{receipt:false,witness:true,damage:false,slips:[]}}}));
  },chip);
  await p.goto(u.href);await step(p,2);
  assert.equal((await state(p)).room,1);assert.equal((await state(p)).chip,chip);
  await go(p,132);await p.keyboard.down('KeyW');await go(p,209);await p.keyboard.up('KeyW');
  await press(p,chip==='quiet'?'KeyJ':'KeyE');
  const service=await state(p);
  assert.ok(chip==='quiet'?service.quietFrames>0:!service.drone);
  await step(p,340);
  await go(p,340);await press(p,'KeyE');assert.equal((await state(p)).trial.receipt,true);
  await go(p,367);await press(p,'KeyE');assert.equal((await state(p)).room,2);
  // Same offline path, same existing save format, actual reload.
  await p.reload();await step(p,2);
  assert.equal((await state(p)).room,2);assert.equal((await state(p)).ledger.receipt,true);
  await go(p,181);
  assert.match(await p.locator('#near-label').textContent(),/Остановить насос/);
  await p.screenshot({path:out+'/control-'+chip+'.png'});
  await press(p,'KeyE');assert.equal((await state(p)).pumpStopped,true);
  await go(p,367);await press(p,'KeyE');
  const end=await state(p);assert.equal(end.phase,'review');assert.equal(end.ledger.witness,true);
  assert.equal(end.ledger.damage,chip==='force');assert.deepEqual(errors,[]);
  console.log(chip+': old save → drone → wait 5+ s → receipt → reload → manual pump stop → review');
  await c.close();
 }
}finally{await b.close()}
