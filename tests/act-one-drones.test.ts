import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceCombatRoom,combatInteraction,combatTotals,COMBAT_ROOMS,createCombat,rehydrateCombat,retryCombat,stepCombat} from '../src/act-one-combat.ts';
import type {CombatState,CombatInput,CombatEvent} from '../src/act-one-combat.ts';

function frames(s:CombatState,n:number,input:Partial<CombatInput>={}):CombatEvent[]{
 const out:CombatEvent[]=[];for(let j=0;j<n;j++)out.push(...stepCombat(s,input));return out;
}
function roomAt(room:number,chip:'quiet'|'force'='quiet'){
 const s=createCombat(chip);
 if(room===0)return s;
 s.player.x=145;stepCombat(s,{crouch:true});
 for(let i=0;i<room;i++){
  frames(s,1);s.player.x=COMBAT_ROOMS[i].exitX;
  assert.ok(stepCombat(s,{interact:true}).some(e=>e.type==='exit'));advanceCombatRoom(s);
 }
 return s;
}
test('old saves gain only missing room hardware; later rehydration keeps disabled state, progress, slips and player state',()=>{
 const s=roomAt(2);s.player.x=159;s.player.hp=1;s.trial.evidence=true;s.slips=3;s.charge=41;s.tick=237;
 const v=JSON.parse(JSON.stringify(s)) as CombatState;Reflect.deleteProperty(v,'drones');Reflect.deleteProperty(v,'panel');
 assert.equal(rehydrateCombat(v),v);assert.equal(v.drones.length,1);assert.ok(v.panel);
 assert.equal(v.player.x,159);assert.equal(v.player.hp,1);assert.equal(v.trial.evidence,true);
 assert.equal(v.slips,3);assert.equal(v.charge,41);assert.equal(v.tick,237);assert.deepEqual(v.cleared,s.cleared);
 v.panel.disabled=true;v.panel.progress=1;v.drones[0].alert='disabled';v.drones[0].disabled='panel';
 const arr=v.drones;rehydrateCombat(v);assert.equal(v.drones,arr);assert.equal(v.panel.disabled,true);
 assert.equal(roomAt(0).drones.length,0);assert.equal(roomAt(0).panel,null);assert.equal(roomAt(3).drones.length,0);
});
test('one-second E hack works with either chip; interruption resets progress, cameras and only drone fire power off',()=>{
 for(const chip of ['quiet','force'] as const){
  const s=roomAt(1,chip),h=s.panel!,d=s.drones[0];assert.ok(h);assert.equal(combatInteraction(s),null);
  s.player.x=h.x;assert.equal(combatInteraction(s),'hack');frames(s,29,{interact:true});assert.equal(h.progress,29/60);
  frames(s,1);assert.equal(h.progress,0,'let go midway');frames(s,59,{interact:true,chrono:true});assert.equal(h.progress,59/60);
  assert.equal(h.disabled,false);assert.notEqual(d.alert,'disabled');
  s.cameraHeat=51;s.cameraAlarm=true;s.projectiles.push({id:2,x:410,y:110,vx:0,vy:0,owner:d.id,reflected:false,ttl:99},{id:3,x:411,y:111,vx:0,vy:0,owner:'regular',reflected:false,ttl:99});
  const e=stepCombat(s,{interact:true,chrono:true});assert.ok(e.some(x=>x.type==='panel'));
  assert.equal(h.progress,1);assert.equal(h.disabled,true);assert.equal(combatInteraction(s),null);
  assert.equal(d.disabled,'panel');assert.equal(s.cameraAlarm,false);assert.equal(s.cameraHeat,0);
  assert.ok(!s.projectiles.some(p=>p.owner===d.id));assert.ok(s.projectiles.some(p=>p.owner==='regular'));
  assert.equal(combatTotals(s).kills+combatTotals(s).knockouts,0);
  s.player.x=243;frames(s,150);assert.equal(s.cameraHeat,0);assert.equal(d.y,179);
  retryCombat(s);assert.equal(s.room,1);assert.equal(s.panel?.disabled,false);assert.equal(s.panel?.progress,0);
  assert.equal(s.drones[0].alert,'patrol');
 }
});
test('patrol hover becomes suspicious, has a 19-world-tick (about 320ms) warning and a spaced two-pulse burst',()=>{
 const s=roomAt(1),p=s.player,d=s.drones[0],x=d.x,y=d.y;frames(s,18);
 assert.notEqual(d.x,x);assert.notEqual(d.y,y);assert.equal(d.alert,'patrol');
 let tell=0,shots:number[]=[],sawSuspicious=false;
 for(let t=1;t<140&&shots.length<2;t++){
  p.x=d.x+d.facing*24;p.vx=0;p.y=184;p.vy=0;
  const ev=stepCombat(s,{});sawSuspicious ||= d.alert==='suspicious';
  if(ev.some(e=>e.type==='drone-tell'))tell=t;
  if(ev.some(e=>e.type==='drone-shot'))shots.push(t);
 }
 assert.ok(sawSuspicious&&tell>0);assert.equal(shots.length,2);assert.equal(shots[0]-tell,19);assert.equal(shots[1]-shots[0],8);
});
test('force blade, quiet EMP from above and reflected pulse drop a drone without counting human victims',()=>{
 for(const method of ['blade','emp','deflect'] as const){
  const s=roomAt(2,method==='blade'?'force':'quiet'),d=s.drones[0],p=s.player;let e:CombatEvent[];
  if(method==='deflect'){
   p.x=d.x-53;p.y=d.y+16;p.grounded=false;
   s.projectiles.push({id:444,x:p.x+20,y:p.y-14,vx:-2,vy:0,owner:d.id,reflected:false,ttl:120});
   e=[...stepCombat(s,{attack:true,chrono:true}),...frames(s,55,{chrono:true})];assert.ok(e.some(x=>x.type==='parry'));
  }else{
   p.x=d.x-(method==='blade'?17:4);p.y=d.y+(method==='blade'?19:-3);p.grounded=false;p.vy=0;
   e=[...stepCombat(s,{attack:true}),...frames(s,9)];
  }
  assert.ok(e.some(v=>v.type==='drone-down'&&v.method===method));
  assert.equal(d.alert,'disabled');assert.equal(d.disabled,method);
  // Observe the crash from out of sight so alert is attributable to the crash, not Marat.
  p.x=43;p.y=184;p.vx=p.vy=0;p.grounded=true;
  // This isolated test needs an ear near the crash (the new two-person shift
  // normally works at the far end of this long room).
  const listener=s.guards[0];listener.x=d.x+42;listener.left=d.x+24;listener.right=d.x+55;
  listener.mode='patrol';listener.facing=1;listener.timer=120;listener.alert=0;
  let touchdown:CombatEvent|undefined;
  for(let t=0;t<100&&!touchdown;t++)touchdown=stepCombat(s,{}).find(v=>v.type==='drone-crash');
  assert.equal(touchdown?.method,method);
  assert.equal(d.y,179);assert.equal(combatTotals(s).kills+combatTotals(s).knockouts,0);
  const heard=s.guards.some(g=>g.mode==='investigate'&&g.alert>=38&&Math.abs(g.lastX-d.x)<2);
  assert.equal(heard,method!=='emp');
 }
});

