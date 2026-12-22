/** Run on standalone HTML via real keyboard & mouse, including the RMB + LMB chord.
 * Optional JD_RECORD=/path/movie.mp4 records both uninterrupted attempts at 30 fps,
 * with the game's own WebAudio graph (no soundtrack or synthetic video frames).
 * JD_ROOM_FIXTURE=1 is for isolated iteration only and is always printed if used.
 * Without it, reach Щитовая by playing the preceding story and rooms from a fresh save.
 */
import assert from 'node:assert/strict';
import {installFilterRoom} from './filter-room-fixture.mjs';
import {chromium} from 'playwright-core';
import {mkdtemp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createCombat,advanceCombatRoom,combatInteraction,COMBAT_ROOMS} from '../src/act-one-combat.ts';
import {installCaptureClock} from './fixed-capture-clock.mjs';

const file=resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html'),hash=createHash('sha256').update(await readFile(file)).digest('hex');
const url=new URL(pathToFileURL(file));url.search='?test=expanded&fresh';
const fixture=process.env.JD_ROOM_FIXTURE==='1',out=process.env.JD_OUTPUT?resolve(process.env.JD_OUTPUT):null,movie=process.env.JD_RECORD?resolve(process.env.JD_RECORD):null;
if(out)await mkdir(out,{recursive:true});
console.log('Offline HTML '+hash+'; room fixture: '+fixture);
const tmp=movie?await mkdtemp(join(tmpdir(),'jd-combat-film-')):null;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required']});
const labels={quiet:'ТИХИЙ ШАГ',force:'БЕРСЕРК-М2'};
const get=p=>p.evaluate(()=>window.judgementCassette);
const seen=(state,type,id)=>state.events.findLast(e=>e.type===type&&(!id||e.id===id));
class Run{
 constructor(p,cdp,chip){this.p=p;this.cdp=cdp;this.chip=chip;this.t=0;this.first=null;this.n=0;this.trace={};this.keys=new Set();this.mouse=new Set()}
 async key(key,down){if(this.keys.has(key)===down)return;if(down){this.keys.add(key);await this.p.keyboard.down(key)}else{this.keys.delete(key);await this.p.keyboard.up(key)}}
 async button(name,down){if(this.mouse.has(name)===down)return;if(down){this.mouse.add(name);await this.p.mouse.down({button:name})}else{this.mouse.delete(name);await this.p.mouse.up({button:name})}}
 async raf(n){
  if(this.first===null||!movie){this.t+=n;await this.p.evaluate(n=>window.__teaserRAF(n),n);return}
  for(let k=0;k<n;){
   const m=Math.min(2-(this.t-this.first)%2,n-k);k+=m;this.t+=m;await this.p.evaluate(n=>window.__teaserRAF(n),m);
   if((this.t-this.first)%2===0){const shot=await this.cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true});
    await writeFile(join(tmp,this.chip,String(this.n++).padStart(5,'0')+'.png'),Buffer.from(shot.data,'base64'));}
  }
 }
 async press(key){await this.key(key,true);await this.raf(1);await this.key(key,false);await this.raf(1)}
 async wait(cond,max=220,stride=2,tag=''){
  for(let i=0;i<=max;i+=stride){const s=await get(this.p);if(cond(s))return s;if(i<max)await this.raf(Math.min(max-i,stride))}
  const s=await get(this.p),c=s.combat;
  throw Error('Missing '+tag+': '+JSON.stringify({chapter:s.chapter,x:c?.player.x??s.x,y:c?.player.y,room:c?.room,status:c?.status,lastSlip:c?.lastSlip,guard:c?.guards.map(g=>[g.id,Math.round(g.x),g.mode,Math.round(g.timer),g.hp,g.stunTicks]),shots:c?.projectiles.map(b=>[b.id,b.owner,Math.round(b.x),Math.round(b.y),b.reflected]),events:s.events?.slice(-18)}));
 }
 async dialogue(target){for(let i=0;i<20;i++){const s=await get(this.p);if(s.chapter===target)return;s.chapter==='intro'||s.chapter==='talk'?await this.press('Enter'):await this.raf(2)}throw Error('Dialogue did not reach '+target)}
 async mark(tag,s){
  this.trace[tag]={at:this.t,room:s.combat.room,player:[Math.round(s.combat.player.x),Math.round(s.combat.player.y)],guard:s.combat.guards.find(g=>g.id==='relay-shield')?.x};
  if(out)await this.p.screenshot({path:join(out,this.chip+'-'+tag+'.png'),animations:'allow'});
 }
 async aim(x,y){
  const s=await get(this.p),v=s.view;
  const rect=await this.p.locator('#a1-screen').boundingBox();
  await this.p.mouse.move(rect.x+((x-v.camera)*v.width/384+v.left)*rect.width/384,rect.y+(y*v.height/216+v.top)*rect.height/216);
 }
 async walkUntil(f,tag){await this.key('KeyD',true);const s=await this.wait(f,700,2,tag);await this.key('KeyD',false);return s}
 async record(){if(!movie)return;if(!fixture)assert.equal((await get(this.p)).combat.room,2);await mkdir(join(tmp,this.chip));this.first=this.t}
 async encode(){
  if(!movie)return;
  const wav=join(tmp,this.chip+'.wav');await writeFile(wav,Buffer.from(await this.p.evaluate(()=>window.__teaserSound()),'base64'));
  const start=this.first/60,length=this.n/30;
  const rgb=labels[this.chip],when=this.chip==='quiet'?'0xc2f7ff':'0xffcf9d';
  const args=['-hide_banner','-loglevel','error','-y','-framerate','30','-i',join(tmp,this.chip,'%05d.png'),'-ss',String(start),'-i',wav,'-map','0:v:0','-map','1:a:0','-t',String(length),
   '-vf',`drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf:text='${rgb}':fontcolor=${when}:fontsize=17:box=1:boxcolor=0x07101b@0.85:boxborderw=6:x=(w-text_w)/2:y=22,format=yuv420p`,
   '-af','volume=5,alimiter=level_in=1:limit=0.9:level=0','-c:v','libx264','-crf','18','-threads','2','-preset','fast','-c:a','aac','-b:a','128k','-movflags','+faststart',join(tmp,this.chip+'.mp4')];
  execFileSync('ffmpeg',args,{stdio:'inherit'});this.first=null;return length;
 }
}
async function introAndFirstRooms(m){
 const p=m.p;await m.press('Enter');await m.dialogue('interrupt');await m.press('Digit2');await m.dialogue('implant');await m.press(m.chip==='quiet'?'Digit1':'Digit2');
 await m.walkUntil(s=>s.chapter==='street'&&s.x>=669,'Ada');await m.press('KeyE');
 for(let i=0;i<24&&!await p.locator('#a1-choice-promise').count();i++)await m.press('Enter');
 await m.press('Digit2');await m.dialogue('street');assert((await get(p)).ada);
 await m.walkUntil(s=>s.x>=1004,'service door');await m.press('KeyE');await m.wait(s=>s.chapter==='heat',210,6,'enter heat');
 const street=(await get(p));assert.equal(street.combat.room,0);
 await m.walkUntil(s=>s.combat.player.x>=129,'crate');await m.key('KeyS',true);await m.key('KeyD',true);
 await m.wait(s=>combatInteraction(s.combat)==='open-door',240,2,'first shutter on the floor');
 await m.press('KeyE');assert.equal((await get(p)).combat.env.doors[0].state,'open');
 await m.wait(s=>s.combat.player.x>=274&&s.combat.stealthPass,340,4,'first hidden approach');
 await m.key('KeyS',false);await m.wait(s=>combatInteraction(s.combat)==='exit',300,2,'first door');await m.key('KeyD',false);await m.press('KeyE');
 assert.equal((await get(p)).combat.room,1,'surveillance');
 await m.walkUntil(s=>combatInteraction(s.combat)==='hack','panel one');await m.key('KeyE',true);await m.wait(s=>s.combat.panel.disabled,80,2,'disable security');await m.key('KeyE',false);
 await m.key('KeyD',true);
 await m.wait(s=>s.combat.player.x>=395,400,4,'watch floor');
 // A lone marksman works the upper gantry; cross below his station.
 assert.deepEqual((await get(p)).combat.guards.map(g=>g.kind),['marksman']);
 await m.press('KeyQ');
 await m.wait(s=>combatInteraction(s.combat)==='exit',500,3,'watch exit');await m.key('KeyD',false);await m.press('KeyE');
 assert.equal((await get(p)).combat.room,2,'reached the authored relay');
}
async function chain(m){
 const p=m.p;
 const enter=await get(p);assert.equal(enter.combat.room,2);const before=enter.stat;
 // Take the patrol drones off-line with the in-world switch. The authored human
 // positions, alert timers, armor and ammunition are never edited by the driver.
 await m.record();await m.walkUntil(s=>combatInteraction(s.combat)==='hack','relay panel');
 await m.key('KeyE',true);await m.wait(s=>s.combat.panel.disabled,80,2,'disable relay security');await m.key('KeyE',false);await m.raf(10);
 await m.walkUntil(s=>combatInteraction(s.combat)==='pickup','bottle');
 await m.press('KeyE');assert((await get(p)).combat.env.held,'actual E picked up bottle');
 await m.walkUntil(s=>s.combat.player.x>=181,'align the 48px lunge with the relay door');
 await m.aim(211,168);await m.button('left',true);await m.raf(1);await m.button('left',false);
 const breach=await m.wait(s=>seen(s,'door-impact','relay-01'),40,1,'knock first guard with door');await m.mark('breach',breach);
 assert(breach.combat.env.doors[0].victims.includes('relay-01'));assert.equal(breach.stat.stuns,before.stuns,'temporary knockdown is not case-file KO');
 // Press and hold the actual right mouse button. LMB must coexist as another
 // native edge; relying only on pointerdown would silently lose this parry.
 const domino=await m.wait(s=>seen(s,'domino','relay-02'),65,1,'the knocked guard topples the shooter');await m.mark('domino',domino);
 const wall=await m.wait(s=>seen(s,'body-wall','relay-02'),35,1,'a body meets the crate face');await m.mark('wall',wall);
 // Let the temporary stun expire. Commit only a real parry into a locked,
 // genuinely launched pulse, never a close-range swipe disguised as a return.
 await m.wait(s=>{const g=s.combat.guards.find(g=>g.id==='relay-02');return g?.mode==='windup'&&g.timer<=6},180,1,'see the red sight before engaging Chrono');
 await m.button('right',true);await m.raf(1);let s=await get(p);assert(s.combat.chronoActive);await m.mark('chrono',s);
 // Let the patrol acquire a target naturally; keep moving while time is slowed,
 // then wait at a viable parry position. Real 60 Hz inputs, no actor teleports.
 const shell=await m.wait(s=>s.combat.projectiles.some(b=>!b.reflected&&b.owner==='relay-02'&&Math.hypot(b.x-s.combat.player.x,b.y-(s.combat.player.y-16))<27),220,1,'live marksman projectile');
 assert(shell.combat.chronoActive,'Chrono active before deflect');
 const g=shell.combat.guards.find(g=>g.id==='relay-02');
 await m.aim(g.x,g.y-17);await m.button('left',true);await m.raf(1);await m.button('left',false);
 s=await m.wait(s=>seen(s,'parry','relay-02')||seen(s,'parry'),32,1,'native LMB deflect under held RMB');await m.mark('parry',s);assert(s.combat.chronoActive);
 await m.key('KeyD',true);
 const result=await m.wait(s=>s.combat.guards.find(g=>g.id==='relay-02').mode==='down',95,1,'reflected impact on marksman');
 assert.equal(result.combat.guards.find(g=>g.id==='relay-02').defeat,m.chip==='quiet'?'ko':'kill');
 const returned=seen(result,'hit','relay-02');assert.equal(returned?.via,'reflect','the reflected bullet, not a direct strike, defeated this marksman');assert(returned&&returned.at>seen(result,'parry','relay-02').at,'return travels before it disables the shooter');
 await m.key('KeyD',true);
 s=await m.wait(s=>{const h=s.combat.guards.find(g=>g.id==='relay-shield');return h&&h.facing===-1&&h.x-s.combat.player.x<57},180,1,'approach shield');
 const h=s.combat.guards.find(g=>g.id==='relay-shield');assert((s.combat.player.x-h.x)*h.facing>0);
 await m.press('KeyQ');
 s=await m.wait(s=>{const h=s.combat.guards.find(g=>g.id==='relay-shield');return s.combat.player.dashTicks>0&&(s.combat.player.x-h.x)*h.facing<=-5},20,1,'slide behind shield');
 await m.mark('slide',s);await m.button('right',false);
 assert.equal(s.stat.retries,before.retries);assert.equal(s.chapter,'heat');
 // Use the bottle from the beginning on the rear of the same shield. Open the
 // steam valve, then remain in its real line-of-sight cover for the last beat.
 await m.wait(s=>s.combat.player.x>=362,35,1,'reach relief valve');await m.key('KeyD',false);
 const rear=(await get(p)).combat.guards.find(g=>g.id==='relay-shield');await m.aim(rear.x,rear.y-22);await m.press('KeyF');
 await m.wait(s=>seen(s,'prop-hit','relay-shield'),24,1,'rear bottle stagger');await m.aim(388,166);
 await m.button('left',true);await m.raf(1);await m.button('left',false);
 const fog=await m.wait(s=>seen(s,'steam','steam-2'),30,1,'steam relief cover');await m.mark('fog',fog);
 await m.raf(75);assert.equal((await get(p)).stat.retries,before.retries);
 
 const times=['breach','domino','wall','chrono','parry','slide'].map(k=>m.trace[k].at);assert(times.every((n,i)=>!i||n>times[i-1]));
 return {room:'Щитовая',chip:m.chip,trace:m.trace,outcome:result.combat.guards.find(g=>g.id==='relay-02').defeat,hitBy:returned.via,before,after:s.stat};
}
const manifest={source:hash,fixture,passes:[]};
try{
 for(const chip of (process.env.JD_ROUTES||'quiet,force').split(',')){
  const ctx=await browser.newContext({offline:true,reducedMotion:'no-preference',viewport:{width:1152,height:648},deviceScaleFactor:1});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(3500);
  await p.addInitScript(installCaptureClock);
  const u=new URL(url);
  if(fixture){
   const c=createCombat(chip);for(let i=0;i<2;i++){c.status='exit';advanceCombatRoom(c)}
   u.searchParams.delete('fresh');await installFilterRoom(p,c);
  }
  await p.goto(u.href,{waitUntil:'load'});const m=new Run(p,await ctx.newCDPSession(p),chip);await m.raf(1);
  if(!fixture)await introAndFirstRooms(m);
  const result=await chain(m);result.seconds=await m.encode();assert.deepEqual(errors,[]);
  manifest.passes.push(result);console.log(JSON.stringify(result));
  await ctx.close();
 }
 if(movie){
  const inputs=manifest.passes.map(o=>"file '"+join(tmp,o.chip+'.mp4')+"'").join('\n');
  const list=join(tmp,'concat.txt');await writeFile(list,inputs);await mkdir(dirname(movie),{recursive:true});
  execFileSync('ffmpeg',['-y','-loglevel','error','-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',movie]);
  execFileSync('ffmpeg',['-v','error','-i',movie,'-f','null','-']);
 }
 if(out)await writeFile(join(out,'combo.json'),JSON.stringify(manifest,null,2));
} finally{await browser.close()}
