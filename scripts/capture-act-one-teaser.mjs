/**
 * Capture the actual offline player at 3× native pixels, via ordinary browser keys.
 * Usage: JD_HTML=... JD_OUTPUT=/tmp/jd-teaser CHROMIUM=... node --experimental-strip-types scripts/capture-act-one-teaser.mjs
 * JD_TEASER_EDIT=faces holds on the two-shot and uses one close-up before gameplay.
 * Assembly: python3 scripts/make-act-one-teaser.py /tmp/jd-teaser /path/to/teaser.mp4
 * No preview-server session, network access, seeded combat state or synthetic game frames.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {combatInteraction,stepCombat} from '../src/act-one-combat.ts';

const src=resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html');
const dest=resolve(process.env.JD_OUTPUT||'evidence/act-one-teaser');
const location=new URL(pathToFileURL(src)); location.search='?test=expanded&fresh';
const checkpoint='judgement-day:cassette-1:v1';
const keys={left:'KeyA',right:'KeyD',jump:'KeyW',crouch:'KeyS',dash:'ShiftLeft',attack:'KeyJ',chrono:'KeyK',interact:'KeyE'};
const sourceHash=createHash('sha256').update(await readFile(src)).digest('hex');
await mkdir(dest,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),headless:true,args:['--no-sandbox','--disable-gpu','--no-zygote']});
const clips=[], rate=30, skip=process.env.JD_QUICK==='1', edit=process.env.JD_TEASER_EDIT==='faces'?'faces':'full';
const get=(p)=>p.evaluate(()=>window.judgementCassette);

function installCaptureClock(){
 // Exactly 60 gameplay updates / 30 camera samples; offline WebAudio receives the exact same clock.
 let now=0,serial=0,pending=new Map(),ending=[];
 const mix=new OfflineAudioContext(1,48000*112,48000);
 const schedule=(origin)=>{
  const start=origin.start.bind(origin),stop=origin.stop.bind(origin);
  let serial=0;
  origin.start=(when=now/1000,...args)=>start(when,...args);
  origin.stop=(when=now/1000)=>{
   stop(when);ending.push({at:when,close:()=>{if(serial===tick)origin.onended?.({type:'ended'});}});const tick=++serial;
  };
  return origin;
 };
 Object.defineProperty(performance,'now',{value:()=>now});
 window.requestAnimationFrame=f=>{pending.set(++serial,f);return serial};
 window.cancelAnimationFrame=i=>pending.delete(i);
 window.__teaserRAF=n=>{
  for(let i=0;i<n;i++){
   now+=1000/60+1e-6;
   const due=ending.filter(t=>t.at<=now/1000);ending=ending.filter(t=>t.at>now/1000);
   for(const t of due)t.close();
   const callbacks=pending;pending=new Map();for(const f of callbacks.values())f(now);
  }
 };
 const retainAudio=(method)=>{
  const node=mix[method]();
  // Changing the live mix would throw away already scheduled notes in an OfflineAudioContext.
  node.disconnect=()=>{};return node;
 };
 window.AudioContext=function(){
  return {get currentTime(){return now/1000},get state(){return 'running'},sampleRate:mix.sampleRate,destination:mix.destination,
   createBiquadFilter:()=>retainAudio('createBiquadFilter'),createGain:()=>retainAudio('createGain'),
   createBufferSource:()=>schedule(retainAudio('createBufferSource')),createOscillator:()=>schedule(retainAudio('createOscillator')),
   createBuffer:mix.createBuffer.bind(mix),resume:async()=>{},close:async()=>{}};
 };
 window.__teaserSound=async()=>{
  const capture=await mix.startRendering(),channel=capture.getChannelData(0),n=Math.min(channel.length,Math.ceil((now/1000+1.2)*mix.sampleRate));
  const data=new Uint8Array(44+n*2),v=new DataView(data.buffer);
  function ascii(at,s){for(let i=0;i<s.length;i++)data[at+i]=s.charCodeAt(i);}
  ascii(0,'RIFF');v.setUint32(4,data.byteLength-8,true);ascii(8,'WAVE');ascii(12,'fmt ');v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,mix.sampleRate,true);v.setUint32(28,mix.sampleRate*2,true);
  v.setUint16(32,2,true);v.setUint16(34,16,true);ascii(36,'data');v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,channel[i]))*32767),true);
  let bytes='';for(let i=0;i<data.length;i+=8192)bytes+=String.fromCharCode(...data.subarray(i,i+8192));
  return btoa(bytes);
 };
}

class Camera {
 constructor(p,cdp,take){this.p=p;this.cdp=cdp;this.take=take;this.tick=0;this.current=null;this.held=new Set();}
 async artwork(tag){
  if(!this.current||this.current.tag!==tag){
   const directory=String(clips.length+1).padStart(2,'0')+'-'+tag;
   const c={tag,directory,first:this.tick/60-1/rate,frames:0,take:this.take,rate};
   await mkdir(resolve(dest,directory),{recursive:true});clips.push(c);this.current=c;
   console.log('Capture',tag,Math.round(this.tick/60*10)/10+' s');
  }
  const c=this.current,cap=await this.cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true});
  await writeFile(resolve(dest,c.directory,String(c.frames++).padStart(5,'0')+'.png'),Buffer.from(cap.data,'base64'));
 }
 async step(n,tag){
  if(!tag||skip||tag!==this.current?.tag){
   if(!tag||skip)this.current=null;
  }
  if(!tag||skip){this.tick+=n;await this.p.evaluate(n=>window.__teaserRAF(n),n);return}
  for(let i=0;i<n;){
   const a=Math.min(n-i,2-this.tick%2);i+=a;this.tick+=a;
   await this.p.evaluate(n=>window.__teaserRAF(n),a);
   if(this.tick%2===0)await this.artwork(tag);
  }
 }
 async press(code,n=2,tag){await this.p.keyboard.press(code);await this.step(n,tag);}
 async input(bits){
  for(const k of Object.keys(keys))if(this.held.has(k)&&!bits[k]){await this.p.keyboard.up(keys[k]);this.held.delete(k)}
  for(const k of Object.keys(keys))if(!this.held.has(k)&&bits[k]){await this.p.keyboard.down(keys[k]);this.held.add(k)}
 }
 async sample(){return get(this.p);}
 async until(test,options={}){
  const {max=340,stride=3,tag}=options;
  for(let j=0;j<max;j+=stride){
   const s=await this.sample();if(test(s))return s;await this.step(stride,tag);
  }
  const s=await this.sample();throw Error('Expected stage not reached: '+JSON.stringify({chapter:s?.chapter,age:s?.age,x:s?.x,room:s?.combat?.room,p:s?.combat?.player,guards:s?.combat?.guards?.map(g=>g.mode)}));
 }
 async audio(){
  if(skip)return;
  const base64=await this.p.evaluate(()=>window.__teaserSound());
  await writeFile(resolve(dest,this.take+'.wav'),Buffer.from(base64,'base64'));
 }
}
async function make(take,savedBytes){
 const ctx=await browser.newContext({viewport:{width:1152,height:648},deviceScaleFactor:1,offline:true,reducedMotion:'no-preference'});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(installCaptureClock);
 if(savedBytes)await p.addInitScript(([key,raw])=>localStorage.setItem(key,raw),[checkpoint,savedBytes]);
 const u=new URL(location);if(savedBytes)u.searchParams.delete('fresh');
 await p.goto(u.href,{waitUntil:'load'});const cdp=await ctx.newCDPSession(p);
 const cam=new Camera(p,cdp,take);assert.ok(await cam.sample(),errors.join('; '));
 return {ctx,p,cam,errors};
}
const open=(v,name)=>assert.equal(v.chapter,name,JSON.stringify([v?.chapter,v?.age,v?.combat?.room]));
function choose(c){
 const p=c.player,g=c.guards[0],i={},dir=d=>d>0?{right:true}:{left:true};
 if(c.room<3){
  i.right=true;
  if(c.room===0){if(p.x>180&&p.x<275)i.crouch=true;const d=(g.x-p.x)*p.facing;if(d>18&&d<25&&g.mode!=='down')i.attack=true;}
  if(c.room===1&&p.x>207&&p.x<215)i.dash=true;
  if(c.room===2){
   if(p.grounded&&[[61,90],[132,153],[255,280],[430,456]].some(([a,b])=>p.x>=a&&p.x<=b))i.jump=true;
   if(!c.trial.evidence&&Math.abs(p.x-557)<15&&Math.abs(p.y-118)<14)i.interact=true;
  }
  if(combatInteraction(c)==='exit')i.interact=true;
 }else if(g.mode==='down'){
  i.right=true;if(combatInteraction(c)==='exit')i.interact=true; // never collect or reveal the family memento
 }else{
  const d=(p.x-g.x)*g.facing;
  if(g.mode==='windup'||(g.mode==='recovery'&&!g.plateSpent)){
   if(d> -16){Object.assign(i,dir(-g.facing));if(d>=-3&&d<=34&&!p.dashCooldown)i.dash=true;}
   else if(d< -21||p.facing!==g.facing)Object.assign(i,dir(g.facing));
   else if(g.mode==='recovery')i.attack=true;
   if(c.charge>3&&d>-15&&g.timer<18&&g.mode==='windup')i.chrono=true;
  }else if(g.mode==='recovery'&&g.plateSpent){
   if(d< -23)Object.assign(i,dir(g.facing));else if(d>-14)Object.assign(i,dir(-g.facing));
  }else if(Math.abs(p.x-g.x)>48)Object.assign(i,dir(Math.sign(g.x-p.x)));
 }
 return i;
}
const same=(a,b)=>Object.keys(keys).every(k=>!!a[k]===!!b[k]);

async function shootStory(){
 const k=await make('a1-live'),m=k.cam,p=k.p;
 let earned=null,wardenStart=null,logSeen=false;
 try{
  const faces=edit==='faces';
  await m.step(faces?34:98,faces?undefined:'prologue');
  await m.press('Enter',2,'wide');
  for(const [tag,expect,length] of [['wide','wide_room',faces?242:130],['tape','closeup_tape',90],['hands','closeup_hands',91],['eye','closeup_eye',faces?96:74],['signature','insert_evidence',70]]){
   const s=await m.sample();open(s,'intro');assert.equal(s.shot,expect);
   const keep=!faces||tag==='wide'||tag==='eye';
   await m.step(keep?length:2,keep?tag:undefined);await m.press('Enter');
  }
  open(await m.sample(),'interrupt');await m.step(faces?5:54,faces?undefined:'question');await m.press('Digit1',2,faces?undefined:'slam');
  await m.step(faces?2:85,faces?undefined:'slam');
  for(let i=0;i<10&&(await m.sample()).chapter==='intro';i++)await m.press('Enter');
  open(await m.sample(),'implant');await m.press('Digit1');open(await m.sample(),'street');

  // Actual movement through the street, sampling just the two best passages.
  await m.input({right:true});
  await m.until(s=>s.x>=261,{stride:6,tag:'street-start'});
  await m.until(s=>s.x>=470,{stride:10});
  await m.until(s=>s.x>=671,{stride:6,tag:'street-kiosk'});await m.input({});
  await m.press('KeyE',2,'ada');open(await m.sample(),'talk');
  await m.step(81,'ada');await m.press('Enter',2,'ada');await m.step(65,'ada');
  for(let i=0;i<8&&!await p.locator('#a1-choice-promise').count();i++)await m.press('Enter');
  await m.press('Digit2'); // no family reference in the trailer
  for(let i=0;i<8&&(await m.sample()).chapter==='talk';i++)await m.press('Enter');
  open(await m.sample(),'street');await m.input({right:true});
  await m.until(s=>s.x>=1006,{stride:12});await m.input({});await m.press('KeyE');
  open(await m.sample(),'door');await m.step(14);await m.step(156,'door');await m.until(s=>s.chapter==='heat',{max:60});
  const panels=new Set(),visited=new Set();let lastRoom=-1;
  for(let j=0;j<1600;j++){
   const s=await m.sample(),c=s.combat;
   if(s.chapter==='escape')break;
   if(s.chapter==='talk'){
    await m.input({});assert.equal(c.room,2,'trailer only films the investigation clue, not a family ending');logSeen=true;
    await m.step(38,'log');
    await m.press('Enter',2,'log');
    await m.step(82,'log');
    for(let i=0;i<10&&(await m.sample()).chapter==='talk';i++)await m.press('Enter');
    continue;
   }
   open(s,'heat');const {room,player:g}=c;visited.add(room);
   if(room!==lastRoom){await m.input({});lastRoom=room;}
   if(room===1&&earned===null){
    earned=await p.evaluate(key=>localStorage.getItem(key),checkpoint);assert.ok(earned,'export real entrance, not a fabricated checkpoint');
   }
   if(c.panel&&!panels.has(room)){
    await m.input({right:true});await m.until(s=>combatInteraction(s.combat)==='hack',{max:195,stride:3});
    await m.input({});await m.step(15,room===1?'hack':undefined);
    await m.input({interact:true});await m.until(s=>s.combat.panel.disabled,{max:80,stride:3,tag:room===1?'hack':undefined});
    await m.input({});await m.step(29,room===1?'hack':undefined);panels.add(room);
    if(room===2){await m.input({left:true});await m.until(s=>s.combat.player.x<44,{max:198,stride:4});await m.input({});await m.step(2);}
    continue;
   }
   const tag=room===0&&g.x>167&&g.x<279?'airlock':
     room===1&&g.x>236&&g.x<436?'watch':
     room===2&&g.x>389&&g.x<568?(logSeen?'switchboard-tail':'switchboard'):
     room===3&&wardenStart!==null&&m.tick-wardenStart<363?'warden':
     room===3&&c.guards[0].mode==='windup'&&wardenStart===null?'warden':undefined;
   if(tag==='warden'&&wardenStart===null)wardenStart=m.tick;
   const i=choose(c);await m.input(i);
   let frames=1;
   for(;frames<18;frames++){
    const e=stepCombat(c,i);
    if(e.some(q=>['evidence','exit','slip'].includes(q.type))||!same(i,choose(c)))break;
   }
   await m.step(frames,tag);
  }
  await m.input({});const escaped=await m.sample();open(escaped,'escape');assert.deepEqual([...visited],[0,1,2,3]);assert.deepEqual([...panels],[1,2]);
  assert.ok(escaped.stat.hasLog&&!escaped.stat.hasCharm&&escaped.stat.kills===0);
  await m.step(22);await m.step(233,'escape');
  const end=await m.sample();assert.ok(end.chapter==='escape'&&end.age>=180);
  await m.audio();assert.deepEqual(k.errors,[]);
 }finally{await k.ctx.close();}
 return earned;
}
async function shootDrone(earned){
 const k=await make('a1-drone',earned),m=k.cam;
 try{
  const start=await m.sample();open(start,'heat');assert.equal(start.combat.room,1);assert.equal(start.combat.player.x,29);
  // True crouch route is already filmed; here choose the high catwalk and approach the active drone.
  const right={right:true},jump={right:true,jump:true};
  const inputs=[[right,27],[jump,1],[right,35],[jump,1],[right,35],[jump,1],[right,66],[{right:true,attack:true},1]];
  for(const [i,[bits,n]] of inputs.entries()){await m.input(bits);await m.step(n,i>=5?'drone':undefined);}
  await m.input({});
  await m.until(s=>s.combat.drones[0].alert==='disabled',{max:35,stride:1,tag:'drone'});
  const s=await m.sample();assert.equal(s.combat.drones[0].disabled,'emp');assert.equal(s.combat.panel.disabled,false);
  await m.step(65,'drone');assert.ok((await m.sample()).combat.drones[0].crashed);
  await m.audio();assert.deepEqual(k.errors,[]);
 }finally{await k.ctx.close();}
}
try{
 await shootDrone(await shootStory());
 assert.ok(skip||clips.reduce((n,c)=>n+c.frames,0)>(edit==='faces'?960:1050),JSON.stringify(clips));
 await writeFile(resolve(dest,'capture.json'),JSON.stringify({source:src,sourceHash,rate,edit,clips},null,2));
 console.log('Complete actual build capture',sourceHash,clips.reduce((n,c)=>n+c.frames,0),'frames');
}finally{await browser.close();}
