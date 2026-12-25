/** Behaviour-level regression tests for the revised Cassette I combat rules. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {COMBAT_ROOMS,createCombat,stepCombat,rehydrateCombat} from '../src/act-one-combat.ts';
import type {CombatInput,CombatState} from '../src/act-one-combat.ts';
const frames=(s:CombatState,n:number,input:Partial<CombatInput>={})=>Array.from({length:n},()=>stepCombat(s,input)).flat();
const arena=(chip:'quiet'|'force'='force')=>{const s=createCombat(chip);s.guards=[];s.player.x=56;return s};
test('omnidirectional attack impulse, locked aim, raised target, and no repeat on held input',()=>{
 const s=createCombat('quiet'),p=s.player,g=s.guards[0];p.x=48;g.x=48;g.y=153;
 const ev=[...stepCombat(s,{attack:true,aimX:0,aimY:-4}),...frames(s,25,{attack:true,aimX:1,aimY:0})];
 assert.equal(ev.filter(e=>e.type==='attack').length,1);assert.equal(p.attackX,0);assert.equal(p.attackY,-1);
 assert.ok(ev.some(e=>e.type==='hit'&&e.kind==='ko'));assert.equal(s.trial.kills,0);
 const b=arena(),x0=b.player.x,y0=b.player.y;stepCombat(b,{attack:true,aimX:-1,aimY:-1});
 assert.equal(b.player.attackPhase,'startup');assert.equal(b.player.x,x0);frames(b,5);assert.equal(b.player.x,x0);frames(b,2);assert.ok(b.player.x<x0&&b.player.y<y0);assert.ok(Math.abs(Math.hypot(b.player.attackX,b.player.attackY)-1)<1e-6);
});
test('a whiff cannot chain before the drawn hit and four recovery ticks; a confirmed hit opens an earlier buffered follow-up',()=>{
 const a=arena(),when:number[]=[];
 for(let t=0;t<35;t++){const e=stepCombat(a,{attack:t%2===0,aimX:1,aimY:0});if(e.some(v=>v.type==='attack'))when.push(t)}
 assert.deepEqual(when,[0,16,32]);const s=createCombat('force'),g=s.guards[0];s.guards=[g];s.env.doors[0].state='open';s.player.x=g.x-20;
 stepCombat(s,{attack:true});let t=1;while(t++<15&&!stepCombat(s,{}).some(e=>e.kind==='kill')){}
 assert.equal(g.mode,'down');assert.equal(s.player.attackCooldown,0);
 const combo=[...stepCombat(s,{attack:true,aimX:0,aimY:-1}),...frames(s,16)];assert.ok(combo.some(e=>e.type==='attack'&&e.dy===-1));
});
test('a directed deflect follows the cursor during the strike; chrono widens it but never catches a receding pulse',()=>{
 function sample(chip:'quiet'|'force',age:number,chrono:boolean,reverse=false){
  const s=arena(chip);stepCombat(s,{attack:true,aimX:.6,aimY:-.8,chrono});frames(s,age,{chrono});
  const p=s.player;s.projectiles.push({id:1,owner:'fixture',x:p.x+12,y:p.y-32,vx:reverse?1.2:-1.2,vy:reverse?-1.6:1.6,ttl:60,reflected:false});
  const e=stepCombat(s,{chrono});return {s,e,b:s.projectiles[0]};
 }
 for(const chip of ['quiet','force'] as const){
  const hit=sample(chip,0,false);assert.ok(hit.e.some(e=>e.type==='parry'));assert.ok(hit.b.reflected);
  assert.ok(Math.abs(hit.b.vx/hit.b.vy+.75)<.001);assert.equal(hit.s.hitStopTicks,5);
  assert.ok(!sample(chip,0,false,true).e.some(e=>e.type==='parry'));
  assert.equal(sample(chip,11,false).e.some(e=>e.type==='parry'),chip==='quiet');
  assert.ok(sample(chip,11,true).e.some(e=>e.type==='parry'));
 }
});
test('wall-slide caps descent at a visible interior rib; wall jump sends the actor away',()=>{
 const s=arena(),p=s.player,w=COMBAT_ROOMS[0].walls[0];p.x=w.x-5;p.y=w.y+8;p.grounded=false;p.coyote=0;p.vy=3;
 const contact=stepCombat(s,{right:true});assert.equal(p.wallSide,1);assert.ok(p.vy<=.85);assert.ok(contact.some(e=>e.type==='wall-slide'));
 const x=p.x;assert.ok(stepCombat(s,{right:true,jump:true}).some(e=>e.type==='wall-jump'));
 assert.ok(p.x<x&&p.vy<0&&p.vx<0);assert.equal(p.wallSide,0);
});
test('overlapping windup causes clash and recoil rather than trading deaths; rear strike remains clean',()=>{
 for(const side of ['front','back']){const s=createCombat('force'),g=s.guards[0],p=s.player;
  g.x=90;g.facing=-1;p.x=side==='front'?69:111;p.facing=side==='front'?1:-1;g.mode='windup';g.timer=6;
  const e=[...stepCombat(s,{attack:true}),...frames(s,7)];assert.equal(s.status,'playing');
  if(side==='front'){assert.ok(e.some(v=>v.type==='clash'));assert.notEqual(g.mode,'down');assert.equal(s.trial.kills,0);assert.ok(p.vx<0&&g.kickX>0);}
  else{assert.ok(e.some(v=>v.kind==='kill'));assert.equal(g.mode,'down');}
 }
});
test('pre-overhaul saves gain neutral direction, timers and room props without losing existing ledger',()=>{
 const s=arena('quiet'),p=s.player;s.trial.evidence=true;s.charge=46;s.slips=2;
 for(const key of ['attackX','attackY','attackCooldown','attackBoost','wallSide','wallKick','pendingAimX','pendingAimY'])Reflect.deleteProperty(p,key);
 Reflect.deleteProperty(s,'env');const out=rehydrateCombat(s);
 assert.equal(out.trial.evidence,true);assert.equal(out.charge,46);assert.equal(out.slips,2);
 assert.equal(out.player.attackX,1);assert.equal(out.player.attackY,0);assert.equal(out.player.wallSide,0);assert.ok(out.env);
 assert.ok(frames(out,50,{right:true}).every(e=>Number.isFinite(e.x)&&Number.isFinite(e.y)));
});


test('at point blank, a correctly directed fresh press still deflects on contact; a stationary actor cannot sponge the same pulse',()=>{
 for(const strike of [true,false]){
  const s=arena('quiet'),p=s.player;s.projectiles.push({id:55,owner:'fixture',x:p.x+7,y:p.y-16,vx:-4,vy:0,ttl:25,reflected:false});
  const e=stepCombat(s,{attack:strike,aimX:1,aimY:0});assert.equal(e.some(v=>v.type==='parry'),strike);
  assert.equal(s.status,strike?'playing':'slip');
 }
});
test('a slash at the final baton tick clashes before damage; new room geometry does not overwrite a live old save',()=>{
 const s=arena('force');s.guards=createCombat('force').guards;const p=s.player,g=s.guards[0];
 g.x=p.x+18;g.facing=-1;g.mode='windup';g.timer=1;g.targetX=p.x;
 assert.ok(stepCombat(s,{attack:true,aimX:1,aimY:0}).some(e=>e.type==='clash'));assert.equal(s.status,'playing');
 const authored=createCombat('quiet');authored.room=2;authored.guards=[];
 const relay=structuredClone(createCombat('quiet').guards[0]);Object.assign(relay,{id:'relay-02',kind:'marksman',x:469,homeX:469,y:184,facing:1});
 authored.guards.push(relay);Reflect.deleteProperty(authored,'env');const pristine=rehydrateCombat(authored);
 assert.equal(pristine.guards.find(x=>x.id==='relay-02')?.x,278);
 pristine.guards[0].x=313;pristine.worldTime=27;Reflect.deleteProperty(pristine,'env');rehydrateCombat(pristine);
 assert.equal(pristine.guards[0].x,313);
});

