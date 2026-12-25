// Ordinary physical input from a new quiet save. Holding D through a legal room
// transition must continue movement, but an OS key-repeat on the E that opened
// the door must not silently pick a floor item up in the next room.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {installCaptureClock} from '../scripts/fixed-capture-clock.mjs';
import {buttons} from '../scripts/qa-quality-player.mjs';
import {combatInteraction} from '../src/act-one-combat.ts';
const file=resolve(process.argv[2]||'dist/Judgement-Day-Cassette-I.html'),url=pathToFileURL(file);url.search='?fresh&test=expanded';
const hash=createHash('sha256').update(await readFile(file)).digest('hex'),browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-gpu']});
try{
 const page=await browser.newPage({offline:true,viewport:{width:768,height:432}}),err=[];page.on('pageerror',e=>err.push(e.message));
 await page.addInitScript(installCaptureClock);await page.goto(url.href);const frames=n=>page.evaluate(n=>window.__teaserRAF(n),n),st=()=>page.evaluate(()=>window.judgementCassette);
 const key=async k=>{await page.keyboard.down(k);await frames(1);await page.keyboard.up(k);await frames(1);};
 async function street(){for(let t=0;t<300;t++){const s=await st();if(s.chapter==='street')return;
  if(s.chapter==='interrupt')await key('Digit2');else if(s.chapter==='implant')await key('Digit1');else if(await page.locator('#a1-choice-promise').count())await key('Digit2');else await key('Enter');}throw Error('no street');}
 async function to(x){await page.keyboard.down('KeyD');for(let i=0;i<200&&(await st()).x<x;i++)await frames(4);await page.keyboard.up('KeyD');}
 await frames(1);await street();await to(670);await key('KeyE');await street();await to(1007);await key('KeyE');
 for(let t=0;t<65&&(await st()).chapter!=='heat';t++)await frames(4);
 const held=new Set(),keys={left:'KeyA',right:'KeyD',jump:'Space',crouch:'KeyS',dash:'KeyQ',attack:'KeyJ',interact:'KeyE',chrono:'ShiftLeft'};
 let s=await st();assert.equal(s.combat.room,0);
 for(let t=0;t<650;t++){const c=s.combat;if(c.room===1)break;const v=buttons(c,'lower');
  for(const [b,k] of Object.entries(keys))if(!v[b]&&held.delete(b))await page.keyboard.up(k);
  for(const [b,k] of Object.entries(keys))if(v[b]&&!held.has(b)){held.add(b);await page.keyboard.down(k);}
  await frames(1);s=await st();assert.equal(s.chapter,'heat');
 }
 assert.equal(s.combat.room,1);assert(held.has('right')&&held.has('interact'),'opened exit with D and E held');
 const entrance=s.combat.player.x;await frames(20);s=await st();
 assert(s.combat.player.x-entrance>28,'holding D without a second keydown must continue from the door, delta='+String(s.combat.player.x-entrance));
 while(s.combat.player.x<85){await frames(1);s=await st();}
 await page.keyboard.up('KeyD');await frames(6);s=await st();assert.equal(s.combat.player.vx,0);const stop=s.combat.player.x;
 assert.equal(combatInteraction(s.combat),'pickup');assert.equal(s.combat.env.held,null);
 // Playwright repeats a down event for an already held key, like an OS repeat.
 await page.keyboard.down('KeyE');await frames(3);s=await st();
 assert.equal(s.combat.player.x,stop);assert.equal(s.combat.env.held,null,'held/repeated exit E must not pick up the corridor wrench');
 await page.keyboard.up('KeyE');await frames(2);await key('KeyE');s=await st();assert.equal(s.combat.env.held,'loose-1-0','only a fresh E picks up');
 assert.equal(s.combat.room,1);assert.deepEqual(err,[]);console.log(JSON.stringify({hash,entrance,stopped:stop,heldE:'disarmed',freshE:s.combat.env.held,errors:err}));
}finally{await browser.close()}
