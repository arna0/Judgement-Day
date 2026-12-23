import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombat,advanceCombatRoom,combatTotals,retryCombat,stepCombat,rehydrateCombat,canGuardSee,combatInteraction,COMBAT_ROOMS} from '../src/act-one-combat.ts';
import type {CombatChip,CombatState,CombatEvent,CombatInput} from '../src/act-one-combat.ts';
import {createEnv,stepEnv,envInteraction,envInteract,environmentPrompt,doorOccludes,isSteamObscured} from '../src/act-one-env.ts';
import {paintCombatEnvironment,paintCombatEnvironmentFront} from '../src/act-one-env-art.ts';

// Isolate room-level contracts in these unit tests. The browser route checks the full sequence using DOM controls.
function room(n:number,chip:CombatChip='quiet'){
 const s=createCombat(chip);for(let i=0;i<n;i++){s.status='exit';advanceCombatRoom(s)}return s;
}
function envTick(s:CombatState,i:Partial<CombatInput>={},toss=false,dt=1){
 const out:CombatEvent[]=[];s.tick++;s.worldTime+=dt;stepEnv(s,i,toss,dt,out);return out;
}
function aim(s:CombatState,x:number,y:number,fx:number,fy:number){
 Object.assign(s.player,{x,y,vx:0,vy:0,facing:fx<0?-1:1,attackFacing:fx<0?-1:1,attackX:fx,attackY:fy,attackTicks:15});
}
test('each of four workshops has three independent props, a breakable leaf and a single-use steam valve',()=>{
 for(let n=0;n<4;n++){const s=room(n),e=s.env;
  assert.equal(e.props.length,3);assert.deepEqual(new Set(e.props.map(p=>p.kind)),new Set(['bottle','wrench','pipe']));
  assert.ok(e.props.every(q=>q.state==='floor'&&q.x>0&&q.x<COMBAT_ROOMS[n].width));
  assert.equal(e.doors[0].state,'closed');assert.equal(e.valves[0].steamTicks,0);
  assert.ok(e.props.every(q=>q.id!==e.doors[0].id));e.props[0].state='spent';assert.equal(createEnv(n).props[0].state,'floor');
 }
});
test('a partition is solid at its own altitude; E opens it quietly without stunning or alerting anyone',()=>{
 const s=room(2),p=s.player,d=s.env.doors[0],g=s.guards[0];p.x=206;p.y=184;p.vx=2;eReset(s,201);
 envTick(s);assert.equal(p.x,d.x-8);assert.equal(p.vx,0);
 assert.ok(doorOccludes(s,d.x-12,163,d.x+12,163));assert.ok(!doorOccludes(s,d.x-12,118,d.x+12,118));
 assert.equal(envInteraction(s),'open-door');const out:CombatEvent[]=[];envInteract(s,'open-door',out);
 assert.ok(out.some(e=>e.type==='door-open'));assert.equal(d.state,'open');assert.equal(g.stunTicks,0);assert.equal(g.alert,0);
 assert.ok(!doorOccludes(s,198,163,226,163));assert.equal(s.env.noises.length,0);
});
function eReset(s:CombatState,x:number){s.env.previousX=x;}
test('a breached leaf stuns behind, never in front, once per victim; the debris persists until retry',()=>{
 for(const chip of ['force','quiet'] as const)for(const trigger of ['dash','swing'] as const){
  const s=room(2,chip),g=s.guards[0],safe=s.guards[1],p=s.player,d=s.env.doors[0];
  g.x=d.x+23;safe.x=d.x-25;g.y=safe.y=p.y=184;s.guards=[g,safe];const old=combatTotals(s);
  aim(s,d.x-8,184,1,0);p.attackTicks=trigger==='swing'?15:0;p.dashTicks=trigger==='dash'?9:0;p.dashFacing=1;
  const out=envTick(s);assert.ok(out.some(e=>e.type==='door-breach'));assert.ok(out.some(e=>e.type==='door-impact'&&e.id===g.id));
  assert.equal(d.dir,1);assert.ok(g.stunTicks>=120);assert.equal(safe.stunTicks,0);assert.deepEqual(combatTotals(s),old);
  const feedback:CombatEvent[]=[];for(let j=0;j<180;j++)feedback.push(...envTick(s));
  assert.equal(feedback.filter(e=>e.type==='door-impact').length,0);assert.equal(d.state,'broken');
  retryCombat(s);assert.equal(s.env.doors[0].state,'closed');assert.deepEqual(s.env.doors[0].victims,[]);
  assert.equal(s.guards[0].stunTicks,0);assert.equal(s.env.held,null);
 }
});
test('a chest-high throw hits the closed door before the guard, creates a noise at the impact and leaves shards',()=>{
 const s=room(2),d=s.env.doors[0],q=s.env.props[0],g=s.guards[0];s.guards=[g];g.x=d.x+21;
 s.player.x=q.x;s.player.y=184;assert.equal(envInteraction(s),'pickup');assert.match(environmentPrompt(s)!.label,/бутылку/);
 const out:CombatEvent[]=[];envInteract(s,'pickup',out);assert.equal(s.env.held,q.id);
 assert.match(environmentPrompt(s)!.label,/^\[F\]/);out.push(...envTick(s,{aimX:1,aimY:0},true));
 assert.equal(q.state,'flying');assert.ok(q.angle!==0);assert.equal(s.env.held,null);
 for(let i=0;i<65;i++)out.push(...envTick(s));
 assert.ok(out.some(e=>e.type==='prop-throw'));const impact=out.find(e=>e.type==='prop-break');
 assert.ok(impact);assert.ok(impact.x<=d.x);assert.equal(q.state,'spent');assert.equal(q.vy,0);
 assert.ok(!out.some(e=>e.type==='prop-hit'));assert.equal(g.stunTicks,0);
 assert.equal(g.mode,'investigate');assert.equal(g.lastX,impact.x);assert.notEqual(g.lastX,s.player.x);
});
test('F throw can stagger an unarmored guard for two world seconds or knock the heavy shield open at the head',()=>{
 for(const kind of ['marksman','warden'] as const){
  const s=room(kind==='warden'?3:2),d=s.env.doors[0],q=s.env.props.find(p=>p.kind==='bottle')!,g=s.guards.find(v=>v.kind===kind)!;
  s.guards=[g];d.state='open';g.x=260;g.y=184;g.facing=-1;
  s.player.x=q.x;s.player.y=184;const out:CombatEvent[]=[];envInteract(s,'pickup',out);s.player.x=229;
  for(let j=0;j<17;j++)out.push(...envTick(s,{aimX:1,aimY:-.13},j===0));
  assert.ok(out.some(e=>e.type==='prop-hit'&&e.id===g.id));assert.equal(g.stunTicks,120);
  assert.equal(g.shieldOpenTicks,kind==='warden'?120:0);assert.equal(g.hp,g.maxHp);
  assert.deepEqual([combatTotals(s).knockouts,combatTotals(s).kills],[0,0]);
 }
});
test('throw from a crouch can bounce off the shield; prop stuns and headweakness do not ignore its facing',()=>{
 const s=room(3),q=s.env.props.find(p=>p.kind==='bottle')!,g=s.guards.find(v=>v.kind==='warden')!;s.guards=[g];
 s.env.doors[0].state='open';g.x=260;g.facing=-1;s.player.x=q.x;s.player.y=184;s.player.crouched=true;
 const out:CombatEvent[]=[];envInteract(s,'pickup',out);s.player.x=232;
 for(let j=0;j<21;j++)out.push(...envTick(s,{aimX:1,aimY:0},j===0));
 assert.ok(out.some(e=>e.type==='block'&&e.id===g.id));assert.ok(!out.some(e=>e.type==='prop-hit'));assert.equal(g.shieldOpenTicks,0);
});
test('vent only bursts toward a strike, interrupts a windup, hides its occupant and disperses after 240 world ticks',()=>{
 const s=room(2),v=s.env.valves[0],g=s.guards[0];s.guards=[g];g.x=v.x+15;g.facing=-1;g.y=184;g.mode='windup';g.timer=12;
 aim(s,v.x-20,184,-1,0);assert.ok(!envTick(s).some(e=>e.type==='steam'));
 s.player.attackX=1;const out=envTick(s);assert.ok(out.some(e=>e.type==='steam'));assert.equal(v.spent,true);
 assert.equal(v.steamTicks,240);assert.equal(g.mode,'investigate');assert.equal(isSteamObscured(s,v.x,162),true);
 assert.equal(canGuardSee(s,g),false);assert.ok(!isSteamObscured(s,v.x+60,165));assert.ok(!isSteamObscured(s,v.x,104));
 for(let j=0;j<240;j++)envTick(s,{},false,.25);assert.equal(v.steamTicks,180,'the vapour clock slows with the room');
 for(let j=0;j<180;j++)envTick(s);assert.equal(v.steamTicks,0);assert.equal(isSteamObscured(s,v.x,163),false);
 assert.ok(!envTick(s).some(e=>e.type==='steam'));retryCombat(s);assert.equal(s.env.valves[0].spent,false);
});
test('older saves receive missing props while current thrown/held state survives a normal save round-trip',()=>{
 const s=room(2);s.trial.evidence=true;s.slips=3;const old=JSON.parse(JSON.stringify(s));
 delete old.env;const patched=rehydrateCombat(old);assert.equal(patched.trial.evidence,true);assert.equal(patched.slips,3);
 patched.player.x=171;stepCombat(patched,{interact:true});assert.equal(patched.env.held,'loose-2-0');
 const restored=rehydrateCombat(JSON.parse(JSON.stringify(patched)));assert.deepEqual(restored.env,patched.env);
 stepCombat(restored,{throw:true,aimX:1,aimY:0});assert.equal(restored.env.held,null);assert.equal(restored.env.props[0].state,'flying');
});
test('environment art is integer-raster, deterministic, and cannot mutate simulation or leak canvas paint state',()=>{
 const s=room(2),d=s.env.doors[0],v=s.env.valves[0];d.state='broken';v.spent=true;v.steamTicks=153;
 s.env.props[0].state='flying';s.env.props[0].vx=5;s.chronoActive=true;
 const before=JSON.stringify(s);let pixels=0;const states:number[]=[];
 const c={globalAlpha:1,imageSmoothingEnabled:false,fillStyle:'#000',save(){states.push(this.globalAlpha)},restore(){this.globalAlpha=states.pop()!},fillRect(...a:number[]){assert.ok(a.every(Number.isInteger));pixels++}};
 paintCombatEnvironment(c as never,s,55.41);paintCombatEnvironmentFront(c as never,s,55.41);assert.ok(pixels>50);assert.equal(states.length,0);assert.equal(c.globalAlpha,1);assert.equal(JSON.stringify(s),before);
});

