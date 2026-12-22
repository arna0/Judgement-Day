import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {combatInteraction} from '../src/act-one-combat.ts';
const file=process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html',out=process.env.JD_OUTPUT||'evidence/cassette-i';
const url=new URL(pathToFileURL(resolve(file)));url.search='?test=expanded&fresh';
await mkdir(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
const bat=async(p,n)=>{for(let i=0;i<n;i+=24)await p.evaluate(k=>window.__chapterTestFrames(k),Math.min(24,n-i))};
const snap=p=>p.evaluate(()=>window.judgementCassette);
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
 await p.keyboard.press('Enter');await bat(p,182);
 assert.equal((await snap(p)).chapter,'interrupt','silence is an explicit neutral option, not an automatic timeout');
 assert.equal(await p.locator('#a1-choices button:disabled').count(),1);
 await p.keyboard.press(chip==='quiet'?'Digit2':'Digit3');
 await bat(p,1);
 for(let i=0;i<28&&(await snap(p)).chapter==='intro';i++){await p.keyboard.press('Enter');await bat(p,1)}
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
async function walkUntil(p,predicate,label,limit=800){
 await p.keyboard.down('KeyD');
 try{for(let t=0;t<limit;t+=2){const c=(await snap(p)).combat;if(predicate(c))return;assert.equal(c.status,'playing',label);await bat(p,2)}}
 finally{await p.keyboard.up('KeyD')}
 throw Error('Route missed '+label);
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
 await goStreet(p,425);await tap(p,'KeyE');assert.equal((await snap(p)).pack,true);assert.match(await p.locator('#a1-thought-text').innerText(),/4-й роты/iu);await drain(p);
 await goStreet(p,675);await shot(p,'03-street');await tap(p,'KeyE');await drain(p);
 await p.keyboard.press('Enter');await bat(p,184);
 assert.equal(await p.locator('#a1-choice-pressure').isDisabled(),true);
 assert.equal(await p.locator('#a1-choice-family').isEnabled(),true);
 await p.keyboard.press('Digit3');await bat(p,2);await drain(p);assert.equal((await snap(p)).ada,true);
 await goStreet(p,1014);await tap(p,'KeyE');assert.equal((await snap(p)).chapter,'door');
 await bat(p,180);assert.equal((await snap(p)).chapter,'heat');
 await shot(p,'04-airlock');
 // Keep the exact initial room checkpoint after verifying reload preserves the chapter and chip.
 const launch=new URL(url);launch.search='?test=expanded';
 await p.goto(launch.href);await bat(p,2);assert.equal((await snap(p)).chapter,'heat');assert.equal((await snap(p)).combat.room,0);
 // No teleports. Crouch behind the first crate, unlatch the partition and
 // pass the smoking guard. Progress does not require a lethal act.
 await walkUntil(p,c=>c.player.x>=127,'hiding place');await p.keyboard.down('KeyS');
 await walkUntil(p,c=>combatInteraction(c)==='open-door','shutter handle');await tap(p,'KeyE');
 assert.equal((await snap(p)).combat.env.doors[0].state,'open');
 await walkUntil(p,c=>c.player.x>=276,'blind side');await p.keyboard.up('KeyS');
 await walkUntil(p,c=>combatInteraction(c)==='exit','airlock exit');await tap(p,'KeyE');
 assert.equal((await snap(p)).combat.room,1);await shot(p,'05-surveillance');
 await walkUntil(p,c=>combatInteraction(c)==='hack','hacking panel');
 await p.keyboard.down('KeyE');await bat(p,65);await p.keyboard.up('KeyE');assert((await snap(p)).combat.panel.disabled);
 await walkUntil(p,c=>combatInteraction(c)==='exit','watch exit');await tap(p,'KeyE');
 assert.equal((await snap(p)).combat.room,2);await shot(p,'06-switchboard');
 await p.keyboard.down('KeyD');let jump=false;
 try{for(let t=0;t<460;t++){
  const c=(await snap(p)).combat;assert.equal(c.status,'playing');if(combatInteraction(c)==='evidence')break;
  const v=c.player,j=v.grounded&&[[61,90],[132,153],[255,280],[430,456]].some(([l,r])=>v.x>=l&&v.x<=r);
  if(j!==jump){if(j)await p.keyboard.down('Space');else await p.keyboard.up('Space');jump=j;}
  await bat(p,1);
 }}finally{await p.keyboard.up('KeyD');await p.keyboard.up('Space')}
 assert.equal(combatInteraction((await snap(p)).combat),'evidence');await shot(p,'07-receipt-terminal');
 await tap(p,'KeyE');assert((await snap(p)).combat.trial.evidence);
 await drain(p);await tap(p,'Tab');const dossier=await p.locator('#a1-paper').innerText();
 assert.match(dossier,/квитанци[яию] при[её]мки №\s*88/iu);
 assert.match(dossier,/23:00/);assert.equal((await snap(p)).stat.kills,0);await shot(p,'08-dossier');
 // Independent continuous quiet route: no mid-level fixtures, no extra downed guards.
 await tap(p,'Escape');
 await walkUntil(p,c=>['descend','exit'].includes(combatInteraction(c)),'last platform');
 if(combatInteraction((await snap(p)).combat)==='descend'){
  await tap(p,'KeyE');await bat(p,35);
 }
 await tap(p,'KeyE');let live=(await snap(p)).combat;assert.equal(live.room,3);
 const bind={left:'KeyA',right:'KeyD',dash:'KeyQ',attack:'KeyJ',chrono:'ShiftLeft'},held=new Set();
 async function change(keys){
  for(const [id,key] of Object.entries(bind)){
   if(!keys[id]&&held.has(id)){held.delete(id);await p.keyboard.up(key);}
   else if(keys[id]&&!held.has(id)){held.add(id);await p.keyboard.down(key);}
  }
 }
 try{
  for(let t=0;t<1400;t++){
   const c=(await snap(p)).combat,g=c.guards[0],v=c.player,k={};
   assert.equal(c.status,'playing','one uninterrupted boiler encounter');if(g.mode==='down')break;
   const d=(v.x-g.x)*g.facing,walk=dir=>{k[dir>0?'right':'left']=true};
   if(g.mode==='windup'||g.mode==='recovery'&&!g.plateSpent){
    if(d> -16){walk(-g.facing);if(d>=-3&&d<=34&&!v.dashCooldown)k.dash=true;}
    else if(d< -21||v.facing!==g.facing)walk(g.facing);else if(g.mode==='recovery')k.attack=true;
    if(c.charge>3&&d>-15&&g.timer<18&&g.mode==='windup')k.chrono=true;
   }else if(g.mode==='recovery'&&g.plateSpent){if(d< -23)walk(g.facing);else if(d>-14)walk(-g.facing);}
   else if(Math.abs(v.x-g.x)>48)walk(Math.sign(g.x-v.x));
   await change(k);await bat(p,1);
  }
 }finally{await change({})}
 live=(await snap(p)).combat;assert.equal(live.guards[0].defeat,'ko');assert.equal(live.slips,0);
 await walkUntil(p,c=>c.player.x>=524,'open military crate');await shot(p,'09-boiler-case');
 await walkUntil(p,c=>combatInteraction(c)==='filter','crushed filter');await tap(p,'KeyE');
 assert((await snap(p)).combat.filterSeen);assert.match(await p.locator('#a1-thought-text').innerText(),/Пусто\. Зря ш[её]л\./u);
 assert.equal((await snap(p)).stat.hasCharm,false);await shot(p,'10-broken-filter');
 await walkUntil(p,c=>combatInteraction(c)==='charm','pipe corner');await tap(p,'KeyE');
 assert.equal((await snap(p)).chapter,'memory');await bat(p,20);await tap(p,'Space');
 assert.equal((await snap(p)).chapter,'memory','must not skip the recollection on the opening input');
 await bat(p,115);assert.equal((await snap(p)).chapter,'heat');
 await walkUntil(p,c=>combatInteraction(c)==='exit','boiler exit');await tap(p,'KeyE');
 assert.equal((await snap(p)).chapter,'escape');
 assert.equal((await snap(p)).stat.kills,0);assert.equal((await snap(p)).stat.stuns,1);assert.equal((await snap(p)).stat.hasCharm,true);
 await c.close();assert.deepEqual(errors,[]);
 console.log('Expanded cassette browser: prologue, interrogation/choice, all 3 street interactions, saved reload, stealth, active relay drone, receipt №88 in dossier, boiler shield KO, crushed filter, optional recollection and rear exit verified. Zero kills or rewinds.');
}finally{await b.close()}
