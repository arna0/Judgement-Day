import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const url=pathToFileURL(resolve(process.env.JD_HTML||'dist/Judgement-Day-Cast.html')).href;
const out=process.env.JD_OUTPUT||'evidence/cast-frames';
await mkdir(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 const cx=await b.newContext({viewport:{width:960,height:540},offline:true}),p=await cx.newPage(),cdp=await cx.newCDPSession(p);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const frames=[];let capturing=false;
 cdp.on('Page.screencastFrame',async e=>{
  if(capturing&&Number.isFinite(e.metadata.timestamp))frames.push([e.metadata.timestamp,Buffer.from(e.data,'base64')]);
  try{await cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId})}catch{}
 });
 await p.goto(url+'?test&fresh');
 await p.waitForFunction(()=>!document.querySelector('#advance-caret').hidden);
 capturing=true;await cdp.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:960,maxHeight:540});
 for(let i=0;i<8&&await p.evaluate(()=>window.jd?.state.phase==='interview');i++){
  await p.waitForFunction(()=>!document.querySelector('#advance-caret').hidden);await p.waitForTimeout(i<2?620:300);await p.keyboard.press('Enter');
 }
 await p.waitForFunction(()=>window.jd.state.phase==='memory');
 const walk=async x=>{
  const k=x>await p.evaluate(()=>window.jd.state.x)?'KeyD':'KeyA';await p.keyboard.down(k);
  try{await p.waitForFunction(([x,k])=>k==='KeyD'?window.jd.state.x>=x:window.jd.state.x<=x,[x,k])}finally{await p.keyboard.up(k)}
 };
 await p.waitForTimeout(450);await walk(88);await p.keyboard.press('KeyE');
 for(let i=0;i<6&&await p.evaluate(()=>!!window.jd.street);i++){
  await p.waitForFunction(()=>!document.querySelector('#street-caret').hidden);await p.waitForTimeout(620);await p.keyboard.press('Enter');
 }
 await walk(186);await p.waitForTimeout(250);await walk(124);
 await p.waitForTimeout(400);await p.keyboard.press('KeyQ');await p.waitForTimeout(720);
 capturing=false;await cdp.send('Page.stopScreencast');
 if(errors.length||frames.length<10)throw new Error(errors.join('\n')||'No browser frames');
 frames.sort((a,b)=>a[0]-b[0]);const a=frames[0][0],z=frames.at(-1)[0]+.5,fps=24;
 let j=0;
 for(let i=0;i<=Math.ceil((z-a)*fps);i++){
  while(j+1<frames.length&&frames[j+1][0]<=a+i/fps)j++;
  await writeFile(out+'/'+String(i).padStart(5,'0')+'.jpg',frames[j][1]);
 }
 console.log('Actual screencast frames received:',frames.length);
}finally{await b.close()}
