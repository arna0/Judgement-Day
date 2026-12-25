import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombat,advanceCombatRoom,stepCombat,retryCombat,combatTotals,rehydrateCombat} from '../src/act-one-combat.ts';
import type {CombatState,CombatEvent,CombatInput} from '../src/act-one-combat.ts';
const run=(s:CombatState,n:number,i:Partial<CombatInput>={})=>Array.from({length:n},()=>stepCombat(s,i)).flat();
const arena=(chip:'force'|'quiet'='quiet')=>{const s=createCombat(chip);s.player.x=48;s.env.doors[0].state='open';return s};
const edges=(s:CombatState,i:Partial<CombatInput>)=>{stepCombat(s);return stepCombat(s,i)};
test('six windup, six active and nine recovery frames: feet stop short of the target while the attacking hand makes contact',()=>{
 for(const direction of [1,-1]){const s=arena();s.guards=[];s.player.x=120;const x=s.player.x,states=[];
  for(let t=0;t<=21;t++){stepCombat(s,{attack:t===0,aimX:direction,aimY:0});states.push(s.player.attackPhase)}
  assert.deepEqual(states,[...Array(6).fill('startup'),...Array(6).fill('active'),...Array(9).fill('recovery'),'idle']);
  assert.ok(Math.abs((s.player.x-x)*direction-12)<1e-8);
 }
 const s=arena(),g=s.guards[0];g.x=s.player.x+21;const x=g.x;
 const ev=[...stepCombat(s,{attack:true,aimX:1,aimY:0}),...run(s,26)];
 assert.ok(s.player.x<x-3);assert.equal(ev.filter(v=>v.type==='hit').length,1);assert.equal(s.trial.knockouts,1);
});
test('near-only soft aim reaches a slightly offset opponent; never steers through a door, across a room or behind the player',()=>{
 for(const variant of ['inside','behind','door','far'] as const){const s=arena(),p=s.player,g=s.guards[0];p.x=202;
  g.x=variant==='behind'?172:variant==='far'?264:232;g.y=177;g.facing=1;
  if(variant==='door')s.env.doors[0].state='closed';
  stepCombat(s,{attack:true,aimX:1,aimY:0});
  assert.equal(p.attackY<0,variant==='inside');
  const rest=run(s,22);assert.equal(rest.some(e=>e.type==='hit'),variant==='inside');
 }
});
test('three contact-confirmed CQC edges cycle hook, elbow, kick; holding does not spin the combo',()=>{
 const s=arena(),out:CombatEvent[]=[];
 for(let k=0;k<3;k++){
  while(s.player.attackPhase!=='idle'&&s.player.attackPhase!=='recovery')out.push(...stepCombat(s));out.push(...stepCombat(s));const g={...createCombat('quiet').guards[0],id:'target'+k,x:s.player.x+18};s.guards=[g];
  out.push(...stepCombat(s,{attack:true,aimX:1,aimY:0}));for(let j=0;j<20&&g.mode!=='down';j++)out.push(...stepCombat(s));
  assert.equal(g.mode,'down');assert.equal(s.player.attackCooldown,0);while(s.hitStopTicks>0)out.push(...stepCombat(s));
 }
 assert.deepEqual(out.filter(e=>e.type==='attack').map(e=>e.combo),[0,1,2]);
 assert.deepEqual(out.filter(e=>e.type==='hit').map(e=>e.combo),[0,1,2]);assert.equal(s.trial.knockouts,3);
});
test('finite game magazines: semi-auto edge, five-pellet fan and airborne recoil, SMG held repeat, empty click',()=>{
 for(const kind of ['pistol','shotgun','smg'] as const){const s=arena();s.guards=[];
  s.player.weapon={kind,ammo:1,cooldown:0};s.player.grounded=false;s.player.y=100;
  const first=stepCombat(s,{attack:true,aimX:0,aimY:1});assert.ok(first.some(v=>v.type==='weapon-shot'&&v.weapon===kind));
  assert.equal(s.projectiles.length,kind==='shotgun'?5:1);assert.equal(s.player.weapon.ammo,0);if(kind==='shotgun')assert.ok(s.player.vy<0);
  const held=run(s,40,{attack:true});assert.equal(held.filter(e=>e.type==='weapon-shot').length,0);assert.ok(held.filter(e=>e.type==='weapon-empty').length<=1);
  assert.ok(edges(s,{attack:true}).some(e=>e.type==='weapon-empty'));assert.ok(!s.player.attackTicks);
 }
 const s=arena();s.guards=[];s.player.weapon={kind:'smg',ammo:15,cooldown:0};const e=run(s,19,{attack:true});
 assert.ok(e.filter(v=>v.type==='weapon-shot').length>=3&&s.player.weapon.ammo<15);
});
test('drop once, quick pickup, empty exchange, throw temporarily floors without recording a victim; quiet/force takedown settles one ledger entry',()=>{
 for(const chip of ['quiet','force'] as const){const s=arena(chip),p=s.player,g=s.guards[0];g.x=70;
  const deaths=[...stepCombat(s,{attack:true}),...run(s,19)];assert.equal(deaths.filter(e=>e.type==='weapon-drop').length,1);assert.equal(s.weapons.length,1);
  const gun=s.weapons[0];p.x=gun.x;p.y=184;p.vx=p.vy=0;p.grounded=true;
  assert.ok(edges(s,{interact:true}).some(e=>e.type==='weapon-pickup'));assert.equal(p.weapon?.kind,'pistol');
  const h={...createCombat(chip).guards[0],id:'second',x:p.x+26,homeX:p.x+26,facing:1 as const};s.guards.push(h);
  const prior=combatTotals(s);const toss=[...edges(s,{throw:true,aimX:1,aimY:0}),...run(s,14)];assert.equal(p.weapon,null);
  assert.ok(toss.some(e=>e.type==='weapon-stun'));assert.ok(h.stunTicks>120);assert.deepEqual(combatTotals(s),prior);
  for(let j=0;j<40&&(h.body?.state==='airborne'||h.body?.state==='sliding');j++)stepCombat(s);
  p.x=h.x-3;p.y=h.y;p.vx=p.vy=0;p.grounded=true;const take=[...edges(s,{interact:true}),...run(s,20)];
  assert.equal(take.filter(e=>e.type==='takedown').length,1);assert.equal(take.filter(e=>e.type==='hit'&&e.via==='takedown').length,1);
  assert.deepEqual([s.trial.kills,s.trial.knockouts],chip==='force'?[2,0]:[0,2]);
  const copy=rehydrateCombat(JSON.parse(JSON.stringify(s)));assert.deepEqual(combatTotals(s),combatTotals(copy));
  s.status='exit';advanceCombatRoom(s);assert.equal(p.weapon,null);assert.equal(s.player.weapon,null);assert.deepEqual(s.weapons,[]);retryCombat(s);assert.equal(s.player.weapon,null);
 }
});
test('a quick exchange prefers a loaded pickup to a closer empty one, retains old ammo and does not brake',()=>{
 const s=arena();s.guards=[];const p=s.player;p.weapon={kind:'pistol',ammo:0,cooldown:2};
 const seed={state:'loose' as const,y:p.y-3,vx:0,vy:0,age:25,angle:0,spin:0,bounces:3,settled:true,skipCover:-1};
 s.weapons.push({...seed,id:'empty',kind:'pistol',ammo:0,x:p.x+4},{...seed,id:'loaded',kind:'smg',ammo:12,x:p.x+13});
 p.vx=2;const x=p.x;const ev=stepCombat(s,{right:true,interact:true});assert.ok(p.x>x&&p.vx>=2);
 assert.equal(ev.find(e=>e.type==='weapon-pickup')?.id,'loaded');assert.deepEqual(p.weapon,{kind:'smg',ammo:12,cooldown:0});
 assert.equal(s.weapons.filter(q=>q.ammo===0).length,2);assert.ok(!s.weapons.some(q=>q.id==='loaded'));
 const z=rehydrateCombat(JSON.parse(JSON.stringify(s)));run(s,12,{right:true});run(z,12,{right:true});assert.deepEqual(s,z);
});
test('firearms are always lethal regardless of chip, while parries and CQC honor quiet restraint',()=>{
 for(const chip of ['quiet','force'] as const){const s=arena(chip),g=s.guards[0];s.guards=[g];g.x=s.player.x+28;g.facing=1;
  // Five overlapping pellets are a single close shotgun strike on this actor.
  s.player.weapon={kind:'shotgun',ammo:4,cooldown:0};const out=[...stepCombat(s,{attack:true,aimX:1,aimY:0}),...run(s,25)];
  const hits=out.filter(e=>e.type==='hit');assert.equal(hits.length,1);assert.equal(hits[0].via,'fire');assert.equal(hits[0].weapon,'shotgun');assert.equal(hits[0].pointBlank,true);
  assert.equal(out.filter(e=>e.type==='weapon-drop').length,1);assert.equal(g.defeat,'kill');
 }
});
test('the switchboard marksman supplies a usable shotgun, which breaches a physical door, draws one reserve, and defeats a frontal shield over distinct volleys',()=>{
 const s=arena('quiet');s.status='exit';advanceCombatRoom(s);s.status='exit';advanceCombatRoom(s);
 const g=s.guards.find(v=>v.id==='relay-02')!,p=s.player,d=s.env.doors[0];s.guards=[s.guards[0],g];p.x=g.x+19;p.facing=-1;g.facing=-1;
 const take=[...stepCombat(s,{attack:true,aimX:-1,aimY:0}),...run(s,17)];assert.ok(take.some(e=>e.type==='weapon-drop'&&e.weapon==='shotgun'));
 // The scripted positions isolate contacts; every action below uses the ordinary controller.
 const q=s.weapons.find(q=>q.kind==='shotgun')!;p.x=q.x;p.y=184;p.vx=p.vy=0;p.grounded=true;
 assert.ok(edges(s,{interact:true}).some(e=>e.type==='weapon-pickup'&&e.weapon==='shotgun'));
 p.x=d.x-33;p.y=d.y;p.vx=p.vy=0;p.grounded=true;
 const breach=[...edges(s,{attack:true,aimX:1,aimY:0}),...run(s,28)];
 assert.equal(breach.filter(e=>e.type==='door-breach').length,1);assert.equal(s.guards.filter(v=>v.id==='relay-shield').length,1);
 const w=s.guards.find(v=>v.id==='relay-shield')!;w.facing=-1;
 // Choose a clear height/lane; the authored crate is a real obstruction.
 for(let wave=0;wave<2;wave++){
  w.x=373;w.y=184;w.facing=-1;w.mode='windup';w.timer=80;w.stunTicks=0;w.body=undefined;
  p.x=w.x-23;p.y=w.y;p.vx=p.vy=0;p.grounded=true;
  const out=[...edges(s,{attack:true,aimX:1,aimY:0}),...run(s,33)];const hits=out.filter(e=>e.type==='hit'&&e.id===w.id);
  assert.equal(hits.length,1);assert.equal(hits[0].kind,wave?'kill':'plate');assert.equal(hits[0].weapon,'shotgun');
 }
 assert.equal(s.guards.filter(v=>v.id==='relay-shield').length,1);
});
test('receivers cannot be picked or struck through an unbroken partition; attacking with an empty gun auto-throws it to free melee/parry',()=>{
 const s=arena(),p=s.player,d=s.env.doors[0];d.state='closed';p.x=d.x-12;
 p.weapon={kind:'pistol',ammo:0,cooldown:0};s.weapons=[{id:'beyond',kind:'smg',ammo:8,x:d.x+7,y:d.y-6,state:'loose',vx:0,vy:0,age:0,angle:0,spin:0,bounces:0,settled:true,skipCover:-1}];
 const g=s.guards[0];g.x=d.x+14;
 const out=[...stepCombat(s,{attack:true,aimX:1,aimY:0}),...run(s,35)];
 assert.ok(out.some(e=>e.type==='weapon-empty'));assert.ok(out.some(e=>e.type==='weapon-throw'));
 assert.equal(p.weapon,null);assert.equal(g.stunTicks,0);assert.equal(out.filter(e=>e.type==='weapon-stun').length,0);assert.equal(d.state,'closed');
});
test('an assisted melee direction never bends a cursor-directed return',()=>{
 const s=arena(),p=s.player,g=s.guards[0];g.x=p.x+29;g.y=p.y-7;
 s.projectiles.push({id:501,x:p.x+15,y:p.y-16,vx:-3,vy:0,ttl:60,owner:g.id,reflected:false});
 const out=stepCombat(s,{attack:true,aimX:1,aimY:0});assert.ok(p.attackY<0,'CQC has a valid assist candidate');
 const ret=out.find(e=>e.type==='parry');assert.ok(ret);assert.equal(ret.dx,1);assert.equal(ret.dy,0);
 const shot=s.projectiles.find(v=>v.id===501)!;assert.ok(shot.reflected);assert.equal(shot.vy,0);
});
