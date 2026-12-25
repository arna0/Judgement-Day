/** Contracts between the four authored rooms, their visible story props and cassette
 * controller. The full-route test exercises real movement; these isolate edge cases. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceCombatRoom,canExitCombat,combatHints,combatInteraction,combatTotals,COMBAT_ROOMS,createCombat,rehydrateCombat,stepCombat} from '../src/act-one-combat.ts';
import {paintCombatEnvironment,paintCombatEnvironmentFront} from '../src/act-one-env-art.ts';
import type {CombatState} from '../src/act-one-combat.ts';

function room(n:number){const s=createCombat('quiet');for(let i=0;i<n;i++){s.status='exit';advanceCombatRoom(s);}return s;}
const inputE=(s:CombatState)=>{stepCombat(s);return stepCombat(s,{interact:true});};
test('the first blind corner contains a usable wrench and a ground-level shutter in front of the smoking sentry and squad',()=>{
 const s=room(0),g=s.guards[0],w=s.env.props.find(q=>q.kind==='wrench')!,d=s.env.doors[0];
 assert.equal(s.guards.length,3);assert.ok(s.player.x<w.x&&w.x<d.x&&d.x<g.x&&g.facing===1&&g.timer>0&&g.timer<=40);
 assert.equal(d.y,g.y);s.player.x=w.x;assert.equal(combatInteraction(s),'pickup');
 assert.ok(combatHints(s).some(h=>h.id==='throw'&&h.text.includes('[F]')));
 assert.ok(inputE(s).some(e=>e.type==='prop-pickup'));stepCombat(s,{throw:true});
 for(let i=0;i<40;i++)stepCombat(s);assert.ok(!combatHints(s).some(h=>h.id==='throw'));
 s.player.x=d.x-12;s.player.vx=0;assert.equal(combatInteraction(s),'open-door');assert.ok(inputE(s).some(e=>e.type==='door-open'));assert.equal(d.victims.length,0);
});
test('the reserve joins only after a noisy relay breach; silent opening and repeated loads never duplicate personnel',()=>{
 const corridor=room(1);assert.deepEqual(corridor.guards.map(g=>g.kind),['guard','marksman','marksman','guard']);assert.equal(corridor.drones.length,1);
 for(const noisy of [false,true]){
  const s=room(2);assert.deepEqual(s.guards.map(g=>g.kind),['guard','marksman','marksman','guard','marksman']);assert.ok(s.drones.length===1&&s.panel);
  const d=s.env.doors[0];s.player.x=d.x-12;
  if(noisy)stepCombat(s,{dash:true,right:true});else inputE(s);
  for(let i=0;i<6;i++)stepCombat(s);
  const saved=rehydrateCombat(JSON.parse(JSON.stringify(s)));
  rehydrateCombat(saved);assert.equal(saved.guards.filter(g=>g.id==='relay-shield').length,+noisy);
  assert.equal(saved.guards.length,noisy?6:5);
  // Mark mandatory guards down to verify optional reserve never gates the exit.
  for(const g of saved.guards)if(g.id!=='relay-shield')g.mode='down';
  assert.ok(canExitCombat(saved),'optional reserve is never a gate');
 }
});
test('boiler encounter gates the filter, not a moral route or an optional trinket',()=>{
 const s=room(3),caseItem=COMBAT_ROOMS[3].interactables.find(x=>x.id==='filter')!,charm=COMBAT_ROOMS[3].interactables.find(x=>x.id==='charm')!;
 const initial=combatTotals(s);s.player.x=caseItem.x;assert.equal(combatInteraction(s),null);
 assert.ok(!inputE(s).some(e=>e.type==='filter'));s.player.x=charm.x;assert.notEqual(combatInteraction(s),'charm');
 for(const g of s.guards){g.mode='down';g.defeat='ko';g.hp=0;}s.player.x=caseItem.x;
 assert.equal(combatInteraction(s),'filter');assert.ok(inputE(s).some(e=>e.type==='filter'));
 assert.equal(s.filterSeen,true);assert.deepEqual(combatTotals(s),initial,'not evidence, a kill, a knock-out or a memory');
 const loaded=rehydrateCombat(JSON.parse(JSON.stringify(s)));assert.ok(loaded.filterSeen);assert.notEqual(combatInteraction(loaded),'filter');
 loaded.player.x=charm.x;assert.ok(inputE(loaded).some(e=>e.type==='charm'));assert.ok(loaded.trial.charm);assert.equal(loaded.trial.evidence,false);
 assert.ok(!inputE(loaded).some(e=>e.type==='filter'||e.type==='charm'));
});
test('a pre-filter boiler save already at the gate gets the scene once, then the same door opens without a collectible',()=>{
 const s=room(3);for(const g of s.guards){g.mode='down';g.hp=0;}s.player.x=COMBAT_ROOMS[3].exitX;s.charge=37;s.slips=1;
 const old=JSON.parse(JSON.stringify(s));delete old.filterSeen;const loaded=rehydrateCombat(old);
 assert.equal(loaded.filterSeen,false);assert.ok(loaded.guards.every(g=>g.hp===0));assert.equal(loaded.charge,37);
 const beat=stepCombat(loaded,{interact:true});assert.deepEqual(beat.filter(e=>e.type==='filter'||e.type==='exit').map(e=>e.type),['filter']);
 for(let i=0;i<30;i++)assert.ok(!stepCombat(loaded,{interact:true}).some(e=>e.type==='filter'||e.type==='exit'));
 assert.ok(inputE(loaded).some(e=>e.type==='exit'));assert.ok(advanceCombatRoom(loaded));assert.equal(loaded.status,'complete');
 assert.equal(combatTotals(loaded).slips,1);assert.equal(combatTotals(loaded).charm,false);assert.equal(combatTotals(loaded).evidence,false);
});
test('the yellow reader loses its paper and the utility pipe loses the red plastic after the individual pickups; the smoking guard loses his ember on alert',()=>{
 function colors(s:CombatState,cam:number){
  const colors=new Set<string>();const p={globalAlpha:1,fillStyle:'',save(){},restore(){},fillRect(){colors.add(this.fillStyle)}};
  paintCombatEnvironment(p as never,s,cam,true);paintCombatEnvironmentFront(p as never,s,cam,true);return colors;
 }
 const q=room(2);assert.ok(colors(q,400).has('#c9b88f'));q.trial.evidence=true;assert.ok(!colors(q,400).has('#c9b88f'));
 const b=room(3);assert.ok(colors(b,336).has('#ac4f55'));b.trial.charm=true;assert.ok(!colors(b,336).has('#ac4f55'));
 const a=room(0);assert.ok(colors(a,18).has('#bc785c'));a.guards[0].mode='alert';assert.ok(!colors(a,18).has('#bc785c'));
});

test('all switchboard bridge prompts, including the first pixel at 801, also open the floor hatch at the same x after release/repress',()=>{
 for(const chip of ['quiet','force'] as const)for(const x of [801,802,807,810,815,825,829]){
  const s=createCombat(chip);for(let i=0;i<2;i++){s.status='exit';advanceCombatRoom(s);}
  s.player.x=x;s.player.y=154;assert.equal(s.drones[0].alert,'patrol');assert.equal(combatInteraction(s),'descend');
  assert.ok(stepCombat(s,{interact:true}).some(e=>e.type==='descend'));
  for(let i=0;i<40;i++)stepCombat(s,{interact:true});
  assert.equal(s.player.y,184);assert.equal(s.status,'playing');assert.equal(s.player.x,x);
  assert.equal(combatInteraction(s),'exit','same footprint on the floor: '+x);
  assert.ok(inputE(s).some(e=>e.type==='exit'));advanceCombatRoom(s);assert.equal(s.room,3);
 }
});
