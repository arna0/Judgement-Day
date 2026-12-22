/** Genuine offline gameplay capture of Cassette I: Filter.
 * JD_HTML=<standalone.html> JD_OUTPUT=<dir> CHROMIUM=<binary> node --experimental-strip-types scripts/capture-act-one-teaser.mjs
 * Set JD_QUICK=1 to prove both routes without recording PNG/WAV. No seed, teleport,
 * save injection, debug-action calls, or recording of the case verdict/family reveal.
 */
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
import {combatInteraction,combatCameraX} from '../src/act-one-combat.ts';
import {installCaptureClock} from './fixed-capture-clock.mjs';
const source=resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html'),output=resolve(process.env.JD_OUTPUT||'evidence/filter-teaser');
const u=pathToFileURL(source);u.search='?test=expanded&fresh';
const sourceHash=createHash('sha256').update(await readFile(source)).digest('hex'),quick=process.env.JD_QUICK==='1';
const keys={left:'KeyA',right:'KeyD',jump:'Space',crouch:'KeyS',attack:'KeyJ',interact:'KeyE',dash:'KeyQ',chrono:'ShiftLeft'};
const clips=[],proof=[];let tail=null;await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined),args:['--no-sandbox','--disable-gpu','--no-zygote','--autoplay-policy=no-user-gesture-required']});
const sleepFrames=(p,n)=>p.evaluate(n=>window.__teaserRAF(n),n);
class Take{
 constructor(p,cdp,id){this.p=p;this.cdp=cdp;this.id=id;this.t=0;this.held=new Set();this.rec=null;this.labels=[]}
 sample(){return this.p.evaluate(()=>window.judgementCassette)}
 arm(tag,n){this.labels.push(tag);this.rec={tag,end:this.t+n,clip:null};console.log('Shot',this.id,tag,this.t)}
 cut(){this.rec=null}
 async step(n=1){
  for(let left=n;left>0;){
   const r=this.rec;let k=r?Math.min(left,r.end-this.t,2-this.t%2):left;
   if(k<=0){this.cut();continue}
   left-=k;this.t+=k;await sleepFrames(this.p,k);
   if(r&&this.t%2===0&&!quick){
    if(!r.clip){
     const name=String(clips.length+1).padStart(2,'0')+'-'+r.tag;
     r.clip={tag:r.tag,directory:name,take:this.id,first:this.t/60-1/30,frames:0};clips.push(r.clip);await mkdir(resolve(output,name),{recursive:true});
    }
    const cap=await this.cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true});
    await writeFile(resolve(output,r.clip.directory,String(r.clip.frames++).padStart(5,'0')+'.png'),Buffer.from(cap.data,'base64'));
   }if(r&&this.t>=r.end)this.cut();
  }
 }
 async ctrl(bits={}){for(const k in keys)if(this.held.has(k)&&!bits[k]){await this.p.keyboard.up(keys[k]);this.held.delete(k)}
  for(const k in keys)if(!this.held.has(k)&&bits[k]){await this.p.keyboard.down(keys[k]);this.held.add(k)}}
 async key(k,n=1){await this.p.keyboard.down(k);await this.step(1);await this.p.keyboard.up(k);if(n>1)await this.step(n-1)}
 async wait(fn,tag,max=700,stride=2){for(let i=0;i<=max;i+=stride){const s=await this.sample();if(fn(s))return s;if(i<max)await this.step(Math.min(stride,max-i))}
  const s=await this.sample();throw Error(tag+' '+JSON.stringify({chapter:s.chapter,shot:s.shot,age:s.age,x:s.combat?.player.x??s.x,y:s.combat?.player.y,room:s.combat?.room,r:s.combat?.status,events:s.events?.slice(-5)}))}
 async seekChoice(selector){for(let i=0;i<35;i++){if(await this.p.locator(selector).count())return;assert.equal((await this.sample()).chapter,'talk');await this.key('Enter',2)}throw Error('Ada choices never appeared')}
 async msg(fn,tag){for(let i=0;i<=45;i++){const s=await this.sample(),line=await this.p.locator('#a1-line').textContent();if(fn(s,line??''))return s;
  if(!['intro','talk','review'].includes(s.chapter)||await this.p.locator('#a1-choices button').count())throw Error('Unexpected choice/scene before '+tag+': '+[s.chapter,line]);
  await this.key('Enter',2);}throw Error('No dialogue '+tag)}
 async walk(fn,tag,stride=3){await this.ctrl({right:true});const x=await this.wait(fn,tag,900,stride);await this.ctrl();return x}
 async aim(x,y){const s=await this.sample(),c=s.combat,b=await this.p.locator('#a1-screen').boundingBox();
  await this.p.mouse.move(b.x+(x-combatCameraX(c))*b.width/384,b.y+y*b.height/216)}
 async click(){await this.p.mouse.down();await this.step(1);await this.p.mouse.up()}
 async audio(){if(quick)return;const data=await this.p.evaluate(()=>window.__teaserSound());await writeFile(resolve(output,this.id+'.wav'),Buffer.from(data,'base64'))}
}
async function intro(m,film,chip){
 // A harmless physical key opens the authored audio graph without skipping any title.
 await m.p.keyboard.down('ControlLeft');await m.p.keyboard.up('ControlLeft');
 if(film){m.arm('archive',175);await m.step(175)}else await m.step(2);
 await m.key('Enter',2);await m.msg(s=>s.chapter==='intro'&&s.shot==='closeup_tape','first REC');
 if(film){m.arm('tape',104);await m.step(104);await m.msg(s=>s.shot==='wide_room','two shot');m.arm('wide',116);await m.step(116);
  await m.msg(s=>s.shot==='closeup_eye','Marat eye');m.arm('eye',154);await m.step(154)}
 await m.msg(s=>s.chapter==='interrupt','opening objection');await m.key('Digit2',2);
 await m.msg(s=>s.chapter==='implant','medical form');
 if(film){m.arm('medical',60);await m.step(60)}
 await m.key(chip==='quiet'?'Digit1':'Digit2',2);await m.wait(s=>s.chapter==='street','street',250,2);
 if(film){await m.walk(s=>s.x>=80,'start lamp');m.arm('street',130);await m.walk(s=>s.x>=380,'rain wide');await m.walk(s=>s.x>=525,'kiosk passage');m.arm('kiosk',84)}
 await m.walk(s=>s.x>=669,'Ada kiosk');m.cut();await m.key('KeyE',2);await m.wait(s=>s.chapter==='talk','Ada talk',40,1);
 if(film){m.arm('ada-in',78);await m.step(78);await m.msg((s,text)=>text.includes('Мне нужен фильтр'),'explicit objective');m.arm('ada-need',133);await m.step(133)}
 await m.seekChoice('#a1-choice-promise');await m.key('Digit2',2);await m.msg(s=>s.chapter==='street','get keycard');
 await m.walk(s=>s.x>=1006,'service door');await m.key('KeyE',2);assert.equal((await m.sample()).chapter,'door');
 if(film){await m.step(18);m.arm('threshold',148);await m.step(148)}
 await m.wait(s=>s.chapter==='heat','armory entrance',250,2);assert.equal((await m.sample()).combat.room,0);
}
async function floor0(m,film){
 await m.walk(s=>s.combat.player.x>=130,'room 0 cover');
 await m.ctrl({right:true,crouch:true});await m.wait(s=>s.combat.player.x>=168&&s.combat.stealthPass,'quiet entrance',160,2);
 if(film)m.arm('airlock',106);
 await m.ctrl({right:true});await m.wait(s=>s.combat.player.x>=191,'room 0 partition',75,1);
 await m.aim(219,166);await m.click();
 await m.wait(s=>s.combat.env.doors.some(d=>d.state!=='closed'),'first door airborne',22,1);
 await m.wait(s=>combatInteraction(s.combat)==='exit','legal airlock exit',480,2);await m.ctrl();await m.key('KeyE',2);
 assert.equal((await m.sample()).combat.room,1);
}
async function floor1(m,film){
 // Take the lower route with the ceiling drone still live and its scan visible.
 await m.walk(s=>s.combat.player.x>=194,'approach scanner',2);
 if(film)m.arm('watch',109);
 await m.ctrl({right:true,chrono:true});await m.wait(s=>s.combat.player.x>=210,'camera',80,1);await m.key('KeyQ',2);
 await m.wait(s=>s.combat.player.x>=348,'past sight line',140,2);await m.ctrl({right:true});
 await m.wait(s=>combatInteraction(s.combat)==='exit','watch exit',550,2);await m.ctrl();await m.key('KeyE',2);
 assert.equal((await m.sample()).combat.room,2);
}
async function cutPanel(m){
 await m.walk(s=>combatInteraction(s.combat)==='hack','control cabinet',2);await m.ctrl({interact:true});
 await m.wait(s=>s.combat.panel.disabled,'disable surveillance',80,1);await m.ctrl();await m.step(1);
}
async function upper(m){
 await cutPanel(m);await m.ctrl({left:true});await m.wait(s=>s.combat.player.x<43,'jump approach',160,2);await m.ctrl();await m.step(2);
 let filmed=false;
 for(let i=0;i<950;i++){
  const s=await m.sample(),c=s.combat,p=c.player;if(c.room===3){await m.ctrl();assert(filmed);return}
  assert.equal(s.chapter,'heat','upper-route footage is from a surviving player, not a reset');
  if(p.x>290&&p.y<150&&!filmed){m.arm('catwalk',114);filmed=true}
  const action=combatInteraction(c),jump=p.grounded&&[[61,90],[132,153],[255,280],[430,456]].some(([a,b])=>p.x>=a&&p.x<=b);
  await m.ctrl({right:true,jump,interact:(action==='descend'||action==='exit')&&!(c.held&8)});await m.step(1);
 }throw Error('upper route did not reach boiler');
}
function bossInput(c){
 const p=c.player,g=c.guards.find(g=>g.kind==='warden'),dir=d=>d>0?{right:true}:{left:true};if(!g)throw Error('Missing boiler warden');
 const i={};if(g.mode==='down'){const a=combatInteraction(c);i.right=true;i.interact=(a==='filter'||a==='exit')&&!(c.held&8);return i}
 const d=(p.x-g.x)*g.facing;
 if(g.mode==='windup'||g.mode==='recovery'&&!g.plateSpent){
  if(d>-16){Object.assign(i,dir(-g.facing));if(d>=-3&&d<=34&&!p.dashCooldown)i.dash=true}
  else if(d< -21||p.facing!==g.facing)Object.assign(i,dir(g.facing));else if(g.mode==='recovery')i.attack=true;
  if(c.charge>3&&d>-15&&g.timer<18&&g.mode==='windup')i.chrono=true;
 }else if(g.mode==='recovery'&&g.plateSpent){if(d< -23)Object.assign(i,dir(g.facing));else if(d>-14)Object.assign(i,dir(-g.facing))}
 else if(Math.abs(p.x-g.x)>48)Object.assign(i,dir(Math.sign(g.x-p.x)));
 return i;
}
async function boiler(m){
 let filmed=false;
 for(let i=0;i<1950;i++){
  const s=await m.sample(),c=s.combat;if(s.chapter==='escape'){m.cut();await m.ctrl();assert(filmed);assert(c.filterSeen&&!s.stat.hasCharm&&s.stat.kills===0);break}
  if(s.chapter==='talk'){m.cut();await m.ctrl();await m.msg(s=>s.chapter==='heat','crate line, never recorded');continue}
  assert.equal(s.chapter,'heat','never use a failed, rewound or simulated victory');const g=c.guards.find(g=>g.kind==='warden');
  if(!filmed&&g.mode==='windup'){m.arm('warden',174);filmed=true}
  await m.ctrl(bossInput(c));await m.step(1);
 }
 assert.equal((await m.sample()).chapter,'escape');
 await m.wait(s=>s.age>=139,'rain before blast',200,2);m.arm('blast',152);await m.step(152);
 await m.wait(s=>s.age>=535,'tape runout',340,4);m.arm('runout',58);await m.step(58);
}
async function alternate(m){
 await cutPanel(m);await m.walk(s=>combatInteraction(s.combat)==='pickup','found bottle',2);await m.key('KeyE',2);
 await m.walk(s=>s.combat.player.x>=188,'door line',1);await m.aim(211,168);await m.click();
 await m.wait(s=>s.events.some(e=>e.type==='door-impact'&&e.id==='relay-01'),'door knocks guard down',35,1);
 await m.walk(s=>s.combat.player.x>=217,'parry position',1);await m.wait(s=>s.combat.guards.find(g=>g.id==='relay-02')?.mode==='windup','visible laser',190,1);
 await m.p.mouse.down({button:'right'});await m.step(1);const shell=await m.wait(s=>s.combat.projectiles.some(q=>q.owner==='relay-02'&&q.x-s.combat.player.x<70),'incoming round',250,1);
 assert(shell.combat.chronoActive);m.arm('return',123);
 const near=await m.wait(s=>s.combat.projectiles.some(q=>q.owner==='relay-02'&&!q.reflected&&Math.hypot(q.x-s.combat.player.x,q.y-(s.combat.player.y-16))<27),'deflection reach',150,1);
 const g=near.combat.guards.find(g=>g.id==='relay-02');await m.aim(g.x,g.y-17);await m.click();await m.wait(s=>s.events.some(e=>e.type==='parry'),'deflection',25,1);
 await m.ctrl({right:true});await m.wait(s=>s.events.some(e=>e.type==='hit'&&e.id==='relay-02'&&e.via==='reflect'),'shooter actually hit by the returned bullet',90,1);
 await m.wait(s=>s.combat.guards.find(g=>g.id==='relay-shield').x-s.combat.player.x<57,'shield rear',100,1);await m.key('KeyQ',2);
 await m.wait(s=>s.combat.player.x>s.combat.guards.find(g=>g.id==='relay-shield').x+6,'get behind the shield',18,1);await m.p.mouse.up({button:'right'});await m.ctrl();
 if(m.rec)await m.step(m.rec.end-m.t);proof.push({take:m.id,returnedShot:'relay-02',shield:'passed'});
}
async function play(id,chip,story){
 const cx=await browser.newContext({viewport:{width:1152,height:648},deviceScaleFactor:1,offline:true,reducedMotion:'no-preference'});
 try{const p=await cx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(installCaptureClock);await p.goto(u.href,{waitUntil:'load'});const m=new Take(p,await cx.newCDPSession(p),id);
  await intro(m,story,chip);await floor0(m,story);await floor1(m,story);
  if(story){await upper(m);await boiler(m);const s=await m.sample();proof.push({take:id,rooms:[0,1,2,3],chip,filterSeen:s.combat.filterSeen,noFamily:!s.stat.hasCharm});tail={take:id,at:(m.t-14)/60};}
  else await alternate(m);
  await m.audio();assert.deepEqual(errors,[]);
 }finally{await cx.close()}
}
try{
 await play('filter-quiet','quiet',true);await play('filter-force','force',false);
 await writeFile(resolve(output,'capture.json'),JSON.stringify({source,sourceHash,quick,edit:'filter',caseId:'filter-04-16',rate:30,clips,proof,tail},null,2));
 console.log('Filter capture verified',sourceHash,clips.reduce((n,c)=>n+c.frames,0),JSON.stringify(proof));
}finally{await browser.close()}