test('both chips can take down the switchboard drone by normal bridge traversal and one well-placed attack',()=>{
 for(const chip of ['quiet','force'] as const){
  const s=createCombat(chip);
  for(let t=0;t<1400&&s.room<2;t++){
   const x=s.player.x;
   const e=stepCombat(s,{right:true,crouch:s.room===0&&x>116&&x<174,dash:s.room===1&&x>207&&x<215,interact:combatInteraction(s)==='exit'||s.room===0&&combatInteraction(s)==='open-door'});
   assert.notEqual(s.status,'slip');if(e.some(v=>v.type==='exit'))advanceCombatRoom(s);
  }
  assert.equal(s.room,2);const d=s.drones[0];let tookDown=false;
  for(let t=0;t<480&&!tookDown;t++){
   const p=s.player,dx=d.x-p.x,dy=d.y-(p.y-13),onUpper=p.x>=434;
   const dir=!onUpper?1:Math.abs(dx)>10?Math.sign(dx):0;
   const ready=onUpper&&!p.attackTicks&&Math.abs(dx)<=(chip==='quiet'?19:30)&&Math.abs(dy)<(chip==='quiet'?17:21);
   const faceForAttack=ready&&chip==='force'&&p.facing*dx<-2?Math.sign(dx):dir;
   const jump=p.grounded&&[[61,90],[132,153],[255,280],[430,456]].some(([a,b])=>p.x>=a&&p.x<=b);
   const e=stepCombat(s,{right:faceForAttack>0,left:faceForAttack<0,jump,attack:ready});
   tookDown=e.some(v=>v.type==='drone-down');assert.notEqual(s.status,'slip');
  }
  assert.ok(tookDown);assert.equal(d.disabled,chip==='quiet'?'emp':'blade');
  assert.equal(s.player.hp,1);assert.ok(s.guards.every(g=>g.mode!=='down'));
  assert.deepEqual(combatTotals(s),{kills:0,knockouts:0,slips:0,evidence:false,charm:false});
 }
});

test('normal marksman telegraphs exactly 19 world ticks before emitting a pulse',()=>{
 const s=roomAt(1),g=s.guards.find(v=>v.kind==='marksman')!,p=s.player;
 // Pose a clear target in the upper corridor; the sentry must choose and run its own warning.
 p.x=337;p.y=128;p.vx=0;p.vy=0;p.grounded=true;
 let tell=-1,shot=-1;
 for(let t=0;t<240&&shot<0;t++)for(const e of stepCombat(s,{})){
  if(e.id===g.id&&e.type==='tell')tell=t;
  if(e.id===g.id&&e.type==='shot')shot=t;
 }
 assert.ok(tell>=0);assert.equal(shot-tell,19);
});

