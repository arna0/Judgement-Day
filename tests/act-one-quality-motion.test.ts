// Regression on the actual Heat renderer. The classic/street rig did not exhibit
// the v0.11.0 bug; testing that different atlas alone hid the regression.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombat,stepCombat} from '../src/act-one-combat.ts';
import {deepHeroPose} from '../src/act-one-motion.ts';
import {drawHeavyMarat} from '../src/heavy-marat.ts';
type A=Parameters<typeof drawHeavyMarat>[3];
const common={age:0,chip:'force',reduce:false} as const;
function pixels(a:A){
 const ink=new Map<string,string>();const c={fillStyle:'',imageSmoothingEnabled:true,fillRect(x:number,y:number,w:number,h:number){
  assert.ok([x,y,w,h].every(Number.isInteger));for(let i=0;i<w;i++)for(let k=0;k<h;k++)ink.set((x+i)+','+(y+k),this.fillStyle);
 }};drawHeavyMarat(c as unknown as CanvasRenderingContext2D,0,0,a);return ink;
}
function point(ink:Map<string,string>,color:string){
 const p=[...ink].find(([,v])=>v===color);assert.ok(p,'missing design landmark '+color);return p[0].split(',').map(Number);
}
function playroom(facing:-1|1){
 const s=createCombat('force');s.guards=[];s.env.doors=[];s.player.x=95;s.player.facing=facing;return s;
}
test('bare movement and every pickup share sixteen upright travel samples with continuous grounded boots',()=>{
 for(const facing of [-1,1] as const){
  for(const kind of [null,'pistol','smg','shotgun'] as const){
  const s=playroom(facing),frames=new Set<number>(),boots=new Set<string>();s.player.weapon=kind?{kind,ammo:5,cooldown:0}:null;
  for(let t=0;t<46;t++){
   stepCombat(s,{right:t<44&&facing===1,left:t<44&&facing===-1});
   const p=deepHeroPose(s),ink=pixels({...common,...p});const [eye]=point(ink,'#83c8c4'),[belt]=point(ink,'#b09d7f');
   assert.ok(Math.abs(eye-belt)<=3,`${p.pose} cell ${p.frame}: eye ${eye}, belt ${belt}`);
   if(p.pose==='run'){frames.add(p.frame);const base=[...ink].filter(([q])=>q.endsWith(',-1'));assert.ok(base.length>0,'a sole must stay planted');boots.add(JSON.stringify([...ink].filter(([s])=>Number(s.split(',')[1])>=-8)))}
  }
  assert.equal(frames.size,16);assert.equal(boots.size,16,'distinct foot placements in the complete gait');
  }
 }
});
test('actual attack sample exposes three different drawn keys per phase, never a hinged grounded torso, and ends in guard',()=>{
 for(const facing of [-1,1] as const){
  const s=playroom(facing);const sheet=new Map<string,Set<string>>();
  for(let tick=0;tick<32;tick++){
   stepCombat(s,{attack:tick===0,aimX:facing,aimY:0});
   const a=deepHeroPose(s),ph=s.player.attackPhase;
   if(ph==='idle')continue;const ink=pixels({...common,...a}),[eye]=point(ink,'#83c8c4'),[belt]=point(ink,'#b09d7f');
   assert.ok(Math.abs(eye-belt)<=5,`${ph} / ${a.frame}: tilted ${eye-belt} pixels`);
   const keys=sheet.get(ph)??new Set<string>();keys.add(JSON.stringify([...ink]));sheet.set(ph,keys);
  }
  for(const ph of ['startup','active','recovery'])assert.ok((sheet.get(ph)?.size??0)>=3,`${ph} needs three readable keys`);
  assert.equal(deepHeroPose(s).style,'guard','briefly keeps his hands up between strikes');
 }
});
test('gun kick/recenter is driven by a real shot, not by picking up a weapon with a saved cooldown',()=>{
 for(const kind of ['pistol','smg','shotgun'] as const){
   const s=playroom(1),p=s.player;p.weapon={kind,ammo:3,cooldown:17};stepCombat(s,{});
   assert.equal(deepHeroPose(s).recoil,0,'carrying is not firing');
   p.weapon.cooldown=0;const out=stepCombat(s,{attack:true,aimX:1,aimY:0});
   assert.ok(out.some(e=>e.type==='weapon-shot'));const values=new Set<number>([deepHeroPose(s).recoil]);
   for(let t=0;t<9;t++){stepCombat(s,{});values.add(deepHeroPose(s).recoil)}
   assert.ok(values.size>=3,`${kind} must kick, settle and return`);assert.equal(deepHeroPose(s).recoil,0);
 }
});

