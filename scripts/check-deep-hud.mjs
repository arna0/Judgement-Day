/** Targeted presentation/input assertions on ordinary Chromium rendering. Fixtures restore a
 * room checkpoint; they never mutate a running game. This is not a claim of a full playthrough. */
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
import {createCombat,advanceCombatRoom} from '../src/act-one-combat.ts';
import {installFilterRoom} from './filter-room-fixture.mjs';
import {installCaptureClock} from './fixed-capture-clock.mjs';
const file=resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html'),url=pathToFileURL(file);url.search='?test=expanded';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const out=process.env.JD_OUTPUT?resolve(process.env.JD_OUTPUT):null;if(out)await mkdir(out,{recursive:true});
const proof={artifact:createHash('sha256').update(await readFile(file)).digest('hex'),scenarios:[]};
async function play(c,reduce,body){
 const ctx=await browser.newContext({offline:true,viewport:{width:1152,height:648},reducedMotion:reduce?'reduce':'no-preference'});
 try{
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(installCaptureClock);await installFilterRoom(page,c);await page.goto(url.href);
  const f=n=>page.evaluate(n=>window.__teaserRAF(n),n),get=()=>page.evaluate(()=>window.judgementCassette);
  const pixels=()=>page.evaluate(()=>{const c=document.querySelector('#a1-screen'),p=c.getContext('2d'),v=window.judgementCassette.view,t=v?.glyph;
   if(!t)return null;
   const l=Math.round((t.x-v.camera)*v.width/384+v.left)-5,top=Math.round(t.y*v.height/216+v.top)-10;
   const b=p.getImageData(l,top,11,11).data;let letters=0;
   for(let i=0;i<b.length;i+=4)if(b[i]===255&&b[i+1]===224&&b[i+2]===177)letters++;
   return {l,top,letters,pixelGrid:!p.imageSmoothingEnabled};
  });
  const shot=async name=>{if(out)await page.screenshot({path:join(out,name+'.png')})};
  const press=async key=>{await page.keyboard.down(key);await f(1);await page.keyboard.up(key);await f(1)};
  await body({page,f,get,shot,pixels,press});assert.deepEqual(errors,[]);
 }finally{await ctx.close()}
}
const pulse=(s,dx,vy=0)=>{const p=s.player;s.projectiles.push({id:++s.shotId,owner:'relay-02',x:p.x+dx,y:p.y-16,vx:-2.5,vy,ttl:128,reflected:false})};
try{
 const at=createCombat('quiet');at.status='exit';advanceCombatRoom(at);at.status='exit';advanceCombatRoom(at);at.player.x=164;
 await play(at,false,async({page,f,get,shot,pixels,press})=>{
  await f(1);let s=await get();assert.equal(s.chapter,'heat');assert.equal(s.view.glyph.id,'pickup');assert.equal(s.view.glyph.key,'E');
  assert.equal(await page.locator('#a1-cue').isVisible(),false);assert.match(await page.locator('#a1-action-text').textContent(),/бутылку/);
  const box=await pixels();assert(box.pixelGrid);assert.equal(box.letters,10);await shot('01-native-key');
  const rect=await page.locator('#a1-screen').boundingBox();
  await page.mouse.move(rect.x+350*rect.width/384,rect.y+122*rect.height/216);await f(30);
  s=await get();const lead=s.view.lead;assert(lead>38&&lead<=40);assert.equal(s.view.width,384);
  await page.keyboard.down('ShiftLeft');await f(2);assert((await get()).combat.chronoActive);
  // Click in the upper field relative to the last rendered frame. The upper-body aim
  // must follow the screen, not an old camera position anchored to the player's sole.
  const pos=await get(),X=(pos.combat.player.x-pos.view.camera)*pos.view.width/384+pos.view.left+33,Y=(pos.combat.player.y-16)*pos.view.height/216+pos.view.top-42;
  await page.mouse.move(rect.x+X*rect.width/384,rect.y+Y*rect.height/216);await page.mouse.down({button:'left'});await f(1);await page.mouse.up({button:'left'});
  const strike=(await get()).events.findLast(e=>e.type==='attack');assert(strike&&strike.dy<-.70&&strike.dx>.52&&strike.dx<.69);assert.equal((await get()).view.glyph,null);await shot('02-no-combat-box');
  await page.keyboard.up('ShiftLeft');await f(16);await press('KeyQ');assert((await get()).combat.player.dashTicks>0);assert.equal((await get()).view.glyph,null);
  proof.scenarios.push({case:'switchboard accessibility + native glyph / hidden in CQC and slide / exact mouse aim',lead,box,vector:[strike.dx,strike.dy]});
 });
 for(const reduce of [false,true]){
  const s=createCombat('quiet');s.player.x=71;pulse(s,18);
  await play(s,reduce,async({page,f,get,shot})=>{
   await page.mouse.down({button:'right'});await f(1);await page.keyboard.down('KeyJ');await f(1);await page.keyboard.up('KeyJ');
   const a=await get(),parry=a.events.find(e=>e.type==='parry');assert(parry,a.events.map(e=>e.type).join(','));
   assert(a.combat.chronoActive);assert(a.combat.hitStopTicks>0);
   assert.equal(a.view.flash,!reduce);assert.equal(a.view.width>384,!reduce);assert.equal(a.view.glyph,null);
   await shot(reduce?'04-reduced-parry':'03-parry-in-stop');
   await f(2);const b=await get();assert(!b.view.flash);assert(b.combat.hitStopTicks>0);
   await f(8);assert.equal((await get()).view.width,384);await page.mouse.up({button:'right'});
   proof.scenarios.push({case:reduce?'reduced: no inversion/zoom':'parry with hit-stop, inversion and zoom',freeze:a.combat.hitStopTicks,zoom:a.view.width/384,flash:a.view.flash});
  });
 }
 for(const skip of [false,true]){
  const s=createCombat('quiet');s.player.x=72;pulse(s,4);
  await play(s,false,async({page,f,get,shot})=>{
   await f(1);assert.equal((await get()).chapter,'rewind');const line=await page.locator('#a1-line').textContent();assert(line);
   await f(17);await page.mouse.click(344,322);assert.equal((await get()).chapter,'rewind','early click cannot skip');
   if(skip){await f(1);await page.mouse.click(344,322)}else{await f(36);assert.equal((await get()).chapter,'rewind');await f(1)}
   const back=await get();assert.equal(back.chapter,'heat');assert.equal(back.combat.slips,1);assert.equal(back.combat.player.hp,1);
   await f(4);const again=await get();assert(!again.events.some(e=>e.type==='attack'));assert.equal(again.combat.projectiles.length,0);
   proof.scenarios.push({case:skip?'rewind: click after 18 ticks':'rewind: 54 ticks automatic',line});
  });
 }
 if(out)await writeFile(join(out,'deep-hud-proof.json'),JSON.stringify(proof,null,2));console.log(JSON.stringify(proof,null,2));
}finally{await browser.close()}
