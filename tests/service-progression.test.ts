import test from 'node:test';
import assert from 'node:assert/strict';
import {create,enter,interact,neutral,tick,requestDash} from '../src/game.ts';
import {getReadability} from '../src/readability.ts';
import {placement} from '../src/hud-model.ts';
test('quiet shutdown outlasts idle, and both implants reach the next classic room',()=>{
 for(const chip of ['quiet','force'] as const){
  const s=create();s.chip=chip;enter(s,1);s.x=210;
  interact(s);
  for(let j=0;j<300;j++)tick(s,neutral);
  for(let j=0;j<72;j++)tick(s,{...neutral,right:true});
  assert.equal(s.phase,'memory','no rewind crossing a disabled detector');
  assert.ok(s.x>=337&&s.x<355);
  interact(s);assert.equal(s.trial.receipt,true);s.x=366;interact(s);
  assert.equal(s.room,2);assert.equal(s.ledger.receipt,true);assert.equal(s.ledger.damage,chip==='force');
 }
});
test('the third room has a manual stop before the hazard and does not depend on timing',()=>{
 const s=create();enter(s,2);s.ledger.receipt=true;s.x=183;
 const label=getReadability(s).near;
 assert.match(label??'',/остановить/i);
 assert.deepEqual(placement(s.room,s.x,s.y,label!),{x:183,y:140});
 interact(s);
 assert.match(s.notice,/остановлен/i);
 s.simTime=Math.asin((174-146)/32)*26;
 for(let j=0;j<110;j++)tick(s,{...neutral,right:true});
 assert.equal(s.phase,'memory');assert.ok(s.x>=354);
 interact(s);assert.equal(s.phase,'review');assert.equal(s.ledger.receipt,true);
});
test('dash respects an active hoist; manual stop does not work remotely or count as drone damage',()=>{
 const s=create();enter(s,2);s.x=205;s.simTime=Math.asin((174-146)/32)*26;
 interact(s);assert.ok(requestDash(s));for(let j=0;j<4&&s.phase==='memory';j++)tick(s,neutral);
 assert.equal(s.phase,'rewind');assert.equal(s.ledger.damage,false);
});
