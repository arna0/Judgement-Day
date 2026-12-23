// Fresh standalone, physical keyboard/mouse, real 60 Hz simulation and its own
// Web Audio. The evidence clock only supplies rAF, it cannot move any actor.
// JD_QUICK=1 checks the choreography with no captures. Otherwise pass the exact
// release HTML followed by an output directory; FFmpeg is used only for encoding.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {combatInteraction,COMBAT_ROOMS} from '../src/act-one-combat.ts';
import {installCaptureClock} from '../scripts/fixed-capture-clock.mjs';

const file=resolve(process.argv[2]||'dist/Judgement-Day-Cassette-I.html');
const out=resolve(process.argv[3]||'evidence/quality-gameplay');
const quick=process.env.JD_QUICK==='1',sha=createHash('sha256').update(await readFile(file)).digest('hex');
await mkdir(out,{recursive:true});const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-gpu','--no-zygote','--autoplay-policy=no-user-gesture-required']});
const ctx=await browser.newContext({viewport:{width:1152,height:648},deviceScaleFactor:1,offline:true,reducedMotion:'no-preference'});
const page=await ctx.newPage(),cdp=await ctx.newCDPSession(page),err=[],segments=[],events=[],carry=[];
const url=pathToFileURL(file);url.search='?test=expanded&fresh';page.on('pageerror',e=>err.push(e.message));
const proc=quick?null:spawn('ffmpeg',['-v','warning','-y','-framerate','30','-f','image2pipe','-c:v','png','-i','pipe:0','-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-crf','18','-threads','2',join(out,'live.mp4')],{stdio:['pipe','ignore','inherit']});
const encoded=proc?once(proc,'exit'):null;let t=0,rec=false,nframes=0;
const gets=()=>page.evaluate(()=>window.judgementCassette);
const edget=()=>{if(t%2)throw Error('cut off grid '+t);};
function record(on){if(on===rec)return;edget();rec=on;if(on)segments.push({start:t/60,frames:0});}
async function frame(n){
 for(let i=0;i<n;){const d=rec?Math.min(n-i, t%2?1:2):n-i;await page.evaluate(n=>window.__teaserRAF(n),d);t+=d;i+=d;
  if(rec&&t%2===0){++nframes;segments.at(-1).frames++;
   if(!quick){const image=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true});
    if(!proc.stdin.write(Buffer.from(image.data,'base64')))await once(proc.stdin,'drain');}
  }
 }
}
const key=async(k,after=1)=>{await page.keyboard.down(k);await frame(1);await page.keyboard.up(k);await frame(after);};
const bindings={left:'KeyA',right:'KeyD',jump:'Space',crouch:'KeyS',dash:'KeyQ',attack:'KeyJ',interact:'KeyE',chrono:'ShiftLeft'};
const held=new Set();let mouse=false;
async function input(v,s){
 for(const [b,k] of Object.entries(bindings))if(!v[b]&&held.delete(b))await page.keyboard.up(k);
 for(const [b,k] of Object.entries(bindings))if(v[b]&&!held.has(b)){await page.keyboard.down(k);held.add(b);}
 if(mouse&&!v.fire){await page.mouse.up();mouse=false;}
 if(v.fire&&!mouse){const rect=await page.locator('#a1-screen').boundingBox(),w=s.view;
  await page.mouse.move(rect.x+((v.fire.x-w.camera)*w.width/384+w.left)*rect.width/384,rect.y+(v.fire.y*w.height/216+w.top)*rect.height/216);
  await page.mouse.down();mouse=true;}
}
async function talkStreet(){for(let i=0;i<300;i++){const s=await gets();if(s.chapter==='street')return;
 if(s.chapter==='interrupt')await key('Digit2');else if(s.chapter==='implant')await key('Digit2');
 else if(await page.locator('#a1-choice-promise').count())await key('Digit2');else await key('Enter');
 }throw Error('street not reached');}
