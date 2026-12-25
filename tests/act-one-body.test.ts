import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombat,advanceCombatRoom,stepCombat,retryCombat,combatTotals,COMBAT_ROOMS,rehydrateCombat,type CombatGuard,type CombatEvent} from '../src/act-one-combat.ts';
import {applyGuardImpulse,guardBody,stepGuardBodies} from '../src/act-one-body.ts';
import {breachWithPulse,stepEnv} from '../src/act-one-env.ts';

const room=(index:number,chip:'quiet'|'force'='quiet')=>{const s=createCombat(chip);for(let i=0;i<index;i++){s.status='exit';advanceCombatRoom(s)}return s;};
const near=(v:number,e:number,epsilon=.001)=>assert.ok(Math.abs(v-e)<epsilon,`${v} ≈ ${e}`);
function at(g:CombatGuard,x:number,y=184){Object.assign(g,{x,y,facing:1,mode:'patrol',stunTicks:0});return g;}

test('a directional hit carries the sprite up, lands on the deck, then friction stops it without committing an extra victim',()=>{
 const s=room(0),g=at(s.guards[0],370);const out:CombatEvent[]=[];const totals=combatTotals(s);
 applyGuardImpulse(s,g,3.7,-2.5,{stun:120});assert.equal(guardBody(g).state,'airborne');near(g.x,370);
 stepGuardBodies(s,1,out);assert.ok(g.x>373&&g.y<183);
 const seen=new Set<string>();for(let t=0;t<110;t++){stepGuardBodies(s,1,out);seen.add(guardBody(g).state)}
 assert.ok(seen.has('sliding'));assert.equal(guardBody(g).state,'prone');near(g.y,184);near(guardBody(g).vx,0);
 assert.deepEqual(combatTotals(s),totals);g.stunTicks=0;stepGuardBodies(s,1,out);assert.equal(guardBody(g).state,'standing');
});

test('airborne guards can fall from an elevated catwalk; one-way platforms catch them from above, not from below',()=>{
 const s=room(1),g=at(s.guards[0],452,128);s.env.doors[0].state='open';const ev:CombatEvent[]=[];
 applyGuardImpulse(s,g,2.8,-1.6,{stun:120});
 const ys:number[]=[];for(let i=0;i<110;i++){stepGuardBodies(s,1,ev);ys.push(g.y)}
 assert.ok(ys.some(y=>y<128));assert.ok(g.y===149||g.y===184);assert.ok(g.y>128);
});

test('wall-splat is a swept single impact: glued corpses never hammer the wall or repeat the freeze; only lethal hits leave a dark mark',()=>{
 for(const chip of ['quiet','force'] as const){const s=room(0,chip),g=s.guards[0],out:CombatEvent[]=[];g.x=455;g.mode='down';g.hp=0;g.defeat=chip==='quiet'?'ko':'kill';s.env.doors[0].state='open';
  applyGuardImpulse(s,g,6.8,-2.1);for(let i=0;i<105;i++)stepGuardBodies(s,1,out);
  const wall=out.filter(e=>e.type==='body-wall');assert.equal(wall.length,1);assert.equal(wall[0].kind,chip==='force'?'kill':undefined);
  assert.ok(s.hitStopTicks>=4);assert.ok(g.x<=COMBAT_ROOMS[0].width-5);assert.equal(guardBody(g).state,'down');
  assert.equal(s.env.wallMarks?.length,1);assert.equal(s.env.wallMarks![0].lethal,chip==='force');assert.equal(g.defeat,chip==='force'?'kill':'ko');
  retryCombat(s);assert.equal(s.env.wallMarks?.length??0,0);assert.equal(guardBody(s.guards[0]).state,'standing');
 }
});