test('actual controller: shutter stun → Chrono → a returned shot reaches the distant shooter → slide behind the shield, for both implants',()=>{
 for(const chip of ['quiet','force'] as const){
  const s=createCombat(chip),log:CombatEvent[]=[];
  const step=(i:Partial<CombatInput>={})=>{const e=stepCombat(s,i);log.push(...e);assert.notEqual(s.status,'slip','must win without rewinding');if(e.some(q=>q.type==='exit'))advanceCombatRoom(s);return e;};
  const until=(where:()=>boolean,ctrl:Partial<CombatInput>|(()=>Partial<CombatInput>),limit=500)=>{for(let i=0;i<limit&&!where();i++)step(typeof ctrl==='function'?ctrl():ctrl);assert.ok(where(),'reach next stage with ordinary input');};
  until(()=>s.room===2,()=>{const x=s.player.x,r=COMBAT_ROOMS[s.room];return {right:true,crouch:s.room===0&&x>118&&x<169,dash:s.room===1&&x>207&&x<215,interact:combatInteraction(s)==='open-door'||x>=r.exitX-25};},1100);
  until(()=>s.player.x>=131,{right:true});until(()=>!!s.panel?.disabled,{interact:true});step();
  until(()=>s.player.x>=154,{right:true});step({interact:true});step();assert.equal(s.env.held,'loose-2-0');
  // Close to a real strike distance; the revised CQC never teleports 48 px.
  until(()=>s.player.x>=192,{right:true});
  const windup=step({attack:true,aimX:1,aimY:0});assert.ok(windup.some(e=>e.type==='attack'));
  assert.ok(!windup.some(e=>e.type==='door-impact'),'startup only');
  until(()=>log.some(e=>e.type==='door-impact'&&e.id==='relay-01'),{},24);
  assert.ok(log.some(e=>e.type==='door-impact'&&e.id==='relay-01'));assert.ok(!s.chronoActive);
  const marks=s.guards.find(g=>g.id==='relay-02')!,heavy=s.guards.find(g=>g.id==='relay-shield')!;
  until(()=>marks.mode==='windup'&&marks.timer<=5,{},150);
  const incoming=()=>s.projectiles.some(q=>q.owner===marks.id&&!q.reflected&&q.x-s.player.x<31);
  until(incoming,{chrono:true},160);assert.equal(s.chronoActive,true);
  const pulse=s.projectiles.find(q=>q.owner===marks.id&&!q.reflected)!;
  step({chrono:true,attack:true,aimX:marks.x-s.player.x,aimY:marks.y-18-(s.player.y-16)});
  assert.equal(pulse.reflected,true);assert.ok(log.some(e=>e.type==='parry'&&e.id===marks.id));
  // A reassigned guard can cross the line and take the first *physical* return.
  // Stand your ground and aim a second pulse, rather than letting a shot phase through him.
  for(let k=0;k<260&&marks.mode!=='down';k++){
   const inbound=s.projectiles.find(q=>q.owner===marks.id&&!q.reflected&&q.x-s.player.x<31&&q.x>s.player.x);
   step({chrono:!!inbound,attack:!!inbound&&!(s.held&4)&&s.player.attackPhase==='idle',
    aimX:marks.x-s.player.x,aimY:marks.y-18-(s.player.y-16)});
  }
  assert.ok(Math.abs(marks.x-s.player.x)>42);assert.ok(!s.player.attackTargets.includes(marks.id));
  assert.ok(!s.projectiles.some(q=>q.id===pulse.id));assert.equal(marks.defeat,chip==='quiet'?'ko':'kill');
  assert.ok(log.some(e=>e.type==='hit'&&e.id===marks.id&&e.via==='reflect'));
  until(()=>s.player.x>=heavy.x-60&&s.player.dashCooldown===0,{right:true,chrono:true},100);
  assert.ok((s.player.x-heavy.x)*heavy.facing>0,'in front of shield before sliding');
  const burst=step({right:true,chrono:true,dash:true});assert.ok(burst.some(e=>e.type==='dash'));
  for(let i=0;i<11;i++)step({right:true,chrono:true});
  assert.ok((s.player.x-heavy.x)*heavy.facing<-4,'crossed the heavy without waiting for him to turn');
  assert.equal(s.slips,0);assert.ok(!log.some(q=>q.type==='hurt'));
 }
});
