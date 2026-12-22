/** Two real routes (Котельная, or JD_SCENE=airlock): default authored enemies from the entrance.
 * Only Playwright keyboard and mouse move the character. No substitutions or runtime writes.
 * Record the exact frames and game audio if JD_RECORD is supplied. */
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
import {createCombat,advanceCombatRoom,combatInteraction} from '../src/act-one-combat.ts';
import {installFilterRoom} from './filter-room-fixture.mjs';
import {installCaptureClock} from './fixed-capture-clock.mjs';
const scene=process.env.JD_SCENE==='airlock'?'airlock':'boiler',room=scene==='airlock'?0:3;
const chip=process.env.JD_CHIP==='quiet'?'quiet':'force',file=resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html'),url=pathToFileURL(file);url.search='?test=expanded';
const movie=process.env.JD_RECORD?resolve(process.env.JD_RECORD):null,out=process.env.JD_OUTPUT?resolve(process.env.JD_OUTPUT):null,tmp=movie?await mkdtemp(join(tmpdir(),'jd-boiler-film-')):null;
if(out)await mkdir(out,{recursive:true});if(movie)await mkdir(dirname(movie),{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
try{
 const ctx=await b.newContext({offline:true,viewport:{width:1152,height:648},deviceScaleFactor:1,reducedMotion:'no-preference'}),page=await ctx.newPage(),cdp=await ctx.newCDPSession(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const s=createCombat(chip);for(let i=0;i<room;i++){s.status='exit';advanceCombatRoom(s)}
 await installFilterRoom(page,s);await page.addInitScript(installCaptureClock);await page.goto(url.href);
 const area=await page.locator('#a1-screen').boundingBox(),get=()=>page.evaluate(()=>window.judgementCassette);
 let n=0,frames=0;
 const proof={artifact:createHash('sha256').update(await readFile(file)).digest('hex'),source:(room?'Котельная':'Шлюз')+', штатная точка входа',chip,waypoints:[]};
 const capture=async()=>{const o=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true});await writeFile(join(tmp,String(n++).padStart(5,'0')+'.png'),Buffer.from(o.data,'base64'))};
 async function f(count){for(let j=0;j<count;){const step=movie?Math.min(2-(frames%2),count-j):count-j;j+=step;frames+=step;await page.evaluate(n=>window.__teaserRAF(n),step);if(movie&&!(frames%2))await capture()}}
 const mark=async(k)=>{const v=await get();proof.waypoints.push({k,tick:v.combat.tick,x:Math.round(v.combat.player.x),hp:v.combat.player.hp,weapon:v.combat.player.weapon?.kind??null,room});if(out)await page.screenshot({path:join(out,scene+'-'+chip+'-'+k+'.png')});return v};
 const wait=async(cond,max=360)=>{for(let i=0;i<=max;i++){const v=await get();assert.equal(v.chapter,'heat','route must not slip: '+v.combat.lastSlip);if(cond(v))return v;if(i<max)await f(1)}const q=await get();throw Error('Waypoint not reached '+JSON.stringify([q.combat.player.x,q.combat.guards[0].x,q.events.slice(-7)]))};
 const aim=async(x,y)=>{const v=(await get()).view;await page.mouse.move(area.x+((x-v.camera)*v.width/384+v.left)*area.width/384,area.y+(y*v.height/216+v.top)*area.height/216)};
 const tap=async key=>{await page.keyboard.down(key);await f(1);await page.keyboard.up(key)};
 const fire=async()=>{await page.mouse.down({button:'left'});await f(1);await page.mouse.up({button:'left'})};
 const event=(v,type)=>v.events.findLast(e=>e.type===type);
 if(scene==='airlock'){
  await f(1);await page.keyboard.down('KeyD');await wait(s=>s.combat.player.x>=55);await tap('KeyQ');await f(4);await tap('Space');await f(25);
  let q=await mark('wall');assert(q.combat.player.motion.state==='WALL_SLIDE');assert(q.events.some(e=>e.type==='jump'));
  await page.keyboard.up('KeyD');await page.keyboard.down('KeyA');await f(4);await page.keyboard.up('KeyA');await f(18);
  q=await get();let p=q.combat.player,g=q.combat.guards[0];await aim(g.x,g.y-18);await fire();await f(13);q=await mark('breach');
  assert(q.events.some(e=>e.type==='door-breach'));assert(q.events.some(e=>e.type==='door-impact'));assert(q.events.some(e=>e.type==='steam'));
  await page.keyboard.down('KeyD');await wait(s=>combatInteraction(s.combat)==='takedown');await page.keyboard.up('KeyD');
  await tap('KeyE');await f(17);await page.keyboard.down('KeyD');await wait(s=>combatInteraction(s.combat)==='weapon');await page.keyboard.up('KeyD');
  await tap('KeyE');await f(2);q=await mark('pistol');assert.equal(q.combat.player.weapon.kind,'pistol');
  await page.keyboard.down('KeyD');await f(20);await page.keyboard.up('KeyD');await page.keyboard.down('KeyA');await f(5);
  p=(await get()).combat.player;await aim(p.x-42,p.y-43);await fire();await f(10);await page.keyboard.up('KeyA');
  await page.keyboard.down('KeyD');await tap('KeyQ');await f(4);await tap('Space');await f(16);q=await mark('jump');assert(!q.combat.player.grounded);
  p=q.combat.player;await aim(p.x+36,p.y-17);await fire();await f(30);
  await tap('KeyF');await f(12);await page.keyboard.up('KeyD');q=await get();
  assert.equal(q.combat.player.weapon,null);assert(q.events.some(e=>e.type==='weapon-throw'));assert.equal(q.stat.retries,0);
  proof.kills=q.stat.kills;proof.stuns=q.stat.stuns;proof.slips=q.stat.retries;assert.deepEqual(errors,[]);
 }else{
 await f(1);await page.keyboard.down('KeyD');await wait(v=>combatInteraction(v.combat)==='pickup');await tap('KeyE');
 await wait(v=>v.combat.player.x>=276);
 let q=await get(),g=q.combat.guards[0];await aim(g.x,g.y-28);await tap('KeyF');
 q=await wait(v=>v.combat.guards[0].stunTicks>0);assert(event(q,'prop-hit'));await mark('stagger');
 await tap('KeyQ');await f(12);await wait(v=>combatInteraction(v.combat)==='takedown',35);await page.keyboard.up('KeyD');
 await tap('KeyE');q=await mark('takedown');assert(event(q,'takedown'));assert(q.view.width>384);
 await f(16);await wait(v=>combatInteraction(v.combat)==='weapon',32);await tap('KeyE');await f(2);
 q=await mark('pickup');assert.equal(q.combat.player.weapon?.kind,'shotgun');assert.equal(q.combat.player.weapon.ammo,4);
 await page.keyboard.down('Space');await f(1);await page.keyboard.up('Space');await page.keyboard.down('KeyD');await f(4);
 q=await get();let p=q.combat.player;await aim(p.x+8,p.y+28);await fire();
 q=await mark('discharge');assert(event(q,'weapon-shot'));assert.equal(q.combat.player.weapon.ammo,3);assert(q.combat.player.vy < -4);
 assert.equal(q.combat.player.hp,1);assert.equal(q.combat.slips,0);
 await f(27);await page.keyboard.up('KeyD');q=await get();p=q.combat.player;await aim(p.x+54,p.y-41);await fire();await f(12);
 await tap('KeyF');await f(16);q=await mark('throw');assert(event(q,'weapon-throw'));assert.equal(q.combat.player.weapon,null);
 assert.equal(q.stat.kills,chip==='force'?1:0);assert.equal(q.stat.stuns,chip==='quiet'?1:0);
 // The mandatory investigation after the encounter is still available, not replaced by combat.
 await page.keyboard.down('KeyD');
 q=await wait(v=>v.combat.filterSeen||v.combat.env.doors.some(d=>d.state==='closed'&&Math.abs(d.x-v.combat.player.x)<=17&&Math.abs(d.y-v.combat.player.y)<12),210);
 if(!q.combat.filterSeen){const leaf=q.combat.env.doors[0];await aim(leaf.x,leaf.y-18);await fire();await wait(v=>v.combat.filterSeen,210)}
 await page.keyboard.up('KeyD');q=await mark('filter');
 assert(event(q,'filter'));assert.match(await page.locator('#a1-thought-text').textContent(),/./);
 assert.deepEqual(errors,[]);proof.kills=q.stat.kills;proof.stuns=q.stat.stuns;proof.slips=q.stat.retries;
 }
 if(movie){
  const sound=await page.evaluate(()=>window.__teaserSound());await writeFile(join(tmp,'game.wav'),Buffer.from(sound,'base64'));
  execFileSync('ffmpeg',['-v','error','-y','-framerate','30','-i',join(tmp,'%05d.png'),'-i',join(tmp,'game.wav'),'-map','0:v','-map','1:a','-t',String(n/30),'-vf','format=yuv420p','-af','volume=5,alimiter=level_in=1:limit=0.88:level=0','-c:v','libx264','-crf','18','-threads','2','-preset','fast','-c:a','aac','-b:a','128k','-movflags','+faststart',movie]);
  execFileSync('ffmpeg',['-v','error','-i',movie,'-f','null','-']);proof.duration=n/30;
 }
 if(out)await writeFile(join(out,scene+'-'+chip+'.json'),JSON.stringify(proof,null,2));console.log(JSON.stringify(proof));
}finally{await b.close()}
