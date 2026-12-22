// Isolated input-boundary test, not a substitute for the fresh campaign runs.
// Start from a new room-zero save and drive actual browser keyboard, mouse and touch.
import assert from 'node:assert/strict';
import {installFilterRoom} from './filter-room-fixture.mjs';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {createCombat,combatInteraction} from '../src/act-one-combat.ts';
import {installCaptureClock} from './fixed-capture-clock.mjs';
const file=resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html'),url=pathToFileURL(file);url.search='?test=expanded';
const source=createHash('sha256').update(await readFile(file)).digest('hex'),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-gpu']});
const get=p=>p.evaluate(()=>window.judgementCassette),frame=(p,n)=>p.evaluate(n=>window.__teaserRAF(n),n);
const lastAttack=s=>s.events.findLast(e=>e.type==='attack');
async function start(mobile){
 const cx=await browser.newContext({offline:true,viewport:{width:720,height:405},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
 const p=await cx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const c=createCombat('quiet');await installFilterRoom(p,c);
 await p.addInitScript(installCaptureClock);await p.goto(url.href);await frame(p,1);return {cx,p,errors};
}
try{
 const {cx,p,errors}=await start(false),r=await p.locator('#a1-screen').boundingBox();
 const idleSight=await p.locator('.game').evaluate(el=>el.classList.contains('a1-sighted'));
 assert.equal(idleSight,false,'restoring an untouched keyboard checkpoint must not draw half a mouse sight at (0,0)');
 await p.keyboard.down('KeyW');await p.keyboard.down('KeyJ');await frame(p,2);await p.keyboard.up('KeyJ');await p.keyboard.up('KeyW');
 let a=lastAttack(await get(p));assert.deepEqual([a.dx,a.dy],[0,-1]);await frame(p,24);
 await p.mouse.move(r.x+r.width*.02,r.y+r.height*.16);await p.keyboard.down('KeyD');await p.keyboard.down('KeyJ');await frame(p,1);await p.keyboard.up('KeyD');await p.keyboard.up('KeyJ');
 a=lastAttack(await get(p));assert.deepEqual([a.dx,a.dy],[1,0],'J honors movement, not a left-behind mouse');
 assert.equal(await p.locator('.game').evaluate(el=>el.classList.contains('a1-sighted')),false,'J returns to keyboard aiming');assert.deepEqual(errors,[]);await cx.close();
 const remap=await start(false),game=remap.p;
 const step=n=>frame(game,n),tapKey=async key=>{await game.keyboard.down(key);await step(1);await game.keyboard.up(key);await step(1)};
 await game.keyboard.down('KeyD');for(let i=0;i<100&&combatInteraction((await get(game)).combat)!=='pickup';i++)await step(1);
 await game.keyboard.up('KeyD');await tapKey('KeyE');let carry=(await get(game)).combat.env.held;assert(carry,'E picks up a real object');
 assert.match(await game.locator('#a1-hand').textContent(),/\[F\]/,'carried-item HUD advertises F, not Q');
 const kb=game.keyboard;await kb.down('ShiftLeft');await kb.down('ShiftRight');await step(1);
 let current=await get(game);assert(current.combat.chronoActive);const before=current.combat.worldTime;await step(4);
 assert.equal((await get(game)).combat.worldTime-before,1,'four real control updates advance the world exactly one tick while Shift is held');
 await kb.up('ShiftRight');await step(1);assert((await get(game)).combat.chronoActive,'releasing one Shift cannot cancel another');
 await tapKey('KeyQ');current=await get(game);assert(current.combat.chronoActive&&current.combat.player.dashTicks>0,'Q slides while Shift stays held');
 assert.equal(current.combat.env.held,carry,'Q does not throw a carried item');assert(!current.events.some(e=>e.type==='prop-throw'));
 // Keyboard and mouse can overlap and release independently.
 await game.mouse.down({button:'right'});await kb.up('ShiftLeft');await step(1);assert((await get(game)).combat.chronoActive);
 await game.mouse.up({button:'right'});await step(1);assert(!(await get(game)).combat.chronoActive);
 await kb.down('ShiftRight');await step(2);assert((await get(game)).combat.chronoActive);await kb.up('ShiftRight');await step(1);
 await kb.down('KeyK');await step(2);assert((await get(game)).combat.chronoActive,'existing K alias remains available');await kb.up('KeyK');await step(20);
 const slides=(await get(game)).events.filter(e=>e.type==='dash').length;await tapKey('KeyF');current=await get(game);
 assert(!current.combat.env.held);assert(current.events.some(e=>e.type==='prop-throw'));assert.equal(current.events.filter(e=>e.type==='dash').length,slides,'F is never slide');
 assert(await game.locator('#a1-hand').isHidden());assert.deepEqual(remap.errors,[]);await remap.cx.close();
 const m=await start(true),c=await m.cx.newCDPSession(m.p),rr=await m.p.locator('#a1-screen').boundingBox(),hold=await m.p.locator('[data-job=chrono]').boundingBox();assert(hold);
 for(const [job,key] of [['dash','Q'],['throw','F'],['chrono','Shift']])assert((await m.p.locator('[data-job='+job+']').textContent()).includes(key),'touch legend matches '+key);
 const tick=async n=>frame(m.p,n),hero=(await get(m.p)).combat.player,cent={x:hold.x+hold.width/2,y:hold.y+hold.height/2,id:1,radiusX:3,radiusY:3};
 const target={x:rr.x+(hero.x+52)*rr.width/384,y:rr.y+(hero.y-68)*rr.height/216,id:2,radiusX:3,radiusY:3};
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[cent]});await tick(2);assert((await get(m.p)).combat.chronoActive);
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[cent,target]});await tick(1);
 const state=await get(m.p);a=lastAttack(state);assert(state.combat.chronoActive);assert(a.dx>.67&&a.dy<-.67,'2nd touch aims an upward diagonal during held Chrono');
 await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await tick(28);assert(!(await get(m.p)).combat.chronoActive);
 await m.p.keyboard.down('KeyD');for(let i=0;i<100&&combatInteraction((await get(m.p)).combat)!=='pickup';i++)await tick(1);await m.p.keyboard.up('KeyD');
 const tap=async job=>{const b=await m.p.locator('[data-job='+job+']').boundingBox();assert(b);await m.p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);await tick(2)};
 await tap('interact');assert((await get(m.p)).combat.env.held);await tap('throw');
 const done=await get(m.p);assert(!done.combat.env.held);assert(done.events.some(e=>e.type==='prop-throw'));assert(!done.events.some(e=>e.type==='dash'));assert.deepEqual(m.errors,[]);await m.cx.close();
 console.log(JSON.stringify({source,fixture:'room-zero; no position or actor mutation during run',desktop:{initialReticle:idleSight,keyboardUp:true,keyboardOverridesParkedMouse:true,bothShiftsQuarterTime:true,QslidesWithoutThrow:true,FthrowsWithoutSlide:true,ShiftAndRMBReleaseIndependently:true,Kalias:true},touch:{simultaneousChronoAndAimedTap:true,pickupThrowWithoutDash:true},errors:[]}));
}finally{await browser.close()}
