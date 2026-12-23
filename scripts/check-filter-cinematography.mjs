/** Visual proof using the unmodified offline client, real keyboard and native
 * canvas. Only the final-cue preview mounts an explicitly identified QA save:
 * it is *not* a substitute for the separate end-to-end combat route checks. */
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const source=resolve(process.env.JD_HTML??'dist/Judgement-Day-Cassette-I.html'),dir=resolve(process.env.JD_OUTPUT??'evidence/filter-cinema');
await mkdir(dir,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-gpu','--no-zygote']});
const manifest={build:createHash('sha256').update(await readFile(source)).digest('hex'),shots:[]},errors=[];
try{
 const ctx=await b.newContext({viewport:{width:1152,height:648},offline:true}),p=await ctx.newPage();
 await p.addInitScript(()=>{let now=0,raf=0,queue=new Map();Object.defineProperty(performance,'now',{value:()=>now});
 window.requestAnimationFrame=f=>(queue.set(++raf,f),raf);window.cancelAnimationFrame=id=>queue.delete(id);
 window.__filmStep=n=>{for(let j=0;j<n;j++){now+=1000/60+.000001;const next=queue;queue=new Map();for(const f of next.values())f(now);}};});
 p.on('pageerror',e=>errors.push(e.message));const url=pathToFileURL(source);url.search='?test=expanded&fresh';
 const snap=()=>p.evaluate(()=>({chapter:window.judgementCassette.chapter,shot:window.judgementCassette.shot,kiosk:window.judgementCassette.kiosk,age:window.judgementCassette.age,speaker:document.querySelector('#a1-speaker')?.textContent,choices:document.querySelectorAll('#a1-choices button').length}));
 const step=n=>p.evaluate(n=>window.__filmStep(n),n);
 const tap=async k=>{await p.keyboard.press(k);await step(2)};
 const next=async()=>{await step(178);await tap('Enter')};
 // Navigation is semantic, not a hard-coded old number of lines. A regression
 // still fails on its missing authored cue/choice, never on richer dialogue.
 async function seek(test,label,budget=35){for(let i=0;i<=budget;i++){const s=await snap(),v=await p.locator('#a1-voice').textContent();if(test(s,v??''))return;await next()}throw Error('Did not reach '+label);}
 async function shot(label,chapter,required){
  const s=await snap();assert.equal(s.chapter,chapter,label);if(required)assert.equal(s.shot,required,label);
  const frame=await p.locator('#a1-screen').evaluate(c=>c.toDataURL('image/png').split(',')[1]);
  await writeFile(dir+'/'+label+'-canvas.png',Buffer.from(frame,'base64'));await p.screenshot({path:dir+'/'+label+'.png'});
  manifest.shots.push({label,...s,source:label.startsWith('fixture-')?'validated-save cinematic fixture':'continuous keyboard play'});
 }
 await p.goto(url.href);await step(540);await shot('00-leader','prologue');
 await tap('Enter');await step(35);await shot('01-transport','intro','closeup_tape');
 await next();await step(67);await shot('02-listening','intro','wide_room');
 await next();await step(16);await shot('03-folio','intro','closeup_hands');
 await next();await step(16);await shot('04-scanner','intro','closeup_eye');
 await seek(s=>s.chapter==='interrupt','curfew interruption');await step(19);await shot('05-glasses','interrupt','wide_room');
 await tap('Digit3');await seek((s,v)=>s.chapter==='intro'&&s.shot==='insert_evidence'&&v.includes('В карте две графы'),'medical handoff');await step(65);await shot('06-medical','intro','insert_evidence');
 await seek(s=>s.chapter==='implant','implant dossier');await tap('Digit1');assert.equal((await snap()).chapter,'street');
 async function rightTo(target){await p.keyboard.down('d');await p.evaluate(target=>{for(let j=0;j<650&&window.judgementCassette.x<target;j++)window.__filmStep(1)},target);await p.keyboard.up('d');await step(2);}
 await rightTo(665);await tap('e');await step(52);assert.equal((await snap()).kiosk,true);await shot('07-kiosk-ada','talk');
 await next();await step(63);await shot('08-kiosk-marat','talk');
 await seek(s=>s.choices===3,'Ada decision');
 assert.equal((await snap()).choices,3);await tap('Digit2');
 await seek(s=>s.chapter==='street','Ada response');
 assert.equal((await snap()).chapter,'street');
 await rightTo(1008);await tap('e');await step(44);await shot('09-card','door');
 await step(55);await shot('10-steam','door');await step(100);assert.equal((await snap()).chapter,'heat');
 // Stage the *actual* alley and end props from a cloned profile in this
 // isolated browser; the caption labels these explicitly as cinematic fixtures.
 await p.evaluate(()=>{const key='judgement-day:cassette-1:filter:v2',s=JSON.parse(localStorage.getItem(key));if(!s.combat)throw Error('missing live checkpoint');s.chapter='escape';s.combat.trial.evidence=true;localStorage.setItem(key,JSON.stringify(s));});
 url.search='?test=expanded';await p.goto(url.href);await step(196);await shot('fixture-11-afterlight','escape');await step(119);await shot('fixture-12-turn','escape');
 await step(255);await shot('fixture-13-tape-splice','escape');await step(70);await shot('fixture-14-close-file','review','closeup_hands');
 await seek((s,v)=>s.shot==='insert_evidence'&&v.includes('забрали накладную'),'review receipt');await step(69);await shot('fixture-14a-receipt','review','insert_evidence');
 await seek((s,v)=>s.shot==='closeup_tape'&&v.includes('Щелчок. Тишина.'),'stop switch');
 await step(31);await shot('fixture-15-stop','review','closeup_tape');
 assert.match(await p.locator('#a1-rec').innerText(),/STOP/,'HUD must agree with the physical recorder');
 const held=await p.locator('#a1-time').innerText();await step(95);
 assert.equal(await p.locator('#a1-time').innerText(),held,'stopped counter must not drift');
 await next();assert.equal((await snap()).chapter,'protocol');
 assert.deepEqual(errors,[]);await writeFile(dir+'/cinema.json',JSON.stringify(manifest,null,2));console.log(manifest.shots.length+' native and UI frames, no page errors. Build: '+manifest.build);
}finally{await b.close();}
