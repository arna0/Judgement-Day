import assert from 'node:assert/strict';
import test from 'node:test';
import * as game from '../src/game.ts';
import { loadSave, writeSave } from '../src/save.ts';

function begin(){
 const s=game.create();s.phase='done';s.room=2;s.ledger.receipt=true;s.ledger.witness=true;
 game.startActTwo(s);
 game.start(s);
 return s;
}
function use(s:game.State,x:number){s.x=x;game.interact(s)}

test('first act finish leads to optional context and two lift levels',()=>{
 const s=game.create();
 game.startActTwo(s);
 assert.equal(s.phase,'interview');
 s.phase='done';s.room=2;s.ledger.receipt=true;
 game.startActTwo(s);
 assert.equal(s.phase,'interview');
 game.start(s);
 assert.equal(s.room,3);
 use(s,105);
 assert.equal(s.ledger.witness,false);
 use(s,368);
 assert.equal(s.room,4);
 use(s,108);
 assert.equal(s.y,124);
 use(s,315);
 assert.equal(s.y,186);
 assert.equal(s.ledger.receipt,true);
});

test('the first route commits on exit; reader commits the same pair on either route',()=>{
 const times:string[][]=[];
 for(const route of ['paper','auto'] as const){
  const s=begin();
  use(s,368);
  if(route==='paper'){use(s,108);use(s,228);use(s,315);}
  else {
   s.simTime=100;use(s,235);assert.equal(s.trialRoute,null);
   game.tick(s,{...game.neutral,chrono:true});use(s,235);
  }
  assert.equal(s.trialRoute,route);
  assert.equal(s.route,null);
  if(route==='paper'){s.simTime=0;use(s,235);}
  else {use(s,108);use(s,228);use(s,315);}
  assert.equal(s.trialRoute,route);
  use(s,368);
  assert.equal(s.room,5);assert.equal(s.route,route);
  use(s,368);assert.equal(s.phase,'memory');
  use(s,182);assert.equal(s.trialTimestamps,true);assert.equal(s.timestamps,false);
  use(s,368);
  assert.equal(s.phase,'review');assert.equal(s.timestamps,true);assert.equal(s.ledger.witness,true);
  times.push([...game.ACT_TWO_TIMESTAMPS]);
  game.close(s);assert.equal(s.phase,'done');
 }
 assert.deepEqual(times,[['21:14','21:19'],['21:14','21:19']]);
});

test('checkpoint storage preserves committed route and archive verification',()=>{
 const records=new Map<string,string>();
 const storage={getItem:(key:string)=>records.get(key)??null,setItem:(key:string,value:string)=>{records.set(key,value);}};
 const checkpoint={phase:'done' as const,room:5,chip:'quiet' as const,ledger:{witness:true,receipt:true,damage:false,slips:[]},route:'paper' as const,timestamps:true};
 assert.equal(writeSave(storage,checkpoint),true);
 assert.deepEqual(loadSave(storage),checkpoint);
});
