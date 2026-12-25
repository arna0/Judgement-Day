/** Browser campaign player: fresh file:// for every route, no localStorage injection
 * or production state writes. Input is sent via browser keyboard throughout.
 * JD_CLOCK=native: unmodified requestAnimationFrame from start to finish.
 * JD_CLOCK=fixed: deterministic display clock (TAS-style regression, not human timing).
 * JD_WPM=0 clicks dialogue immediately; a positive value models reading each actual
 * spoken line once at that rate with 0.45s per speaker turn, not inserted gameplay gates.
 */
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
import {stepCombat,COMBAT_ROOMS} from '../src/act-one-combat.ts';import {buttons} from './qa-quality-player.mjs';
const file=resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html'),out=process.env.JD_OUTPUT;
const fileText=JSON.parse(await readFile(resolve('src/content/act1_dialogue.json'),'utf8'));
const version=createHash('sha256').update(await readFile(file)).digest('hex'), native=process.env.JD_CLOCK==='native',wpm=Number(process.env.JD_WPM||0);
const route=process.env.JD_ROUTE||'quiet-lower',chip=route.split('-')[0],branch=route.split('-')[1]||'lower';
const url=pathToFileURL(file);url.search='?fresh&test=expanded';
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const ctx=await browser.newContext({offline:true,viewport:{width:960,height:540},reducedMotion:wpm?'no-preference':'reduce'});const p=await ctx.newPage(),err=[];
p.on('pageerror',e=>err.push(e.message));const begin=Date.now();
if(!native)await p.addInitScript(()=>{let n=0,id=0,raf=new Map();Object.defineProperty(performance,'now',{value:()=>n});window.requestAnimationFrame=f=>{raf.set(++id,f);return id};window.cancelAnimationFrame=i=>raf.delete(i);window.__QAF=nf=>{for(let i=0;i<nf;i++){n+=1000/60+1e-6;const q=raf;raf=new Map();for(const f of q.values())f(n)}}});
const state=()=>p.evaluate(()=>{const s=window.judgementCassette;return {...s,voice:document.querySelector('#a1-voice')?.textContent||'',choices:[...document.querySelectorAll('#a1-choices button')].map(x=>({id:x.id,disabled:x.disabled})),sfx:null}});
const tick=async n=>{if(native){await p.waitForTimeout(Math.round(n*1000/60));}else{for(let a=0;a<n;a+=120)await p.evaluate(f=>window.__QAF(f),Math.min(120,n-a));}};
const tap=async k=>{await p.keyboard.down(k);await tick(1);await p.keyboard.up(k);await tick(1)};
const map={left:'KeyA',right:'KeyD',jump:'Space',crouch:'KeyS',dash:'KeyQ',attack:'KeyJ',chrono:'ShiftLeft',interact:'KeyE',throw:'KeyF'},down=new Set();
const set=async keys=>{for(const [b,k] of Object.entries(map))if(!keys[b]&&down.has(b)){down.delete(b);await p.keyboard.up(k)}for(const [b,k] of Object.entries(map))if(keys[b]&&!down.has(b)){down.add(b);await p.keyboard.down(k)}};
const equal=(a,b)=>Object.keys(map).every(k=>!!a[k]===!!b[k]);
const summary={version,route,clock:native?'native realtime':'fixed 60 Hz',reading:wpm?'model '+wpm+' words/min + 0.45 s per actual turn, not a human':'immediate advance',rooms:[],nodes:[],equipmentAtEntry:[],sceneTimes:[],events:{},spoken:[],errors:err};
let prev='',lastSpoken='',reloaded=false,fileRead=false,armedProof=false,receiptChecked=false,charmSeen=false,milestones=0,lastTick=0,readMs=0;const visited=new Set(),eventSet=new Set(),nodeSet=new Set();
const beat=(s,id)=>{if(prev!==id){prev=id;const q={id,tick:s.tick,wall:+((Date.now()-begin)/1000).toFixed(2)};summary.sceneTimes.push(q);console.log(route,JSON.stringify(q))}};
const tapChoice=async(s,id)=>{if(!s.choices.some(x=>x.id===id&&!x.disabled))throw Error('Required choice unavailable: '+id+' '+JSON.stringify(s.choices));await p.locator('#'+id).click();await tick(1)};
const count=x=>x.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)?.length||0;
const read=async(s,line)=>{if(!line||lastSpoken===line)return;lastSpoken=line;const words=count(line.replace(/^[^:]{1,35}:\s*/,''));const ms=wpm?words*60000/wpm+450:0;summary.spoken.push({chapter:s.chapter,room:s.combat?.room,words,text:line});if(ms){readMs+=ms;await tick(Math.ceil(ms/1000*60));}};
const shot=async name=>{if(out)await p.screenshot({path:join(out,name+'.png'),animations:'allow'})};
const stall=new Map();
try{
 await p.goto(url.href);await tick(2);
 for(let loop=0;loop<8500;loop++){
  const s=await state(),stage=s.chapter,c=s.combat;if(native&&Date.now()-begin>24*60000)throw Error('Native route exceeded 24 min; no forced wait is hidden');
  if(c)for(const e of s.events||[]){const id=[e.room,e.type,e.id,e.at].join('/');if(eventSet.has(id))continue;eventSet.add(id);summary.events[e.type]=(summary.events[e.type]||0)+1;if(e.type==='route-node')nodeSet.add(e.id);if(e.type==='evidence')receiptChecked=true;if(e.type==='charm')charmSeen=true;}
  if(stage!=='heat')await set({});
  if(stage==='prologue'){beat(s,'prologue');if(wpm)await tick(15);else await tap('Enter');continue}
  if(['intro','review','interrupt','talk'].includes(stage)){
   beat(s,stage+((stage==='talk'&&c)?':'+c.room:''));await read(s,s.voice);
   if(wpm){for(let j=0;j<125;j++){const ready=await p.evaluate(()=>{const v=document.querySelector('#a1-voice').textContent||'',l=document.querySelector('#a1-line').textContent||'';return v.endsWith(l)&&l.length>=v.slice(v.indexOf(':')+1).trim().length});if(ready)break;await tick(3);}}
   if(s.choices.length){
    const opt=stage==='interrupt'?'a1-choice-notMine':stage==='review'?'a1-choice-truth':s.choices.some(o=>o.id==='a1-choice-family')?'a1-choice-family':s.choices.find(o=>!o.disabled)?.id;
    if(opt)await tapChoice(s,opt);else throw Error('Empty choices '+JSON.stringify(s.choices));
   }else await tap('Enter');continue;
  }
  if(stage==='implant'){beat(s,stage);await p.locator('#a1-chip-'+chip).click();await tick(1);continue}
  if(stage==='street'){
   beat(s,'street');lastSpoken='';
   const targets=[167,425,675,1014],tx=targets[milestones];if(tx===undefined)throw Error('Unexpected return to street');
   if(Math.abs(s.x-tx)<=9){await tap('KeyE');if(wpm&&milestones<2){const t=await p.locator('#a1-thought').innerText();await read(s,t)}milestones++;continue}
   await p.keyboard.down('KeyD');await tick(Math.min(12,Math.max(1,Math.floor((tx-s.x)/2.6))));await p.keyboard.up('KeyD');continue;
  }
  if(['door','escape','memory','rewind'].includes(stage)){beat(s,stage);if(stage==='memory')charmSeen=true;
   if(stage==='rewind'&&s.combat.slips>4)throw Error('Repeated failures at '+JSON.stringify([c.room,c.player.x,c.lastSlip,lastTick]));
   await tick(stage==='escape'?35:stage==='rewind'?30:12);if(stage==='rewind'&&!wpm&&s.age>20)await tap('Enter');if(stage==='escape'&&s.age>220&&!wpm)await tap('Enter');continue;}
  if(stage==='protocol'){
   beat(s,'protocol');const folder=await p.locator('#a1-paper').innerText();await shot('protocol');
   summary.protocol=folder;summary.stat=s.stat;summary.simulatedSeconds=+(await p.evaluate(()=>JSON.parse(localStorage.getItem('judgement-day:cassette-1:filter:v2')).elapsed/60)).toFixed(2);summary.wallSeconds=+((Date.now()-begin)/1000).toFixed(2);summary.modelReadingSeconds=+(readMs/1000).toFixed(2);summary.words=summary.spoken.reduce((n,x)=>n+x.words,0);
   summary.rooms=[...visited];summary.nodes=[...nodeSet];if(process.env.JD_ARSENAL==='1'){assert(summary.equipmentAtEntry.find(e=>e.room===1)?.weapon,'earned weapon must cross the first door');assert(summary.events['weapon-pickup']>0&&summary.events['weapon-shot']>0,'normal gameplay picked up and fired');}assert.deepEqual(summary.rooms,[0,1,4,2,5,3]);assert.deepEqual([...nodeSet],['gallery-check','gallery-'+branch,'distribution-check','distribution-'+branch]);assert.equal(receiptChecked,true);assert.equal(charmSeen,true);assert.equal(s.stat.hasLog,true);assert.equal(s.stat.hasCharm,true);
   if(chip==='quiet')assert.equal(s.stat.kills,0);else assert(s.stat.kills>=1);
   assert.match(folder,/№\s*88/);assert.deepEqual(err,[]);
   if(process.env.JD_REVIEW==='1'){
    const uttered=summary.spoken.filter(x=>x.chapter==='review').map(x=>x.text).join('\n');const nodes=fileText.nodes.filter(n=>n.id.startsWith('route-review/'));
    const blocked=branch==='upper'?'lower':'upper';let shown=0;
    for(const n of nodes){const line=n.lines[0].text.replace(/\[[^\]]+\]/g,'');
     if(n.id.endsWith('-'+blocked))assert(!uttered.includes(line),'wrong route spoken: '+n.id);
     else{for(const phrase of n.lines){const text=phrase.text.replace(/\[[^\]]+\]/g,'');assert(uttered.includes(text),'missing performed action: '+n.id);shown++}}
    }summary.routeSpecificReviewLines=shown;assert(shown>=10);
   }if(out)await writeFile(join(out,'route.json'),JSON.stringify(summary,null,2));
   console.log(JSON.stringify({route,version,clock:summary.clock,simulated:summary.simulatedSeconds,wall:summary.wallSeconds,reading:summary.modelReadingSeconds,words:summary.words,lines:summary.spoken.length,rooms:summary.rooms,nodes:summary.nodes,stat:s.stat}));break;
  }
  assert.equal(stage,'heat','unhandled '+stage);assert(c.extendedRoute,'must be a new campaign without a fixture');
  if(!visited.has(c.room)){await set({});visited.add(c.room);summary.equipmentAtEntry.push({room:c.room,weapon:c.player.weapon});console.log('Visiting '+COMBAT_ROOMS[c.room].name)}
  beat(s,'heat:'+c.room);lastSpoken='';lastTick=s.tick;
  if(process.env.JD_RELOAD==='1'&&!reloaded&&c.room===1){reloaded=true;const before={url:p.url(),room:c.room,weapon:c.player.weapon};await set({});await p.reload();await tick(2);const after=await state();assert.equal(after.chapter,'heat');assert.equal(after.combat.room,c.room);assert.equal(after.combat.player.weapon?.kind,before.weapon?.kind);assert.equal(after.combat.player.weapon?.ammo,before.weapon?.ammo);summary.sameUrlF5={before,after:p.url()};continue;}
  if(process.env.JD_ARSENAL==='1'&&c.room===1&&c.player.x>=293&&c.player.weapon&&!armedProof){
   armedProof=true;await set({});const g=c.guards.find(g=>g.mode!=='down'),v=s.view,box=await p.locator('#a1-screen').boundingBox();assert(g);
   const before=c.player.weapon;await p.mouse.move(box.x+((g.x-v.camera)*v.width/384+v.left)*box.width/384,box.y+((g.y-16)*v.height/216+v.top)*box.height/216);
   await p.mouse.down({button:'left'});await tick(1);await p.mouse.up({button:'left'});await tick(16);let fired=await state();assert.equal(fired.combat.player.weapon.ammo,before.ammo-1);
   await tap('KeyF');await tick(3);const thrown=await state();assert.equal(thrown.combat.player.weapon,null);summary.weaponDemo={before,afterFire:fired.combat.player.weapon,events:thrown.events.filter(e=>['weapon-shot','weapon-throw','hit','weapon-stun'].includes(e.type)).slice(-7)};
   continue;
  }
  if(wpm&&receiptChecked&&!fileRead&&!s.lock){fileRead=true;await set({});await tap('Tab');const text=await p.locator('#a1-paper-content').innerText();await read({...s,chapter:'dossier'},text);await tap('Escape');continue;}
  const sk=[c.room,Math.round(c.player.x/3),Math.round(c.player.y/3),!!c.routeProgress?.checked,c.routeProgress?.confirmed,c.guards.filter(g=>g.mode==='down').length,c.panel?.progress??-1,c.slips].join(':');
  stall.set(sk,(stall.get(sk)||0)+1);if(stall.get(sk)>175){await shot('stuck');throw Error('Unreachable by QA controller: '+JSON.stringify([sk,c.lastSlip,buttons(c,branch),c.player.motion?.state,c.guards.map(g=>[g.kind,g.mode,Math.round(g.x)])]))}
  const keys=buttons(c,branch);await set(keys);const model=structuredClone(c);let frames=1;
  for(;frames<14;frames++){const e=stepCombat(model,keys);if(e.some(q=>['exit','slip','charm','evidence','route-node','filter'].includes(q.type))||!equal(buttons(model,branch),keys))break;}
  await tick(frames);
  if(loop===8499)throw Error('Iteration bound reached before protocol');
 }
}finally{await browser.close()}
