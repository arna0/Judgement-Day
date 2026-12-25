// Native-canvas crops with no character stand-ins, teleporting or injected inventory.
// Run the same keyboard route from a fresh cassette against each standalone.
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {installCaptureClock} from '../scripts/fixed-capture-clock.mjs';

const build=process.argv[2]||'dev',out=resolve(process.argv[3]||'evidence/quality-motion/final');
await mkdir(out,{recursive:true});const server=build==='dev'?await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'}):null;
await server?.listen();const url=server?server.resolvedUrls.local[0]:pathToFileURL(resolve(build)).href;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-gpu','--no-zygote']});
try{
 const page=await browser.newPage({viewport:{width:768,height:432},reducedMotion:'no-preference'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(installCaptureClock);await page.goto(url+'?test=expanded&fresh');
 const f=n=>page.evaluate(n=>window.__teaserRAF(n),n),sample=()=>page.evaluate(()=>{const s=window.judgementCassette,p=s.combat?.player;
  return {chapter:s.chapter,x:s.x,room:s.combat?.room,px:p?.x,y:p?.y,phase:p?.attackPhase,attack:p?.attackFrame,pose:p?.motion?.state,gait:p?.motion?.gait,camera:s.view?.camera??0};});
 async function key(k){await page.keyboard.down(k);await f(1);await page.keyboard.up(k);await f(1)}
 async function toStreet(){for(let i=0;i<240;i++){const s=await sample();if(s.chapter==='street')return;
  if(s.chapter==='interrupt')await key('Digit2');else if(s.chapter==='implant')await key('Digit1');
  else if(await page.locator('#a1-choice-promise').count())await key('Digit2');else await key('Enter');
 }throw Error('unreached street: '+JSON.stringify(await sample()));}
 async function streetWalk(x){await page.keyboard.down('KeyD');for(let n=0;n<280&&(await sample()).x<x;n++)await f(3);await page.keyboard.up('KeyD');}
 await f(2);await toStreet();await streetWalk(670);await key('KeyE');await toStreet();await streetWalk(1007);await key('KeyE');
 for(let i=0;i<65&&(await sample()).chapter!=='heat';i++)await f(4);
 assert.equal((await sample()).room,0);await f(1);
 // Leave the bottle's contextual E marker outside the crop, without mutating
 // the scene or hiding any HUD. This is one non-combat stretch of the airlock.
 await page.keyboard.down('KeyD');for(let t=0;t<100&&(await sample()).px<104;t++)await f(2);
 await page.keyboard.up('KeyD');await f(12);const shots=[];
 async function snap(label,s){const img=await page.locator('#a1-screen').evaluate((cv,s)=>{
  const dst=document.createElement('canvas');dst.width=52;dst.height=41;
  const ctx=dst.getContext('2d');ctx.imageSmoothingEnabled=false;
  ctx.drawImage(cv,Math.round(s.px-s.camera)-24,Math.round(s.y)-39,52,41,0,0,52,41);return dst.toDataURL('image/png').split(',')[1];},s);
  await writeFile(resolve(out,label+'.png'),Buffer.from(img,'base64'));shots.push({label,...s});}
 await page.keyboard.down('KeyD');const seen=new Set();
 for(let i=0;i<45&&seen.size<8;i++){await f(1);const s=await sample(),cell=Math.floor(s.gait/4.5)%8;if(s.pose==='RUN'&&!seen.has(cell)){seen.add(cell);await snap('walk-'+cell,s)}}
 assert.equal(seen.size,8);await page.keyboard.up('KeyD');await f(12);
 await page.keyboard.down('KeyJ');await f(1);await page.keyboard.up('KeyJ');const first=await sample();await snap('hit-00',first);
 for(let t=1;t<25;t++){await f(1);const q=await sample();if(t>3&&q.phase==='idle')break;await snap('hit-'+('0'+t).slice(-2),q)}
 assert.deepEqual(errors,[]);await writeFile(resolve(out,'sequence.json'),JSON.stringify(shots,null,2));console.log(out,shots.length,JSON.stringify(shots.filter(x=>x.label.startsWith('hit')).map(x=>[x.phase,x.px])));
}finally{await browser.close();await server?.close();}
