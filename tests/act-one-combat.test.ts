import test from 'node:test';
import assert from 'node:assert/strict';
import { COMBAT_ROOMS, createCombat, stepCombat, advanceCombatRoom, retryCombat, combatTotals, combatHints, combatNoiseRadius, combatInteraction } from '../src/act-one-combat.ts';
import type { CombatState, CombatInput } from '../src/act-one-combat.ts';
const ticks=(s:CombatState,n:number,i:Partial<CombatInput>={})=>Array.from({length:n},()=>stepCombat(s,i)).flat();
const tap=(s:CombatState,i:Partial<CombatInput>)=>{stepCombat(s,{});return stepCombat(s,i)};
function next(s:CombatState){if(s.room===0&&!s.stealthPass&&s.guards.some(g=>g.mode!=='down')){s.player.x=138;stepCombat(s,{crouch:true})}s.player.x=COMBAT_ROOMS[s.room].exitX;s.player.y=COMBAT_ROOMS[s.room].floor;s.player.vy=0;tap(s,{interact:true});return advanceCombatRoom(s)}
test('four legacy rooms plus two extended service sectors, independent mutable runs and deterministic 60 Hz input',()=>{
 assert.deepEqual(COMBAT_ROOMS.map(r=>r.guards.length),[1,1,2,1,3,3]);
 const a=createCombat('quiet'),b=createCombat('quiet');
 for(let i=0;i<110;i++){const input={right:true,crouch:i>68,jump:i===23,chrono:i>65};assert.deepEqual(stepCombat(a,input),stepCombat(b,input))}
 assert.deepEqual(a,b);a.guards[0].hp=0;assert.notEqual(b.guards[0].hp,0);
});
test('buffered jump, five-tick coyote, quiet cover movement, one-way drop',()=>{
 const s=createCombat('quiet');s.player.x=190;s.player.y=155;s.player.grounded=false;s.player.vy=0;s.player.coyote=4;
 assert.ok(stepCombat(s,{jump:true}).some(e=>e.type==='jump'));
 const p=s.player;p.x=32;p.y=180;p.vy=2;p.coyote=0;p.grounded=false;stepCombat(s,{});stepCombat(s,{jump:true});
 ticks(s,2);assert.ok(p.vy<0);const plank=COMBAT_ROOMS[0].platforms[0];p.x=plank.x+8;p.y=plank.y;p.vy=0;p.grounded=true;
 stepCombat(s,{});stepCombat(s,{crouch:true,jump:true});assert.ok(p.y>plank.y);ticks(s,50);assert.equal(p.y,184);
});
test('slide with held-input lock and 25% world clock but normal player',()=>{
 const a=createCombat('quiet'),b=createCombat('quiet');const e=ticks(a,20,{right:true,dash:true,chrono:true});ticks(b,20,{right:true,dash:true});
 assert.equal(e.filter(v=>v.type==='dash').length,1);assert.ok(Math.abs(a.worldTime/b.worldTime-.25)<1e-8);assert.equal(a.player.x,b.player.x);assert.ok(a.charge<100);
 ticks(a,700);assert.equal(a.charge,100);
});
test('first guard accepts quiet back strike or force stroke; only cleared rooms survive a slip',()=>{
 for(const chip of ['quiet','force'] as const){const s=createCombat(chip),g=s.guards[0];s.player.x=g.x-19;
  tap(s,{attack:true});ticks(s,16);assert.equal(g.mode,'down');assert.equal(combatTotals(s)[chip==='quiet'?'knockouts':'kills'],1);next(s);assert.equal(s.room,1);
  const h=s.guards[0];s.player.x=h.x-17;s.player.y=h.y;s.player.facing=1;h.facing=1;tap(s,{attack:true});ticks(s,20);assert.equal(h.mode,'down');
  s.player.hp=1;s.player.hurtTicks=0;const x=s.player.x,y=s.player.y-12;s.projectiles.push({id:80,owner:'test',x:x-7,y,vx:3,vy:0,ttl:20,reflected:false});ticks(s,4);assert.equal(s.status,'slip');
  retryCombat(s);assert.equal(s.room,1);assert.equal(combatTotals(s).slips,1);assert.equal(combatTotals(s)[chip==='quiet'?'knockouts':'kills'],1);assert.ok(s.guards.every(q=>q.mode!=='down'));
 }
});
test('chrono extends a timed return; a reflected pulse honors the chip outcome',()=>{
 const s=createCombat('quiet');s.player.x=105;const g=s.guards[0];g.x=150;g.facing=-1;g.homeX=150;
 s.projectiles.push({id:1,owner:g.id,x:125,y:170,vx:-2.6,vy:0,ttl:100,reflected:false});
 const e=[...stepCombat(s,{attack:true,chrono:true}),...ticks(s,13,{chrono:true})];assert.ok(e.some(v=>v.type==='parry'));ticks(s,65);assert.equal(g.mode,'down');assert.equal(combatTotals(s).knockouts,1);
});
test('hints fade only when exercised and optional evidence is not granted on exit',()=>{
 const s=createCombat('force');assert.ok(combatHints(s).some(h=>h.id==='crouch'));s.player.x=137;stepCombat(s,{crouch:true});ticks(s,40);assert.ok(!combatHints(s).some(h=>h.id==='crouch'));
 next(s);next(s);assert.equal(s.room,2);const o=COMBAT_ROOMS[2].interactables[0];s.player.x=o.x;s.player.y=o.y;s.player.vy=0;tap(s,{interact:true});assert.equal(combatTotals(s).evidence,true);
 next(s);assert.equal(s.room,3);assert.equal(combatTotals(s).charm,false);assert.ok(!next(s));assert.equal(s.status,'playing');
});
test('a crouched operative is hidden inside a shelter; lingering in the open triggers the visible camera',()=>{
 const s=createCombat('quiet');next(s);const crate=COMBAT_ROOMS[1].cover[0];s.player.x=crate.x+16;s.player.y=184;ticks(s,80,{crouch:true});
 assert.ok(s.guards.every(g=>g.alert===0));assert.equal(s.cameraHeat,0);
 s.player.x=243;s.player.vx=0;s.player.y=184;ticks(s,50);assert.ok(s.cameraAlarm);assert.ok(s.guards.some(g=>g.alert>=75));
});
test('immunity lasts exactly twelve ticks; a held dash cannot retrigger',()=>{
 const s=createCombat('quiet');s.player.x=35;const p=s.player;
 for(let n=0;n<13;n++){
  s.projectiles.push({id:n+1,owner:'sensor',x:p.x+5.75,y:p.y-8,vx:0,vy:0,ttl:1.99,reflected:false});
  stepCombat(s,{right:true,dash:true});if(n<12)assert.equal(p.hp,1,`dash lost immunity on tick ${n+1}`);
 }
 assert.equal(p.hp,0);assert.equal(s.status,'slip');
 const b=createCombat('quiet');assert.equal(ticks(b,110,{dash:true}).filter(e=>e.type==='dash').length,1);
});
test('shield rejects front, accepts rear or overhead and accepts a frontal strike when a throw has opened it',()=>{
 for(const way of ['front','rear','above','open'] as const){
  const s=createCombat('force');next(s);next(s);next(s);const g=s.guards[0],p=s.player;
  g.mode='windup';g.timer=35;g.facing=-1;
  p.x=way==='above'?g.x:way==='rear'?g.x+20:g.x-20;
  p.y=way==='above'?g.y-30:g.y;p.grounded=way!=='above';p.facing=way==='rear'?-1:1;
  if(way==='open')g.shieldOpenTicks=119;
  const e=[...stepCombat(s,{attack:true,aimX:way==='above'?0:p.facing,aimY:way==='above'?1:0}),...ticks(s,7)];
  if(way==='front'){assert.ok(e.some(v=>v.type==='block'));assert.equal(g.hp,2);}
  else{assert.ok(e.some(v=>v.kind==='plate'),way);assert.equal(g.hp,1);}
 }
});
function routeInputs(s:CombatState,collect=true):Partial<CombatInput>{
 const i:Partial<CombatInput>={},p=s.player,g=s.guards[0],room=s.room;
 const movement=(dir:number)=>{if(dir>0)i.right=true;else if(dir<0)i.left=true};
 if(room<3){i.right=true;
  if(room===0){i.crouch=s.chip==='quiet'&&p.x>127&&p.x<168;
   if(g.mode!=='down'&&Math.abs(g.x-p.x)<=27){i.right=false;i.left=false;i.attack=!(s.held&4)&&(p.attackPhase==='idle'||p.attackPhase==='recovery');i.aimX=g.x-p.x;i.aimY=(g.y-16)-(p.y-(p.crouched?9:16))}}
  if(room===1)i.dash=p.x>207&&p.x<215;
  if(room===2){i.jump=p.grounded&&[[61,90],[132,153],[255,280],[430,456]].some(([a,b])=>p.x>=a&&p.x<=b);
   if(collect&&!s.trial.evidence&&Math.abs(p.x-557)<15&&Math.abs(p.y-118)<14)i.interact=true}
  if(combatInteraction(s)==='exit'||(room===0&&combatInteraction(s)==='open-door'))i.interact=true;
 }else if(g.mode==='down'){
  i.right=true;if(collect&&!s.trial.charm&&Math.abs(p.x-630)<=23||Math.abs(p.x-COMBAT_ROOMS[room].exitX)<=26)i.interact=true;
 }else{
  const d=(p.x-g.x)*g.facing;
  if(g.mode==='windup'||g.mode==='recovery'&&!g.plateSpent){
   if(d> -16){movement(-g.facing);if(d>=-3&&d<=34&&!p.dashCooldown)i.dash=true}
   else if(d< -21)movement(g.facing);else if(p.facing!==g.facing)movement(g.facing);else if(g.mode==='recovery')i.attack=true;
   if(s.charge>3&&d>-15&&g.timer<18&&g.mode==='windup')i.chrono=true;
  }else if(g.mode==='recovery'&&g.plateSpent){if(d< -23)movement(g.facing);else if(d>-14)movement(-g.facing)}
  else if(Math.abs(p.x-g.x)>48)movement(Math.sign(g.x-p.x));
 }
 return i;
}
test('both complete routes including hidden evidence, separate boss exposures and final charm, using only ordinary controller input',()=>{
 for(const chip of ['quiet','force'] as const)for(const collect of [true,false]){const s=createCombat(chip);let plates=0,filters=0;
  for(let t=0;t<2200&&s.status!=='complete';t++){
   assert.notEqual(s.status,'slip',`ordinary route slipped (${chip})`);
   if(s.status==='exit')advanceCombatRoom(s);else for(const e of stepCombat(s,routeInputs(s,collect))){if(e.kind==='plate')plates++;if(e.type==='filter')filters++;}
  }
  assert.equal(s.status,'complete');assert.equal(plates,1);assert.equal(filters,1,'every route notices the broken filter exactly once');assert.equal(s.cleared.length,4);
  assert.deepEqual(combatTotals(s),{kills:chip==='force'?2:0,knockouts:chip==='quiet'?2:0,evidence:collect,charm:collect,slips:0});
  assert.equal(advanceCombatRoom(s),false);assert.equal(s.cleared.length,4);
 }
});
test('one unblocked hit causes a rewind, not a global restart; guard and cover cleanly reset at checkpoint',()=>{
 const s=createCombat('force');
 for(let t=0;t<2000&&s.room<3;t++){if(s.status==='exit')advanceCombatRoom(s);else stepCombat(s,routeInputs(s))}
 assert.equal(s.room,3);const prior=combatTotals(s);
 for(let t=0;t<1100&&s.status!=='slip';t++)stepCombat(s,{right:s.player.x<304});
 assert.equal(s.status,'slip');assert.equal(s.player.hp,0);assert.equal(combatTotals(s).slips,1);
 retryCombat(s);assert.equal(s.status,'playing');assert.equal(s.room,3);assert.equal(s.player.hp,1);
 assert.equal(s.guards[0].hp,2);assert.equal(s.projectiles.length,0);assert.deepEqual(combatTotals(s),{...prior,slips:1});
});