test('carried emitter and simulated muzzle share a pivot, forward/backward while walking or crouching',async()=>{
 const {weaponMuzzle}=await import('../src/act-one-arsenal.ts');
 for(const kind of ['pistol','smg','shotgun'] as const)for(const facing of [-1,1] as const)for(const crouched of [true,false]){
  for(const [ax,ay] of [[-1,0],[1,0],[0,-1],[.70710678,.70710678]]){
   const a:A={...common,pose:crouched?'anticipation':'run',frame:crouched?1:3,facing,armed:false,deep:true,weapon:kind,aimX:ax,aimY:ay,recoil:0,crouched};
   const q=weaponMuzzle(kind,crouched),cx=Math.round(ax*q.reach),cy=Math.round(-q.originOffsetY+ay*q.reach);
   const ink=pixels(a);const close=[...ink].some(([xy,c])=>{const [x,y]=xy.split(',').map(Number);return Math.hypot(x-cx,y-cy)<=2.4&&['#141922','#7f8788','#a2a7a3','#666d6a'].includes(c)});
   assert.ok(close,`${kind} muzzle missing at (${cx},${cy}) facing ${facing}, crouched ${crouched}`);
  }
 }
});

test('crouch and contextual grapple lower the ribs by bending knees, not by sticking the hips out',()=>{
 for(const facing of [-1,1] as const){
  const s=playroom(facing),stand=pixels({...common,...deepHeroPose(s)}),ordinaryEye=point(stand,'#83c8c4');
  stepCombat(s,{crouch:true});let a=deepHeroPose(s),q=pixels({...common,...a});
  assert.ok(point(q,'#83c8c4')[1]-ordinaryEye[1]>=5,'duck visibly below standing height');
  const cels=new Set<string>();for(let age=0;age<13;age++){
   s.player.takedownTicks=13-age;a=deepHeroPose(s);q=pixels({...common,...a});
   assert.ok(Math.abs(point(q,'#83c8c4')[0]-point(q,'#b09d7f')[0])<=5,'grapple loads through a knee');
   cels.add(JSON.stringify([...q]));
  }assert.ok(cels.size>=4);
 }
});

test('reduced motion in Heat keeps four grounded strides and two informational keys per attack phase; suppresses energy sweeps',()=>{
 const st=playroom(1),frames=new Set<string>(),historic=new Set<string>();
 for(let i=0;i<16;i++){const a:A={...common,deep:true,pose:'run',frame:i,facing:1,armed:false,reduce:true};
  frames.add(JSON.stringify([...pixels(a)]));historic.add(JSON.stringify([...pixels({...a,deep:false})]));}
 assert.equal(frames.size,4,'accessibility must not turn a moving Heat actor into a still frame');
 assert.equal(historic.size,1,'older archived rendering is not changed');
 const shot=new Map<string,Set<string>>();for(let i=0;i<28;i++){stepCombat(st,{attack:i===0,aimX:1,aimY:0});const phase=st.player.attackPhase;if(phase==='idle')continue;
  const ink=pixels({...common,...deepHeroPose(st),reduce:true});assert.ok(![...ink.values()].some(v=>v==='#ffd5a1'||v==='#d4f8ed'));
  const keys=shot.get(phase)??new Set();keys.add(JSON.stringify([...ink]));shot.set(phase,keys);}
 for(const phase of ['startup','active','recovery'])assert.equal(shot.get(phase)?.size,2,phase+' is still legible with effects reduced');
});

test('ordinary travel keeps the same eye, hairline, belt and boot registration before, during and after equipping; only the arms may turn',()=>{
 const landmark=(q:Map<string,string>)=>({
  eye:point(q,'#83c8c4'),belt:point(q,'#b09d7f'),
  top:Math.min(...[...q].filter(([,v])=>v==='#404043'||v==='#757477').map(([xy])=>Number(xy.split(',')[1]))),
  // The complete lower eight rows, not just a bounding box.
  soles:[...q].filter(([xy])=>Number(xy.split(',')[1])>=-8),
 });
 for(const facing of [-1,1] as const)for(const reduce of [false,true]){
  for(const [pose,style,count] of [['walk','start',4],['run','base',16],['brake','base',3]] as const){
   let last:ReturnType<typeof landmark>|null=null;
   for(let frame=0;frame<count;frame++){
    const sample:A={...common,deep:true,pose,style,frame,facing,armed:false,reduce};
    const bare=landmark(pixels(sample));
    assert.ok(Math.abs(bare.eye[0]-bare.belt[0])<=3,'no ordinary gait is a forward lunge');
    if(last){assert.ok(Math.abs(bare.eye[0]-last.eye[0])<=2);assert.ok(Math.abs(bare.eye[1]-last.eye[1])<=2);}
    last=bare;
    for(const weapon of ['pistol','smg','shotgun'] as const)for(const aimX of [-1,1]){
     const q=landmark(pixels({...sample,weapon,aimX,aimY:0,recoil:0,crouched:false}));
     assert.deepEqual(q,bare,JSON.stringify([pose,frame,facing,reduce,weapon,aimX]));
    }
   }
  }
 }
});
