/** Real controller integration for the optional Act I inventory loop. A room-boundary
 * fixture skips the already-covered story; no actor, input or inventory is mutated
 * after the cartridge loads. Usage: CHROMIUM=/path/chrome JD_HTML=... node --experimental-strip-types scripts/check-deep-arsenal.mjs */
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
import {createCombat,advanceCombatRoom,combatInteraction} from '../src/act-one-combat.ts';
import {installCaptureClock} from './fixed-capture-clock.mjs';
import {installFilterRoom} from './filter-room-fixture.mjs';
const file=resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html'),uri=pathToFileURL(file);uri.search='?test=expanded';
const out=process.env.JD_OUTPUT;if(out)await mkdir(out,{recursive:true});
const proof={sha256:createHash('sha256').update(await readFile(file)).digest('hex'),roomBoundaryFixture:'Щитовая',routes:[]};
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required']});
try{for(const chip of ['quiet','force']){
 const context=await browser.newContext({offline:true,viewport:{width:1152,height:648}});
 try{
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(installCaptureClock);
  const room=createCombat(chip);for(let n=0;n<2;n++){room.status='exit';advanceCombatRoom(room)}await installFilterRoom(page,room);
  await page.goto(uri.href);const get=()=>page.evaluate(()=>window.judgementCassette),tick=n=>page.evaluate(n=>window.__teaserRAF(n),n);
  const key=async(k,n=1)=>{await page.keyboard.down(k);await tick(n);await page.keyboard.up(k);await tick(1)};
  const data=e=>({type:e.type,at:e.at,id:e.id,kind:e.kind,ammo:e.ammo,weapon:e.weapon,via:e.via});
  const wait=async(test,label,max=250,step=1)=>{for(let t=0;t<=max;t+=step){const s=await get();if(test(s))return s;
   if(s.chapter!=='heat'||t===max)throw Error(chip+' '+label+': '+JSON.stringify({chapter:s.chapter,room:s.combat.room,player:[s.combat.player.x,s.combat.player.y,s.combat.player.weapon],guards:s.combat.guards.map(g=>[g.id,g.mode,g.x,g.y,g.stunTicks]),events:s.events.slice(-12).map(data)}));
   await tick(step);}};
  const aim=async(x,y)=>{const s=await get(),v=s.view,rect=await page.locator('#a1-screen').boundingBox();await page.mouse.move(rect.x+((x-v.camera)*v.width/384+v.left)*rect.width/384,rect.y+(y*v.height/216+v.top)*rect.height/216);};
  const click=async()=>{await page.mouse.down({button:'left'});await tick(1);await page.mouse.up({button:'left'});await tick(1)};
  const forward=async(to,label)=>{await page.keyboard.down('KeyD');try{return await wait(to,label,450,1)}finally{await page.keyboard.up('KeyD')}};
  const shot=async label=>{if(out)await page.screenshot({path:join(out,chip+'-'+label+'.png')});};
  await tick(1);let s=await get();assert.equal(s.combat.player.weapon,null);assert.equal(s.combat.room,2);
  await forward(s=>combatInteraction(s.combat)==='hack','panel');await key('KeyE',61);assert((await get()).combat.panel.disabled);
  await forward(s=>combatInteraction(s.combat)==='open-door','partition');await key('KeyE');
  await forward(s=>s.combat.guards[0].x-s.combat.player.x<33,'first guard');
  s=await get();const first=s.combat.guards.find(g=>g.id==='relay-01');await aim(first.x,first.y-16);await click();
  s=await wait(s=>s.events.some(e=>e.type==='weapon-drop'),'drop');assert(s.combat.guards.find(g=>g.id==='relay-01').mode==='down');
  s=await wait(s=>combatInteraction(s.combat)==='weapon','within pickup range');
  await page.keyboard.down('KeyD');await key('KeyE');await page.keyboard.up('KeyD');
  s=await get();assert.equal(s.combat.player.weapon?.kind,'pistol');assert.equal(s.combat.player.weapon?.ammo,7);await shot('01-pickup');
  await aim(s.combat.player.x-36,s.combat.player.y-60);await click();
  s=await wait(s=>s.events.some(e=>e.type==='weapon-shot'),'fire');assert.equal(s.combat.player.weapon.ammo,6);
  // Move the real mouse again, specifically testing that F does not reuse the
  // upward firing vector or turn into the dash currently bound to Q.
  let target=s.combat.guards.find(g=>g.id==='relay-02');assert.notEqual(target.mode,'down');
  await aim(target.x,target.y-(target.stunTicks>0?5:15));await key('KeyF');
  s=await wait(s=>s.events.some(e=>e.type==='weapon-stun'&&e.id==='relay-02'),'nonlethal toss');
  assert.equal(s.combat.player.weapon,null);assert(s.combat.guards.find(g=>g.id==='relay-02').stunTicks>145);
  assert.equal(s.combat.trial.kills+s.combat.trial.knockouts,1);await shot('02-throw');
  await forward(s=>combatInteraction(s.combat)==='takedown','takedown prompt');
  await key('KeyE');s=await wait(s=>s.events.some(e=>e.type==='takedown'),'takedown start');await shot('03-takedown');
  s=await wait(s=>s.events.some(e=>e.type==='hit'&&e.via==='takedown'),'takedown complete');assert.deepEqual(errors,[]);
  const result=s.events.filter(e=>['attack','weapon-drop','weapon-pickup','weapon-shot','weapon-throw','weapon-stun','takedown','hit'].includes(e.type)).map(data);
  const actor=s.combat.guards.find(g=>g.id==='relay-02');assert.equal(actor.defeat,chip==='quiet'?'ko':'kill');
  assert.deepEqual([s.combat.trial.kills,s.combat.trial.knockouts],chip==='quiet'?[0,2]:[2,0]);assert.equal(s.combat.slips,0);
  proof.routes.push({chip,result,ledger:s.combat.trial,slips:s.combat.slips});
 }finally{await context.close()}
}}finally{await browser.close()}
console.log(JSON.stringify(proof,null,2));if(out)await writeFile(join(out,'arsenal-proof.json'),JSON.stringify(proof,null,2));
