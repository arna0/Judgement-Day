// Offline acceptance of the actual game canvas, not a sprite viewer. A room-entry
// fixture supplies one floor item at the player's feet. All subsequent pickups,
// movement, reversals and aiming are ordinary keyboard/pointer input.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
import {createCombat} from '../src/act-one-combat.ts';
import {deepHeroPose} from '../src/act-one-motion.ts';
import {drawHeavyMarat} from '../src/heavy-marat.ts';
import {installFilterRoom} from './filter-room-fixture.mjs';
import {installCaptureClock} from './fixed-capture-clock.mjs';
const file=resolve(process.env.JD_HTML||'dist/Judgement-Day-Cassette-I.html');
const dir=resolve(process.env.JD_OUTPUT||'evidence/reconciliation/rig');
const hash=b=>createHash('sha256').update(b).digest('hex');
const url=pathToFileURL(file);url.search='?test=expanded';
const output={html:hash(await readFile(file)),method:'Seed room 0 with an optional pickup 39 px ahead/behind. Acquire it with E during continuous A/D; compare the actual two adjacent RUN frames. The entire ordered list of native hero spans must appear unchanged on the playable #a1-screen canvas. No art or game state is patched.',rows:[]};
const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox','--disable-gpu']});
await mkdir(dir,{recursive:true});
function expected(sample,reduce){
 const spans=[],c={fillStyle:'',fillRect(x,y,w){spans.push([this.fillStyle,x,y,w])}};
 drawHeavyMarat(c,0,0,{...sample,chip:'quiet',reduce});
 return spans;
}
async function inputCheck(kind,reduce,enter=1){
 const ctx=await b.newContext({offline:true,viewport:{width:768,height:432},reducedMotion:reduce?'reduce':'no-preference'});
 try{
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const s=createCombat('quiet',true);s.guards=[];s.env.doors=[];s.env.props=[];s.player.x=137;
  if(kind)s.weapons.push({id:'fixture-'+kind,kind,ammo:6,state:'loose',x:137+enter*39,y:s.player.y-1,vx:0,vy:0,spin:0,angle:0,age:50,bounces:0,settled:true,skipCover:-1});
  await installFilterRoom(page,s);await page.addInitScript(installCaptureClock);
  await page.addInitScript(()=>{
   const rect=CanvasRenderingContext2D.prototype.fillRect;window.__probe=null;
   CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){
    if(window.__probe&&this.canvas.id==='a1-screen'&&h===1&&x>=window.__probe.min&&x<=window.__probe.max&&y>=window.__probe.y-43&&y<=window.__probe.y+2)
      window.__probe.spans.push([String(this.fillStyle),x,y,w,this.imageSmoothingEnabled]);
    return rect.call(this,x,y,w,h);
   };
  });
  await page.goto(url.href);const ticks=n=>page.evaluate(n=>window.__teaserRAF(n),n);
  await ticks(2);
  const read=()=>page.evaluate(()=>window.judgementCassette);
  assert.equal((await read()).chapter,'heat');assert.equal((await read()).combat.player.x,137);
  async function capture(){
   const hit=await page.evaluate(()=>{
     const c=window.judgementCassette,old=c.combat.player.x-c.view.camera;
     window.__probe={min:old-35,max:old+35,y:c.combat.player.y,spans:[]};window.__teaserRAF(1);
     const q=window.judgementCassette,trace=window.__probe.spans;window.__probe=null;
     return {c:q.combat,camera:q.view.camera,trace};
    });
    const sample=deepHeroPose(hit.c);
    const spans=expected(sample,reduce),ox=Math.floor(hit.c.player.x-hit.camera),oy=Math.floor(hit.c.player.y);
    // Compare a complete contiguous drawing, including position, color, stride
    // and bounds. Surrounding environment spans are deliberately left intact.
    const same=(a,s)=>!!a&&a[0]===s[0]&&a[1]===s[1]+ox&&a[2]===s[2]+oy&&a[3]===s[3]&&!a[4];
    const idx=hit.trace.findIndex((v,i)=>same(v,spans[0])&&spans.every((w,j)=>same(hit.trace[i+j],w)));
    assert.ok(idx>=0,'missing real on-screen cel '+JSON.stringify([kind,reduce,sample.facing,sample.pose,sample.frame,ox,oy,hit.trace.length,spans.length]));
    const eye=spans.find(v=>v[0]==='#83c8c4'),belt=spans.find(v=>v[0]==='#b09d7f');
    const hair=spans.filter(v=>v[0]==='#404043'||v[0]==='#757477');
    assert.ok(eye&&belt&&hair.length,'face and pelvis landmarks');
    const data={eye:eye.slice(1,3),belt:belt.slice(1,3),top:Math.min(...hair.map(v=>v[2])),sole:Math.max(...spans.filter(v=>v[0]==='#76665b'||v[0]==='#51494a').map(v=>v[2]))};
    return {sample,spans,data,state:hit.c};
  }
  const compact={kind:kind||'unarmed',mode:reduce?'reduced':'normal',enter,matched:0,facings:[],turns:0,distinct:{},maxEyeBeltDelta:0};
  if(kind){
   const travel=enter>0?'KeyD':'KeyA';await page.keyboard.down(travel);await ticks(10);
   const before=await capture();assert.equal(before.sample.pose,'run');assert.equal(before.sample.weapon,null);
   await page.keyboard.down('KeyE');const after=await capture();await page.keyboard.up('KeyE');await page.keyboard.up(travel);
   assert.equal(after.sample.weapon,kind);assert.equal(after.sample.pose,'run');assert.equal(after.state.player.weapon.ammo,6);
   assert.equal(after.state.tick,before.state.tick+1);
   assert.ok((await read()).events.some(e=>e.type==='weapon-pickup'));
   assert.ok(Math.abs(after.data.eye[0]-before.data.eye[0])<=1,'E moved the head horizontally');
   assert.ok(Math.abs(after.data.eye[1]-before.data.eye[1])<=2&&Math.abs(after.data.top-before.data.top)<=2,'vertical head pop');
   assert.equal(after.data.sole,before.data.sole,'unexpected change of foot baseline');
   compact.pickup={before:before.data,after:after.data,ticks:[before.state.tick,after.state.tick]};compact.matched+=2;await ticks(15);
  }
  for(const face of [1,-1]){
   const key=face===1?'KeyD':'KeyA';await page.keyboard.down(key);
   // Aim behind and ahead, including three sideways captures immediately after the pickup.
   const canon=new Set(),frames=new Set(),deltas=[],aimSeen=new Set();
   for(let t=0;t<26;t++){
    if(t===9||t===18){const bb=await page.locator('#a1-screen').boundingBox();await page.mouse.move(bb.x+bb.width*(t===9?.10:.88),bb.y+bb.height*.72);}
    const {sample,spans}=await capture();if(sample.pose!=='run'||sample.facing!==face)continue;
    compact.matched++;frames.add(sample.frame);
    const eye=spans.find(v=>v[0]==='#83c8c4'),belt=spans.find(v=>v[0]==='#b09d7f');
    assert.ok(eye&&belt);const dx=Math.abs(eye[1]-belt[1]);assert.ok(dx<=3,kind+' moving eye-to-belt '+dx);deltas.push(dx);
    aimSeen.add(Math.sign(sample.aimX));const soles=spans.filter(v=>v[2]>=-8);assert.ok(soles.some(v=>v[2]===-1));canon.add(hash(JSON.stringify(soles)).slice(0,12));
   }
   await page.keyboard.up(key);assert.equal(frames.size,16);compact.facings.push(face);compact.distinct[face]=canon.size;
   if(kind)assert.deepEqual([...aimSeen].sort(),[-1,1]);
   compact.maxEyeBeltDelta=Math.max(compact.maxEyeBeltDelta,...deltas);assert.equal(canon.size,reduce?4:16);
  }
  compact.turns++;assert.deepEqual(errors,[]);compact.errors=errors;return compact;
 }finally{await ctx.close();}
}
try{
 for(const kind of [null,'pistol','smg','shotgun'])for(const reduce of [false,true]){
  for(const face of (kind?[-1,1]:[1])){
   const result=await inputCheck(kind,reduce,face);output.rows.push(result);console.log(result.kind,result.mode,face,result.matched,result.maxEyeBeltDelta);
  }
 }
 await writeFile(join(dir,'actual-canvas-rig.json'),JSON.stringify(output,null,2)+'\n');console.log(output.html);
}finally{await b.close();}
