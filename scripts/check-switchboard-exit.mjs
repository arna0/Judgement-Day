import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {createCombat} from '../src/act-one-combat.ts';
const build=process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html';
const where=new URL(pathToFileURL(resolve(build)));where.search='?test=expanded';
const out=process.env.JD_OUTPUT||'evidence/switchboard-exit';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 for(const chip of ['quiet','force']){
  const c=await browser.newContext({viewport:{width:1152,height:648},offline:true,reducedMotion:'reduce'});
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const s=createCombat(chip);s.room=2;s.player.x=817;s.player.y=154;s.guards=[];s.cleared=[];
  // A serialized v1 checkpoint at the last bridge; no state edits after load.
  await p.addInitScript(c=>localStorage.setItem('judgement-day:cassette-1:v1',JSON.stringify({v:1,chapter:'heat',chip:c.chip,streetX:47,news:true,pack:false,ada:true,honesty:0,truth:false,combat:c,elapsed:1400})),s);
  await p.goto(where.href);
  await p.waitForFunction(()=>window.judgementCassette?.combat.room===2);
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
