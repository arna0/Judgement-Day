/** Independent browser acceptance. Every action after entry is real Playwright keyboard/mouse.
 * Focused fixtures are clearly labelled; they are not passed off as full walkthroughs.
 * JD_EXPECT=baseline records known defects. For a release, checks fail honestly.
 * Run node --experimental-strip-types scripts/qa-quality-boundaries.mjs from the project.
 * JD_SOURCE selects the immutable matching source directory for fixture serialization.
 */
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const src=resolve(process.env.JD_SOURCE||'.'), file=resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html'), output=process.env.JD_OUTPUT;
const {createCombat,COMBAT_ROOMS,advanceCombatRoom}=await import(pathToFileURL(join(src,'src/act-one-combat.ts')));
const {FILTER_CASSETTE_KEY:key,FILTER_CASE_ID}=await import(pathToFileURL(join(src,'src/act-one-filter-save.ts')));
const url=pathToFileURL(file);url.search='?test=expanded';
const baseline=process.env.JD_EXPECT==='baseline',browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-gpu']});
const report={hash:createHash('sha256').update(await readFile(file)).digest('hex'),artifact:file.split('/').at(-1),mode:baseline?'baseline':'candidate',fixtures:'Room-spawn swing; loaded previous-room exit with a partial or empty magazine. E is pressed and the production checkpoint/reload is read, no live state mutation.',observations:[],checks:[],pageErrors:[]};
if(output)await mkdir(output,{recursive:true});
const check=(name,pass,detail)=>report.checks.push({name,pass:!!pass,detail});
const st=(p)=>p.evaluate(()=>{const s=window.judgementCassette;return {chapter:s.chapter,room:s.combat?.room,player:s.combat?.player||{},guards:s.combat?.guards||[],events:s.events.map(e=>e.type),stat:s.stat}});
const tick=(p,n)=>p.evaluate(n=>window.__JdQualityFrames(n),n);
const keyDown=async(p,k,n=1)=>{await p.keyboard.down(k);await tick(p,n);await p.keyboard.up(k);};
function clock(){
 let now=0,id=0,pending=new Map();Object.defineProperty(performance,'now',{value:()=>now});window.requestAnimationFrame=f=>{pending.set(++id,f);return id};window.cancelAnimationFrame=id=>pending.delete(id);
 window.__JdQualityFrames=n=>{for(let i=0;i<n;i++){now+=1000/60+1e-6;const q=pending;pending=new Map();for(const f of q.values())f(now)}};
}
async function play(chip,setup,act){
 const ct=await browser.newContext({offline:true,viewport:{width:1152,height:648},reducedMotion:'reduce'});
 try{const p=await ct.newPage();p.on('pageerror',e=>report.pageErrors.push(e.message));
 const c=createCombat(chip);setup(c);let ck={v:2,caseId:FILTER_CASE_ID,chip,chapter:'heat',streetX:1010,news:false,pack:false,ada:true,adaRoute:'promise',honesty:0,truth:false,combat:c,elapsed:0};
 await p.addInitScript(clock);await p.addInitScript(([k,s])=>{const pre=JSON.parse(localStorage.getItem(k)||'null'),session=sessionStorage.getItem('qa-entry'),nav=performance.getEntriesByType('navigation')[0]?.type;window.__entryInfo={preRoom:pre?.combat?.room,preWeapon:pre?.combat?.player?.weapon,session,nav};if(nav!=='reload'&&!pre&&session===null){localStorage.setItem(k,s);sessionStorage.setItem('qa-entry','1')}},[key,JSON.stringify(ck)]);
 await p.goto(url.href,{waitUntil:'load'});await tick(p,2);assert.equal((await st(p)).chapter,'heat','fixture loaded');
 await act(p);
 }finally{await ct.close()}
}
try{
 for(const chip of ['quiet','force']){
 await play(chip,()=>{},async p=>{
  let last=(await st(p)).player.x;const start=last,frames=[];await p.keyboard.down('KeyJ');
  for(let n=1;n<=36;n++){await tick(p,1);if(n===1)await p.keyboard.up('KeyJ');const v=(await st(p)).player;
   frames.push({n,phase:v.attackPhase,frame:v.attackFrame,dx:+(v.x-last).toFixed(2),x:+v.x.toFixed(2)});last=v.x;
   if(n>3&&v.attackPhase==='idle')break;}
  const m={chip,first:frames[0].phase,startup:frames.filter(x=>x.phase==='startup').length,active:frames.filter(x=>x.phase==='active').length,recovery:frames.filter(x=>x.phase==='recovery').length,travel:+(last-start).toFixed(2),maxFrameDelta:Math.max(...frames.map(x=>Math.abs(x.dx)))};
  report.observations.push({swing:m,frames});check(chip+' readable swing',m.first==='startup'&&m.startup>=3&&m.active>=3&&m.recovery>=4&&m.maxFrameDelta<=6.6&&m.travel<=22,m);
 });
 for(const [kind,ammo] of [['pistol',4],['smg',0]]){
 const epoch='boundary '+chip+' '+kind+' '+ammo;
 await play(chip,c=>{const r=COMBAT_ROOMS[0];c.stealthPass=true;c.player.x=r.exitX;c.player.y=r.floor;c.player.weapon={kind,ammo,cooldown:0};},async p=>{
  const pre=await st(p);check(epoch+' starts with sample',pre.player.weapon?.ammo===ammo&&pre.player.weapon?.kind===kind,pre.player.weapon);
  // Mirrors pressing E at the genuine legal exit, with no teleports after loading.
  await keyDown(p,'KeyE');await tick(p,3);let s=await st(p);
  const inherited=s.player.weapon;check(epoch+' crosses',s.room===1&&s.chapter==='heat',{room:s.room,chapter:s.chapter});
  check(epoch+' carries exact ammo',inherited?.kind===kind&&inherited?.ammo===ammo,inherited);
  const saved=await p.evaluate(key=>JSON.parse(localStorage.getItem(key)||'null'),key);
  check(epoch+' saved entrance gun',saved?.combat?.player?.weapon?.ammo===ammo&&saved.combat.player.weapon.kind===kind,saved?.combat?.player?.weapon);
  // If a release loses the item, reload still runs and records the independent second failure.
  await p.reload({waitUntil:'load'});await tick(p,2);s=await st(p);const reloadDiagnostic=await p.evaluate(key=>({start:window.__entryInfo,url:location.href,afterRoom:JSON.parse(localStorage.getItem(key)||'null')?.combat?.room}),key);check(epoch+' survives reload',s.room===1&&s.player.weapon?.kind===kind&&s.player.weapon?.ammo===ammo,{room:s.room,chapter:s.chapter,weapon:s.player.weapon,savedRoom:saved?.combat?.room,reloadDiagnostic});
  if(s.player.weapon){await keyDown(p,'KeyJ',1);await tick(p,12);s=await st(p);
   check(epoch+' correct shot/dry fire',ammo>0?s.player.weapon?.ammo===ammo-1&&s.events.includes('weapon-shot'):s.player.weapon?.ammo===0&&s.events.includes('weapon-empty'),{after:s.player.weapon,events:s.events.slice(-9)});}
 });
 }}
}finally{await browser.close()}
check('no browser exceptions',!report.pageErrors.length,report.pageErrors);
if(output)await writeFile(join(output,'boundary-results.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({hash:report.hash,swing:report.observations.map(x=>x.swing),passed:report.checks.filter(c=>c.pass).length,failed:report.checks.filter(c=>!c.pass).map(c=>c.name),errors:report.pageErrors}));
if(!baseline)assert.ok(report.checks.every(c=>c.pass),JSON.stringify(report.checks.filter(c=>!c.pass)));