test('contact domino passes down a row, not through a closed door or across decks, and does not count as a takedown',()=>{
 for(const block of ['none','door','above'] as const){
  const s=room(2),d=s.env.doors[0],a=at(s.guards[0],d.x-19),b=at(s.guards[1],d.x+9,block==='above'?118:184),out:CombatEvent[]=[];
  s.guards=[a,b];
  d.state=block==='door'?'closed':'open';const goal=combatTotals(s);
  if(block==='none')s.guards.push({...b,id:'after-b',x:b.x+21,body:undefined});
  applyGuardImpulse(s,a,5.8,-1.9,{stun:122});for(let i=0;i<54;i++)stepGuardBodies(s,1,out);
  assert.equal(out.filter(e=>e.type==='domino'&&e.id===b.id).length,block==='none'?1:0);
  if(block==='none'){assert.equal(b.stunTicks,90);assert.equal(out.filter(e=>e.type==='domino'&&e.id==='after-b').length,1);}
  else assert.equal(b.stunTicks,0);
  assert.deepEqual(combatTotals(s),goal);assert.equal(out.some(e=>e.type==='hit'),false);
 }
});

test('coincident standing silhouettes softly separate in stable order; an idle downed guard does not repel them',()=>{
 const s=room(2),a=at(s.guards[0],304),b=at(s.guards[1],304);s.env.doors[0].state='open';
 const c:CombatGuard={...b,id:'old-down',x:296,hp:0,mode:'down',defeat:'ko',body:undefined};s.guards.push(c);
 const copy=rehydrateCombat(JSON.parse(JSON.stringify(s)));copy.guards.reverse();
 for(let i=0;i<30;i++){stepGuardBodies(s,1,[]);stepGuardBodies(copy,1,[])}
 assert.ok(Math.abs(a.x-b.x)>=14);near(c.x,296);for(const g of s.guards)near(g.x,copy.guards.find(v=>v.id===g.id)!.x);
});

test('a ballistic breach respects nearer geometry, is directional and single-use; the moving leaf stuns everyone actually behind it',()=>{
 const s=room(2),d=s.env.doors[0],g=s.guards[0],b=s.guards[1],out:CombatEvent[]=[];at(g,d.x+18);at(b,d.x+37);
 assert.equal(breachWithPulse(s,d.x-60,106,d.x+38,106,out),false);
 assert.ok(!breachWithPulse(s,93,169,d.x+15,169,out),'foreground crate absorbs the pulse');
 assert.ok(breachWithPulse(s,d.x-19,165,d.x+15,165,out));assert.ok(!breachWithPulse(s,d.x-19,165,d.x+15,165,out));
 for(let i=0;i<19;i++){stepEnv(s,{},false,1,out);stepGuardBodies(s,1,out)}
 assert.equal(d.dir,1);assert.equal(d.state,'broken');assert.equal(out.filter(e=>e.type==='door-breach').length,1);
 assert.deepEqual(new Set(out.filter(e=>e.type==='door-impact').map(e=>e.id)),new Set([g.id,b.id]));
 assert.ok(g.stunTicks&&b.stunTicks);assert.equal(combatTotals(s).kills,0);
});

test('quarter-speed displacement, a checkpoint in flight and retry all respect the live fixed-step controller',()=>{
 const s=room(0),g=at(s.guards[0],370);applyGuardImpulse(s,g,3.2,-2.8,{stun:120});
 const normal=rehydrateCombat(JSON.parse(JSON.stringify(s)));stepCombat(s,{chrono:true});stepCombat(normal);
 assert.ok(g.x>370&&g.x<normal.guards[0].x);assert.ok(g.y<184&&g.y>normal.guards[0].y);
 const loaded=rehydrateCombat(JSON.parse(JSON.stringify(s)));for(let i=0;i<9;i++){stepCombat(s,{});stepCombat(loaded,{})}
 assert.deepEqual(s,loaded);retryCombat(s);const fresh=s.guards[0];assert.equal(fresh.x,COMBAT_ROOMS[0].guards[0].x);assert.equal(guardBody(fresh).state,'standing');
});
