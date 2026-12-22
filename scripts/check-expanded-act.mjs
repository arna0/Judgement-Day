// No test backdoors: all gameplay input crosses the browser's keyboard/pointer events. The fixture is read only.
// Usage (with dev/preview server running): JD_URL=http://127.0.0.1:5173 CHROMIUM=/path/chrome node --experimental-strip-types scripts/check-expanded-act.mjs
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import {stepCombat,combatInteraction,combatCameraX} from '../src/act-one-combat.ts';
const source=process.env.JD_HTML?pathToFileURL(resolve(process.env.JD_HTML)).href:process.env.JD_URL||'http://127.0.0.1:5173/';
const u=new URL(source);u.searchParams.set('test','expanded');u.searchParams.set('fresh','');
let collect=true;
const execPath=process.env.CHROMIUM||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined);
const browser=await chromium.launch({executablePath:execPath,headless:true,args:['--no-sandbox','--disable-gpu','--no-zygote','--autoplay-policy=no-user-gesture-required']});
const output=process.env.JD_OUTPUT;if(output)await mkdir(output,{recursive:true});
const snap=page=>page.evaluate(()=>window.judgementCassette);
const scene=async(page,chapter)=>{const a=await snap(page);assert.equal(a?.chapter,chapter,JSON.stringify([a?.chapter,a?.age,a?.combat?.room]));return a;};
const advance=async(page,n=32)=>page.clock.runFor(n);
const key=async(page,k)=>{await page.keyboard.press(k);await advance(page,32)};
async function click(page,sel){
 const b=await page.locator(sel).boundingBox();
 assert.ok(b&&b.width>0&&b.height>0,'visible '+sel);
 await page.mouse.click(b.x+b.width*.51,b.y+b.height*.52);await advance(page);
}
async function stageUntil(page,pred,limit=80,step=32){
 for(let i=0;i<limit;i++){const s=await snap(page);if(pred(s))return s;await advance(page,step);}
 const s=await snap(page);throw Error('Stage condition not reached: '+JSON.stringify({chapter:s?.chapter,room:s?.combat?.room,x:s?.x,age:s?.age,line:await page.locator('#a1-line').textContent()}));
}
async function sayUntil(page,fn,max=24,button=false){
 for(let i=0;i<max;i++){
  const s=await snap(page);if(fn(s))return s;
  if(await page.locator('#a1-choices button').filter({visible:true}).count())break;
  if(button&&await page.locator('#a1-next').isVisible())await click(page,'#a1-next');else await key(page,'Enter');
 }
 const s=await snap(page);throw Error('Dialogue did not finish: '+JSON.stringify({chapter:s?.chapter,line:await page.locator('#a1-line').textContent(),choices:await page.locator('#a1-choices').textContent()}));
}
async function presentChoices(page){
 for(let i=0;i<40;i++){
  if(await page.locator('#a1-choices button').filter({visible:true}).count())return;
  await key(page,'Enter');
 }
 throw Error('No choices');
}
async function travel(page,x){
 const start=await scene(page,'street'),right=x>start.x,d=right?'KeyD':'KeyA';
 await page.keyboard.down(d);
 try{
  await stageUntil(page,s=>right?s.x>=x:s.x<=x,180,96);
 }finally{await page.keyboard.up(d);}
 await advance(page,16);
 assert.ok(Math.abs((await snap(page)).x-x)<16,'stays close to station '+x);
}
async function screenshot(page,label){
 if(output)await page.screenshot({path:resolve(output,label+'.png'),animations:'allow',timeout:3000});
}
async function assertLegiblePortrait(page) {
 const panel=await page.evaluate(()=>{
  const face=document.querySelector('#a1-portrait'),box=document.querySelector('#a1-dialog').getBoundingClientRect(),scene=document.querySelector('#a1-screen').getBoundingClientRect();
  return {integrated:face.hidden,top:(box.top-scene.top)/scene.height,bottom:box.bottom<=scene.bottom+1,kiosk:window.judgementCassette.kiosk};
 });
 assert.ok(panel.kiosk&&panel.integrated&&panel.top>.49&&panel.bottom,'the two portraits are painted inside the scene above the dialog: '+JSON.stringify(panel));
}
async function contextFromCheckpoint(origin,options){
 const ck='judgement-day:cassette-1:filter:v2';
 const storageState=await origin.context().storageState();
 const cx=await browser.newContext({storageState,...options});
 if(process.env.JD_HTML){
  await cx.setOffline(true);
  // Chromium does not export file:// origins in Playwright storageState. Copy only the exact
  // save earned via normal inputs, never modify its bytes or preload a fabricated combat state.
  const data=await origin.evaluate(key=>localStorage.getItem(key),ck);
  assert.ok(data,'standalone file persisted an earned checkpoint');
  const path=new URL(origin.url()).pathname;
  await cx.addInitScript(({path,key,data})=>{
   if(location.protocol==='file:'&&location.pathname===path)localStorage.setItem(key,data);
  },{path,key:ck,data});
 }
 return cx;
}
async function liveSampleFromCheckpoint(origin,sceneName){
 // Spawn an unmodified, realtime page from actual user-earned storage, not a simulated timer.
 const next=new URL(origin.url());next.searchParams.delete('fresh');
 const cx=await contextFromCheckpoint(origin,{reducedMotion:'no-preference',viewport:{width:1280,height:720}});
 try{
  const p=await cx.newPage();await p.goto(next.href);await p.waitForFunction(()=>window.judgementCassette?.tick>2);
  const pacing=await p.evaluate(async()=>{
   const gaps=[];await new Promise(done=>{let prev=0,warmup=12;
    function sample(t){if(warmup>0)warmup--;else if(prev)gaps.push(t-prev);prev=t;if(gaps.length>=120)done();else requestAnimationFrame(sample)}requestAnimationFrame(sample)});
   const sorted=[...gaps].sort((a,b)=>a-b);
   return {n:gaps.length,avgFPS:+(1000*gaps.length/gaps.reduce((a,b)=>a+b,0)).toFixed(2),p95ms:+sorted[Math.floor(sorted.length*.95)].toFixed(2),over25:gaps.filter(x=>x>25).length};
  });
  console.log('REAL RAF '+sceneName+' '+JSON.stringify(pacing));
  assert.ok(pacing.avgFPS>=51&&pacing.p95ms<25.01,'realtime pacing budget on '+sceneName);
 }finally{await cx.close()}
}
async function coarseInputFromCheckpoint(origin){
 const next=new URL(origin.url());next.searchParams.delete('fresh');
 const cx=await contextFromCheckpoint(origin,{viewport:{width:320,height:568},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 try{
  const expected=(await snap(origin)).chapter;const p=await cx.newPage();await p.goto(next.href);await p.waitForFunction(expected=>window.judgementCassette?.chapter===expected,expected);
  const heat=(await snap(p)).chapter==='heat';
  const box=await p.evaluate(()=>{
   const scr=document.querySelector('#a1-screen').getBoundingClientRect();
   const btns=[...document.querySelectorAll('#a1-touch button')].map(x=>x.getBoundingClientRect()).filter(b=>b.width&&b.height);
   const pairs=[];btns.forEach((a,i)=>btns.slice(i+1).forEach(b=>{if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.7&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.7)pairs.push(i)}));
   return {inside:btns.every(a=>a.top>=scr.top-1&&a.left>=scr.left-1&&a.right<=scr.right+1&&a.bottom<=scr.bottom+1&&a.width>=24&&a.height>=24),n:btns.length,pairs};
  });
  assert.equal(box.n,heat?9:6);assert.ok(box.inside);assert.deepEqual(box.pairs,[]);
  const state=await snap(p),before=heat?state.combat.player.x:state.x;await p.locator('[data-job="right"]').tap();await p.waitForFunction(x=>{const s=window.judgementCassette;return (s.chapter==='heat'?s.combat.player.x:s.x)>x},before);
  await p.locator('#a1-dossier').tap();assert.ok((await snap(p)).lock);await p.locator('#a1-paper-close').tap();assert.equal((await snap(p)).lock,false);
  console.log('Mobile 320×568: '+box.n+' nonoverlapping '+(heat?'combat':'street')+' controls, real touch movement and dossier close.');
 }finally{await cx.close()}
}
async function street(page,chip){
 await scene(page,'prologue');
 if(chip==='force')await advance(page,2400);
 assert.match(await page.locator('#a1-caption-line').innerText(),/04-16/);
 assert.equal(await page.locator('#a1-top').isVisible(),false);
 const geo=await page.evaluate(()=>{
  const a=document.querySelector('#a1-screen'),b=a.getBoundingClientRect();
  return [a.width,a.height,b.width,b.height,document.documentElement.scrollHeight,innerHeight];
 });
 assert.deepEqual(geo.slice(0,2),[384,216]);assert.ok(Math.abs(geo[2]/geo[3]-16/9)<.014);assert.ok(geo[4]<=geo[5]);
 if(chip==='quiet')await click(page,'#a1-caption-next');else await key(page,'Enter');
 await scene(page,'intro');
 const shots=new Set();
 for(let n=0;n<12;n++){
   const d=await snap(page);if(d.chapter==='interrupt'){shots.add(d.shot);break;}
   shots.add(d.shot);await screenshot(page,'act1-'+chip+'-'+d.shot);
   await key(page,'Enter');
 }
 await scene(page,'interrupt');
 const scr=await page.locator('#app').count()?await page.locator('#app').innerText():await page.locator('body').innerText();
 assert.doesNotMatch(scr,/расстрел|массовое убийство|смертн[а-я]* приговор|каратель|убийств[оа] семьи/i);
 assert.ok(['wide_room','closeup_tape','closeup_hands','closeup_eye'].every(x=>shots.has(x)),JSON.stringify([...shots]));
 const choices=page.locator('#a1-choices button');assert.equal(await choices.count(),3);
 if(chip==='quiet'){
  await advance(page,960);await scene(page,'interrupt');
  await key(page,'Tab');const paused=await snap(page);assert.ok(paused.lock);
  await advance(page,3392);assert.equal((await snap(page)).age,paused.age,'paper freezes the question timer too');
  await key(page,'Escape');await scene(page,'interrupt');await key(page,'Digit2');
  assert.equal((await snap(page)).honesty,0);
 }else{
  await key(page,'Enter');await advance(page,3264);await scene(page,'interrupt');
  assert.ok(await page.locator('#a1-choice-mine').isDisabled());assert.ok(await page.locator('#a1-choice-silence').isEnabled());
  await key(page,'Digit1');await scene(page,'interrupt');await key(page,'Digit3');await scene(page,'intro');assert.equal((await snap(page)).honesty,0);
 }
 await sayUntil(page,s=>s.chapter==='implant',12,chip==='force');
 assert.equal((await snap(page)).lock,true);
 if(chip==='quiet')await click(page,'#a1-chip-quiet');else await key(page,'Digit2');
 const st=await scene(page,'street');assert.equal(st.chip,chip);
 // held movement, the opposite alias, jump, and the pause focus trap use ordinary input
 const x=st.x;await page.keyboard.down('ArrowRight');await advance(page,320);await page.keyboard.up('ArrowRight');
 await page.keyboard.down('KeyA');await advance(page,160);await page.keyboard.up('KeyA');
 assert.ok((await snap(page)).x>x);const ground=(await snap(page)).y;
 await key(page,'Space');assert.ok((await snap(page)).y<ground);await advance(page,1152);
 await key(page,'Tab');const paused=await snap(page);assert.ok(paused.lock);await advance(page,272);assert.equal((await snap(page)).tick,paused.tick);
 if(chip==='quiet'){
  assert.equal(await page.getByRole('button',{name:'Обычные эффекты'}).count(),1,'reduced motion preference reached the actual client');
  // Mute is available when the browser has no physical output device, too.
  const muteButton=page.getByRole('button',{name:'Без звука',exact:true});
  const b=await muteButton.boundingBox();assert.ok(b);await page.mouse.click(b.x+b.width/2,b.y+b.height/2);await advance(page);
  assert.equal(await page.getByRole('button',{name:'Включить звук',exact:true}).count(),1);
 }
 await key(page,'Escape');assert.equal((await snap(page)).lock,false);
 if(chip==='quiet'){
  for(const [x,mark,word] of [[167,'news',/ВЕКТОР/i],[425,'pack',/роты/i]]){
   await travel(page,x);assert.equal(await page.locator('#a1-cue').isVisible(),true);await key(page,'KeyE');
   await scene(page,'street');assert.ok((await snap(page))[mark]);assert.match(await page.locator('#a1-thought').innerText(),word);
   assert.equal(await page.locator('#a1-dialog').isVisible(),false);
   const at=(await snap(page)).x;await page.keyboard.down('KeyD');await advance(page,96);await page.keyboard.up('KeyD');assert.ok((await snap(page)).x>at,'inspection never locks movement');
  }
 }
 await travel(page,675);await key(page,'KeyE');await scene(page,'talk');await assertLegiblePortrait(page);await presentChoices(page);
 assert.equal(await choices.count(),3);
 if(chip==='quiet'&&collect){await click(page,'#a1-choice-family');assert.equal((await snap(page)).honesty,1);}
 else if(!collect){await key(page,'Digit2');assert.equal((await snap(page)).honesty,0);}
 else {await key(page,'ArrowDown');await key(page,'Enter');assert.ok((await snap(page)).ada,'arrow + Enter chooses an actual response');}
 await sayUntil(page,s=>s.chapter==='street');assert.ok((await snap(page)).ada);
 await screenshot(page,'act1-'+chip+'-kiosk');
 if(chip==='quiet'&&process.env.JD_PERF){await liveSampleFromCheckpoint(page,'street');await coarseInputFromCheckpoint(page)}
 await travel(page,1014);await key(page,'KeyE');
 const door=await scene(page,'door');assert.ok(door.age<15,'enter silently, not an immediate teleport');
 await advance(page,1152);await scene(page,'door');await screenshot(page,'act1-'+chip+'-rain-door');
 const heat=await stageUntil(page,s=>s.chapter==='heat',60,96);assert.equal(heat.combat.room,0);assert.equal(heat.chip,chip);
}
const downKeys={left:'KeyA',right:'KeyD',jump:'Space',crouch:'KeyS',dash:'KeyQ',attack:'KeyJ',chrono:'ShiftLeft',interact:'KeyE'};
async function setInput(page,held,next){
 for(const k of Object.keys(downKeys))if(held.has(k)&&!next[k]){await page.keyboard.up(downKeys[k]);held.delete(k)}
 for(const k of Object.keys(downKeys))if(!held.has(k)&&next[k]){await page.keyboard.down(downKeys[k]);held.add(k)}
}
async function hackSecurity(page,held,chip,room){
 const state=(await scene(page,'heat')).combat,h=state.panel;assert.ok(h&&!h.disabled);assert.equal(state.drones.length,1);
 await setInput(page,held,{right:true});
 await stageUntil(page,s=>s.chapter==='heat'&&combatInteraction(s.combat)==='hack',90,48);
 await setInput(page,held,{});
 const cue=await page.locator('#a1-action-text').textContent();assert.match(cue,/отключить охрану/i);assert.match(cue,/удержива(?:й|ть)/i);
 await setInput(page,held,{interact:true});await advance(page,608);
 let got=await snap(page);
 assert.ok(got.combat.panel.progress>.40&&got.combat.panel.progress<.83&&!got.combat.panel.disabled,
   `hold E partly fills security control; ${got.combat.panel.progress}`);
 if(chip==='quiet'&&room===1){
  await screenshot(page,'act1-hack-progress');
  await setInput(page,held,{});await advance(page,96);
  got=await snap(page);assert.equal(got.combat.panel.progress,0,'release clears unfinished hack');
  await setInput(page,held,{interact:true});
 }
 const disabled=await stageUntil(page,s=>s.chapter==='heat'&&s.combat.panel?.disabled,52,48);
 assert.equal(disabled.combat.panel.progress,1);assert.ok(disabled.combat.drones.every(d=>d.disabled==='panel'));
 assert.equal(disabled.combat.cameraAlarm,false);assert.equal(disabled.stat.kills,state.trial.kills+state.cleared.reduce((n,r)=>n+r.kills,0));
 await setInput(page,held,{});await advance(page,32);await screenshot(page,'act1-'+chip+'-security-off-'+room);
 // Return to a native jump approach before taking the upper route to the thermal printout.
 if(room===2){
  await setInput(page,held,{left:true});await stageUntil(page,s=>s.combat?.player.x<45,100,48);
  await setInput(page,held,{});await advance(page,32);
 }
 return disabled;
}
// Same persisted room entrance and real DOM keys. Step the display clock explicitly
// for the jump/shock test so Firefox/Chromium RAF jitter does not change the jump.
async function defeatDroneFromCheckpoint(origin,method){
 const next=new URL(origin.url());next.searchParams.delete('fresh');
 const cx=await contextFromCheckpoint(origin,{viewport:{width:1008,height:666},reducedMotion:'no-preference'});
 try{
  const p=await cx.newPage();
  await p.addInitScript(()=>{
   let now=0,id=0,pending=new Map();
   Object.defineProperty(performance,'now',{value:()=>now});
   window.requestAnimationFrame=f=>{pending.set(++id,f);return id};
   window.cancelAnimationFrame=i=>pending.delete(i);
   window.__exactRaf=n=>{for(let j=0;j<n;j++){
    now+=1000/60+1e-6;const callbacks=pending;pending=new Map();for(const f of callbacks.values())f(now);
   }};
  });
  const raf=n=>p.evaluate(n=>window.__exactRaf(n),n);
  await p.goto(next.href,{waitUntil:'load'});
  const start=await scene(p,'heat');assert.equal(start.combat.player.x,29,'pristine persisted entrance');
  assert.equal(start.combat.room,2,'test the formerly blocking switchboard drone');
  const held=new Set(),box=await p.locator('#a1-screen').boundingBox();assert.ok(box);
  let down=start,swung=false;
  for(let n=0;n<480&&!down.combat.drones[0].disabled;n++){
   const c=down.combat,hero=c.player,d=c.drones[0],dx=d.x-hero.x,dy=d.y-(hero.y-16);
   const high=hero.x>=434;
   const strike=!swung&&high&&Math.abs(dx)<=(method==='emp'?19:29)&&Math.abs(dy)<16;
   const dir=!high?1:Math.abs(dx)>10?Math.sign(dx):0;
   const jump=hero.grounded&&[[61,90],[132,153],[255,280],[430,456]].some(([a,b])=>hero.x>=a&&hero.x<=b);
   await setInput(p,held,{right:dir>0,left:dir<0,jump});
   if(strike){const v=down.view;await p.mouse.move(box.x+((d.x-v.camera)*v.width/384+v.left)*box.width/384,box.y+(d.y*v.height/216+v.top)*box.height/216);await p.mouse.down({button:'left'});swung=true;}
   const before=c.tick;await raf(1);if(strike)await p.mouse.up({button:'left'});
   down=await snap(p);assert.equal(down.chapter,'heat','repeatable route must not slip');
   assert.equal(down.combat.tick,before+1,'browser receives exactly one deterministic frame');
  }
  await setInput(p,held,{});assert.ok(swung,'attack from an actually reached upper walkway');
  assert.equal(down.combat.drones[0].disabled,method,JSON.stringify(down.combat.player));
  assert.equal(down.combat.panel.disabled,false,'this attempt never handled the panel');
  assert.ok(down.combat.player.hp>=1);
  await screenshot(p,'act1-drone-'+method+'-fall');
  let floor=down;for(let n=0;n<85&&!floor.combat.drones[0].crashed;n+=3){await raf(3);floor=await snap(p)}
  assert.equal(floor.combat.drones[0].crashed,true);
  if(method==='blade')assert.ok(floor.effects.marks>0,'only a destroyed drone leaves scorch decals');
  else {assert.equal(floor.effects.marks,0);assert.equal(floor.stat.kills,start.stat.kills);}
  await screenshot(p,'act1-drone-'+method+'-floor');
  console.log('Drone via '+method+' with actual '+(method==='emp'?'shocker':'blade')+' input.');
 }finally{await cx.close();}
}
// Read the current actor positions and choose actual inputs; the local fixed-step copy is only used
// to skip consecutive identical-key frames. It never writes to the client or its checkpoint.
function decide(c){
 const p=c.player,g=c.guards[0],i={},forward=d=>d>0?{right:true}:{left:true};
 if(c.room<3){
  i.right=true;
  if(c.room===0){if(combatInteraction(c)==='open-door')i.interact=true;if(c.chip==='quiet'&&p.x>180&&p.x<275)i.crouch=true;const d=(g.x-p.x)*p.facing;if(d>18&&d<25&&g.mode!=='down'){i.crouch=false;i.attack=true}}
  if(c.room===1&&p.x>207&&p.x<215)i.dash=true;
  if(c.room===2){
   if(p.grounded&&[[61,90],[132,153],[255,280],[430,456]].some(([a,b])=>p.x>=a&&p.x<=b))i.jump=true;
   if(collect&&!c.trial.evidence&&Math.abs(p.x-557)<15&&Math.abs(p.y-118)<14)i.interact=true;
  }
  if(combatInteraction(c)==='exit')i.interact=true;
 }else if(g.mode==='down'){i.right=true;if(['filter','exit',...(collect?['charm']:[])].includes(combatInteraction(c)))i.interact=true;}
 else{
  const d=(p.x-g.x)*g.facing;
  if(g.mode==='windup'||(g.mode==='recovery'&&!g.plateSpent)){
   if(d> -16){Object.assign(i,forward(-g.facing));if(d>=-3&&d<=34&&!p.dashCooldown)i.dash=true;}
   else if(d< -21)Object.assign(i,forward(g.facing));
   else if(p.facing!==g.facing)Object.assign(i,forward(g.facing));
   else if(g.mode==='recovery')i.attack=true;
   if(c.charge>3&&d>-15&&g.timer<18&&g.mode==='windup')i.chrono=true;
  }else if(g.mode==='recovery'&&g.plateSpent){if(d< -23)Object.assign(i,forward(g.facing));else if(d>-14)Object.assign(i,forward(-g.facing));}
  else if(Math.abs(p.x-g.x)>48)Object.assign(i,forward(Math.sign(g.x-p.x)));
 }
 return i;
}
const sameKeys=(a,b)=>Object.keys(downKeys).every(k=>!!a[k]===!!b[k]);
async function combat(page,chip,base){
 const held=new Set(),visited=new Set(),hacked=new Set();let saved=false,rewound=false,lastRoom=-1,actions=0,visibleCasing=false;
 let seenLog=false,seenCharm=false,seenFilter=false,seenFlash=false;
 try{
  for(let j=0;j<1800;j++){
   const s=await snap(page);
   if(s.chapter==='escape')break;
   if(s.combat?.filterSeen)seenFilter=true;
   if(s.chapter==='memory'){
    seenCharm=true;await setInput(page,held,{});const at=s.combat.tick;await advance(page,500);
    assert.match(await page.locator('#a1-voice').innerText(),/смех/);await screenshot(page,'act1-'+chip+'-memory');
    const out=await stageUntil(page,q=>q.chapter==='heat',80,32);assert.ok(out.combat.tick<=at+2,'two seconds of memory do not advance the hostile room');
    continue;
   }
   if(s.chapter==='talk'){
    await setInput(page,held,{});
    const witness=await page.locator('#a1-line').innerText();
    if(s.combat.room===2){seenLog=true;assert.match(await page.locator('#a1-voice').innerText(),/№\s*88/);assert.ok(witness.length>0);}
    else if(s.combat.room===3){seenCharm=true;assert.match(witness,/брелок/i);await advance(page,500);await screenshot(page,'act1-'+chip+'-memory');}
    await sayUntil(page,q=>q.chapter==='heat');continue;
   }
   if(s.chapter==='rewind'){
    await setInput(page,held,{});assert.equal(s.shot,'closeup_tape');assert.equal(s.combat.room,3,'retains only the current room after a slip');
    assert.equal(s.stat.hasLog,collect);assert.equal(rewound,false,'only the intentional slip');rewound=true;
    await screenshot(page,'act1-'+chip+'-rewind');
    // No teleport into a later room, and no reset to the street.
    assert.ok(s.age<36);const reset=await stageUntil(page,q=>q.chapter==='heat',50,32);assert.equal(reset.combat.room,3);
    assert.deepEqual(reset.effects,{casings:0,marks:0,shocks:0});continue;
   }
   assert.equal(s.chapter,'heat');const c=s.combat;
   if(s.effects?.casings>0)visibleCasing=true;
   if(c.room!==lastRoom){await setInput(page,held,{});lastRoom=c.room;visited.add(c.room);}
   if(c.room===0&&visited.size===1&&j===0){
    const rect=await page.locator('#a1-screen').boundingBox();await page.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.45);
    await page.mouse.down({button:'right'});await advance(page,95);
    const slowed=await snap(page);assert.ok(slowed.combat.chronoActive&&slowed.combat.charge<100);
    await page.mouse.up({button:'right'});await advance(page,32);
    await page.mouse.down({button:'left'});await advance(page,64);
    assert.ok((await snap(page)).combat.player.attackTicks>0||((await snap(page)).combat.seenHints.includes('attack')));
    await page.mouse.up({button:'left'});await advance(page,320);continue;
   }
   if(c.room===1&&!saved){
    const totals=s.stat;await setInput(page,held,{});const next=new URL(base);next.searchParams.delete('fresh');
    await page.goto(next.href,{waitUntil:'load'});await advance(page,96);
    const reloaded=await scene(page,'heat');assert.equal(reloaded.combat.room,1);assert.equal(reloaded.chip,chip);assert.deepEqual(reloaded.stat,totals);
    // An ordinary page reload follows the checkpoint too (not "?fresh").
    await page.reload();await advance(page,96);assert.equal((await scene(page,'heat')).combat.room,1);
    if(chip==='quiet'&&process.env.JD_PERF){await liveSampleFromCheckpoint(page,'watch corridor and drone');await coarseInputFromCheckpoint(page);}
    saved=true;continue;
   }
   if(c.panel&&!hacked.has(c.room)){if(c.room===2&&process.env.JD_DRONES!=='0')await defeatDroneFromCheckpoint(page,chip==='quiet'?'emp':'blade');const out=await hackSecurity(page,held,chip,c.room);hacked.add(out.combat.room);continue;}
   if(c.room===3&&!rewound&&chip==='quiet'&&collect){
    await setInput(page,held,c.player.x<277?{right:true}:{});
    await advance(page,c.player.x<255?240:96);continue;
   }
   const i=decide(c);await setInput(page,held,i);actions++;
   let frames=1;
   for(;frames<24;frames++){
    const events=stepCombat(c,i);
    if(events.some(e=>['exit','slip','evidence','charm','filter'].includes(e.type))||!sameKeys(i,decide(c)))break;
   }
   // Each mocked rAF is 16ms; this bounded group never overshoots the predicted decision boundary.
   await advance(page,Math.max(16,Math.floor(frames*16)));
  }
 }finally{await setInput(page,held,{});}
 await scene(page,'escape');await key(page,'Enter');await scene(page,'escape');assert.deepEqual([...visited],[0,1,2,3]);assert.deepEqual([...hacked],[1,2]);assert.ok(saved&&seenFilter&&visibleCasing);assert.equal(seenLog,collect);assert.equal(seenCharm,collect);assert.ok(chip!=='quiet'||!collect||rewound);
 await advance(page,3200);const escape=await scene(page,'escape');assert.ok(escape.age>=180);seenFlash=true;
 assert.ok(await page.locator('#a1-top').isHidden());await screenshot(page,'act1-'+chip+'-after-exit');
 await stageUntil(page,s=>s.chapter==='review',100,128);
 if(collect){await presentChoices(page);if(chip==='quiet')await click(page,'#a1-choice-truth');else await key(page,'Digit2');}
 await sayUntil(page,s=>s.chapter==='protocol',70);
 const ending=await scene(page,'protocol');assert.ok(seenFlash&&ending.lock);assert.equal(ending.stat.hasLog,collect);assert.equal(ending.stat.hasCharm,collect);
 const text=await page.locator('#a1-paper').innerText();assert.match(text,/Протокол сеанса/);assert.doesNotMatch(text,/киберпсихоз|оправдан|казн|вектор:/i);
 assert.ok(await page.locator('#a1-next-tape').isDisabled());assert.equal(ending.memoriesFound,Number(collect));
 if(chip==='quiet'){assert.equal(ending.stat.kills,0);assert.ok(ending.stat.stuns>=1);assert.equal(ending.truth,collect);assert.equal(ending.honesty,collect?2:0);assert.match(text,collect?/Приобщено к делу/i:/Оставить открытым/i);}
 else{assert.ok(ending.stat.kills>=1);assert.equal(ending.truth,false);assert.match(text,/Сверить показания/i);}
 if(collect)assert.match(text,/№88/);else assert.doesNotMatch(text,/№88|оплавленный/i);
 await screenshot(page,'act1-'+chip+'-protocol');
 return {actions,rooms:[...visited],hackedRooms:[...hacked],stat:ending.stat,restored:saved,slip:rewound,casings:visibleCasing};
}
try{
 for(const route of (process.env.JD_ROUTES||'quiet,force,quiet-bare').split(',')){
  collect=!route.endsWith('-bare');const chip=route.replace('-bare','');
  const context=await browser.newContext({reducedMotion:chip==='quiet'?'reduce':'no-preference',viewport:{width:1008,height:666}});
  if(process.env.JD_HTML)await context.setOffline(true);
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(2500);
  const now=new Date('2026-01-21T10:00:01Z');await page.clock.install({time:now});await page.clock.pauseAt(new Date(+now+1000));
  await page.goto(u.href,{waitUntil:'load'});await advance(page,96);
  if(!await snap(page))throw Error('Expanded test fixture unavailable: '+errors.join('; '));
  await street(page,chip);
  const result=await combat(page,chip,u);assert.deepEqual(errors,[],'browser errors');
  console.log(JSON.stringify({route,...result}));
  if(chip==='quiet'){
   await click(page,'#a1-replay');await page.waitForLoadState('load');await advance(page,80);
   const again=await scene(page,'prologue');assert.equal(again.ada,false);assert.equal(again.stat.kills,0);
  }else{
   await click(page,'#a1-act-two');await page.waitForLoadState('load');await advance(page,80);
   assert.equal(new URL(page.url()).searchParams.get('act'),'2');assert.equal(await page.locator('#a1-paper').count(),0);
   assert.equal(await page.locator('#screen').count(),1);
  }
  await context.close();
 }
}finally{await browser.close()}


