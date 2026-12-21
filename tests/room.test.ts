import test from 'node:test'
import assert from 'node:assert/strict'
import { create, enter, tick, interact, select, start, neutral } from '../src/game.ts'
test('starting a memory keeps a scene checkpoint and changes position only on input', () => {
  const s=create(); start(s); enter(s,0); const x=s.x;
  tick(s,{...neutral, right:true}); assert.ok(s.x>x)
})
test('failed attempt discards provisional evidence, and repeats retain a single slip', () => {
 const s=create(); start(s); enter(s,1)
 for(let n=0;n<2;n++){
  s.trial.receipt=true; s.x=172; s.y=232; tick(s,neutral)
  assert.equal(s.phase,'rewind')
  for(let i=0;i<48;i++) tick(s,neutral)
  assert.equal(s.phase,'memory'); assert.equal(s.trial.receipt,false); assert.equal(s.x,28)
 }
 assert.deepEqual(s.ledger.slips,['service']); assert.equal(s.ledger.receipt,false)
})
test('both paths can yield the same independent receipt without a duplicate', () => {
 for(const chip of ['quiet','force'] as const){
  const s=create(); start(s); select(s,chip); enter(s,1);
  s.x=342; s.y=186; interact(s);
  assert.equal(s.trial.receipt,true); assert.equal(s.ledger.receipt,false);
  s.x=367; interact(s); assert.equal(s.ledger.receipt,true); assert.equal(s.room,2)
 }
})
test('witness identification is independent of implant; the record can also be unknown', () => {
 for(const chip of ['quiet','force'] as const){
  const s=create(); start(s); select(s,chip); s.x=109; interact(s);
  assert.equal(s.trial.witness,true); assert.equal(s.ledger.witness,false)
 }
 const s=create(); start(s); s.x=367; interact(s);
 assert.equal(s.ledger.witness,false); assert.equal(s.room,1)
})

test('full input-only journey moves through all rooms to final dossier', () => {
 const right={...neutral,right:true};
 const walk=(s:ReturnType<typeof create>,target:number, input=right)=>{
   for(let n=0;n<260&&s.x<target&&s.phase==='memory';n++)tick(s,input);
   assert.ok(s.x>=target,`room ${s.room}: ${s.x} < ${target} (${s.phase})`);
 };
 for(const chip of ['quiet','force'] as const){
   const s=create();start(s);select(s,chip);
   walk(s,109);interact(s);walk(s,367);interact(s);
   walk(s,130);tick(s,{...right,jump:true});walk(s,211);
   interact(s);
   walk(s,340);interact(s);walk(s,367);interact(s);
   assert.equal(s.room,2);
   walk(s,163);
   while(Math.sin((s.simTime+17*.42)/26)>=-.35)tick(s,neutral);
   walk(s,248,{...right,chrono:true});walk(s,367);interact(s);
   assert.equal(s.phase,'review');assert.equal(s.ledger.witness,true);
   assert.equal(s.ledger.receipt,true);assert.equal(s.ledger.damage,chip==='force');
 }
})
