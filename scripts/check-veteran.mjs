import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
const out=process.env.JD_OUTPUT||'evidence/veteran';
const url=pathToFileURL(resolve(process.env.JD_HTML||'dist/Judgement-Day-Veteran.html')).href;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
await mkdir(out,{recursive:true});
const wait=p=>p.waitForFunction(()=>!document.querySelector('#advance-caret').hidden);
const advance=async p=>{await wait(p);await p.keyboard.press('Enter')};
const open=async(c,q)=>{const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(url+q);await p.waitForFunction(()=>window.jd?.state);return {p,errors}};
async function memory(p,room){
 for(let i=0;i<10&&await p.evaluate(()=>window.jd.state.phase==='interview');i++)await advance(p);
 await p.waitForFunction(r=>window.jd.state.phase==='memory'&&window.jd.state.room===r,room);
}
async function walk(p,x){
 const k=x>await p.evaluate(()=>window.jd.state.x)?'KeyD':'KeyA';
 await p.keyboard.down(k);try{await p.waitForFunction(([x,k])=>k==='KeyD'?window.jd.state.x>=x:window.jd.state.x<=x,[x,k]);}finally{await p.keyboard.up(k)}
}
async function image(p,name){await p.screenshot({path:out+'/'+name+'.png'})}
async function worldLayout(p,side){
 const g=await p.evaluate(side=>{
  const v=document.querySelector('#game').getBoundingClientRect(), c=document.querySelector('#screen').getBoundingClientRect();
  const h=document.querySelector('#panel-'+side).getBoundingClientRect(), text=document.querySelector('.street-strip').getBoundingClientRect();
  const heroX=c.left+window.jd.state.x/384*c.width,heroFeet=c.top+window.jd.state.y/216*c.height;
  return {v:v.toJSON(),h:h.toJSON(),text:text.toJSON(),heroX,heroFeet};
 },side);
 assert.ok(g.h.left>=g.v.left-1&&g.h.right<=g.v.right+1,'portrait fits viewport');
 if(side==='marat')assert.ok(g.h.right<g.heroX-2,'left portrait leaves Marat visible');
 else assert.ok(g.h.left>g.heroX+2,'right portrait leaves Marat visible');
 assert.ok(g.heroFeet<g.text.top,'dialogue strip begins below Marat’s boots');
}
async function frames(p,scene){
 await p.waitForTimeout(4200);
 const samples=await p.evaluate(()=>window.jd.frames);
 const d=samples.filter(n=>n>0).sort((a,b)=>a-b);
 assert.ok(d.length>=100);
 return {scene,samples:d.length,meanFPS:+(1000*d.length/d.reduce((a,b)=>a+b,0)).toFixed(1),p95ms:+d[Math.floor(d.length*.95)].toFixed(2),longFrames:d.filter(n=>n>25).length};
}
try{
 const cx=await browser.newContext({viewport:{width:1280,height:800},offline:true});
 const {p,errors}=await open(cx,'?test&fresh');
 await memory(p,0);await walk(p,89);await p.keyboard.press('KeyE');
 await p.waitForFunction(()=>window.jd.street?.voice==='marat');await p.waitForTimeout(260);
 await worldLayout(p,'marat');await image(p,'01-marat');
 await p.waitForFunction(()=>!document.querySelector('#street-caret').hidden);
 await p.keyboard.press('Space');await p.waitForFunction(()=>window.jd.street?.voice==='ada');await p.waitForTimeout(250);
 await worldLayout(p,'ada');await image(p,'02-ada');
 const dialogue=await frames(p,'Разговор у киоска');
 const f=await p.evaluate(()=>window.jd.state.frame);
 await p.keyboard.down('KeyD');await p.waitForTimeout(130);await p.keyboard.up('KeyD');
 assert.equal(await p.evaluate(()=>window.jd.state.frame),f,'conversation freezes physics without losing evidence');
 await p.waitForFunction(()=>!document.querySelector('#street-caret').hidden);
 await p.keyboard.press('Enter');await p.waitForFunction(()=>window.jd.street===null);
 assert.equal(await p.evaluate(()=>window.jd.state.trial.witness),true);
 await p.waitForFunction(()=>getComputedStyle(document.querySelector('.street-strip')).transform!=='none');
 await walk(p,139);const x=await p.evaluate(()=>window.jd.state.x);
 await p.keyboard.press('KeyQ');
 await p.waitForFunction(()=>window.jd.state.dashTicks>0);
 await image(p,'04-dash');
 await p.waitForFunction(()=>window.jd.state.dashTicks===0);
 const x2=await p.evaluate(()=>window.jd.state.x);assert.ok(x2-x>35&&x2-x<48);
 await p.keyboard.press('Tab');
 assert.equal(await p.locator('#dossier').isVisible(),true);
 const material=p.getByRole('tab',{name:/материалы/i}), med=p.getByRole('tab',{name:/медкарт/i});
 assert.equal(await material.getAttribute('aria-selected'),'true');
 await image(p,'03-paper');
 await material.focus();await p.keyboard.press('ArrowRight');
 assert.equal(await med.getAttribute('aria-selected'),'true');
 assert.equal(await p.locator('#quiet').isVisible(),true);
 await p.locator('#force').click();
 assert.equal(await p.evaluate(()=>window.jd.state.chip),'force');
 assert.equal(await p.locator('#force').getAttribute('aria-pressed'),'true');
 await image(p,'05-medcard');
 await p.keyboard.press('Escape');assert.equal(await p.locator('#dossier').isVisible(),false);
 const street=await frames(p,'Киоск с дождём');
 assert.deepEqual(errors,[]);await cx.close();

 const cy=await browser.newContext({viewport:{width:1280,height:800},offline:true,reducedMotion:'reduce'});
 const {p:g,errors:e2}=await open(cy,'?test&fresh&act=2');await memory(g,3);
 await walk(g,88);await g.keyboard.press('KeyE');await g.waitForFunction(()=>window.jd.street?.voice==='marat');
 await worldLayout(g,'marat');await g.keyboard.press('Enter');await g.waitForFunction(()=>window.jd.street?.voice==='ada');
 assert.match(await g.locator('#street-line').innerText(),/жетон|батаре/i);
 await g.keyboard.press('Enter');await g.waitForFunction(()=>!window.jd.street);
 await walk(g,367);await g.keyboard.press('KeyE');await g.waitForFunction(()=>window.jd.state.room===4);
 await walk(g,108);await g.keyboard.press('KeyE');assert.equal(await g.evaluate(()=>window.jd.state.y),124);
 await walk(g,228);await g.keyboard.press('KeyE');assert.equal(await g.evaluate(()=>window.jd.state.trialRoute),'paper');
 assert.deepEqual(e2,[]);await cy.close();

 const mob=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,offline:true,reducedMotion:'reduce'});
 const {p:m,errors:e3}=await open(mob,'?test&fresh&act=2');
 for(let i=0;i<9&&await m.evaluate(()=>window.jd.state.phase==='interview');i++)await m.locator('#game').tap({position:{x:180,y:60}});
 await m.waitForFunction(()=>window.jd.state.phase==='memory');
 const vis=await m.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]);
 assert.equal(vis[0],vis[1]);
 await m.locator('#dossier-toggle').tap();await m.getByRole('tab',{name:/медкарт/i}).tap();
 assert.equal(await m.getByRole('tab',{name:/медкарт/i}).getAttribute('aria-selected'),'true');
 assert.equal(await m.locator('#force').isDisabled(),true,'implant selection stays limited to first kiosk');
 await m.locator('#dossier-close').tap();
 assert.deepEqual(e3,[]);await mob.close();
 const report={browser:browser.version(),mode:'isolated headless Chromium 1280×800, original effects enabled',timings:[dialogue,street]};
 await writeFile(out+'/timings.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));console.log('Talk panels, paper tabs, dash, room transitions and mobile checked.');
}finally{await browser.close()}
