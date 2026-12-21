import test from 'node:test';
import assert from 'node:assert/strict';
import { dialogueInput, typeAt, formatTape, placement } from '../src/hud-model.ts';

test('one press completes a typing line, second press advances',()=>{
 assert.equal(dialogueInput(4,10),'reveal');
 assert.equal(dialogueInput(10,10),'advance');
 assert.equal(typeAt(10,100,100,false),0);
 assert.equal(typeAt(10,100,167,false),3);
 assert.equal(typeAt(10,100,100,true),10);
});
test('video clock has hours and preserves second rollover',()=>{
 assert.equal(formatTape(0),'00:00:00');
 assert.equal(formatTape(74_900),'00:01:14');
 assert.equal(formatTape(3_600_000),'01:00:00');
});
test('hotspots refer to distinct objects, and wrong floors have no anchor',()=>{
 assert.deepEqual(placement(4,108,186,'Подняться на лифте'),{x:108,y:136});
 assert.deepEqual(placement(4,108,124,'Спуститься на лифте'),{x:108,y:74});
 assert.deepEqual(placement(4,232,124,'Журнал'),{x:228,y:78});
 assert.deepEqual(placement(4,232,186,'Терминал'),{x:235,y:139});
 assert.equal(placement(4,232,158,'Терминал'),null);
 assert.deepEqual(placement(1,369,186,'Выход'),{x:365,y:100});
});
