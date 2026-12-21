import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const url=pathToFileURL(resolve(process.env.JD_HTML||'dist/Judgement-Day-Neon.html')).href;
const out=process.env.JD_OUTPUT||'evidence/neon-frames';
await mkdir(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 const cx=await b.newContext({viewport:{width:960,height:540},offline:true});
 const p=await cx.newPage(),cdp=await cx.newCDPSession(p);const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 let capture=false;
 const records=[];
 cdp.on('Page.screencastFrame', async e=>{
  if(capture&&Number.isFinite(e.metadata.timestamp))records.push([e.metadata.timestamp,Buffer.from(e.data,'base64')]);
  try{await cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId})}catch{}
 });
 await p.goto(url+'?test&fresh');
 await p.waitForFunction(()=>window.jd?.state.phase==='interview');
 capture=true;await cdp.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:960,maxHeight:540});
 const next=async()=>{await p.waitForFunction(()=>!document.querySelector('#advance-caret').hidden);await p.keyboard.press('Enter')};
 const walk=async x=>{
  const key=x>await p.evaluate(()=>window.jd.state.x)?'KeyD':'KeyA';
  await p.keyboard.down(key);try{await p.waitForFunction(([x,k])=>k==='KeyD'?window.jd.state.x>=x:window.jd.state.x<=x,[x,key])}finally{await p.keyboard.up(key)}
 };
 await p.waitForTimeout(700);
 await next();await p.waitForTimeout(520);await next();await p.waitForTimeout(720);await next();await p.waitForTimeout(700);await next();
 await walk(90);await p.keyboard.press('KeyE');for(let i=0;i<6&&await p.evaluate(()=>!!window.jd.street);i++){await p.waitForFunction(()=>!document.querySelector('#street-caret').hidden);await p.waitForTimeout(480);await p.keyboard.press('Enter')}
 await walk(275);await p.waitForTimeout(650);
 capture=false;await cdp.send('Page.stopScreencast');
 const part1=records.splice(0);
 await p.goto(url+'?test&fresh&act=2');
 for(let i=0;i<5&&await p.evaluate(()=>window.jd.state.phase==='interview');i++)await next();
 await walk(365);await p.keyboard.press('KeyE');await p.waitForFunction(()=>window.jd.state.room===4);
 await walk(108);await p.keyboard.press('KeyE');await walk(161);
 capture=true;await cdp.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:960,maxHeight:540});
 await p.waitForTimeout(650);
 await p.keyboard.down('ShiftLeft');await walk(229);await p.waitForTimeout(260);await p.keyboard.up('ShiftLeft');
 await p.keyboard.press('KeyE');await p.waitForTimeout(1100);
 await p.keyboard.press('Tab');await p.waitForTimeout(600);
 capture=false;await cdp.send('Page.stopScreencast');
 if(errors.length)throw new Error(errors.join('\n'));
 let ix=0;
 for(const items of [part1,records]){
  items.sort((a,b)=>a[0]-b[0]);if(items.length<10)throw new Error('No gameplay frames');
  const start=items[0][0],end=items.at(-1)[0]+.5;let j=0;
  for(let n=0;n<=Math.ceil((end-start)*18);n++){
   while(j+1<items.length&&items[j+1][0]<=start+n/18)j++;
   await writeFile(out+'/'+String(ix++).padStart(5,'0')+'.jpg',items[j][1])
  }
 }
 console.log('Encoded browser frames to use:',ix);
}finally{await b.close()}
