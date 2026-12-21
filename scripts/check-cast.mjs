import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const art=process.env.JD_HTML||'../judgementday-deliverables/Judgement-Day-Cast.html';
const baseline=process.env.JD_BEFORE||'../judgementday-deliverables/Judgement-Day-Marat.html';
const out=process.env.JD_OUTPUT||'evidence/cast';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
async function open(path,viewport,hasTouch=false){
 const context=await browser.newContext({viewport,reducedMotion:'reduce',offline:true,isMobile:hasTouch,hasTouch});
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(resolve(path)).href+'?test&fresh');
 await p.waitForFunction(()=>!document.getElementById('advance-caret').hidden);
 await p.waitForTimeout(50);
 return {context,p,errors};
}
async function settle(p,side){
 await p.waitForFunction(v=>window.jd?.street?.voice===v,side);await p.waitForTimeout(40);
 return await p.evaluate(v=>{
  const rect=id=>document.getElementById(id).getBoundingClientRect();
  const stage=rect('game'),canvas=rect('screen'),panel=rect('panel-'+v),head=rect('head-'+v);
  const block=document.querySelector('.street-strip').getBoundingClientRect(),s=window.jd.state;
  return {stage:stage.toJSON(),panel:panel.toJSON(),head:head.toJSON(),block:block.toJSON(),
   bodyX:canvas.left+s.x*canvas.width/384,feetY:canvas.top+s.y*canvas.height/216,line:document.getElementById('street-line').textContent,
   width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth};
 },side);
}
const image=(p,n)=>p.screenshot({path:out+'/'+n+'.png'});
const shot=p=>p.locator('#screen').evaluate(c=>c.toDataURL());
async function cast(path,tag,viewport={width:1160,height:760},mobile=false){
 const {p,context,errors}=await open(path,viewport,mobile);
 try{
  const cutscene=await shot(p);
  await image(p,tag+'-interrogation');
  for(let i=0;i<8&&await p.evaluate(()=>window.jd.state.phase==='interview');i++){
   if(mobile)await p.locator('#game').tap({position:{x:180,y:63}});else await p.keyboard.press('Enter');
  }
  await p.waitForFunction(()=>window.jd.state.phase==='memory'&&window.jd.state.room===0);
  await p.evaluate(()=>{window.jd.state.x=88;window.jd.state.y=186;window.jd.state.facing=1});
  await p.waitForTimeout(65);
  const sprite=await shot(p);
  await image(p,tag+'-sprite');
  if(mobile)await p.locator('#act').tap();else await p.keyboard.press('KeyE');
  const left=await settle(p,'marat'),marat=await p.locator('#head-marat').evaluate(c=>c.toDataURL());
  await image(p,tag+'-marat');
  if(mobile)await p.locator('#game').tap({position:{x:180,y:63}});else await p.keyboard.press('Enter');
  const right=await settle(p,'ada'),ada=await p.locator('#head-ada').evaluate(c=>c.toDataURL());
  await image(p,tag+'-ada');
  if(mobile)await p.locator('#game').tap({position:{x:180,y:63}});else await p.keyboard.press('Space');
  await p.waitForFunction(()=>window.jd.street===null&&window.jd.state.phase==='memory');
  assert.equal(await p.evaluate(()=>window.jd.state.trial.witness),true);
  assert.deepEqual(errors,[]);
  return {cutscene,sprite,marat,ada,left,right};
 }finally{await context.close()}
}
function checkGeometry({left:a,right:b}){
 assert.ok(Math.abs(a.panel.width-b.panel.width)<1&&Math.abs(a.panel.height-b.panel.height)<1,'both speakers get the same panel footprint');
 for(const r of [a,b]){
  assert.equal(r.width,r.scrollWidth,'no document overflow');
  assert.ok(Math.abs(r.head.width/r.head.height-128/112)<.06,'portrait keeps authored aspect ratio');
  assert.ok(r.feetY<r.block.top,'subtitle strip remains below the actor');
  assert.ok(r.panel.left>=r.stage.left-1&&r.panel.right<=r.stage.right+1,'active panel inside frame');
 }
 assert.ok(a.bodyX>a.panel.right+4,'Marat unobstructed by his left panel');
 assert.ok(b.bodyX<b.panel.left-4,'Marat unobstructed by the right panel');
}
try{
 const old=await cast(baseline,'old'),after=await cast(art,'new'),mobile=await cast(art,'mobile',{width:390,height:844},true);
 for(const k of ['cutscene','sprite','marat','ada'])assert.notEqual(old[k],after[k],k+' artwork visibly changed');
 checkGeometry(after);checkGeometry(mobile);
 const c=await browser.newContext({viewport:{width:1050,height:720}});
 const p=await c.newPage();
 const columns=[['Допрос · фронтальный ракурс',after.cutscene,510,287],['На улице · выразительные профили',after.marat,242,212],['',after.ada,242,212]];
 await p.setContent('<!doctype html><meta charset="utf-8"><style>body{margin:24px;background:#141727;color:#feeacf;font:16px system-ui}h1{font-size:28px;margin:7px 0 22px}h2{font-size:17px;color:#a9d7e7}main{display:flex;gap:22px}img{image-rendering:pixelated;border:1px solid #5d5070;background:#202534}figure{margin:0}</style><p>JUDGEMENT DAY / КАДРЫ ИЗ СБОРКИ</p><h1>Два независимых набора лиц</h1><main><figure><h2>'+columns[0][0]+'</h2><img src="'+after.cutscene+'" width="510" height="287"></figure><figure><h2>'+columns[1][0]+'</h2><img src="'+after.marat+'" width="222" height="194"> <img src="'+after.ada+'" width="222" height="194"></figure></main>');
 await p.evaluate(()=>Promise.all([...document.images].map(x=>x.decode())));await image(p,'cast-reference');
 await c.close();
 await writeFile(out+'/geometry.json',JSON.stringify({desktop:{width:after.left.panel.width,height:after.left.panel.height},mobile:{width:mobile.left.panel.width,height:mobile.left.panel.height}},null,2)+'\n');
 console.log('Desktop and 390px touch: equal portraits, preserved 128:112, visible hero and clean closure. Fresh cutscene, sprite and both street faces.');
}finally{await browser.close()}
