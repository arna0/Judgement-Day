import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const out=process.env.JD_OUTPUT||'evidence/neon';
const standalone=pathToFileURL(resolve(process.env.JD_HTML||'dist/Judgement-Day-Neon.html'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
await mkdir(out,{recursive:true});
const phase=(p,v,r)=>p.waitForFunction(([v,r])=>window.jd?.state.phase===v&&(r==null||window.jd.state.room===r),[v,r]);
const shot=(p,name)=>p.screenshot({path:out+'/'+name+'.png'});
const ready=p=>p.waitForFunction(()=>document.querySelector('#advance-caret').hidden===false);
const next=async(p,key='Enter')=>{await ready(p);await p.keyboard.press(key)};
const walk=async(p,x)=>{
 const right=x>await p.evaluate(()=>window.jd.state.x),key=right?'KeyD':'KeyA';
 await p.keyboard.down(key);try{await p.waitForFunction(([x,right])=>right?window.jd.state.x>=x:window.jd.state.x<=x,[x,right]);}finally{await p.keyboard.up(key)}
};
const open=async(context,query)=>{
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(standalone.href+query);await p.waitForFunction(()=>window.jd?.state);
 return {p,errors};
};
async function goMemory(p,r){
 for(let i=0;i<8&&await p.evaluate(()=>window.jd.state.phase==='interview');i++)await next(p,i===0?'Space':'Enter');
 await phase(p,'memory',r);
}
async function layout(p){
 const m=await p.evaluate(()=>{
  const game=document.querySelector('#game'),r=game.getBoundingClientRect();
  const doc=document.documentElement,body=document.body,canvas=document.querySelector('canvas');
  const bounds=[...body.children].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.id);
  return {bounds,black:getComputedStyle(body).backgroundColor,overflow:getComputedStyle(body).overflow,
   w:doc.clientWidth,sw:doc.scrollWidth,h:doc.clientHeight,sh:doc.scrollHeight,r:r.toJSON(),
   raster:[canvas.width,canvas.height],outside:!!document.querySelector('body > header,body > footer,#next')};
 });
 assert.deepEqual(m.bounds,['game']);
 assert.equal(m.black,'rgb(5, 5, 8)');assert.equal(m.overflow,'hidden');
 assert.deepEqual([m.sw,m.sh],[m.w,m.h]);assert.equal(m.outside,false);
 assert.deepEqual(m.raster,[384,216]);assert.ok(Math.abs(m.r.width/m.r.height-16/9)<.014);
 assert.ok(Math.abs(m.r.width-Math.min(m.w,m.h*16/9))<2);
 assert.ok(Math.abs(m.r.x-(m.w-m.r.width)/2)<2&&Math.abs(m.r.y-(m.h-m.r.height)/2)<2);
}
async function frameSample(p,tag){
 await p.waitForTimeout(4200);
 const raw=await p.evaluate(()=>window.jd.frames);
 const d=raw.filter(v=>v>0).sort((a,b)=>a-b);
 const mean=d.reduce((x,y)=>x+y,0)/d.length;
 assert.ok(d.length>=100);
 return {scene:tag,samples:d.length,meanFps:+(1000/mean).toFixed(1),medianMs:+d[Math.floor(d.length/2)].toFixed(2),p95Ms:+d[Math.floor(d.length*.95)].toFixed(2),over25Ms:d.filter(v=>v>25).length};
}
try{
 const c=await browser.newContext({viewport:{width:1280,height:800},offline:true});
 const {p,errors}=await open(c,'?test&fresh');await layout(p);
 await ready(p);assert.equal(await p.locator('#line').innerText(),'Чья это подпись?');
 await p.locator('#game').click({position:{x:280,y:200}});
 await ready(p);assert.equal(await p.locator('#line').innerText(),'Моя.');
 assert.equal(await p.locator('#speaker').textContent(),'Марат');
 const talk=await frameSample(p,'Допрос'); await shot(p,'01-interview');
 await p.keyboard.press('Tab');assert.equal(await p.locator('#dossier').isVisible(),true);
 const frozen=await p.evaluate(()=>[window.jd.state.frame,document.querySelector('#timecode').textContent]);
 await p.waitForTimeout(350);
 assert.deepEqual(await p.evaluate(()=>[window.jd.state.frame,document.querySelector('#timecode').textContent]),frozen);
 await shot(p,'04-dossier');
 await p.keyboard.press('Escape');assert.equal(await p.locator('#dossier').isVisible(),false);
 await goMemory(p,0);
 await walk(p,88);assert.match(await p.locator('#near-label').innerText(),/дежурной/);
 assert.equal(await p.locator('#near-key').isVisible(),true);
 await p.keyboard.press('KeyE');assert.equal(await p.evaluate(()=>window.jd.state.trial.witness),true);
 for(let i=0;i<8&&await p.evaluate(()=>!!window.jd.street);i++){await p.waitForFunction(()=>!document.querySelector('#street-caret').hidden);await p.keyboard.press('Enter')}
 assert.equal(await p.locator('#mission').isVisible(),true);await shot(p,'02-kiosk');
 const street=await frameSample(p,'Киоск с дождём');
 assert.equal(await p.locator('#mission').evaluate(e=>e.classList.contains('lit')),false);
 assert.deepEqual(errors,[]);await c.close();
 const c2=await browser.newContext({viewport:{width:1280,height:800},offline:true});
 const {p:g,errors:e2}=await open(c2,'?test&fresh&act=2');await goMemory(g,3);await walk(g,367);await g.keyboard.press('KeyE');await phase(g,'memory',4);
 await walk(g,108);await g.keyboard.press('KeyE');
 assert.equal(await g.evaluate(()=>window.jd.state.y),124);
 await walk(g,220);await shot(g,'03-gallery');
 await g.keyboard.down('ShiftLeft');await g.waitForFunction(()=>window.jd.state.chronoActive);
 await g.keyboard.down('KeyD');await g.waitForTimeout(360);await shot(g,'05-chrono');
 await g.keyboard.up('KeyD');await g.keyboard.up('ShiftLeft');
 const gallery=await frameSample(g,'Галерея');assert.deepEqual(e2,[]);await c2.close();
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,offline:true,reducedMotion:'reduce'});
 const {p:m,errors:e3}=await open(mobile,'?test&fresh&act=2');await layout(m);
 assert.equal(await m.locator('#reduce').isChecked(),true);
 for(let i=0;i<9&&await m.evaluate(()=>window.jd.state.phase==='interview');i++)await m.locator('#game').tap({position:{x:180,y:60}});
 await phase(m,'memory',3);assert.equal(await m.locator('#controls').isVisible(),true);
 await m.locator('#dossier-toggle').tap();assert.equal(await m.locator('#dossier').isVisible(),true);
 await m.locator('#dossier-close').tap();assert.equal(await m.locator('#dossier').isVisible(),false);
 await shot(m,'06-mobile');assert.deepEqual(e3,[]);await mobile.close();
 const report={browser:browser.version(),mode:'isolated headless Chromium; 1280×800; no network; normal effects',timings:[talk,street,gallery]};
 await writeFile(out+'/timings.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
 console.log('Standalone: 16:9 no document shell, click/Space/Enter, Tab pause, world prompt, and 390px touch passed.');
}finally{await browser.close()}
