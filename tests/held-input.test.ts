import assert from 'node:assert/strict';
import test from 'node:test';
const module = await import('../src/held-input.ts').catch(error => {
  if (error.code==='ERR_MODULE_NOT_FOUND') return null;
  throw error;
});

test('keyboard aliases remain held until the last physical key releases', () => {
  assert.ok(module, 'held input is available');
  const controls=new module.HeldInput();
  controls.press('KeyD','right');
  controls.press('ArrowRight','right');
  controls.release('KeyD');
  assert.equal(controls.input.right,true);
  controls.release('ArrowRight');
  assert.equal(controls.input.right,false);
  controls.press('ShiftLeft','chrono');
  controls.press('ShiftRight','chrono');
  controls.release('ShiftRight');
  assert.equal(controls.input.chrono,true);
  controls.release('ShiftLeft');
  assert.equal(controls.input.chrono,false);
});

test('touch cancellations, keyboard release and repeated down are independent', () => {
  assert.ok(module);
  const controls=new module.HeldInput();
  controls.press('KeyW','jump');
  controls.press('KeyW','jump');
  controls.press(1,'jump');
  controls.press(2,'jump');
  controls.release(1);controls.release(1);
  assert.equal(controls.input.jump,true);
  controls.release('KeyW');
  assert.equal(controls.input.jump,true);
  controls.release(2);
  assert.equal(controls.input.jump,false);
});

test('reset clears every source without replacing the simulation snapshot', () => {
  assert.ok(module);
  const controls=new module.HeldInput();
  const snapshot=controls.input;
  controls.press('ArrowLeft','left');controls.press(7,'right');
  controls.press(3,'chrono');
  assert.equal(snapshot.left,true);
  assert.equal(snapshot.right,true);
  controls.reset();
  assert.equal(controls.input,snapshot);
  assert.deepEqual(snapshot,{left:false,right:false,jump:false,chrono:false});
  controls.press('KeyA','left');controls.release('ArrowLeft');controls.release(7);
  assert.equal(snapshot.left,true);
});
