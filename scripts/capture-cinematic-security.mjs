import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {createCombat,advanceCombatRoom} from '../src/act-one-combat.ts';
const file=process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html';
const out=process.env.JD_OUTPUT||'evidence/cinematic-security';
const url=new URL(pathToFileURL(resolve(file)));
await mkdir(out+'/clip',{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
const segments=[];
async function grab(context,p){
 const cdp=await context.newCDPSession(p),frames=[];
 let active=true;
 cdp.on('Page.screencastFrame',async e=>{if(active&&Number.isFinite(e.metadata.timestamp))frames.push([e.metadata.timestamp,Buffer.from(e.data,'base64')]);try{await cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId})}catch{}});
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:92,maxWidth:1152,maxHeight:648,everyNthFrame:1});
 return async()=>{active=false;await cdp.send('Page.stopScreencast');segments.push(frames)};
}
async function make(){
 const c=await b.newContext({viewport:{width:1152,height:648},offline:true}),p=await c.newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));return {c,p,errors};
}
async function screen(p,n){await p.screenshot({path:out+'/'+n+'.png'})}
try{
 const {c,p,errors}=await make();url.search='?test=expanded&fresh';
 await p.goto(url.href);await p.waitForFunction(()=>window.judgementCassette?.chapter==='prologue');
 await p.keyboard.press('Enter');await p.waitForFunction(()=>window.judgementCassette?.chapter==='intro');
 const stop=await grab(c,p);
 for(const [j,label] of ['wide','tape','hands','eye','evidence','question'].entries()){
  await p.waitForTimeout(j===3?900:620);await screen(p,'shot-'+label);await p.keyboard.press('Enter');
 }
 await p.keyboard.press('Digit1');await p.waitForFunction(()=>window.judgementCassette?.chapter==='intro');await p.waitForTimeout(860);
 await screen(p,'action-slam');await stop();assert.deepEqual(errors,[]);await c.close();

 const a=await make();const s=createCombat('quiet');s.status='exit';advanceCombatRoom(s);
 s.player.x=144;
 // Seed a lawful room-entry snapshot only. All rendered movement/hacking is normal client input.
 await a.p.addInitScript(s=>localStorage.setItem('judgement-day:cassette-1:v1',JSON.stringify({v:1,chapter:'heat',chip:'quiet',streetX:47,news:true,pack:true,ada:true,honesty:1,truth:false,combat:s,elapsed:1800})),s);
 url.search='?test=expanded';await a.p.goto(url.href);
 await a.p.waitForFunction(()=>window.judgementCassette?.combat.panel&&!window.judgementCassette.combat.panel.disabled);
 const end=await grab(a.c,a.p);await a.p.waitForTimeout(600);await screen(a.p,'drone-patrol');
 await a.p.keyboard.down('KeyE');await a.p.waitForTimeout(550);await screen(a.p,'panel-hold');
 await a.p.waitForFunction(()=>window.judgementCassette.combat.panel.disabled);await a.p.keyboard.up('KeyE');
 await a.p.waitForTimeout(380);await screen(a.p,'panel-off');
 await a.p.keyboard.down('KeyD');await a.p.waitForTimeout(1000);await a.p.keyboard.up('KeyD');
 await a.p.waitForTimeout(420);await end();assert.deepEqual(a.errors,[]);await a.c.close();

 let count=0;
 for(const f of segments){
  f.sort((a,b)=>a[0]-b[0]);assert.ok(f.length>=18,'video captured real browser frames');
  const t=f[0][0],last=f.at(-1)[0]+.15;let j=0;
  for(let i=0;i<=Math.ceil((last-t)*24);i++){
   while(j+1<f.length&&f[j+1][0]<=t+i/24)j++;
   await writeFile(out+'/clip/'+String(count++).padStart(5,'0')+'.jpg',f[j][1]);
  }
 }
 console.log('Captured real browser cut changes, table action and camera/drone panel shutdown:',count,'movie frames.');
}finally{await b.close()}
