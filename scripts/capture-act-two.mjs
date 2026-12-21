import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
const base=process.env.JD_URL||'http://127.0.0.1:4185/';
const out=process.env.JD_OUTPUT||'evidence/clip';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try {
 const page=await browser.newPage({viewport:{width:960,height:800}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'?test&fresh&act=2');
 await page.waitForFunction(()=>window.jd.state.room>=3,{},{timeout:6000});
 const state=()=>page.evaluate(()=>{const s=window.jd.state;return {x:s.x,room:s.room,phase:s.phase,y:s.y}});
 const pictures=[];let captureOn=true;
 const cdp=await page.context().newCDPSession(page);
 cdp.on('Page.screencastFrame',async a=>{
  try{await cdp.send('Page.screencastFrameAck',{sessionId:a.sessionId});}catch{}
  if(captureOn)pictures.push([a.metadata.timestamp,Buffer.from(a.data,'base64')])
 });
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:81,maxWidth:960,maxHeight:800,everyNthFrame:1});
 const pause=ms=>page.waitForTimeout(ms);
 const advance=async()=>{await page.waitForFunction(()=>!document.querySelector('#advance-caret').hidden);await page.keyboard.press('Enter')};
 const key=async k=>page.keyboard.press(k);
 const walk=async n=>{
  const start=await state();const right=n>start.x;const k=right?'KeyD':'KeyA';
  await page.keyboard.down(k);
  try{await page.waitForFunction(([n,right])=>right?window.jd.state.x>=n:window.jd.state.x<=n,[n,right],{timeout:5000});}
  finally{await page.keyboard.up(k);}
 };
 for(let i=0;i<10&&(await state()).phase==='interview';i++){await pause(i?570:740);await advance()}
 await pause(650);await walk(104);await key('KeyE');await pause(840);
 await walk(368);await key('KeyE');await pause(800);
 await walk(107);await key('KeyE');await pause(850);
 await walk(228);await key('KeyE');await pause(950);
 await walk(317);await key('KeyE');await walk(368);await key('KeyE');
 await walk(183);await key('KeyE');await pause(1050);await walk(368);await key('KeyE');
 await pause(950);
 for(let i=0;i<8&&(await state()).phase==='review';i++){await advance();await pause(i===3?1600:700);}
 captureOn=false;await cdp.send('Page.stopScreencast');
 if(errors.length)throw new Error(errors.join('\n'));
 if(pictures.length<10)throw new Error('Not enough captured browser frames');
 // Export real browser frames on a fixed clock, retaining pauses between state changes.
 const ordered=pictures.filter(x=>Number.isFinite(x[0])).sort((a,b)=>a[0]-b[0]);
 if(!ordered.length)throw new Error('No browser timestamps');
 const fps=15;const start=ordered[0][0],end=ordered.at(-1)[0]+.65;let j=0;
 for(let i=0;i<=Math.ceil((end-start)*fps);i++){
  while(j+1<ordered.length&&ordered[j+1][0]<=start+i/fps)j++;
  await writeFile(out+'/'+String(i).padStart(5,'0')+'.jpg',ordered[j][1])
 }
 console.log('CDP frames:',pictures.length,'final:',await state());
}finally{await browser.close()}
