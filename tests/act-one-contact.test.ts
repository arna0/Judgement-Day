import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombat,stepCombat,retryCombat,type CombatChip,type CombatState} from '../src/act-one-combat.ts';
import {DEEP_COMBAT_TUNING as T} from '../src/types/contracts.ts';

function air(chip:CombatChip,miss=false){
 const s=createCombat(chip),p=s.player;
 Object.assign(p,{x:45,y:115,grounded:false,coyote:0});
 Object.assign(s.guards[0],{x:miss?130:68,y:115});
 stepCombat(s,{attack:true,aimX:1,aimY:0});
 for(let i=0;i<T.attackStartupFrames;i++)stepCombat(s);
 return s;
}
function unfreeze(s:CombatState){while(s.hitStopTicks)stepCombat(s)}

test('a fresh jump during air contact redirects once, after hit stop, for both chips',()=>{
 for(const chip of ['quiet','force'] as const){
  const s=air(chip),p=s.player,y=p.y;
  assert.ok(s.hitStopTicks>0);
  stepCombat(s,{jump:true});unfreeze(s);assert.equal(p.y,y);
  const events=stepCombat(s,{left:true,chrono:true});
  assert.ok(events.some(e=>e.type==='jump'&&e.id==='rebound'));
  assert.ok(p.vy<0&&p.vx<0&&p.y<y);
  assert.equal(p.attackPhase,'idle');
  assert.equal(stepCombat(s,{jump:true}).some(e=>e.type==='jump'),false);
  assert.equal(s.trial.kills+s.trial.knockouts,1);
 }
});
test('a miss, expired contact, held jump or room retry cannot grant an extra jump',()=>{
 const miss=air('quiet',true);
 assert.ok(!stepCombat(miss,{jump:true}).some(e=>e.type==='jump'));
 const late=air('force');unfreeze(late);
 for(let k=0;k<T.reboundFrames;k++)stepCombat(late);
 assert.ok(!stepCombat(late,{jump:true}).some(e=>e.type==='jump'));
 const s=createCombat('force'),p=s.player;
 Object.assign(s.guards[0],{x:p.x+24,y:p.y-26});
 const log=Array.from({length:14},(_,i)=>stepCombat(s,{jump:true,attack:i===0,aimX:1,aimY:0})).flat();
 assert.ok(log.some(e=>e.type==='hit'));
 assert.deepEqual(log.filter(e=>e.type==='jump').map(e=>e.id),[undefined]);
 const retry=air('quiet');retryCombat(retry);
 assert.equal(retry.player.motion?.rebound??0,0);
});
test('a reflected round refreshes a spent slide and honors Q buffered during the freeze',()=>{
 const s=createCombat('force'),p=s.player;
 p.dashCooldown=14;
 s.projectiles.push({id:1,x:p.x+19,y:p.y-16,vx:-3,vy:0,ttl:60,owner:'pulse',reflected:false});
 assert.ok(stepCombat(s,{attack:true}).some(e=>e.type==='parry'));
 assert.equal(p.dashCooldown,0);
 stepCombat(s,{dash:true});unfreeze(s);
 assert.ok(stepCombat(s,{right:true}).some(e=>e.type==='dash'));
 assert.equal(p.attackPhase,'idle');assert.equal(p.dashCooldown,T.slideCooldownFrames);
 assert.ok(s.projectiles[0].reflected);
});
test('a shield block gives neither the slide reset nor an airborne rebound',()=>{
 const s=createCombat('quiet'),p=s.player;
 Object.assign(p,{x:65,y:106,coyote:0,grounded:false,dashCooldown:16});
 Object.assign(s.guards[0],{x:88,y:106,kind:'warden',facing:-1});
 stepCombat(s,{attack:true});
 const ev=Array.from({length:T.attackStartupFrames},()=>stepCombat(s)).flat();
 assert.ok(ev.some(e=>e.type==='block'));
 assert.ok(p.dashCooldown>0);assert.equal(p.motion?.rebound,0);
});
