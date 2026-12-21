import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const out=process.env.JD_OUTPUT||'evidence/heavy';
const html=process.env.JD_HTML||'../judgementday-deliverables/Judgement-Day-Heavy.html';
await mkdir(out+'/frames',{recursive:true});
const url=pathToFileURL(resolve(html));
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
const source=[];
const captureRoster=[];
async function start(chip){
 const c=await b.newContext({viewport:{width:1152,height:648},offline:true});
 const p=await c.newPage();p.setDefaultTimeout(8500);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url.href+'?test&fresh');
 for(let i=0;i<8&&await p.evaluate(()=>window.jd.state.phase==='interview');i++){
  await p.waitForFunction(()=>!document.querySelector('#advance-caret').hidden);
  await p.keyboard.press('Enter')
 }
 await p.waitForFunction(()=>window.jd.state.phase==='memory'&&window.jd.state.room===0);
 await p.keyboard.press(chip==='force'?'Digit2':'Digit1');
 return {c,p,errors}
}
const pose=(p,...names)=>p.waitForFunction(list=>list.includes(window.jd.hero?.pose),names);
const pause=(p,t)=>p.waitForTimeout(t);
const x=p=>p.evaluate(()=>window.jd.state.x);
async function go(p,target){
 const key=target>await x(p)?'KeyD':'KeyA';
 await p.keyboard.down(key);
 try{await p.waitForFunction(([n,k])=>k==='KeyD'?window.jd.state.x>=n:window.jd.state.x<=n,[target,key]);}
 finally{await p.keyboard.up(key)}
}
async function jumpRight(p,target){
 await p.keyboard.down('KeyD');await p.keyboard.down('KeyW');
 try{
  await p.waitForFunction(()=>window.jd.state.y<178);await p.keyboard.up('KeyW');
  await p.waitForFunction(n=>window.jd.state.x>=n,target)
 }finally{await p.keyboard.up('KeyW');await p.keyboard.up('KeyD')}
}
async function capture(context,page){
 const cdp=await context.newCDPSession(page),frames=[];let enabled=true;
 cdp.on('Page.screencastFrame',async e=>{
  if(enabled&&Number.isFinite(e.metadata.timestamp))frames.push([e.metadata.timestamp,Buffer.from(e.data,'base64')]);
  try{await cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId})}catch{}
 });
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:89,maxWidth:1152,maxHeight:648,everyNthFrame:1});
 return async()=>{enabled=false;await cdp.send('Page.stopScreencast');source.push(frames)}
}
async function grabPose(p,name){
 const h=await p.waitForFunction(n=>window.jd.hero.pose===n?document.querySelector('#screen').toDataURL('image/png'):null,name);
 const data=await h.jsonValue();
 await writeFile(out+'/'+name+'.png',Buffer.from(data.split(',')[1],'base64'))
}
async function performanceSample(p){
 await pause(p,4400);
 const times=(await p.evaluate(()=>window.jd.frames)).filter(v=>v>0).sort((a,b)=>a-b);
 assert.ok(times.length>=100);
 return {samples:times.length,meanFPS:+(1000*times.length/times.reduce((a,b)=>a+b,0)).toFixed(1),p95ms:+times[Math.floor(times.length*.95)].toFixed(2),over25:times.filter(n=>n>25).length};
}
try{
 const a=await start('quiet'),p=a.p;
 const timing=await performanceSample(p);
 const stop=await capture(a.c,p);
 await grabPose(p,'idle');
 await p.keyboard.down('KeyD');await pose(p,'walk');await pose(p,'run');
 await p.waitForFunction(()=>window.jd.state.x>=133);await p.keyboard.up('KeyD');
 await pose(p,'brake','idle');await pause(p,250);
 await p.keyboard.down('KeyA');await p.waitForFunction(()=>window.jd.state.x<=88);await p.keyboard.up('KeyA');
 await pause(p,230);await p.keyboard.down('KeyD');await p.keyboard.down('KeyW');
 await p.waitForFunction(()=>window.jd.state.y<175);await p.keyboard.up('KeyW');
 await grabPose(p,'apex');await p.keyboard.up('KeyD');
 await p.waitForFunction(()=>window.jd.state.grounded);await pose(p,'land','idle');
 await pause(p,180);
 await p.keyboard.press('KeyQ');await grabPose(p,'dash');
 await p.waitForFunction(()=>window.jd.state.dashTicks===0);
 await pause(p,370);await stop();
 assert.deepEqual(a.errors,[]);
 await a.c.close();
 for(const chip of ['quiet','force']){
  const v=await start(chip),q=v.p;
  await go(q,367);await q.keyboard.press('KeyE');await q.waitForFunction(()=>window.jd.state.room===1);
  await go(q,130);await jumpRight(q,212);await q.waitForFunction(()=>window.jd.state.grounded);
  const end=await capture(v.c,q);await pause(q,390);
  const init=await q.evaluate(()=>window.jd.hero.attackSerial);
  await q.keyboard.press('KeyE');
  await q.waitForFunction(x=>window.jd.hero.attackSerial>x,init);
  const proof=await q.waitForFunction(()=>window.jd.hero.pose==='strike'&&window.jd.hero.holdVisual?document.querySelector('#screen').toDataURL('image/png'):null);
  await writeFile(out+'/strike-'+chip+'.png',Buffer.from((await proof.jsonValue()).split(',')[1],'base64'));
  await q.waitForFunction(()=>!['windup','strike','recover'].includes(window.jd.hero.pose));
  const state=await q.evaluate(()=>({drone:window.jd.state.drone,quietFrames:window.jd.state.quietFrames,damage:window.jd.state.trial.damage}));
  assert.equal(state.damage,chip==='force');
  if(chip==='quiet')assert.ok(state.quietFrames>0&&state.drone);else assert.equal(state.drone,false);
  await go(q,340);await q.keyboard.press('KeyE');assert.equal(await q.evaluate(()=>window.jd.state.trial.receipt),true);
  assert.equal(await q.evaluate(()=>window.jd.hero.attackSerial),init+1,'picking up evidence must not trigger a strike');
  await pause(q,170);await end();await v.c.close();assert.deepEqual(v.errors,[]);
 }
 let total=0;
 for(const frames of source){
  if(frames.length<8)throw Error('missing capture');
  frames.sort((p,q)=>p[0]-q[0]);const a=frames[0][0],z=frames.at(-1)[0]+.27;let u=0;
  for(let n=0;n<=Math.ceil((z-a)*24);n++){
   while(u+1<frames.length&&frames[u+1][0]<=a+n/24)u++;
   await writeFile(out+'/frames/'+String(total++).padStart(5,'0')+'.jpg',frames[u][1]);
  }
  captureRoster.push(frames.length);
 }
 const report={browser:b.version(),mode:'isolated headless Chromium, 1152×648, wet kiosk and full effects',timing,captureRoster};
 await writeFile(out+'/timings.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));console.log('Walk → run → brake/turn → jump/apex → landing → dash; both existing drone reactions (not evidence), visual hold and release passed.');
}finally{await b.close()}
