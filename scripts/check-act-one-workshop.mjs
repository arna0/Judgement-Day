// Independent, fresh-save smoke: no state injection, canvas forging or room shortcut.
// JS hooks only the display clock. Q, E, LMB, jumps, Tab and both confirmation clicks
// all go through the offline client's real controls. JD_OUTPUT may preserve the frames.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {installCaptureClock} from './fixed-capture-clock.mjs';
const source=new URL(pathToFileURL(resolve(process.env.JD_HTML??'dist/Judgement-Day-Cassette-I.html')));
source.search='?test=expanded&fresh';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required']});
const dir=process.env.JD_OUTPUT;if(dir)await mkdir(dir,{recursive:true});
try{
 const ctx=await browser.newContext({offline:true,viewport:{width:1152,height:648},reducedMotion:'no-preference'});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(installCaptureClock);await page.goto(source.href);page.setDefaultTimeout(3500);
 const raf=n=>page.evaluate(n=>window.__teaserRAF(n),n),read=()=>page.evaluate(()=>window.judgementCassette);
 const key=async k=>{await page.keyboard.down(k);await raf(1);await page.keyboard.up(k);await raf(1)};
 const wait=async(fn,max=320,stride=2)=>{for(let i=0;i<=max;i+=stride){const s=await read();if(fn(s))return s;if(i<max)await raf(stride)}
  const s=await read();throw Error('Workshop waypoint not reached: '+JSON.stringify([s.chapter,s.combat?.room,s.combat?.player,s.events?.slice(-3)]));};
 const dialogue=async(to)=>{for(let i=0;i<24;i++){if((await read()).chapter===to)return;await key('Enter')}throw Error('Dialogue did not reach '+to)};
 const walk=async(fn,max)=>{await page.keyboard.down('KeyD');try{return await wait(fn,max,2)}finally{await page.keyboard.up('KeyD')}};
 const snap=async name=>{if(dir)await page.screenshot({path:join(dir,name+'.png')})};
 const aim=async(x,y)=>{const s=await read(),p=s.combat.player,cam=Math.floor(Math.max(0,Math.min(470-384,p.x-150)));
  const b=await page.locator('#a1-screen').boundingBox();await page.mouse.move(b.x+(x-cam)*b.width/384,b.y+y*b.height/216)};
 await raf(1);await key('Enter');await dialogue('interrupt');await key('Digit2');await dialogue('implant');await key('Digit1');
 await walk(s=>s.chapter==='street'&&s.x>=668,550);await key('KeyE');
 for(let i=0;i<8&&!await page.locator('#a1-choice-promise').count();i++)await key('Enter');
 await key('Digit2');await dialogue('street');await walk(s=>s.x>=1004,500);await key('KeyE');
 await wait(s=>s.chapter==='heat',240,4);
 const q0=(await read()).combat.env.props[0];assert.equal(q0.kind,'bottle');
 await walk(s=>Math.abs(s.combat.player.x-q0.x)<=10,180);await raf(1);
 assert.match(await page.locator('#a1-cue').innerText(),/бутылк/);await key('KeyE');
 assert.equal((await read()).combat.env.held,q0.id);
 await aim(93,183);await key('KeyQ');
 let s=await wait(s=>s.combat.env.props[0].state==='spent',120,1);
 assert(s.events.some(e=>e.type==='prop-throw'));assert(s.events.some(e=>e.type==='prop-break'));
 assert(!s.events.some(e=>e.type==='dash'));assert(s.combat.env.noises.length>0);await snap('workshop-bottle');
 const valve=s.combat.env.valves[0];await walk(s=>s.combat.player.x>=valve.x-22,200);
 await aim(valve.x,valve.y);await page.mouse.down();await raf(1);await page.mouse.up();await raf(12);
 s=await read();assert(s.combat.env.valves[0].steamTicks>220&&s.combat.env.valves[0].spent);assert(s.events.some(e=>e.type==='steam'));
 await snap('workshop-steam');
 await key('Tab');assert((await read()).lock);
 await page.getByRole('button',{name:'Начать комнату заново',exact:true}).click();
 await page.getByRole('button',{name:'Да, начать комнату заново',exact:true}).click();await raf(1);
 s=await read();assert(!s.lock&&s.chapter==='heat'&&s.combat.room===0);assert.equal(s.combat.env.valves[0].spent,false);
 assert(s.combat.env.props.every(q=>q.state==='floor'));assert.equal(s.combat.env.noises.length,0);
 await page.keyboard.down('KeyD');await wait(s=>s.combat.player.x>66,110,1);await key('Space');
 await wait(s=>s.combat.player.grounded&&s.combat.player.y===151,90,1);await key('Space');
 await wait(s=>s.combat.player.grounded&&s.combat.player.y===124&&s.combat.player.x>=208,120,1);
 await page.keyboard.up('KeyD');await raf(1);
 assert.match(await page.locator('#a1-cue').innerText(),/тихо открыть/i);await snap('workshop-closed-leaf');
 await key('KeyE');s=await read();assert.equal(s.combat.env.doors[0].state,'open');assert(s.events.some(e=>e.type==='door-open'));
 assert.equal(s.combat.env.doors[0].victims.length,0);assert.equal(s.combat.env.noises.length,0);assert.deepEqual(errors,[]);
 console.log('Offline browser from fresh save: E pickup, Q pointer throw and impact/noise, LMB valve + steam, Tab confirmed reset and E silent upper partition verified. No page exceptions.');
}finally{await browser.close();}
