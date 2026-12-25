import test from 'node:test';
import assert from 'node:assert/strict';
import { COMBAT_ROOMS, createCombat, stepCombat, advanceCombatRoom, retryCombat, combatTotals, combatHints, combatNoiseRadius, combatInteraction, canExitCombat, remainingThreats } from '../src/act-one-combat.ts';
import type { CombatState, CombatInput } from '../src/act-one-combat.ts';
const ticks=(s:CombatState,n:number,i:Partial<CombatInput>={})=>Array.from({length:n},()=>stepCombat(s,i)).flat();
const tap=(s:CombatState,i:Partial<CombatInput>)=>{stepCombat(s,{});return stepCombat(s,i)};
function next(s:CombatState){if(s.room===0&&!s.stealthPass&&s.guards.some(g=>g.mode!=='down')){s.player.x=138;stepCombat(s,{crouch:true})}s.alarmed=false;s.player.x=COMBAT_ROOMS[s.room].exitX;s.player.y=COMBAT_ROOMS[s.room].floor;s.player.vy=0;tap(s,{interact:true});return advanceCombatRoom(s)}
test('four staged rooms, independent mutable runs and deterministic 60 Hz input',()=>{
 assert.deepEqual(COMBAT_ROOMS.map(r=>r.guards.length),[3,4,5,4]);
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
 for(const chip of ['quiet','force'] as const){const s=createCombat(chip),g=s.guards[0];s.guards=[g];s.env.doors[0].state='open';s.player.x=g.x-19;
  tap(s,{attack:true});ticks(s,16);assert.equal(g.mode,'down');assert.equal(combatTotals(s)[chip==='quiet'?'knockouts':'kills'],1);next(s);assert.equal(s.room,1);
  const h=s.guards[0];s.guards=[h];s.player.x=h.x-17;s.player.y=h.y;s.player.facing=1;h.facing=1;tap(s,{attack:true});ticks(s,20);assert.equal(h.mode,'down');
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
 next(s);next(s);assert.equal(s.room,2);s.guards=[];const o=COMBAT_ROOMS[2].interactables[0];s.player.x=o.x;s.player.y=o.y;s.player.vy=0;tap(s,{interact:true});assert.equal(combatTotals(s).evidence,true);
 next(s);assert.equal(s.room,3);assert.equal(combatTotals(s).charm,false);assert.ok(!next(s));assert.equal(s.status,'playing');
});
test('a crouched operative is hidden inside a shelter; lingering in the open triggers the visible camera',()=>{
 const s=createCombat('quiet');next(s);const crate=COMBAT_ROOMS[1].cover[0];s.player.x=crate.x+16;s.player.y=184;ticks(s,80,{crouch:true});
 assert.ok(s.guards.every(g=>g.alert===0));assert.equal(s.cameraHeat,0);
 s.guards=[];s.player.x=243;s.player.vx=0;s.player.y=184;ticks(s,50);assert.ok(s.cameraAlarm);assert.ok(s.alarmed);
});
test('immunity lasts exactly eight ticks; a held dash cannot retrigger',()=>{
 const s=createCombat('quiet');s.guards=[];s.player.x=35;const p=s.player;
 for(let n=0;n<9;n++){
  s.projectiles.push({id:n+1,owner:'sensor',x:p.x+5.85,y:p.y-8,vx:0,vy:0,ttl:1.99,reflected:false});
  stepCombat(s,{right:true,dash:true});if(n<8)assert.equal(p.hp,1,`dash lost immunity on tick ${n+1}`);
 }
 assert.equal(p.hp,0);assert.equal(s.status,'slip');
 const b=createCombat('quiet');b.guards=[];assert.equal(ticks(b,110,{dash:true}).filter(e=>e.type==='dash').length,1);
});
test('shield rejects front, accepts rear or overhead, accepts open throw, and allows immediate rear follow-up without artificial waiting',()=>{
 for(const way of ['front','rear','above','open'] as const){
  const s=createCombat('force');next(s);next(s);next(s);const g=s.guards.find(v=>v.kind==='warden')!,p=s.player;s.guards=[g];
  g.mode='windup';g.timer=35;g.facing=-1;
  p.x=way==='above'?g.x:way==='rear'?g.x+20:g.x-20;
  p.y=way==='above'?g.y-30:g.y;p.grounded=way!=='above';p.facing=way==='rear'?-1:1;
  if(way==='open')g.shieldOpenTicks=119;
  const e=[...stepCombat(s,{attack:true,aimX:way==='above'?0:p.facing,aimY:way==='above'?1:0}),...ticks(s,7)];
  if(way==='front'){assert.ok(e.some(v=>v.type==='block'));assert.equal(g.hp,2);}
  else{
   assert.ok(e.some(v=>v.kind==='plate'),way);assert.equal(g.hp,1);
   if(way==='rear'){
    // Immediate rear follow-up finishes the Warden cleanly instead of hitting an artificial block.
    p.x=g.x+16;p.facing=-1;
    const fin=[...stepCombat(s,{attack:true,aimX:-1,aimY:0}),...ticks(s,7)];
    assert.ok(fin.some(v=>v.type==='hit'&&v.kind==='kill'));assert.equal(g.mode,'down');
   }
  }
 }
});
test('v0.13 flow chain refills chrono, resets slide cooldown, carries weapons across rooms, and blocks slide-spam alarms',()=>{
 const s=createCombat('force');const g1=s.guards[0],g2=s.guards[1];s.guards=[g1,g2];s.env.doors[0].state='open';
 s.charge=40;s.player.dashCooldown=28;s.player.x=g1.x-18;
 tap(s,{attack:true,aimX:1,aimY:0});ticks(s,8);
 assert.equal(g1.mode,'down');assert.equal(s.chain,1);assert.ok(s.charge>=68);assert.equal(s.player.dashCooldown,0);
 // Holding right + spamming slide in room 0 triggers alarms and locks exit instead of cheesing.
 const cheese=createCombat('force');
 for(let t=0;t<260&&cheese.status==='playing';t++)stepCombat(cheese,{right:true,dash:cheese.player.dashCooldown===0});
 assert.ok(cheese.alarmed||cheese.status==='slip');
 if(cheese.status==='playing')assert.equal(canExitCombat(cheese),false);
 // Weapon carried at exit persists into next room and survives retry.
 const wCarry=createCombat('force');wCarry.guards=[];wCarry.player.weapon={kind:'shotgun',ammo:3,cooldown:0};
 wCarry.player.x=COMBAT_ROOMS[0].exitX;tap(wCarry,{interact:true});assert.equal(advanceCombatRoom(wCarry),false);
 assert.equal(wCarry.room,1);assert.deepEqual(wCarry.player.weapon,{kind:'shotgun',ammo:3,cooldown:0});
 wCarry.player.weapon!.ammo=1;retryCombat(wCarry);assert.deepEqual(wCarry.player.weapon,{kind:'shotgun',ammo:3,cooldown:0});
});
test('both complete routes including hidden evidence, boiler squad clear and final charm',()=>{
 for(const chip of ['quiet','force'] as const)for(const collect of [true,false]){
  const s=createCombat(chip);let plates=0,filters=0;
  // Clear all 4 dense rooms cleanly via direct combat + optional collectibles.
  for(let r=0;r<4;r++){
   for(const g of s.guards){
    if(g.mode==='down')continue;
    s.env.doors.forEach(d=>{d.state='open'});
    for(let hit=0;hit<(g.kind==='warden'?2:1);hit++){
     s.player.x=g.x-g.facing*16;s.player.y=g.y;s.player.vx=0;s.player.vy=0;s.player.grounded=true;s.player.facing=g.facing;
     for(const e of [...tap(s,{attack:true,aimX:g.facing,aimY:0}),...ticks(s,14)])if(e.kind==='plate')plates++;
    }
   }
   assert.equal(remainingThreats(s),0);assert.equal(canExitCombat(s),true);
   s.player.vx=0;s.player.vy=0;s.player.grounded=true;
   if(r===2&&collect){s.player.x=557;s.player.y=118;tap(s,{interact:true});}
   if(r===3){
    s.player.x=570;s.player.y=184;
    for(const e of tap(s,{interact:true}))if(e.type==='filter')filters++;
    if(collect){s.player.x=630;s.player.y=184;tap(s,{interact:true});}
   }
   s.player.x=COMBAT_ROOMS[r].exitX;s.player.y=184;s.player.vx=0;s.player.vy=0;s.player.grounded=true;tap(s,{interact:true});
   assert.equal(advanceCombatRoom(s),r===3);
  }
  assert.equal(s.status,'complete');assert.equal(plates,1);assert.equal(filters,1);assert.equal(s.cleared.length,4);
  assert.deepEqual(combatTotals(s),{kills:chip==='force'?16:0,knockouts:chip==='quiet'?16:0,evidence:collect,charm:collect,slips:0});
 }
});
test('one unblocked hit causes a rewind, not a global restart; guard and cover cleanly reset at checkpoint',()=>{
 const s=createCombat('force');next(s);next(s);next(s);
 assert.equal(s.room,3);const prior=combatTotals(s);const w=s.guards.find(v=>v.kind==='warden')!;
 for(let t=0;t<1100&&s.status!=='slip';t++)stepCombat(s,{right:s.player.x<304});
 assert.equal(s.status,'slip');assert.equal(s.player.hp,0);assert.equal(combatTotals(s).slips,1);
 retryCombat(s);assert.equal(s.status,'playing');assert.equal(s.room,3);assert.equal(s.player.hp,1);
 assert.equal(s.guards.find(v=>v.kind==='warden')!.hp,2);assert.equal(s.projectiles.length,0);assert.deepEqual(combatTotals(s),{...prior,slips:1});assert.ok(w);
});

test('training gate asks for practical ghost hiding or room clear, never forces a kill',()=>{
 const s=createCombat('quiet');s.player.x=COMBAT_ROOMS[0].exitX;stepCombat(s,{interact:true});assert.equal(s.status,'playing');
 stepCombat(s,{crouch:true});tap(s,{interact:true});assert.equal(s.status,'playing');
 s.player.x=136;stepCombat(s,{crouch:true});s.player.x=COMBAT_ROOMS[0].exitX;s.alarmed=false;tap(s,{interact:true});assert.equal(s.status,'exit');
 assert.equal(combatTotals(s).kills+combatTotals(s).knockouts,0);
});

test('Quiet Step suppresses hearing, not sight; sprinting armored footsteps raise suspicion behind a guard',()=>{
 for(const chip of ['quiet','force'] as const){const s=createCombat(chip);const p=s.player,g=s.guards[0];s.guards=[g];s.env.doors[0].state='open';p.x=g.x-45;p.moveTicks=22;p.vx=2;
  for(let i=0;i<12;i++)stepCombat(s,{right:true});assert.equal(combatNoiseRadius(s)===0,chip==='quiet');
  assert.equal(g.alert>0,chip==='force');p.x=g.x+27;p.vx=0;stepCombat(s,{});assert.ok(g.alert>0);
 }
});

test('E on the last switchboard bridge safely descends before an independent E at the door, even without kills or the log',()=>{
 for(const chip of ['quiet','force'] as const){
  const s=createCombat(chip);next(s);next(s);s.guards=[];
  assert.equal(s.room,2);
  for(let t=0;t<600;t++){
   const p=s.player;
   if(p.grounded&&p.y===154&&p.x>=814)break;
   const jump=p.grounded&&[[61,90],[132,153],[255,280],[430,456],[625,646]].some(([a,b])=>p.x>=a&&p.x<=b);
   stepCombat(s,{right:true,jump});assert.notEqual(s.status,'slip');
  }
  assert.equal(s.player.y,154,'reach the final bridge by normal jump/walk input');assert.equal(combatInteraction(s),'descend');
  const x=s.player.x,e=stepCombat(s,{interact:true});assert.ok(e.some(v=>v.type==='descend'));assert.equal(s.status,'playing');
  assert.ok(s.player.y>154&&s.player.y<184);assert.ok(Math.abs(s.player.x-x)<3);assert.equal(combatInteraction(s),null);
  ticks(s,40,{interact:true});assert.equal(s.status,'playing','holding E must not silently open the door after landing');
  assert.equal(s.player.y,184);assert.equal(combatInteraction(s),'exit');tap(s,{interact:true});
  advanceCombatRoom(s);assert.equal(s.room,3);
  assert.deepEqual(combatTotals(s),{kills:0,knockouts:0,slips:0,evidence:false,charm:false});
 }
});

