import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const base = process.env.JD_HTML ? pathToFileURL(resolve(process.env.JD_HTML)).href :
  process.env.JD_URL || 'http://127.0.0.1:5173/';
const url=new URL(base);
url.searchParams.set('test','');url.searchParams.set('fresh','');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,
  args:['--no-sandbox','--disable-gpu','--no-zygote']});
const need=[];
const snapshot=page=>page.evaluate(()=>({x:window.jd.state.x,frame:window.jd.state.frame,paused:window.jd.paused}));
const after=async(page,frames)=>{
 const before=await snapshot(page);
 await page.waitForFunction(target=>window.jd.state.frame>=target,before.frame+frames);
 return {before,now:await snapshot(page)};
};
const sample=async options=>{
 const page=await browser.newPage({reducedMotion:'reduce',...options});
 await page.goto(url.href);await page.waitForFunction(()=>window.jd?.state.phase==='interview');
 for(let i=0;i<10&&await page.evaluate(()=>window.jd.state.phase)==='interview';i++)await page.keyboard.press('Enter');
 await page.waitForFunction(()=>window.jd.state.phase==='memory');
 return page;
};
try{
 const desktop=await sample({viewport:{width:1280,height:720}});
 await desktop.keyboard.down('KeyD');await after(desktop,5);
 await desktop.keyboard.down('ArrowRight');await after(desktop,5);
 await desktop.keyboard.up('KeyD');
 const alias=await after(desktop,8);
 if(alias.now.x<=alias.before.x)need.push('D release canceled a held right arrow');
 await desktop.keyboard.press('Tab');
 const pause=await snapshot(desktop);
 await desktop.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
 const later=await snapshot(desktop);
 if(!pause.paused||later.frame!==pause.frame||later.x!==pause.x)need.push('Dossier failed to freeze input and frame');
 await desktop.keyboard.up('ArrowRight');await desktop.keyboard.press('Escape');
 const resumed=await after(desktop,8);
 if(resumed.now.paused||resumed.now.x!==pause.x)need.push('Input leaked from pause');
 await desktop.close();

 for(const [width,height] of [[320,568],[390,844],[680,330]]){
  const mobile=await sample({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  if(width===320){
   await mobile.keyboard.down('ArrowRight');await after(mobile,5);
   await mobile.locator('[data-hold="right"]').tap();
   const hybrid=await after(mobile,8);
   if(hybrid.now.x<=hybrid.before.x)need.push('Touch release canceled a held right arrow');
   await mobile.keyboard.up('ArrowRight');
  }
  // Exercise the real mobile HUD with its widest set of play buttons and a full note.
  await mobile.evaluate(()=>{
   const s=window.jd.state;s.room=4;
   s.notice='Лифт у входа ведёт к бумажному журналу. Внизу терминал автоматики. Первый источник попадёт в дело.';
  });
  await mobile.waitForFunction(()=>!document.querySelector('#slow').hidden&&document.querySelector('#memory-note').textContent.startsWith('Лифт'));
  const geometry=await mobile.evaluate(()=>{
   const controls=[...document.querySelectorAll('#controls button:not([hidden])')];
   const other=[document.querySelector('#dossier-toggle'),document.querySelector('#memory-note')];
   const overlap=[];
   for(const button of controls)for(const element of other){
    const a=button.getBoundingClientRect(),b=element.getBoundingClientRect();
    const x=Math.min(a.right,b.right)-Math.max(a.left,b.left);
    const y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
    if(x>0&&y>0)overlap.push([button.id||button.dataset.hold,element.id,+x.toFixed(2),+y.toFixed(2)]);
   }
   return overlap;
  });
  if(geometry.length)need.push(`${width}×${height} touch overlap: ${JSON.stringify(geometry)}`);
  await mobile.evaluate(()=>{window.jd.state.x=108});
  await mobile.waitForFunction(()=>!document.querySelector('#near-action').hidden);
  const cueOverlap=await mobile.evaluate(()=>{
   const a=document.querySelector('#near-action').getBoundingClientRect();
   const b=document.querySelector('#memory-note').getBoundingClientRect();
   return Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
  });
  if(cueOverlap)need.push(`${width}×${height} lift label overlaps the status note`);
  await mobile.close();
 }
 assert.deepEqual(need,[]);
 console.log('Held keyboard aliases, hybrid touch release, pause/reset and three coarse HUD geometries passed.');
}finally{await browser.close()}
