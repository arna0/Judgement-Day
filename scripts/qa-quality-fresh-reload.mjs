import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const file=process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html';
const url=new URL(pathToFileURL(resolve(file)));url.search='?test=expanded&fresh';
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 const c=await b.newContext({viewport:{width:1152,height:648},reducedMotion:'reduce',offline:true});
 const p=await c.newPage();await p.addInitScript(()=>{
  let now=0,id=0,pending=new Map();Object.defineProperty(performance,'now',{value:()=>now});
  window.requestAnimationFrame=fn=>{pending.set(++id,fn);return id};window.cancelAnimationFrame=id=>pending.delete(id);
  window.__frames=n=>{for(let i=0;i<n;i++){now+=1000/60+.000002;const batch=pending;pending=new Map();for(const f of batch.values())f(now)}}
 });
 const frame=()=>p.evaluate(()=>window.__frames(2)),state=()=>p.evaluate(()=>window.judgementCassette);
 await p.goto(url.href);await frame();assert.equal((await state()).chapter,'prologue');
 for(let n=0;n<100;n++){
  const x=await state();if(x.chapter==='interrupt'){await p.keyboard.press('Digit2')}
  else if(x.chapter==='implant'){await p.keyboard.press('Digit1')}
  else if(x.chapter==='street')break;else await p.keyboard.press('Enter');await frame();
 }
 assert.equal((await state()).chapter,'street');assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('judgement-day:cassette-1:filter:v2')).chapter),'street');
 const before=p.url();await p.reload();await frame();assert.equal((await state()).chapter,'street','ordinary F5 after a fresh start resumes the saved street, not prologue');
 assert.equal(new URL(before).searchParams.has('fresh'),false,'fresh is consumed, not sticky');
 console.log('Fresh start and normal F5 resuming street verified, URL:',p.url());await c.close();
} finally {await b.close()}
