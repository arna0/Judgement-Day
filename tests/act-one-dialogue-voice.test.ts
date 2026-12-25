import test from 'node:test';
import assert from 'node:assert/strict';
import {dialogueCadence} from '../src/act-one-fx.ts';
test('word texture changes by speaker, excludes pauses and punctuation, has bounded soft cadence',()=>{
 assert.ok(dialogueCadence('Марат','а',12));
 assert.notDeepEqual(dialogueCadence('Марат','а',12),dialogueCadence('Воронова','а',12));
 assert.equal(dialogueCadence('Марат',' ',12),null);
 assert.equal(dialogueCadence('Марат','.',12),null);
 for(const speaker of ['Марат','Ада','Воронова','Терминал','Дочь','Кассета','Протокол']) {
  const voice=dialogueCadence(speaker,'о',4)!;
  assert.ok(voice.frequency>60&&voice.frequency<700&&voice.gain>0&&voice.gain<.07&&voice.length<.09);
 }
});
