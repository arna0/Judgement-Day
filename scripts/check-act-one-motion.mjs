/** Reproducible live-client capture of Heat locomotion. Ordinary physical keyboard
 * inputs only; fixed capture clock, no save injection or state mutation. */
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {resolve} from 'node:path';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {installCaptureClock} from './fixed-capture-clock.mjs';
const output=resolve(process.env.JD_OUTPUT||'evidence/act-one-motion');
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
await server.listen();
const url=server.resolvedUrls.local[0]+'?test=expanded&fresh', bin=process.env.CHROMIUM||(existsSync('/tmp/chromium')?'/tmp/chromium':undefined);
const browser=await chromium.launch({executablePath:bin,args:['--no-sandbox','--disable-gpu','--no-zygote']});
try{
 await mkdir(output,{recursive:true});
 const page=await browser.newPage({viewport:{width:768,height:432},reducedMotion:'no-preference'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(installCaptureClock);await page.goto(url);
 const frames=n=>page.evaluate(n=>window.__teaserRAF(n),n);
 const sample=()=>page.evaluate(()=>{const s=window.judgementCassette,p=s.combat?.player;return {chapter:s.chapter,x:s.x,room:s.combat?.room,px:p?.x,y:p?.y,vy:p?.vy,
  frame:s.combat?.tick,pose:p?.motion?.state,gait:p?.motion?.gait,camera:s.view?.camera??0}});
 async function tap(code){await page.keyboard.down(code);await frames(1);await page.keyboard.up(code);await frames(1)}
 await frames(2);await tap('Enter');
 for(let i=0;i<65;i++){const v=await sample();if(v.chapter==='street')break;
  if(v.chapter==='interrupt')await tap('Digit2');else if(v.chapter==='implant')await tap('Digit1');else if(v.chapter==='intro')await tap('Enter');else await frames(4)}
 async function walk(test,limit){await page.keyboard.down('KeyD');for(let i=0;i<limit;i++){let v=await sample();if(test(v))break;await frames(3)}await page.keyboard.up('KeyD')}
 assert.equal((await sample()).chapter,'street');await walk(s=>s.x>=670,200);await tap('KeyE');
 for(let i=0;i<65;i++){if((await sample()).chapter==='street')break;if(await page.locator('#a1-choice-promise').count())await tap('Digit2');else await tap('Enter')}
 await walk(s=>s.x>=1007,160);await tap('KeyE');
 for(let i=0;i<56;i++){if((await sample()).chapter==='heat')break;await frames(4)}
 assert.equal((await sample()).room,0);
 const records=[],tiles=[];
 async function capture(label,expected){
  const s=await sample();assert.equal(s.pose,expected,label);
  const data=await page.locator('#a1-screen').evaluate(c=>c.toDataURL('image/png').split(',')[1]);
  await writeFile(resolve(output,label+'.png'),Buffer.from(data,'base64'));records.push({label,...s});
  tiles.push({px:s.px-s.camera,y:s.y,label,data});
 }
 await frames(1);await capture('01-idle','IDLE');await page.keyboard.down('KeyD');await frames(1);await capture('02-start','RUN_START');
 await frames(5);await capture('03-run','RUN');await frames(8);await capture('04-run','RUN');
 await page.keyboard.up('KeyD');await page.keyboard.down('KeyA');await frames(1);await capture('05-skid','SKID');
 await page.keyboard.up('KeyA');await page.keyboard.down('KeyD');await frames(5);
 await page.keyboard.down('KeyQ');await frames(1);await page.keyboard.up('KeyQ');await frames(5);await capture('06-slide','SLIDE_DASH');
 await page.keyboard.down('Space');await frames(1);await page.keyboard.up('Space');await capture('07-launch','ANTICIPATION');
 async function seek(pose,n){for(let i=0;i<n&&(await sample()).pose!==pose;i++)await frames(1)}
 await frames(8);await capture('08-ascent','ASCENT');await seek('APEX',17);await capture('09-apex','APEX');
 await seek('WALL_SLIDE',15);await capture('10-wall','WALL_SLIDE');
 await page.keyboard.down('Space');await frames(1);await page.keyboard.up('Space');await page.keyboard.up('KeyD');
 await capture('11-wall-jump','WALL_JUMP');
 await seek('FALL',40);await capture('12-fall','FALL');
 await seek('LAND',50);await capture('13-land','LAND');
 const sheet=await page.evaluate(async cells=>{
  const cv=document.createElement('canvas'),cols=4,box=202,row=166;cv.width=cols*box;cv.height=40+3*row;
  const c=cv.getContext('2d');c.imageSmoothingEnabled=false;c.fillStyle='#0e111a';c.fillRect(0,0,cv.width,cv.height);
  c.fillStyle='#d4dddc';c.font='bold 20px sans-serif';c.fillText('ТЕПЛО  /  кадры из игры',12,28);
  const subset=[0,1,2,4,5,6,7,8,9,10,11,12];
  const names=['Стойка','Разгон','Бег','Торможение','Подкат · Q','Импульс · Space','Подъём','Верхняя точка','Скольжение по стене','Прыжок от стены','Падение','Приземление'];
  for(let j=0;j<subset.length;j++){
   const q=cells[subset[j]],im=new Image();im.src='data:image/png;base64,'+q.data;await im.decode();
   const x=j%cols*box+8,y=Math.floor(j/cols)*row+44,sw=60,sh=43;
   const l=Math.max(0,Math.min(384-sw,Math.round(q.px)-30)),t=Math.max(0,Math.min(216-sh,Math.round(q.y)-39));
   c.drawImage(im,l,t,sw,sh,x,y,sw*3,sh*3);c.fillStyle='#bac4c9';c.font='14px sans-serif';c.fillText(names[j],x,y+149);
  }return cv.toDataURL('image/png').split(',')[1];
 },tiles);await writeFile(resolve(output,'Judgement-Day-Heat-Motion.png'),Buffer.from(sheet,'base64'));
 assert.deepEqual(errors,[]);await writeFile(resolve(output,'motion.json'),JSON.stringify(records,null,2));
 console.log(JSON.stringify({count:records.length,poses:records.map(r=>r.pose),browser:browser.version(),clientExceptions:errors}));
}finally{await browser.close();await server.close()}
