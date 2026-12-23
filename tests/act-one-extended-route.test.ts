import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombat,advanceCombatRoom,canExitCombat,combatInteraction,stepCombat,rehydrateCombat,retryCombat,combatTotals,COMBAT_ROOMS,type CombatState} from '../src/act-one-combat.ts';
const cross=(s:CombatState)=>{s.status='exit';return advanceCombatRoom(s)};
function pick(s:CombatState,x:number,y:number){s.player.x=x;s.player.y=y;s.player.vx=s.player.vy=0;s.player.grounded=true;s.guards.forEach(g=>{g.x=20;g.mode='patrol';g.timer=9999});s.projectiles=[];stepCombat(s);return stepCombat(s,{interact:true});}
test('fresh extended route visits six chambers while legacy saves retain their four-chamber IDs',()=>{
 const fresh=createCombat('quiet',true),legacy=createCombat('quiet');
 const visit=(s:CombatState)=>{let out=[s.room];for(let i=0;i<7;i++){if(cross(s))break;out.push(s.room)}return out};
 assert.deepEqual(visit(fresh),[0,1,4,2,5,3]);
 assert.deepEqual(visit(legacy),[0,1,2,3]);
});
test('gallery requires reading dispatch and confirming one actual route, never both or a kill',()=>{
 for(const pos of [[620,118],[782,184]]){
  const s=createCombat('quiet',true);cross(s);cross(s);assert.equal(s.room,4);
  assert.equal(canExitCombat(s),false);
  assert.equal(pick(s,pos[0],pos[1]).some(e=>e.type==='route-node'),false,'confirmation cannot bypass dispatch');
  assert.equal(pick(s,156,184).find(e=>e.type==='route-node')?.id,'gallery-check');
  assert.equal(canExitCombat(s),false);
  assert.equal(pick(s,pos[0],pos[1]).find(e=>e.type==='route-node')?.id,pos[1]===184?'gallery-lower':'gallery-upper');
  assert.equal(canExitCombat(s),true);
  assert.equal(pick(s,pos[0],pos[1]).some(e=>e.type==='route-node'),false);
  assert.equal(combatTotals(s).kills,0);assert.equal(combatTotals(s).evidence,false);
 }
});
test('distribution authorization survives a save/reload, resets current attempt only, and cannot change evidence',()=>{
 const s=createCombat('force',true);for(let i=0;i<4;i++)cross(s);assert.equal(s.room,5);
 assert.equal(pick(s,140,184).find(e=>e.type==='route-node')?.id,'distribution-check');
 const copy=rehydrateCombat(JSON.parse(JSON.stringify(s)));
 assert.equal(pick(copy,728,124).find(e=>e.type==='route-node')?.id,'distribution-upper');
 assert.equal(canExitCombat(copy),true);
 retryCombat(copy);assert.equal(canExitCombat(copy),false);assert.equal(copy.routeProgress?.checked,true,'knowledge survives a rewind');assert.equal(copy.routeProgress?.confirmed,null,'physical authorization must be re-established');assert.equal(combatTotals(copy).evidence,false);
 assert.equal(COMBAT_ROOMS[copy.room].id,'distribution');
});

test('upper network authorization disables security but manual lower access leaves it live',()=>{
 for(const upper of [true,false]){
  const s=createCombat('quiet',true);cross(s);cross(s);
  pick(s,156,184);pick(s,upper?620:782,upper?118:184);
  assert.equal(s.panel?.disabled,upper);
  assert.equal(canExitCombat(s),true);
 }
});
test('access decision is committed to its own room only, available to the later review and cannot count as evidence',()=>{
 const s=createCombat('quiet',true);cross(s);cross(s);
 pick(s,156,184);pick(s,620,118);cross(s);
 cross(s);pick(s,140,184);pick(s,863,184);cross(s);
 const loaded=rehydrateCombat(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(loaded.cleared.filter(r=>r.routeSector!==undefined).map(r=>[r.routeSector,r.routeAccess]),[[4,'upper'],[5,'lower']]);
 assert.equal(combatTotals(loaded).evidence,false);
});
