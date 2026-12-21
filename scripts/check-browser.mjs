import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const box=process.env.JD_OUTPUT||'evidence';
await mkdir(box,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
const base=process.env.JD_URL||'http://127.0.0.1:4173/';
try{
 for(const chip of ['quiet','force']){
  const context=await browser.newContext({reducedMotion:'reduce',viewport:{width:1000,height:760}})
  const page=await context.newPage(); page.setDefaultTimeout(6000);
  const errors=[];page.on('pageerror', e=>errors.push(e.message));
  const state=()=>page.evaluate(()=>{const s=window.jd.state;return {phase:s.phase,room:s.room,x:s.x,y:s.y,chip:s.chip,trial:s.trial,ledger:s.ledger,simTime:s.simTime}});
  const check=(phase,room)=>page.waitForFunction(([phase,room])=>window.jd?.state.phase===phase&&window.jd.state.room===room,[phase,room],{timeout:4500});
  const walk=async(n)=>{const s=await state();const right=n>s.x;const key=right?'KeyD':'KeyA';await page.keyboard.down(key);try{await page.waitForFunction(([n,right])=>right?window.jd.state.x>=n:window.jd.state.x<=n,[n,right],{timeout:3500});}finally{await page.keyboard.up(key);}}
  await page.goto(base+'?test&fresh'+(chip==='quiet'?'&gray':''));await check('interview',0)
  for(let n=0;n<4;n++)await page.keyboard.press('Enter')
  await check('memory',0)
  await page.locator('#'+chip).click()
  await walk(109);
  if(chip==='quiet'){await page.keyboard.press('KeyE');assert.equal((await state()).trial.witness,true);for(let i=0;i<8&&await page.evaluate(()=>!!window.jd.street);i++)await page.keyboard.press('Enter')}
  await walk(366);await page.keyboard.press('KeyE');await check('memory',1);
  if(chip==='quiet'){
   await page.screenshot({path:box+'/01-graybox.png'});
   await page.keyboard.down('KeyD');await check('rewind',1);await page.keyboard.up('KeyD')
   await page.screenshot({path:box+'/02-rewind.png'});await check('memory',1);
   assert.deepEqual((await state()).ledger.slips,['service']);
   await page.reload();await check('interview',0);
   await page.goto(base+'?test');await check('memory',1);
   assert.deepEqual((await state()).ledger.slips,['service']);
  }
  await walk(130)
  await page.keyboard.down('KeyD');await page.keyboard.down('KeyW');
  await page.waitForFunction(()=>window.jd.state.x>=211,undefined,{timeout:2000})
  await page.keyboard.up('KeyW');await page.keyboard.up('KeyD')
  await page.keyboard.press('KeyE');
  assert.equal((await state()).trial.damage,chip==='force')
  await walk(340);await page.keyboard.press('KeyE');assert.equal((await state()).trial.receipt,true);
  await walk(367);await page.keyboard.press('KeyE');await check('memory',2);
  assert.equal((await state()).ledger.receipt,true)
  await walk(163)
  // Cross while the fictional pump head is high; field uses the same fixed-step clock.
  await page.waitForFunction(()=>{const t=window.jd.state.simTime;return Math.sin((t+17*.42)/26)<-.35},undefined,{timeout:4500})
  await page.keyboard.down('ShiftLeft');await walk(248);await page.keyboard.up('ShiftLeft');
  await walk(367);await page.keyboard.press('KeyE');await check('review',2);
  const all=[];for(let i=0;i<10&&(await state()).phase==='review';i++){
   all.push(await page.locator('#line').innerText());
   if(/проверить свидетеля|не опознана/.test(all.at(-1)))await page.screenshot({path:box+'/03-review-'+chip+'.png'});
   await page.keyboard.press('Enter');
  }
  await check('done',2);
  assert.ok(all.some(line=>line.includes(chip==='quiet'?'повреждений нет':'дрон повреждён')));
  assert.equal((await state()).ledger.witness,chip==='quiet')
  assert.equal((await state()).ledger.damage,chip==='force')
  assert.deepEqual(errors,[],'unhandled browser errors');
  console.log(chip+': interview, movement, receipt, archive, recap, done\n'+all.join('\n'))
  await context.close()
 }
}finally{await browser.close()}
