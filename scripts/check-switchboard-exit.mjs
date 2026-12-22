import assert from 'node:assert/strict';
import {installFilterRoom} from './filter-room-fixture.mjs';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {createCombat,advanceCombatRoom,COMBAT_ROOMS} from '../src/act-one-combat.ts';
const build=process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html';
const where=new URL(pathToFileURL(resolve(build)));where.search='?test=expanded';
const out=process.env.JD_OUTPUT||'evidence/switchboard-exit';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 for(const chip of ['quiet','force']){
  const c=await browser.newContext({viewport:{width:1152,height:648},offline:true,reducedMotion:'reduce'});
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const s=createCombat(chip);for(let i=0;i<2;i++){s.status='exit';advanceCombatRoom(s)}
  s.player.x=COMBAT_ROOMS[2].exitX-36;s.player.y=154;
  // Restore at the actual bridge with both authored guards and the active drone.
  // Only place the player; do not remove the hazard to make the regression pass.
  await installFilterRoom(p,s,{news:true,elapsed:1400});
  await p.goto(where.href);
  await p.waitForFunction(()=>window.judgementCassette?.combat.room===2);
  assert.equal(await p.evaluate(()=>window.judgementCassette.combat.drones[0].alert),'patrol');
  assert.match(await p.locator('#a1-cue').innerText(),/Спуститься/);
  await p.screenshot({path:out+'/bridge-'+chip+'.png'});
  await p.keyboard.press('KeyE');
  await p.waitForFunction(()=>window.judgementCassette?.combat.player.y===184);
  assert.equal(await p.evaluate(()=>window.judgementCassette.combat.room),2);
  await p.keyboard.press('KeyE');await p.waitForFunction(()=>window.judgementCassette.combat.room===3);
  assert.equal(await p.evaluate(()=>window.judgementCassette.stat.hasLog),false);
  assert.deepEqual(errors,[]);
  console.log(chip+': suspended bridge → E → floor → E → boiler, no evidence or kills required');
  await c.close();
 }
}finally{await browser.close()}
