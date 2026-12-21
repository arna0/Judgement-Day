import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const out=process.env.JD_OUTPUT||'evidence/marat';
const before=process.env.JD_BEFORE||'../judgementday-deliverables/Judgement-Day-Veteran.html';
const after=process.env.JD_AFTER||'../judgementday-deliverables/Judgement-Day-Marat.html';
const launch={executablePath:process.env.CHROMIUM,args:['--no-sandbox']};
await mkdir(out,{recursive:true});
const browser=await chromium.launch(launch);
async function take(path,name){
 const context=await browser.newContext({viewport:{width:1100,height:740},offline:true,reducedMotion:'reduce'});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(pathToFileURL(resolve(path)).href+'?test&fresh');
  await page.waitForFunction(()=>window.jd?.state.phase==='interview');
  const interrogation=await page.locator('#screen').evaluate(c=>c.toDataURL());
  for(let i=0;i<6&&await page.evaluate(()=>window.jd.state.phase==='interview');i++)await page.keyboard.press('Enter');
  await page.waitForFunction(()=>window.jd.state.phase==='memory'&&window.jd.state.room===0);
  await page.evaluate(()=>{window.jd.state.x=79;window.jd.state.y=186;window.jd.state.facing=1;});
  await page.waitForTimeout(60);
  const sprite=await page.locator('#screen').evaluate(c=>{
   const view=document.createElement('canvas');view.width=43;view.height=56;
   const d=view.getContext('2d');d.imageSmoothingEnabled=false;d.drawImage(c,57,132,43,56,0,0,43,56);
   return view.toDataURL();
  });
  await page.evaluate(()=>{window.jd.state.x=89;});
  await page.keyboard.press('KeyE');await page.waitForFunction(()=>window.jd.street?.voice==='marat');
  await page.waitForTimeout(80);
  const face=await page.locator('#head-marat').evaluate(c=>c.toDataURL());
  await page.screenshot({path:out+'/'+name+'-dialogue.png'});
  await page.keyboard.press('Space');await page.waitForFunction(()=>window.jd.street?.voice==='ada');
  const ada=await page.locator('#head-ada').evaluate(c=>c.toDataURL());
  await page.keyboard.press('Enter');await page.waitForFunction(()=>!window.jd.street);
  assert.equal(await page.evaluate(()=>window.jd.state.trial.witness),true);
  assert.equal(await page.evaluate(()=>window.jd.state.phase),'memory');
  assert.deepEqual(errors,[]);
  return {face,sprite,ada,interrogation};
 }finally{await context.close()}
}
try{
 const old=await take(before,'before'),v=await take(after,'after');
 assert.notEqual(old.face,v.face,'visible Marat dialogue art changed');
 assert.notEqual(old.sprite,v.sprite,'visible gameplay sprite changed');
 assert.equal(old.ada,v.ada,'Ada portrait presentation byte-identical');
 assert.equal(old.interrogation,v.interrogation,'interrogation cutscene pixels unchanged');
 const context=await browser.newContext({viewport:{width:1110,height:630}});
 const page=await context.newPage();
 const img=(s,w,h)=>'<img src="'+s+'" width="'+w+'" height="'+h+'">';
 const column=(x,label)=>'<section><h2>'+label+'</h2><div class="row"><figure><figcaption>Портрет в разговоре</figcaption>'+img(x.face,300,263)+'</figure><figure><figcaption>Спрайт из кадра</figcaption>'+img(x.sprite,126,164)+'</figure></div></section>';
 await page.setContent('<!doctype html><meta charset="utf-8"><style>body{background:#151824;color:#eee5d5;font:18px system-ui;margin:32px}h1{font-size:31px;margin:12px 0 32px}h2{font-size:21px;font-weight:650;color:#a6d5db;margin:0 0 16px}p{color:#aaaeba}main,.row{display:flex;gap:22px}main{gap:35px}figure{margin:0}figcaption{font-size:13px;margin:0 0 8px;color:#ccd3dc}img{display:block;background:#21283a;image-rendering:pixelated;outline:1px solid #4f5260}</style><p>JUDGEMENT DAY / СРАВНЕНИЕ ИГРОВЫХ КАДРОВ</p><h1>Марат: новый образ</h1><main>'+column(old,'До · 0.5')+column(v,'После · 0.5.1')+'</main>');
 await page.evaluate(()=>Promise.all([...document.images].map(x=>x.decode())));
 await page.screenshot({path:out+'/marat-before-after.png'});
 await context.close();
 console.log('Matched screenshots verified: changed gameplay Marat and street portrait, identical Ada and interrogation, same witness flag and clean exit.');
}finally{await browser.close()}
