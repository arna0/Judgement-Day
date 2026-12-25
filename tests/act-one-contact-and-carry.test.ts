import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombat,stepCombat,advanceCombatRoom,retryCombat,rehydrateCombat} from '../src/act-one-combat.ts';
function next(s:ReturnType<typeof createCombat>){s.status='exit';advanceCombatRoom(s)}
test('a door preserves an exact partially-spent or empty magazine; a retry restores ENTRY, not dropped or replenished ammo',()=>{
 for(const chip of ['quiet','force'] as const)for(const kind of ['pistol','smg','shotgun'] as const)for(const ammo of [0,2]){
  const s=createCombat(chip);s.player.weapon={kind,ammo,cooldown:3};next(s);
  assert.deepEqual(s.player.weapon,{kind,ammo,cooldown:0});assert.equal(s.weapons.length,0);
  if(ammo){stepCombat(s,{attack:true});assert.equal(s.player.weapon.ammo,1)}
  stepCombat(s);stepCombat(s,{throw:true});assert.equal(s.player.weapon,null);
  const saved=rehydrateCombat(JSON.parse(JSON.stringify(s)));saved.status='slip';retryCombat(saved);
  assert.deepEqual(saved.player.weapon,{kind,ammo,cooldown:0});assert.equal(saved.weapons.length,0);
  stepCombat(saved);stepCombat(saved,{throw:true});stepCombat(saved);next(saved);
  assert.equal(saved.player.weapon,null);retryCombat(saved);assert.equal(saved.player.weapon,null);
 }
});
test('a held utility prop crosses once, while loose props and dropped weapons stay behind',()=>{
 const s=createCombat('quiet');const held=s.env.props[0];s.player.x=held.x;
 stepCombat(s,{interact:true});assert.equal(s.env.held,held.id);next(s);
 assert.equal(s.env.held,held.id);assert.equal(s.env.props.filter(p=>p.id===held.id).length,1);
 stepCombat(s);stepCombat(s,{throw:true});assert.equal(s.env.held,null);retryCombat(s);
 assert.equal(s.env.held,held.id);assert.equal(s.env.props.filter(p=>p.id===held.id).length,1);
});
test('grounded strike has anticipation, contact and distinct recovery; never auto-dashes on a whiff or approaching a guard',()=>{
 for(const distance of [Infinity,50,64])for(const dir of [-1,1]){
  const s=createCombat('quiet');s.env.doors=[];s.player.x=110;const x=s.player.x;
  if(distance===Infinity)s.guards=[];else {const g=s.guards[0];g.x=x+distance*dir;g.facing=dir as -1|1}
  let before=x;const phases:string[]=[];let max=0;
  for(let t=0;t<35;t++){stepCombat(s,{attack:t===0,aimX:dir,aimY:0});phases.push(s.player.attackPhase);
   max=Math.max(max,Math.abs(s.player.x-before));before=s.player.x}
  assert.ok(phases.filter(p=>p==='startup').length>=5);
  assert.ok(phases.filter(p=>p==='active').length>=5);
  assert.ok(phases.filter(p=>p==='recovery').length>=8);
  assert.ok(max<=3.2,`peak ${max}`);assert.ok(Math.abs(s.player.x-x)<=14);assert.ok(Math.abs(s.player.x-x)>=7);
  assert.ok(s.guards.every(g=>g.mode!=='down'),'remote guard never pulled into a hit');
 }
});
test('semiauto buffers a fresh shot during recovery but never fires a late phantom after the cue expires; a backdrop stops a hostile ray',()=>{
 const s=createCombat('quiet');s.guards=[];s.env.doors=[];
 s.player.weapon={kind:'pistol',ammo:3,cooldown:0};
 stepCombat(s,{attack:true,aimX:1,aimY:0});stepCombat(s);
 stepCombat(s,{attack:true,aimX:-1,aimY:0});
 let fire=0;for(let j=0;j<20;j++)fire+=stepCombat(s).filter(e=>e.type==='weapon-shot'&&e.dx!<0).length;
 assert.equal(fire,1);assert.equal(s.player.weapon.ammo,1);
 const d=createCombat('force');d.guards=[];d.env.doors=[];d.player.x=180;d.player.y=143;d.player.grounded=false;
 d.projectiles.push({id:452,x:202,y:137,vx:-27,vy:0,ttl:3,owner:'fixture',reflected:false});
 stepCombat(d);assert.equal(d.status,'playing');assert.equal(d.projectiles.length,0);
});
test('an aimed gun ignores a prone opponent at the boots, hits the cursor lane, and fires from its visual shoulder line',()=>{
 const s=createCombat('quiet');s.env.doors=[];const p=s.player;p.x=60;p.weapon={kind:'pistol',ammo:2,cooldown:0};
 const prone=s.guards[0];prone.x=p.x+3;prone.stunTicks=90;
 const far={...createCombat('quiet').guards[0],id:'far',x:p.x+45};s.guards.push(far);
 const a=stepCombat(s,{attack:true,aimX:1,aimY:0}),shot=a.find(e=>e.type==='weapon-shot');
 assert.ok(shot);assert.equal(shot.x,p.x+13);assert.equal(shot.y,p.y-19);assert.ok(!a.some(e=>e.type==='takedown'));
 for(let t=0;t<16;t++)stepCombat(s);
 assert.equal(prone.mode==='down',false);assert.equal(far.mode,'down');
});
test('an alert patrol defends a frontal blow once, briefly opens for the next input, but a rear ambush remains decisive',()=>{
 const s=createCombat('quiet'),g=s.guards[0],p=s.player;s.env.doors=[];p.x=64;g.x=p.x+22;
 g.left=g.x-40;g.right=g.x+40;g.facing=-1;g.mode='alert';g.timer=30;g.alert=100;g.lastX=p.x;
 const events=[];for(let t=0;t<46;t++)events.push(...stepCombat(s,{attack:t===0||t===20,aimX:1,aimY:0}));
 assert.ok(events.some(e=>e.type==='block'||e.type==='clash'));
 assert.equal(g.mode,'down');assert.equal(s.trial.knockouts,1);
 const rear=createCombat('quiet');rear.env.doors=[];const r=rear.guards[0];r.x=rear.player.x+20;r.facing=1;
 for(let t=0;t<20;t++)stepCombat(rear,{attack:t===0});assert.equal(r.mode,'down');
});
test('a shot on either implant turns a sentry towards its source; leaving the sightline does not make him track through cover',()=>{
 for(const chip of ['quiet','force'] as const){
  const s=createCombat(chip),g=s.guards[0],p=s.player;s.env.doors=[];p.x=65;g.x=174;g.left=143;g.right=205;g.facing=1;
  p.weapon={kind:'pistol',ammo:2,cooldown:0};
  stepCombat(s,{attack:true,aimX:-1,aimY:-.35});assert.ok(g.alert>=24);assert.equal(g.facing,-1);
  const at=g.x;for(let t=0;t<30;t++)stepCombat(s,{});
  assert.ok(g.x<at-5);g.mode='alert';g.alert=100;g.lastX=69;p.x=142;
  for(let t=0;t<30;t++)stepCombat(s,{crouch:true});assert.notEqual(g.lastX,p.x);
 }
});
test('alert marksman repositions on his current deck between aimed pulses; telegraph never tracks after it locks',()=>{
 const s=createCombat('quiet');next(s);const p=s.player,g=s.guards.find(v=>v.id==='watch-02')!;s.guards=[g];s.env.doors=[];s.drones=[];
 p.x=g.x-65;p.y=g.y;p.grounded=true;g.facing=-1;g.mode='alert';g.alert=100;g.timer=0;g.lastX=p.x;
 const original=g.x;stepCombat(s,{});assert.equal(g.mode,'windup');const aim=g.targetX;
 p.x=aim-17;for(let t=0;t<12;t++)stepCombat(s,{});assert.equal(g.targetX,aim);
 // No incoming projectile can threaten this fixture; inspect the reposition that follows a shot.
 for(let t=0;t<48;t++){s.projectiles=[];stepCombat(s,{})}
 assert.ok(Math.abs(g.x-original)>=6);assert.ok(g.x>=280&&g.x<=453);assert.equal(g.y,128);
});
test('the strike cue appears on contact, not at windup, and a shot into the shutter cannot silently vanish or go through it',()=>{
 const s=createCombat('quiet');s.guards=[];s.env.doors=[];const a=[];
 for(let t=0;t<25;t++){const e=stepCombat(s,{attack:t===0});for(const q of e)if(q.type==='attack'||q.type==='stroke')a.push([t,q.type])}
 assert.deepEqual(a,[[0,'attack'],[6,'stroke']]);
 const b=createCombat('force'),d=b.env.doors[0];b.player.x=d.x-24;b.player.weapon={kind:'pistol',ammo:7,cooldown:0};
 const ev=[];for(let t=0;t<8;t++)ev.push(...stepCombat(b,{attack:t===0,aimX:1,aimY:0}));
 const surf=ev.filter(e=>e.type==='surface-hit');assert.equal(surf.length,1);
 assert.equal(Math.round(surf[0].x),d.x-3);assert.equal(b.player.weapon.ammo,6);assert.equal(d.state,'closed');
});
test('a rejected early semiauto press does not become a shot almost a third of a second later',()=>{
 const s=createCombat('quiet');s.guards=[];s.player.weapon={kind:'shotgun',ammo:2,cooldown:0};
 stepCombat(s,{attack:true,aimX:1,aimY:0});stepCombat(s);stepCombat(s,{attack:true,aimX:-1,aimY:0});
 const ev=[];for(let t=0;t<35;t++)ev.push(...stepCombat(s));
 assert.equal(ev.filter(e=>e.type==='weapon-shot').length,0);assert.equal(s.player.weapon.ammo,1);
});
test('windup can defend immediately but cannot land a damaging ambush before contact',()=>{
 const s=createCombat('force');const p=s.player,g=s.guards[0];s.env.doors=[];p.x=64;g.x=p.x+16;g.facing=1;g.mode='windup';g.timer=1;g.targetX=g.x+28;
 for(let t=0;t<6;t++){
  const e=stepCombat(s,{attack:t===0,aimX:1,aimY:0});
  assert.ok(!e.some(e=>e.type==='hit'),`offensive hit during windup at ${t}`);assert.notEqual(g.mode,'down');
 }
 assert.ok(stepCombat(s,{}).some(e=>e.type==='hit'));
});
test('an upright sentry cannot visually acquire a silent, stationary silhouette through a structural rib',()=>{
 const s=createCombat('quiet');s.env.doors=[];const p=s.player,g=s.guards[0];p.x=196;p.y=148;g.x=174;g.y=148;g.facing=1;g.left=172;g.right=178;g.timer=70;
 // First room rib x188..195, y125..149: the eyes on opposite sides are completely occluded.
 stepCombat(s,{chrono:true});assert.equal(g.alert,0);
});
test('muzzle grazing either side of a crate cannot exempt the whole crate; only a shooter physically inside may fire out',()=>{
 for(const [x,dir,inside] of [[113,1,false],[124,1,false],[171,-1,false],[181,-1,false],[137,1,true],[160,-1,true]] as const) for(const crouch of [false,true]){
  const s=createCombat('quiet'),p=s.player,g=s.guards[0];s.env.doors=[];p.x=x;p.weapon={kind:'pistol',ammo:3,cooldown:0};
  g.x=dir===1?180:110;g.facing=dir as -1|1;g.wait=g.timer=200;
  const ev=[];for(let t=0;t<16;t++)ev.push(...stepCombat(s,{attack:t===0,aimX:dir,aimY:0,crouch}));
  assert.equal(ev.some(e=>e.type==='hit'&&e.id===g.id),inside,`x=${x} dir=${dir} crouch=${crouch}`);
  if(!inside){const e=ev.find(e=>e.type==='surface-hit');assert.ok(e);assert.equal(e.x,dir===1?127:168)}
 }
});
test('F cannot spawn a thrown pickup or carried tool across the near face of a crate (both sides and both stances)',()=>{
 for(const kind of ['gun','tool'] as const)for(const [x,dir,inside] of [[119,1,false],[120,1,false],[123,1,false],[126,1,false],[173,-1,false],[169,-1,false],[147,1,true],[147,-1,true]] as const)for(const crouch of [false,true]){
  const s=createCombat('quiet'),p=s.player,g=s.guards[0];s.env.doors=[];p.x=x;g.x=dir>0?179:114;g.facing=dir as -1|1;g.timer=200;
  if(kind==='gun')p.weapon={kind:'pistol',ammo:3,cooldown:0};
  else {const q=s.env.props[1];q.state='held';s.env.held=q.id}
  const all=[];for(let t=0;t<14;t++)all.push(...stepCombat(s,{throw:t===0,aimX:dir,aimY:0,crouch}));
  const event=all.find(z=>z.type===(kind==='gun'?'weapon-throw':'prop-throw'));assert.ok(event);
  if(!inside)assert.ok(dir>0?event.x<127:event.x>168,'throw always originates on the near side');
  assert.equal(all.some(z=>z.type===(kind==='gun'?'weapon-stun':'prop-hit')),inside,`kind=${kind}, x=${x}, dir=${dir}, crouch=${crouch}`);
 }
});
