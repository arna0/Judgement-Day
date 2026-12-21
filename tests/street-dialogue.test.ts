import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraOffsetPercent, npcAt, streetLines, panelPercent } from '../src/street-dialogue.ts';

test('only actual people are conversation hotspots; y and x bounds match interactions',()=>{
 assert.equal(npcAt(0,84,186),true);
 assert.equal(npcAt(0,83,186),false);
 assert.equal(npcAt(3,105,171),false);
 assert.equal(npcAt(3,105,186),true);
 assert.equal(npcAt(4,228,124),false);
});
test('street lines alternate and do not assume unverified identity in Act II',()=>{
 const kiosk=streetLines(0,false);
 assert.deepEqual(kiosk.map(l=>l.voice),['marat','ada']);
 assert.equal(kiosk[1].speaker,'Ада');
 assert.equal(streetLines(3,false)[1].speaker,'Дежурная');
 assert.equal(streetLines(3,true)[1].speaker,'Ада');
 assert.deepEqual(streetLines(4,true),[]);
});
test('both cinematic panels have the same width and camera offsets protect the silhouette',()=>{
 for(const x of [84,89,112,129]){
  assert.equal(panelPercent('marat',x),panelPercent('ada',x));
  const clear=x/384*100+cameraOffsetPercent('marat',x)-3.3;
  assert.ok(clear>=panelPercent('marat',x),'left panel clears the near shoulder');
  assert.ok(x/384*100+cameraOffsetPercent('ada',x)+3.3<=100-panelPercent('ada',x),'right panel clears the far shoulder');
 }
 assert.equal(cameraOffsetPercent('ada',98),0);
 assert.ok(cameraOffsetPercent('ada',320)<0);
})
