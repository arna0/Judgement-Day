/** Offline keyboard verification. Both short encounters start from test checkpoints. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {createCombat} from '../src/act-one-combat.ts';
import {installFilterRoom} from './filter-room-fixture.mjs';
import {installCaptureClock} from './fixed-capture-clock.mjs';

function scene(t){
 const s=createCombat(t?'quiet':'force');
 s.env.doors[0].state='open';
 const g=s.guards[0];
 if(t){
  s.player.x=122;Object.assign(g,{x:288,left:276,right:300});
  s.projectiles=[{id:27,x:301,y:168,vx:-2.1,vy:0,owner:g.id,reflected:false,ttl:140}];
 }else Object.assign(g,{x:107,y:151,left:101,right:164});
 return s;
}
const actions=[
 {0:['KeyD'],9:['KeyD','Space'],10:['KeyD'],27:['KeyD','KeyS','KeyJ'],28:['KeyD'],30:['KeyA','Space'],34:['KeyA'],41:[],48:['KeyD','KeyS','KeyJ'],50:['KeyD'],71:['KeyA'],78:['KeyA','KeyQ'],81:['KeyA'],88:[]},
 {0:['KeyD'],10:['KeyD','KeyQ'],12:['KeyD'],26:['KeyD','KeyJ'],27:['KeyD'],28:['KeyD','KeyQ'],31:['KeyD'],39:['KeyD','Space'],42:['KeyD'],62:['KeyD','KeyS','KeyJ'],64:['KeyD'],78:[]}
];
const url=pathToFileURL(resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html'));
url.search='?test=expanded';
const out=process.env.JD_OUTPUT;
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
try{
 for(const [index,sequence] of actions.entries()){
  const ctx=await browser.newContext({offline:true,viewport:{width:768,height:432},reducedMotion:'no-preference'});
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(installCaptureClock);
  await installFilterRoom(page,scene(index));
  await page.goto(url.href);
  let held=[];
  for(let tick=0;tick<96;tick++){
   const next=sequence[tick]??held;
   for(const key of held)if(!next.includes(key))await page.keyboard.up(key);
   for(const key of next)if(!held.includes(key))await page.keyboard.down(key);
   held=next;
   const png=await page.evaluate(record=>{
    window.__teaserRAF(1);
    if(record)return document.querySelector('#a1-screen').toDataURL().split(',')[1];
   },!!out);
   if(png)await writeFile(resolve(out,String(index*96+tick).padStart(3,'0')+'.png'),Buffer.from(png,'base64'));
  }
  const {events,combat}=await page.evaluate(()=>window.judgementCassette);
  console.log(combat.chip,events.filter(e=>!['step','hint'].includes(e.type)).map(e=>[e.at,e.type,e.id]));
  assert.deepEqual(errors,[]);assert.equal(combat.status,'playing');
  if(index===0){
   assert.ok(events.some(e=>e.type==='jump'&&e.id==='rebound'));
   assert.equal(combat.trial.kills,1);
  }else{
   const parry=events.find(e=>e.type==='parry');
   const slides=events.filter(e=>e.type==='dash');
   assert.ok(parry&&slides.length===2&&slides[0].at<parry.at&&parry.at<slides[1].at);
   assert.equal(combat.trial.knockouts,1);
  }
  if(out)await writeFile(resolve(out,index+'.wav'),Buffer.from(await page.evaluate(()=>window.__teaserSound()),'base64'));
  await ctx.close();
 }
}finally{await browser.close()}