async function walkStreet(x){await page.keyboard.down('KeyD');for(let i=0;i<400&&(await gets()).x<x;i++)await frame(4);await page.keyboard.up('KeyD');}
const done=(s)=>s.chapter==='escape'||s.combat.room===2;
try{
 await page.addInitScript(installCaptureClock);await page.goto(url.href,{waitUntil:'load'});await frame(2);
 await talkStreet();await walkStreet(670);await key('KeyE');await talkStreet();await walkStreet(1007);await key('KeyE');
 for(let i=0;i<65&&(await gets()).chapter!=='heat';i++)await frame(4);
 let s=await gets();assert.equal(s.combat.room,0);assert.equal(s.chip,'force');assert.equal(s.combat.extendedRoute,true);if(t%2)await frame(1);
 record(true);const marks=new Set();let previous=-1,storySeen=0,watchShots=0,infoAt=0,room0Taken=0;
 for(let n=0;n<3200;n++){
  s=await gets();const c=s.combat,p=c.player,interaction=combatInteraction(c),r=c.room;
  for(const e of s.events??[]){const id=[e.at,e.type,e.id].join('/');if(marks.has(id))continue;marks.add(id);
   if(['hit','weapon-shot','weapon-pickup','attack','block','route-node','alert','tell','exit'].includes(e.type))events.push(e);
  }
  if(previous!==r){await input({},s);carry.push({room:r,gun:p.weapon?{...p.weapon}:null,t:t/60});console.log('enter',r,JSON.stringify(p.weapon),t);previous=r;}
  if(done(s))break;
  if(s.chapter==='talk'){
   await input({},s);if(!infoAt)infoAt=t;
   // Keep two seconds of each new physical terminal's actual contents; other
   // pages are advanced off-cut rather than presented as rapidly flashing text.
   if(t-infoAt<120){await frame(2);continue}
   if(rec){if(t%2)await frame(1);record(false);}
   await key('Enter');storySeen++;continue;
  }
  if(s.chapter==='rewind'||c.status==='slip')throw Error('Did not record a surviving route '+JSON.stringify([r,p.x,c.lastSlip,events.slice(-5)]));
  assert.equal(s.chapter,'heat');if(!rec){if(t%2)await frame(1);record(true);}infoAt=0;
  let v={};const dx=(target,dead=2)=>{if(Math.abs(target-p.x)>dead)v[target>p.x?'right':'left']=true;};
  const E=()=>{if(!(c.held&8))v.interact=true};
  const fire=(g)=>{if(!mouse&&!p.weapon.cooldown&&p.weapon.ammo)v.fire={x:g.x,y:g.y-(g.stunTicks?7:17)}};
  if(r===0){
   const g=c.guards[0];if(g.mode==='down'){
    if(!p.weapon){const w=c.weapons[0];if(w)dx(w.x,7);if(interaction==='weapon')E();}
    else if(room0Taken++<24){/* actual recovery and pickup settle */}else{v.right=true;if(interaction==='exit')E();}
   }else if(p.x<228){v.right=true;if(interaction==='open-door')E();}
   else if(g.mode==='alert'||g.mode==='windup'||g.guardBroken){
    if(Math.abs(g.x-p.x)>31)dx(g.x);
    if(Math.abs(g.x-p.x)<38&&!p.attackBuffer&&!(c.held&4)&&(p.attackPhase==='idle'||p.attackPhase==='recovery'))v.attack=true;
   }else if(c.worldTime>175&&p.x<g.x-12)v.right=true;
  }else if(r===1){
   v.right=true;
   if(interaction==='hack'&&!c.panel.disabled){v={interact:true};}
   if(interaction==='open-door'||interaction==='exit')E();
   const g=c.guards[0];if(g.mode!=='down'&&p.x>282&&p.x<330&&watchShots<3){v.right=false;
    if(!p.weapon)throw Error('lost carried pistol');fire(g);if(v.fire)watchShots++;
   }
  }else if(r===4){
   const rt=c.routeProgress||{};v.right=true;
   if(interaction==='route-node'){v={};E();}
   else if(rt.checked&&!rt.confirmed&&p.x>798){v={left:true};}
   if(interaction==='exit'||interaction==='open-door')E();
   const g=c.guards.filter(g=>g.mode!=='down'&&g.kind==='guard'&&Math.abs(g.y-p.y)<30&&g.x>p.x-4&&g.x-p.x<75).sort((a,b)=>a.x-b.x)[0];
   if(g&&p.weapon?.ammo)fire(g);
   if(g&&!p.weapon?.ammo&&Math.abs(g.x-p.x)<34&&!(c.held&4))v.attack=true;
  }else throw Error('unexpected room '+r);
  await input(v,s);await frame(1);
  if(n===3199)throw Error('deadline '+JSON.stringify([s.chapter,r,p.x,c.routeProgress,interaction]));
 }
 if(t%2)await frame(1);record(false);await input({},s);
 assert.ok(events.some(e=>e.type==='attack'&&e.combo===1),'two distinct real combo contacts');
 assert.ok(events.some(e=>e.type==='block'&&e.id==='lock-01'));
 assert.ok(events.some(e=>e.type==='weapon-pickup'&&e.weapon==='pistol'));
 assert.ok(events.some(e=>e.type==='hit'&&e.via==='fire'),'registered target after shooting');
 assert.ok(events.some(e=>e.type==='route-node'&&e.id==='gallery-check'));
 assert.ok(events.some(e=>e.type==='route-node'&&e.id==='gallery-lower'));
 assert.equal(carry.find(x=>x.room===1)?.gun?.ammo,7);assert.ok(carry.find(x=>x.room===4)?.gun?.ammo<7);
 assert.equal(s.combat.slips,0);assert.deepEqual(err,[]);
 const proof={file,sha256:sha,clock:'60 simulated ticks, footage 30 fps. No saved fixtures. Input: keyboard/mouse from fresh start.',carry,events,segments,nframes,seconds:nframes/30,storySeen,errors:err};
 await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2));console.log('PROOF',nframes/30,JSON.stringify(events.filter(e=>e.type==='hit').map(e=>[e.id,e.via])));
 if(!quick){
  proc.stdin.end();assert.equal((await encoded)[0],0);
  const audio=await page.evaluate(()=>window.__teaserSound());await writeFile(join(out,'original.wav'),Buffer.from(audio,'base64'));
 }
}finally{if(proc&&!proc.stdin.writableEnded)proc.stdin.end();await browser.close();}
