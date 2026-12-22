// REALITY CHECK: native, unmodified requestAnimationFrame + performance.now clocks.
// A repeatable, input-earned encounter state is restored just before the marksman's
// telegraph. All visible FX and subsequent combat are produced by the normal client.
import assert from 'node:assert/strict';
import {installFilterRoom} from './filter-room-fixture.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';import {resolve,dirname} from 'node:path';import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {createCombat,stepCombat,advanceCombatRoom,combatInteraction,COMBAT_ROOMS} from '../src/act-one-combat.ts';
const file=resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html'),source=createHash('sha256').update(await readFile(file)).digest('hex'),u=pathToFileURL(file);u.search='?test=expanded';
function encounter(chip){
 const s=createCombat(chip);
 const step=i=>{const e=stepCombat(s,i);assert.notEqual(s.status,'slip');if(e.some(e=>e.type==='exit'))advanceCombatRoom(s)};
 const until=(f,ctrl,n=900)=>{for(let i=0;i<n&&!f();i++)step(typeof ctrl==='function'?ctrl():ctrl);assert(f())};
 until(()=>s.room===2,()=>{const x=s.player.x;return {right:true,crouch:s.room===0&&x>118&&x<169,dash:s.room===1&&x>207&&x<215,interact:s.room===0&&combatInteraction(s)==='open-door'||x>=COMBAT_ROOMS[s.room].exitX-25}},1100);
 until(()=>s.player.x>=131,{right:true});until(()=>s.panel.disabled,{interact:true});step({});
 until(()=>s.player.x>=154,{right:true});step({interact:true});step({});until(()=>s.player.x>=188,{right:true});step({attack:true,aimX:1,aimY:0});
 until(()=>s.env.doors[0].victims.includes('relay-01'),{},30);until(()=>s.player.x>=217,{right:true});
 // The new active lunge moves Marat past the old firing mark. Use the actual
 // surviving marksman's tell, not a cached X from the earlier, stationary swing.
 const g=s.guards.find(g=>g.id==='relay-02');until(()=>g.mode==='windup',{},180);return s;
}
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required']});
async function measure(chip){
 const cx=await b.newContext({offline:true,viewport:{width:1152,height:648},deviceScaleFactor:1,reducedMotion:'no-preference'}),p=await cx.newPage(),err=[];p.on('pageerror',e=>err.push(e.message));
 const c=encounter(chip);await installFilterRoom(p,c,{elapsed:1500});
 const state=()=>p.evaluate(()=>window.judgementCassette),wait=fn=>p.waitForFunction(fn,null,{polling:'raf',timeout:4300});
 try{
  await p.goto(u.href,{waitUntil:'domcontentloaded'});await wait(()=>!!window.judgementCassette?.combat);await p.keyboard.down('ShiftLeft');
  await p.evaluate(()=>{
   const gap=[],tot={chrono:0,maxBullets:0,maxCasings:0,maxMarks:0,maxShocks:0};let last,done,events=new Set();
   window.__jdRealLoad=new Promise(r=>done=r);
   function observe(ts){
    // This callback never advances game time, schedules input or mutates game state.
    if(last!==undefined)gap.push(ts-last);last=ts;const s=window.judgementCassette;
    tot.chrono+=+!!s.combat?.chronoActive;tot.maxBullets=Math.max(tot.maxBullets,s.combat?.projectiles.length||0);
    tot.maxCasings=Math.max(tot.maxCasings,s.effects.casings);tot.maxMarks=Math.max(tot.maxMarks,s.effects.marks);tot.maxShocks=Math.max(tot.maxShocks,s.effects.shocks);
    for(const e of s.events)events.add(e.type);
    if(gap.length<160){requestAnimationFrame(observe);return}
    const ordered=[...gap].sort((a,b)=>a-b),round=n=>+n.toFixed(2);
    done({frames:gap.length,fps:round(1000*gap.length/gap.reduce((a,b)=>a+b,0)),p95ms:round(ordered[Math.floor(.95*gap.length)]),maxMs:round(ordered.at(-1)),over25ms:gap.filter(d=>d>25).length,...tot,events:[...events]});
   }requestAnimationFrame(observe);
  });
  // Park the sight before the shot; the browser, not this driver, runs the clock.
  const r=await p.locator('#a1-screen').boundingBox();
  async function aimAt(x,y){const {view:v}=await state();await p.mouse.move(r.x+((x-v.camera)*v.width/384+v.left)*r.width/384,r.y+(y*v.height/216+v.top)*r.height/216)}
  const shooter=c.guards.find(g=>g.id==='relay-02');await aimAt(shooter.x,shooter.y-18);
  await wait(()=>{const c=window.judgementCassette.combat;return c.projectiles.some(v=>v.owner==='relay-02'&&!v.reflected&&v.x-c.player.x<29)});
  await aimAt(shooter.x,shooter.y-18);await p.mouse.down();await p.mouse.up();
  await wait(()=>window.judgementCassette.events.some(e=>e.type==='parry'));await p.keyboard.down('KeyD');
  await wait(()=>{const c=window.judgementCassette.combat;return c.guards.find(g=>g.id==='relay-shield').x-c.player.x<59});await p.keyboard.press('KeyQ');
  await wait(()=>window.judgementCassette.combat.player.x>=354);await p.keyboard.up('ShiftLeft');
  await wait(()=>window.judgementCassette.combat.player.x>=362);await p.keyboard.up('KeyD');
  let s=await state();const heavy=s.combat.guards.find(g=>g.id==='relay-shield');await aimAt(heavy.x,heavy.y-20);await p.keyboard.press('KeyF');
  await aimAt(388,166);await p.mouse.down();await p.mouse.up();
  const data=await p.evaluate(()=>window.__jdRealLoad);assert.deepEqual(err,[]);assert(data.events.includes('parry')&&data.events.includes('hit')&&data.events.includes('dash'),'real returning shot and slide during sample');assert(data.chrono>50);return {chip,...data};
 }finally{await cx.close()}
}
try{const runs=[];for(const chip of ['quiet','force']){runs.push(await measure(chip));console.log(JSON.stringify(runs.at(-1)))}
 const result={source,environment:'Headless Chromium, 1152x648 CSS at DPR 1, software rendering, native rAF, 384x216 canvas, sample from an actual combat encounter',runs};
 if(process.env.JD_PACING_REPORT){const path=resolve(process.env.JD_PACING_REPORT);await mkdir(dirname(path),{recursive:true});await writeFile(path,JSON.stringify(result,null,2))}
}finally{await b.close()}