test('training gate asks for practical hiding or a valid hit, never forces a kill',()=>{
 const s=createCombat('quiet');s.player.x=447;stepCombat(s,{interact:true});assert.equal(s.status,'playing');
 stepCombat(s,{crouch:true});tap(s,{interact:true});assert.equal(s.status,'playing');
 s.player.x=136;stepCombat(s,{crouch:true});s.player.x=447;tap(s,{interact:true});assert.equal(s.status,'exit');
 assert.equal(combatTotals(s).kills+combatTotals(s).knockouts,0);
});

test('Quiet Step suppresses hearing, not sight; sprinting armored footsteps raise suspicion behind a guard',()=>{
 for(const chip of ['quiet','force'] as const){const s=createCombat(chip);const p=s.player,g=s.guards[0];s.env.doors[0].state='open';p.x=g.x-45;p.moveTicks=22;p.vx=2;
  for(let i=0;i<12;i++)stepCombat(s,{right:true});assert.equal(combatNoiseRadius(s)===0,chip==='quiet');
  assert.equal(g.alert>0,chip==='force');p.x=g.x+27;p.vx=0;stepCombat(s,{});assert.ok(g.alert>0);
 }
});

test('E on the last switchboard bridge safely descends before an independent E at the door, even without kills or the log',()=>{
 for(const chip of ['quiet','force'] as const){
  const s=createCombat(chip);
  for(let t=0;t<1900&&s.room<3;t++){
   const p=s.player;
   if(s.room===2&&p.grounded&&p.y===154&&p.x>=814)break;
   const jump=s.room===2&&p.grounded&&[[61,90],[132,153],[255,280],[430,456],[625,646]].some(([a,b])=>p.x>=a&&p.x<=b);
   const e=stepCombat(s,{right:true,jump,crouch:s.room===0&&p.x>116&&p.x<174,dash:s.room===1&&p.x>207&&p.x<215,interact:s.room!==2&&(combatInteraction(s)==='open-door'||combatInteraction(s)==='exit')});
   assert.notEqual(s.status,'slip');if(e.some(ev=>ev.type==='exit'))advanceCombatRoom(s);
  }
  assert.equal(s.room,2);assert.equal(s.player.y,154,'reach the final bridge by normal jump/walk input');assert.equal(combatInteraction(s),'descend');
  const x=s.player.x,e=stepCombat(s,{interact:true});assert.ok(e.some(v=>v.type==='descend'));assert.equal(s.status,'playing');
  assert.ok(s.player.y>154&&s.player.y<184);assert.ok(Math.abs(s.player.x-x)<3);assert.equal(combatInteraction(s),null);
  ticks(s,40,{interact:true});assert.equal(s.status,'playing','holding E must not silently open the door after landing');
  assert.equal(s.player.y,184);assert.equal(combatInteraction(s),'exit');tap(s,{interact:true});
  advanceCombatRoom(s);assert.equal(s.room,3);
  assert.deepEqual(combatTotals(s),{kills:0,knockouts:0,slips:0,evidence:false,charm:false});
 }
});

