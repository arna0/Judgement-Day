/** Side-by-side of real rendered frames from two offline cartridges (no reconstruction).
 * The untouched in-game canvas is sampled around the same sole in each frame; read-only
 * drawing telemetry measures the two visible landmark colors *before* compositing.
 */
import {chromium} from 'playwright-core';import {writeFile,readFile,mkdir} from 'node:fs/promises';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const root=resolve('.'),output=resolve(process.env.JD_OUTPUT||'evidence/qa-quality-motion');await mkdir(output,{recursive:true});
const configs=[['v0.11',resolve(process.env.JD_OLD_SOURCE||'../jd-base011'),resolve(process.env.JD_OLD||'../judgementday-deliverables/Judgement-Day-Cassette-I-v0.11.0.html')],['v0.12',root,resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html')]];
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']});const tiles=[],evidence=[];
try{for(const [label,src,file] of configs){
 const {createCombat}=await import(pathToFileURL(join(src,'src/act-one-combat.ts')));const c=createCombat('force'),url=pathToFileURL(file);url.search='?test=expanded';
 const record={label,sha256:createHash('sha256').update(await readFile(file)).digest('hex'),walk:[],attack:[]};evidence.push(record);
 for(const scenario of ['walk','attack']){
  const ct=await b.newContext({offline:true,viewport:{width:960,height:540},reducedMotion:'no-preference'}),p=await ct.newPage();
  await p.addInitScript(check=>{localStorage.setItem('judgement-day:cassette-1:filter:v2',JSON.stringify(check));let n=0,id=0,pending=new Map();
   Object.defineProperty(performance,'now',{value:()=>n});window.requestAnimationFrame=f=>{pending.set(++id,f);return id};window.cancelAnimationFrame=v=>pending.delete(v);
   const fill=CanvasRenderingContext2D.prototype.fillRect;CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){if(this.canvas.id==='a1-screen'&&(this.fillStyle==='#83c8c4'||this.fillStyle==='#b09d7f'))window.__marks.push([String(this.fillStyle),x,y,w,h]);return fill.call(this,x,y,w,h)};
   window.__marks=[];window.__frames=count=>{for(let i=0;i<count;i++){window.__marks=[];n+=1000/60+.000001;const q=pending;pending=new Map;for(const f of q.values())f(n)}}},
   {v:2,caseId:'filter-04-16',chip:'force',chapter:'heat',streetX:1014,news:false,pack:false,ada:true,adaRoute:'family',truth:false,honesty:1,elapsed:0,combat:c});
  await p.goto(url.href);const f=n=>p.evaluate(n=>window.__frames(n),n);await f(2);
  const key=scenario==='walk'?'KeyD':'KeyJ';await p.keyboard.down(key);const labels=scenario==='walk'?['1','2','3','4','5','6','7','8']:['Замах','Контакт','Доводка','Возврат'];
  const desired=scenario==='walk'?new Set([5,7,9,11,13,15,17,19]):new Set(label==='v0.11'?[1,2,4,7]:[2,7,12,17]);let j=0;
  for(let t=1;t<=22;t++){await f(1);if(scenario==='attack'&&t===1)await p.keyboard.up(key);if(!desired.has(t))continue;
   const sample=await p.evaluate(()=>{const s=window.judgementCassette,c=document.querySelector('#a1-screen'),a=s.combat.player,v=s.view,ox=a.x-v.camera,oy=a.y;
    const xx=v.left+ox*v.width/384,yy=v.top+oy*v.height/216;
    const out=document.createElement('canvas');out.width=40;out.height=48;const ctx=out.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(c,Math.round(xx)-19,Math.round(yy)-44,40,48,0,0,40,48);
    const points=window.__marks.filter(q=>Math.abs(q[1]-ox)<20&&q[2]>=oy-46&&q[2]<=oy-8);
    const eye=points.filter(q=>q[0]==='#83c8c4').sort((a,b)=>a[2]-b[2])[0],belt=points.filter(q=>q[0]==='#b09d7f').sort((a,b)=>Math.abs(a[2]-(oy-18))-Math.abs(b[2]-(oy-18)))[0];return {px:a.x,phase:a.attackPhase,state:a.motion?.state,data:out.toDataURL(),dx:eye&&belt?eye[1]-belt[1]:null};
   });tiles.push({label,scenario,caption:labels[j++],data:sample.data});delete sample.data;record[scenario].push({t,...sample});
  }await ct.close();
 }}const page=await b.newPage();const image=await page.evaluate(async tiles=>{
 const cv=document.createElement('canvas');cv.width=1040;cv.height=752;const d=cv.getContext('2d');d.fillStyle='#11131e';d.fillRect(0,0,cv.width,cv.height);d.imageSmoothingEnabled=false;
 d.fillStyle='#dbe2e2';d.font='bold 27px sans-serif';d.fillText('МАРАТ  /  КАДРЫ ИЗ ИГРЫ',20,42);d.fillStyle='#9daeb5';d.font='15px sans-serif';d.fillText('Одинаковый вход в шлюз и одинаковые нажатия. Никакой дорисовки.',20,68);
 let row=0;for(const scenario of ['walk','attack'])for(const lab of ['v0.11','v0.12']){const y=90+row++*162,list=tiles.filter(q=>q.scenario===scenario&&q.label===lab);
  d.fillStyle=lab==='v0.12'?'#86ddcc':'#a3aab5';d.font='bold 16px sans-serif';d.fillText((scenario==='walk'?'ПОХОДКА':'УДАР')+'   '+lab,y<0?0:20,y+14);
  let j=0;for(const tile of list){const x=20+j++*125,im=new Image;im.src=tile.data;await im.decode();d.drawImage(im,x,y+23,96,115);d.font='13px sans-serif';d.fillStyle='#c3c9c9';d.fillText(tile.caption,x+4,y+153)}
 }return cv.toDataURL('image/png').split(',')[1];
 },tiles);
 await writeFile(join(output,'Judgement-Day-Marat-Igrovye-Kadry.png'),Buffer.from(image,'base64'));await writeFile(join(output,'landmarks.json'),JSON.stringify(evidence,null,2));console.log(evidence.map(q=>[q.label,q.walk.map(v=>v.dx),q.attack.map(v=>v.phase)]));
}finally{await b.close()}
