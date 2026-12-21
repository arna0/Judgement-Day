import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const old=process.env.JD_BEFORE||'../judgementday-deliverables/Judgement-Day-Cast.html';
const current=process.env.JD_HTML||'../judgementday-deliverables/Judgement-Day-Simple.html';
const out=process.env.JD_OUTPUT||'evidence/simple-marat';
await mkdir(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
async function open(path,reducedMotion='reduce'){
 const cx=await b.newContext({viewport:{width:1152,height:648},reducedMotion,offline:true});
 const p=await cx.newPage(),errors=[];p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(resolve(path)).href+'?test&fresh');
 await p.waitForFunction(()=>!document.querySelector('#advance-caret').hidden);
 for(let i=0;i<8&&await p.evaluate(()=>window.jd.state.phase==='interview');i++){
  await p.waitForFunction(()=>!document.querySelector('#advance-caret').hidden);await p.keyboard.press('Enter');
 }
 await p.waitForFunction(()=>window.jd.state.phase==='memory'&&window.jd.state.room===0);
 return {cx,p,errors};
}
async function crop(path){
 const {cx,p,errors}=await open(path);
 try{
  await p.evaluate(()=>{window.jd.state.x=80;window.jd.state.y=186;window.jd.state.facing=1});
  await p.waitForTimeout(50);
  const raw=await p.locator('#screen').evaluate(c=>{
   const dst=document.createElement('canvas');dst.width=42;dst.height=54;
   const x=dst.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(c,58,135,42,54,0,0,42,54);return dst.toDataURL();
  });
  assert.deepEqual(errors,[]);return raw;
 }finally{await cx.close()}
}
try{
 const [before,after]=[await crop(old),await crop(current)];
 assert.notEqual(before,after,'gameplay silhouette must have changed at matched location');
 const overlay=await b.newContext({viewport:{width:760,height:435}}),page=await overlay.newPage();
 const img=(src,cap)=>'<figure><figcaption>'+cap+'</figcaption><img width="210" height="270" src="'+src+'"></figure>';
 await page.setContent('<!doctype html><meta charset="utf-8"><style>body{background:#111725;color:#ece6d8;font:16px system-ui;margin:24px}h1{margin:4px 0 10px;font-size:28px}.row{display:flex;gap:24px}figure{margin:0}figcaption{font-size:14px;margin-bottom:8px;color:#accbd2}img{image-rendering:pixelated;border:1px solid #43566a}</style><p>JUDGEMENT DAY / КАДРЫ ИЗ ИГРЫ</p><h1>Марат · игровой спрайт</h1><div class="row">'+img(before,'До · 0.5.2')+img(after,'После · 0.5.3')+'</div>');
 await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
 await page.screenshot({path:out+'/before-after.png'});
 await overlay.close();

 const {cx,p,errors}=await open(current,'no-preference');
 const cdp=await cx.newCDPSession(p),pictures=[];
 cdp.on('Page.screencastFrame',async e=>{
  if(Number.isFinite(e.metadata.timestamp))pictures.push([e.metadata.timestamp,Buffer.from(e.data,'base64')]);
  try{await cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId})}catch{}
 });
 try{
  const x=()=>p.evaluate(()=>window.jd.state.x);
  const go=async target=>{
   const right=target>await x(),key=right?'KeyD':'KeyA';await p.keyboard.down(key);
   try{await p.waitForFunction(([n,f])=>f?window.jd.state.x>=n:window.jd.state.x<=n,[target,right]);}
   finally{await p.keyboard.up(key);}
  };
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:91,maxWidth:1152,maxHeight:648});
  await p.waitForTimeout(480);await go(122);await p.waitForTimeout(300);
  await p.keyboard.down('KeyD');await p.keyboard.down('KeyW');
  await p.waitForFunction(()=>window.jd.state.y<180);await p.keyboard.up('KeyW');
  await p.waitForFunction(()=>window.jd.state.x>=205);await p.keyboard.up('KeyD');
  await p.waitForFunction(()=>window.jd.state.grounded);await p.waitForTimeout(320);
  const start=await x();
  await p.keyboard.press('KeyQ');await p.waitForFunction(()=>window.jd.state.dashTicks>0);
  await p.waitForFunction(()=>window.jd.state.dashTicks===0);
  const end=await x();assert.ok(end-start>35&&end-start<48,'Q retains original movement burst');
  await p.waitForTimeout(450);await go(118);await p.waitForTimeout(570);
  await cdp.send('Page.stopScreencast');
  assert.deepEqual(errors,[]);
  const dir=out+'/frames';await mkdir(dir,{recursive:true});
  assert.ok(pictures.length>30);
  pictures.sort((a,b)=>a[0]-b[0]);const a=pictures[0][0],t=pictures.at(-1)[0]+.35;let j=0;
  for(let i=0;i<=Math.ceil((t-a)*24);i++){
   while(j+1<pictures.length&&pictures[j+1][0]<=a+i/24)j++;
   await writeFile(dir+'/'+String(i).padStart(5,'0')+'.jpg',pictures[j][1]);
  }
  console.log('Matched source frames plus real playback: run, jump, stop, Q and reverse; unchanged dash distance '+(end-start).toFixed(2)+' px.');
 }finally{await cx.close();}
}finally{await b.close()}
