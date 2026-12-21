import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const file=process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html';
const out=process.env.JD_OUTPUT||'evidence/hands';
const url=new URL(pathToFileURL(resolve(file)));url.search='?test=expanded&fresh';
await mkdir(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 const p=await b.newPage({viewport:{width:1152,height:648},offline:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const now=new Date('2026-02-04T10:00:00Z');
 await p.clock.install({time:now});await p.clock.pauseAt(new Date(+now+1000));
 await p.goto(url.href);await p.clock.runFor(64);
 async function input(key){await p.keyboard.press(key);await p.clock.runFor(32)}
 async function capture(label,shot,time){
  await p.clock.runFor(time);assert.equal(await p.evaluate(()=>window.judgementCassette.shot),shot,label);
  const content=await p.evaluate(()=>document.querySelector('#a1-screen').toDataURL('image/png').split(',')[1]);
  await writeFile(out+'/'+label+'-native.png',Buffer.from(content,'base64'));
  await p.screenshot({path:out+'/'+label+'.png'});
 }
 await input('Enter');await capture('wide','wide_room',370);
 await input('Enter');assert.equal(await p.evaluate(()=>window.judgementCassette.shot),'closeup_tape');
 await input('Enter');await capture('hands','closeup_hands',210);
 await input('Enter');await capture('eye','closeup_eye',565);
 await input('Enter');await input('Enter');await input('Enter');
 assert.equal(await p.evaluate(()=>window.judgementCassette.chapter),'interrupt');
 await input('Digit1');await capture('slam','closeup_hands',360);
 await input('Enter');await capture('react','wide_room',420);
 await input('Enter');assert.deepEqual(errors,[]);
 console.log('Five consistent in-game frames: wide, hands, temple gesture, table strike and reaction. Interruption still works.');
}finally{await b.close()}
