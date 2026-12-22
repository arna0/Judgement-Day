/** Focused presentation regression: restore a real Heat checkpoint, then use OS-style
 * input in the offline client. It does not prove the unscripted encounter sequence. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {createCombat,advanceCombatRoom} from '../src/act-one-combat.ts';
const reduced=!!process.env.JD_REDUCED;
const file=process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html',output=process.env.JD_OUTPUT||('evidence/chrono-overhaul'+(reduced?'-reduced':''));
const u=pathToFileURL(resolve(file));u.search='?test=expanded';await mkdir(output,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 const context=await b.newContext({viewport:{width:1152,height:648},offline:true,reducedMotion:reduced?'reduce':'no-preference'});
 const p=await context.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const sim=createCombat('quiet');sim.status='exit';advanceCombatRoom(sim);sim.player.x=130;
 await p.addInitScript(c=>{
  localStorage.setItem('judgement-day:cassette-1:v1',JSON.stringify({v:1,chapter:'heat',chip:'quiet',streetX:48,news:true,pack:false,ada:true,honesty:0,truth:false,combat:c,elapsed:1500}));
  let ms=0,callbacks=[];Object.defineProperty(performance,'now',{value:()=>ms});
  window.requestAnimationFrame=f=>callbacks.push(f);window.__run=n=>{for(let i=0;i<n;i++){
     ms+=1000/60+.00001;const batch=callbacks;callbacks=[];for(const f of batch)f(ms);
  }};
  const filters=[];
  const fn=AudioContext.prototype.createBiquadFilter;
  AudioContext.prototype.createBiquadFilter=function(...args){const n=fn.apply(this,args);
    const set=n.frequency.setTargetAtTime.bind(n.frequency);n.frequency.setTargetAtTime=(v,...rest)=>{filters.push(v);return set(v,...rest)};return n};
  window.__filterTargets=filters;
 },sim);
 await p.goto(u.href);
 const frames=n=>p.evaluate(n=>window.__run(n),n),state=()=>p.evaluate(()=>window.judgementCassette);
 const save=async id=>{
  const s=await state();assert.equal(s.chapter,'heat');assert.equal(s.combat.room,1);
  await p.screenshot({path:output+'/'+id+'.png'});
 };
 await frames(2);await p.keyboard.down('KeyD');await frames(10);await save('01-before');
 const start=(await state()).combat;
 await p.keyboard.down('KeyK');await frames(5);await save('02-trigger');
 assert.equal((await state()).combat.chronoActive,true);
 await frames(24);await save('03-exposure');
 const held=(await state()).combat;
 const ratio=(held.worldTime-start.worldTime)/(held.tick-start.tick);
 if(!process.env.JD_BASELINE)assert.ok(Math.abs(ratio-.25)<1e-8,'world advanced at quarter speed while the game processed normal input frames');
 const on=await p.evaluate(()=>window.__filterTargets.slice());
 if(!process.env.JD_BASELINE)assert.ok(on.includes(400),'actual WebAudio world mix low-pass was set to 400 Hz during K');
 await p.keyboard.up('KeyK');await frames(14);
 assert.equal((await state()).combat.chronoActive,false);
 await save('04-released');await p.keyboard.up('KeyD');
 const released=(await state()).combat;
 const normalRatio=(released.worldTime-held.worldTime)/(released.tick-held.tick);
 assert.ok(Math.abs(normalRatio-1)<1e-8,'released K restores normal world speed');
 const targets=await p.evaluate(()=>window.__filterTargets.slice());
 if(!process.env.JD_BASELINE)assert.ok(targets.slice(on.length).includes(5000),'release actually reopens the WebAudio filter');
 const stats={room:released.room,view:'actual offline canvas, seeded checkpoint, normal keyboard input',reducedMotion:reduced,
  worldTicksPerFrame:{holding:ratio,released:normalRatio},filters:targets,errors};
 assert.deepEqual(errors,[]);await writeFile(output+'/chrono-fx-proof.json',JSON.stringify(stats,null,2));console.log(stats);
 await context.close();
}finally{await b.close()}
