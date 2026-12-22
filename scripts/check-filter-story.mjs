// Offline narrative regression. Three starts use only physical keyboard / pointer events.
// Four late-game matrices load explicitly labelled checkpoint fixtures; they are not live playthroughs.
// CHROMIUM=/path/to/chrome [JD_HTML=dist/Judgement-Day-Cassette-I.html] [JD_OUTPUT=...] node --experimental-strip-types scripts/check-filter-story.mjs
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {createCombat} from '../src/act-one-combat.ts';
import {FILTER_CASE_ID,FILTER_CASSETTE_KEY} from '../src/act-one-filter-save.ts';
const url=pathToFileURL(resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html'));
const artifactDigest=async()=>createHash('sha256').update(await readFile(url)).digest('hex');
const testedDigest=await artifactDigest();
const executablePath=process.env.CHROMIUM||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined);
const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-gpu','--autoplay-policy=no-user-gesture-required']});
const output=process.env.JD_OUTPUT;if(output)await mkdir(output,{recursive:true});
const oldStory=/массов[а-яё]* убийств|смертн[а-яё]* казн|расстрел|на исполнение|22:47|\[\/?(?:slow|glitch)\]|\[pause=\d+\]/iu;
async function open({save=null,mobile=false}={}){
 const ctx=await browser.newContext({offline:true,viewport:mobile?{width:360,height:640}:{width:960,height:540},hasTouch:mobile,isMobile:mobile});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(3200);
 await page.addInitScript(({storageKey,save})=>{
  localStorage.setItem('judgement-day:cassette-1:v1:mute','1');
  if(save)localStorage.setItem(storageKey,JSON.stringify(save));
  // Drive only the animation clock. Inputs are DOM/keyboard events; the game object is never mutated.
  let now=0,serial=0,pending=new Map();
  Object.defineProperty(performance,'now',{value:()=>now});
  window.requestAnimationFrame=f=>{pending.set(++serial,f);return serial};
  window.cancelAnimationFrame=id=>pending.delete(id);
  window.__filterFrames=n=>{for(let i=0;i<n;i++){now+=1000/60+1e-6;const due=pending;pending=new Map();for(const f of due.values())f(now)}};
 },{storageKey:FILTER_CASSETTE_KEY,save});
 const target=new URL(url);target.search=save?'?test=expanded':'?test=expanded&fresh';
 await page.goto(target.href,{waitUntil:'load'});
 const tick=n=>page.evaluate(n=>window.__filterFrames(n),n);
 const state=()=>page.evaluate(()=>{const s=window.judgementCassette;if(!s)return null;const {chapter,tick,age,x,chip,news,pack,ada,adaRoute,honesty,truth,lock,stat,kiosk}=s;return {chapter,tick,age,x,chip,news,pack,ada,adaRoute,honesty,truth,lock,stat,kiosk}});
 const key=async k=>{await page.keyboard.down(k);await tick(1);await page.keyboard.up(k);await tick(1)};
 const click=async sel=>{const b=await page.locator(sel).boundingBox();assert.ok(b&&b.width>0&&b.height>0,'visible: '+sel);await page.mouse.click(b.x+b.width/2,b.y+b.height/2);await tick(1)};
 const utterances=new Set();
 const collect=async()=>{const visible=await page.locator('body').innerText();assert.doesNotMatch(visible,oldStory);if(await page.locator('#a1-dialog').isVisible())utterances.add(await page.locator('#a1-voice').textContent())};
 const sayUntil=async(done,max=40)=>{for(let i=0;i<max;i++){if(await done(await state()))return;await collect();await key('Enter')};throw Error('Dialogue did not reach waypoint: '+JSON.stringify(await state())+' / '+await page.locator('#a1-line').textContent())};
 const walk=async to=>{await page.keyboard.down('KeyD');try{for(let n=0;n<660;n+=8){const s=await state();assert.equal(s.chapter,'street');if(s.x>=to-2){assert.ok(Math.abs(s.x-to)<23);return}await tick(8)}}finally{await page.keyboard.up('KeyD')}throw Error('Did not reach street x='+to)};
 const shot=async name=>{if(output)await page.screenshot({path:join(output,name+'.png')})};
 await tick(2);assert.ok(await state(),'expanded game fixture loaded');
 return {ctx,page,tick,state,key,click,collect,sayUntil,walk,shot,utterances,finish:async()=>{assert.deepEqual(errors,[]);await ctx.close()}};
}
async function opening(intro,ada,{prologue=false,wait=false,mobile=false}={}){
 const t=await open({mobile});const {page,tick,state,key,click,collect,sayUntil,walk,shot,utterances}=t;
 const visible=id=>page.locator('#a1-choice-'+id).isVisible();
 assert.equal((await state()).chapter,'prologue');
 if(prologue){
  for(const [frames,caption] of [[182,'АРХИВ // ДЕЛО № 04-16'],[300,'КАССЕТА I — ПЕРВИЧНАЯ БЕСЕДА'],[300,'ЗАПИСЬ НАЧАТА']]){
   await tick(frames);assert.equal(await page.locator('#a1-caption-line').innerText(),caption);await collect();
  }
  await shot('01-opening');await tick(125);
 }else await key('Enter');
 assert.equal((await state()).chapter,'intro');
 await sayUntil(s=>s.chapter==='interrupt');
 assert.equal(await page.locator('#a1-choices button').count(),3);
 await key('Enter'); // fully print the question; this starts, not finishes, the 3-second window
 if(wait){
  await tick(155);assert.equal(await page.locator('#a1-choice-mine').isDisabled(),false);
  await key('Tab');const pause=await state();assert.ok(pause.lock);await tick(235);assert.equal((await state()).tick,pause.tick);
  await key('Escape');assert.equal(await page.locator('#a1-choice-mine').isDisabled(),false);
  await tick(35);assert.equal(await page.locator('#a1-choice-mine').isDisabled(),true);
  assert.equal(await page.locator('#a1-choice-notMine').isDisabled(),false);assert.equal((await state()).chapter,'interrupt');
 }
 await shot(mobile?'02-choice-mobile':wait?'02-choice-timeout':'02-choice-available');
 await click('#a1-choice-'+intro);await sayUntil(s=>s.chapter==='implant');
 const match={mine:/Мне плевать на ваш час/,notMine:/оставить там списанный армейский фильтр/,silence:/зачитаю вашу медкарту/};
 assert.match([...utterances].join('\n'),match[intro]);assert.equal((await state()).honesty,0);
 await click(intro==='mine'?'#a1-chip-force':'#a1-chip-quiet');
 assert.match(await page.locator('#a1-goal').innerText(),/глаз.*фильтр/i);
 if(prologue){
  await walk(167);await key('KeyE');assert.ok((await state()).news);assert.equal((await state()).chapter,'street');
  assert.match(await page.locator('#a1-thought').innerText(),/ДОБРОВОЛЬНОЙ СДАЧЕ/);assert.match(await page.locator('#a1-thought').innerText(),/вместе с черепом/);
  await walk(425);await key('KeyE');assert.ok((await state()).pack);assert.equal((await state()).chapter,'street');assert.match(await page.locator('#a1-thought').innerText(),/Ткань 4-й роты/);
 }
 await walk(675);await key('KeyE');assert.equal((await state()).kiosk,true);
 await sayUntil(async()=>await visible('family'));await key('Enter');await collect();
 assert.equal(await page.locator('#a1-choices button').count(),3);
 if(wait){await tick(190);assert.equal(await page.locator('#a1-choice-pressure').isDisabled(),true);assert.equal(await page.locator('#a1-choice-family').isDisabled(),false)}
 await shot(mobile?'03-kiosk-mobile':wait?'03-kiosk-timeout':'03-kiosk');
 await click('#a1-choice-'+ada);await sayUntil(s=>s.chapter==='street');
 const earned=await state();assert.ok(earned.ada);assert.equal(earned.adaRoute,ada);assert.equal(earned.honesty,Number(ada==='family'));
 const branchReply={family:/три года как нет/u,pressure:/я тебя не видела/u,promise:/Служебная дверь справа/u};
 assert.match([...utterances].join('\n'),branchReply[ada]);
 assert.doesNotMatch(await page.locator('body').innerText(),/Честность|Принятие/iu);
 await key('KeyE');await sayUntil(s=>s.chapter==='street');assert.equal((await state()).honesty,earned.honesty);
 const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),FILTER_CASSETTE_KEY);
 assert.equal(saved.caseId,FILTER_CASE_ID);assert.equal(saved.adaRoute,ada);assert.equal(saved.honesty,earned.honesty);
 await t.finish();console.log('REAL INPUT: opening '+intro+' → Ada '+ada+' → key card. '+(wait?'Both timers expired after readable prompts; Tab froze the first.':'No advance from timeouts required.'));
}
function makeSave(kills,receipt,charm){
 const chip=kills?'force':'quiet',combat=createCombat(chip);
 combat.room=3;combat.status='complete';combat.cleared=Array.from({length:4},(_,i)=>({kills:i===0?kills:0,knockouts:0,evidence:i===2&&receipt,charm:i===3&&charm}));
 return {v:2,caseId:FILTER_CASE_ID,chip,chapter:'escape',streetX:1014,news:false,pack:false,ada:true,adaRoute:'promise',honesty:0,truth:false,elapsed:0,combat};
}
async function result(kills,receipt,charm,response,label){
 const t=await open({save:makeSave(kills,receipt,charm)});const {page,tick,key,state,click,sayUntil,utterances,shot}=t;
 assert.equal((await state()).chapter,'escape');await tick(212);await key('Enter');assert.equal((await state()).chapter,'review');
 await sayUntil(async s=>s.chapter==='protocol'||charm&&await page.locator('#a1-choice-truth').isVisible());
 if(charm){await click('#a1-choice-'+response);await tick(36);await sayUntil(s=>s.chapter==='protocol',65)}
 const transcript=[...utterances].join('\n'),folder=await page.locator('#a1-paper-content').innerText();assert.doesNotMatch(folder,oldStory);
 assert.equal((await state()).stat.hasLog,receipt);assert.equal((await state()).stat.hasCharm,charm);assert.equal((await state()).truth,charm&&response==='truth');
 assert.match(folder,kills?/Сверить показания/iu:receipt?/Приобщено к делу/iu:/Оставить открытым/iu);
 assert.match(folder,receipt?/Документы: Квитанция приёмки №88/u:/Документы: нет/u);
 assert.match(folder,charm?/Личные находки: Оплавленный красный брелок/u:/Личные находки: нет/u);
 if(!receipt)assert.doesNotMatch(folder+'\n'+transcript,/№\s*88|забрали накладную/iu);
 if(charm)assert.match(transcript,response==='truth'?/не любила красный/u:/Мусор с пола/u);
 if(kills&&receipt)assert.match(transcript,/всё равно приобщу/iu);
 assert.equal(await page.locator('#a1-next-tape').isDisabled(),true);assert.equal(await page.locator('#a1-act-two').isDisabled(),false);
 await shot('04-protocol-'+label);await t.finish();console.log('CHECKPOINT FIXTURE '+label+': '+kills+' kill(s), receipt='+receipt+', memory='+charm+', response='+response+' → '+folder.split('\n')[0]+'.');
}
// Same absolute tape time, same native face crop, same later line. Fast-forwarding an
// earlier insert must not put the glasses back on after the visible removal gesture.
async function glassesFrame(linger,receipt=true){
 const t=await open({save:makeSave(0,receipt,false)});const {page,tick,key,state,sayUntil}=t;
 const voice=()=>page.locator('#a1-voice').textContent();
 await tick(212);await key('Enter');
 if(receipt){
  await sayUntil(async()=>/Интересно[.]/u.test(await voice()));
  await key('Enter');if(linger)await tick(47);await key('Enter');
  assert.match(await voice(),/В котельной не было фильтра/u);
  await tick(97);await sayUntil(async()=>/Значит, вы были там/u.test(await voice()));
 }else{
  // Same resting wide shot when the document was not found; she is still wearing them.
  await sayUntil(async()=>/Вы зашли за фильтром и вышли/u.test(await voice()));
 }
 const before=await state();assert.ok(before.tick<650);await tick(650-before.tick);assert.equal((await state()).tick,650);
 const pixels=await page.evaluate(()=>{const c=document.querySelector('#a1-screen').getContext('2d');return Array.from(c.getImageData(243,49,38,30).data)});
 assert.ok(new Set(pixels).size>16,'the sampled region includes inked facial features');
 await t.finish();return pixels;
}
try{
 await opening('mine','pressure',{prologue:true});
 await opening('notMine','family',{wait:true});
 await opening('silence','promise',{mobile:true});
 await result(0,false,false,null,'no-proof');
 await result(0,false,true,'truth','private-memory-only');
 await result(0,true,true,'private','document-and-private-memory');
 await result(1,true,false,null,'force-with-document');
 const fast=await glassesFrame(false),unhurried=await glassesFrame(true),stillWearing=await glassesFrame(false,false);
 const mismatches=(a,b)=>a.reduce((n,v,i)=>n+Number(v!==b[i]),0);
 assert.equal(mismatches(fast,unhurried),0,'native Voronova face pixels changed after skipping the receipt insert; glasses must stay on the desk');
 assert.ok(mismatches(unhurried,stillWearing)>30,'the actual glasses-off crop must differ from the corresponding resting wide shot with glasses on');
 console.log('CINEMATIC: after skipping or dwelling on receipt insert, the later glasses-off face has identical pixels.');
 assert.equal(await artifactDigest(),testedDigest,'standalone replaced while the suite was running; re-test one immutable build');
 console.log('Standalone SHA-256: '+testedDigest);
 console.log('✓ 3 physical-input starts and 4 labelled review fixtures, offline. All expected choices, deadlines and dossier separations passed.');
}finally{await browser.close();}
