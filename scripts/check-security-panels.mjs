import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {createCombat,advanceCombatRoom,COMBAT_ROOMS} from '../src/act-one-combat.ts';
const file=process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html';
const u=new URL(pathToFileURL(resolve(file)));u.search='?test=expanded';
const out=process.env.JD_OUTPUT||'evidence/security';
await mkdir(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 for(const [room,chip,reduced] of [[1,'quiet',false],[2,'force',true]]){
  const context=await b.newContext({viewport:{width:1152,height:648},offline:true,reducedMotion:reduced?'reduce':'no-preference'});
  const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  const now=new Date('2026-02-09T13:30:00Z');await p.clock.install({time:now});await p.clock.pauseAt(new Date(+now+1000));
  const s=createCombat(chip);while(s.room<room){s.status='exit';advanceCombatRoom(s)}
  s.player.x=COMBAT_ROOMS[room].panel.x-7;
  // Model a save from before drones existed; the shipped loader owns migration.
  delete s.drones;delete s.panel;
  await p.addInitScript(c=>localStorage.setItem('judgement-day:cassette-1:v1',JSON.stringify({v:1,chapter:'heat',chip:c.chip,streetX:48,news:true,pack:false,ada:true,honesty:0,truth:false,combat:c,elapsed:1500})),s);
  await p.goto(u.href);await p.clock.runFor(96);
  const snap=()=>p.evaluate(()=>window.judgementCassette);
  const before=await snap();assert.equal(before.combat.room,room);
  assert.ok(before.combat.drones.length&&before.combat.panel);
  const cue=await p.locator('#a1-cue').innerText();assert.match(cue,/отключить охрану/i);assert.match(cue,/удержива(?:й|ть)/i);
  await p.keyboard.down('KeyE');await p.clock.runFor(440);
  const mid=await snap();assert.ok(mid.combat.panel.progress>.26&&mid.combat.panel.progress<.65);
  assert.equal(mid.combat.panel.disabled,false);
  await p.screenshot({path:out+'/panel-progress-'+room+'.png'});
  await p.keyboard.up('KeyE');await p.clock.runFor(96);
  assert.equal((await snap()).combat.panel.disabled,false);
  await p.keyboard.down('KeyE');await p.clock.runFor(1250);await p.keyboard.up('KeyE');
  const after=await snap();
  assert.equal(after.combat.panel.disabled,true);
  assert.ok(after.combat.drones.every(d=>d.disabled==='panel'));
  assert.equal(after.stat.kills,0);assert.equal(after.stat.stuns,0);
  await p.screenshot({path:out+'/panel-off-'+room+'.png'});
  assert.deepEqual(errors,[]);
  await context.close();
  console.log('room',room+1,chip,': old save migrated, partial hold safe, full hold shuts down panel and all drones without recording victims');
 }
}finally{await b.close()}
