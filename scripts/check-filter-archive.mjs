// Genuine UI handoffs from representative V1 records. Only the legacy slot is seeded.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { createCombat,advanceCombatRoom } from '../src/act-one-combat.ts';
import { OLD_CASSETTE_KEY,FILTER_CASSETTE_KEY } from '../src/act-one-filter-save.ts';
const file=pathToFileURL(resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html')).href;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-gpu']});
function v1(ada,done){
 const c=createCombat('quiet');for(let i=0;i<(done?4:3);i++){c.trial.evidence=i===2;c.trial.knockouts=1;c.status='exit';advanceCombatRoom(c)}
 if(!done)c.trial.charm=true;
 return JSON.stringify({v:1,chip:'quiet',chapter:done?'protocol':'heat',ada,honesty:2,pack:true,news:true,elapsed:2600,truth:true,streetX:1014,combat:c});
}
async function check(a,done){
 const cx=await browser.newContext();await cx.setOffline(true);
 try{
  const p=await cx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const raw=v1(a,done);
  await p.addInitScript(([key,raw])=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw)},[OLD_CASSETTE_KEY,raw]);
  await p.goto(file+'?test=expanded');await p.waitForFunction(()=>window.judgementCassette?.tick>0);
  assert.equal(await p.evaluate(()=>window.judgementCassette.chapter),'prologue');
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),FILTER_CASSETTE_KEY),null);
  await p.keyboard.press('Tab');const arch=p.locator('#a1-paper details').filter({hasText:'Архив: прежняя кассета'});await arch.locator('summary').click();
  if(done){
   await Promise.all([p.waitForURL(/act=2/),arch.getByRole('button',{name:'Старый протокол → архивный Акт II'}).click()]);
   const next=new URL(p.url());assert.equal(next.searchParams.get('from'),'tape1');assert.equal(next.searchParams.get('witness'),a?'1':null);assert.equal(next.searchParams.get('chip'),'quiet');assert.equal(await p.locator('#screen').count(),1);
   console.log('Old completed file → archival Act II, Ada='+a+' reaches the real handoff.');
  }else{
   await arch.getByRole('button',{name:/Вернуться ко входу/}).click();await p.getByRole('button',{name:'Да, продолжить отсюда'}).click();
   const data=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),FILTER_CASSETTE_KEY);
   assert.equal(data.chapter,'heat');assert.equal(data.caseId,'filter-04-16');assert.equal(data.combat.room,3);
   const state=await p.evaluate(()=>window.judgementCassette);assert.equal(state.stat.hasLog,false);assert.equal(state.stat.hasCharm,false);assert.equal(state.honesty,0);assert.equal(state.stat.stuns,3);
   await p.reload();await p.waitForFunction(()=>window.judgementCassette?.chapter==='heat');assert.equal(await p.evaluate(()=>window.judgementCassette.combat.room),3);
   console.log('Opt-in migration → fresh last-room entrance and 3 earlier KOs; zero imported case evidence, memories or acceptance.');
  }
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),OLD_CASSETTE_KEY),raw,'old record remains byte-for-byte intact');assert.deepEqual(errors,[]);
 }finally{await cx.close()}
}
try{await check(true,true);await check(false,true);await check(true,false)}finally{await browser.close()}
