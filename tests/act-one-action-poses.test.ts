import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombat,stepCombat} from '../src/act-one-combat.ts';
import {deepHeroPose,type DeepHeroSample} from '../src/act-one-motion.ts';
import {drawHeavyMarat} from '../src/heavy-marat.ts';
import {maratSprite} from '../src/marat-sprites.ts';
import {DEEP_COMBAT_TUNING as T} from '../src/types/contracts.ts';

function room(){
 const s=createCombat('quiet');s.guards=[];s.env.doors=[];return s;
}
function cel(p:DeepHeroSample,reduce=false){
 const spans:number[][]=[];
 const pen={fillRect(x:number,y:number,w:number){spans.push([x,y,w])}};
 drawHeavyMarat(pen as unknown as CanvasRenderingContext2D,0,0,{...p,chip:'quiet',reduce});
 return spans;
}
test('the supplied sheet covers both starts, sprint, jump and wall poses on the native grid',()=>{
 const p=deepHeroPose(room());
 const groups=[
  ['walk','start',4],['run','base',16],['rise','base',4],['apex','base',3],
  ['fall','base',4],['fall','wall-slide',3],['rise','wall-jump',4],
 ] as const;
 for(const [pose,style,count] of groups)for(const left of [false,true]){
  const ids=new Set();
  for(let i=0;i<count;i++){
   const spans=maratSprite({...p,pose,style},i,left);
   assert.ok(spans&&spans.length>50);
   assert.ok(spans.every(s=>s.x>=-24&&s.x+s.w<=24&&s.y<0&&s.y>=-38&&s.c));
   ids.add(spans);
  }
  assert.equal(ids.size,count);
 }
 assert.equal(maratSprite({...p,pose:'run',weapon:'smg'},0,false),undefined);
 assert.equal(maratSprite({...p,pose:'strike',style:'cqc'},0,false),undefined);
});
test('ordinary travel keeps a grounded support foot and alternates heel contacts across sixteen keys',()=>{
 for(const dir of [-1,1]){
  const s=room(),p=s.player;p.x=104;
  const steps:number[]=[],cycle=new Set<string>(),quiet=new Set<string>();
  for(let t=0;t<25;t++){
   const events=stepCombat(s,{left:dir<0,right:dir>0});
   const pose=deepHeroPose(s);
   if(pose.pose!=='run')continue;
   const spans=cel(pose);
   cycle.add(JSON.stringify(spans));quiet.add(JSON.stringify(cel(pose,true)));
   if(events.some(e=>e.type==='step'))steps.push(pose.frame);
   assert.ok(spans.some(([,y])=>y===-1));
  }
  assert.equal(cycle.size,16);assert.equal(quiet.size,4);assert.deepEqual(steps,[0,8,0]);
 }
});
test('stealth has an eight-cel grounded gait and no footstep or drift in place',()=>{
 const s=room(),cycle=new Set<number>();
 for(let t=0;t<34;t++){
  assert.ok(!stepCombat(s,{crouch:true,right:true}).some(e=>e.type==='step'));
  const pose=deepHeroPose(s);assert.equal(pose.style,'creep');
  cycle.add(pose.frame);assert.ok(cel(pose).some(([,y])=>y===-1));
 }
 assert.equal(cycle.size,8);
 stepCombat(s,{crouch:true});stepCombat(s,{crouch:true});
 const stopped=cel(deepHeroPose(s));stepCombat(s,{crouch:true});
 assert.deepEqual(cel(deepHeroPose(s)),stopped);
});
test('the slide drops, holds, then plants the heel in both directions, with a single reduced pose',()=>{
 for(const facing of [1,-1] as const){
  const s=room();s.player.x=115;s.player.facing=facing;
  const frames=Array.from({length:T.slideFrames},(_,i)=>{
   stepCombat(s,{dash:i===0});return deepHeroPose(s);
  });
  assert.deepEqual([...new Set(frames.map(f=>f.frame))],[0,1,2,3]);
  const top=frames.map(f=>Math.min(...cel(f).map(span=>span[1])));
  assert.ok(top[0]<top[5]&&top.at(-1)!<top[5]);
  assert.ok(frames.every(f=>f.facing===facing&&f.pose==='dash'));
  assert.equal(new Set(frames.map(f=>JSON.stringify(cel(f,true)))).size,1);
 }
});
test('the slide jump tucks then extends and rejoins the ordinary jump on reversal',()=>{
 const s=room();stepCombat(s,{right:true,dash:true});stepCombat(s,{jump:true});
 const tuck=deepHeroPose(s);
 for(let i=0;i<6;i++)stepCombat(s);
 const drive=deepHeroPose(s);
 assert.equal(tuck.style,'slide-jump');assert.equal(drive.style,'slide-jump');
 assert.notDeepEqual(cel(tuck),cel(drive));
 stepCombat(s,{left:true});assert.equal(deepHeroPose(s).style,'base');
});
test('a horizontal air strike tucks the boots without changing the cached grounded stance',()=>{
 const s=room();stepCombat(s,{attack:true});for(let i=0;i<T.attackStartupFrames;i++)stepCombat(s);
 const p=deepHeroPose(s),standing=cel(p),flying=cel({...p,airborne:true});
 assert.equal(p.pose,'strike');assert.ok(standing.some(([,y])=>y===-1));
 assert.ok(flying.every(([,y])=>y< -1));assert.deepEqual(cel(p),standing);
});
test('the deflection guard holds raw aim through impact even when the lunge has aim assist',()=>{
 const s=createCombat('force'),p=s.player,g=s.guards[0];
 g.x=p.x+28;g.y=p.y-6;
 s.projectiles.push({id:1,x:p.x+15,y:p.y-16,vx:-3,vy:0,ttl:60,owner:g.id,reflected:false});
 stepCombat(s,{attack:true,aimX:1,aimY:0});
 const guard=deepHeroPose(s);assert.ok(p.attackY<0);
 assert.equal(guard.style,'parry');assert.equal(guard.aimY,0);
 assert.notDeepEqual(cel(guard),cel({...guard,style:'cqc'}));
 while(s.hitStopTicks){stepCombat(s);assert.deepEqual(cel(deepHeroPose(s)),cel(guard))}
});
