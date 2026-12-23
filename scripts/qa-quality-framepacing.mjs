/** Native browser clock, real movement through both added authored scenes,
 * offline and without image/RAF throttling overrides. Explicit entrance fixture.
 * Samples ONLY active gameplay frames; any rewind/paused frames are excluded. */
import {chromium} from 'playwright-core';import {createCombat,advanceCombatRoom} from '../src/act-one-combat.ts';
import {readFile,writeFile,mkdir} from 'node:fs/promises';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const file=resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html'),url=pathToFileURL(file);url.search='?test=expanded';const output=process.env.JD_OUTPUT;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-gpu']});const report={version:createHash('sha256').update(await readFile(file)).digest('hex'),browser:browser.version(),headless:true,viewport:[1152,648],samples:[]};
try{for(const id of [4,5]){const ctx=await browser.newContext({offline:true,viewport:{width:1152,height:648},reducedMotion:'no-preference'});const p=await ctx.newPage();
 const room=createCombat('force',true);while(room.room!==id){room.status='exit';advanceCombatRoom(room)}
 const fixture={v:2,caseId:'filter-04-16',chapter:'heat',chip:'force',streetX:1010,ada:true,adaRoute:'promise',news:false,pack:false,honesty:0,truth:false,combat:room,elapsed:0};
 await p.addInitScript(v=>localStorage.setItem('judgement-day:cassette-1:filter:v2',JSON.stringify(v)),fixture);await p.goto(url.href);
 await p.waitForFunction(()=>window.judgementCassette?.combat?.tick>5);
 const sample=p.evaluate(()=>new Promise(done=>{const f=[],seen=new Set();let start=0,last=0,frames=0,heat=0,range=[Infinity,-Infinity];function next(t){
  if(!start)start=t;const s=window.judgementCassette,c=s.combat;
  if(s.chapter==='heat'&&c?.status==='playing'){if(last&&frames>=15)f.push(t-last);range=[Math.min(range[0],c.player.x),Math.max(range[1],c.player.x)];heat++;for(const a of c.guards||[])seen.add(a.mode);last=t;}else last=0;
  if(++frames>=210||t-start>9000){const sort=[...f].sort((a,b)=>a-b),n=f.length;done({activeSamples:n,totalFrames:frames,activeFrames:heat,avgFPS:n?+(1000*n/f.reduce((a,b)=>a+b,0)).toFixed(2):null,p95ms:+sort[Math.floor(n*.95)]?.toFixed(2),over25ms:f.filter(x=>x>25).length,range,guardStates:[...seen]});}else requestAnimationFrame(next)
 }requestAnimationFrame(next)}));
 await p.keyboard.down('KeyD');const data=await sample;await p.keyboard.up('KeyD');await ctx.close();if(data.activeSamples<100)throw Error('Not enough active gameplay: '+JSON.stringify(data));report.samples.push({room:id,...data});
}}finally{await browser.close()}
console.log(JSON.stringify(report));if(output){await mkdir(output,{recursive:true});await writeFile(join(output,'frame-pacing.json'),JSON.stringify(report,null,2))}
