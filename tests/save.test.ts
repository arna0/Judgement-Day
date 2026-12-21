import assert from 'node:assert/strict';
import test from 'node:test';
import { clearSave, loadSave, writeSave, type Persisted } from '../src/save.ts';

function storageFixture() {
  const records = new Map<string, string>();
  return {
    records,
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => { records.set(key, value); },
    removeItem: (key: string) => { records.delete(key); },
  };
}

const interview: Persisted = {
  phase: 'interview', room: 0, chip: 'quiet',
  ledger: { witness: false, receipt: false, damage: false, slips: [] },
};
const memory: Persisted = {
  phase: 'memory', room: 1, chip: 'force',
  ledger: { witness: false, receipt: false, damage: true, slips: ['archive-pump'] },
};
const review: Persisted = {
  phase: 'review', room: 2, chip: 'quiet',
  ledger: { witness: true, receipt: true, damage: true, slips: ['archive-pump'] },
};

test('newest committed checkpoint loads without losing the ledger', () => {
  const storage = storageFixture();
  assert.equal(loadSave(storage), null);
  assert.equal(writeSave(storage, interview), true);
  assert.equal(writeSave(storage, memory), true);
  assert.deepEqual(loadSave(storage), memory);
});

test('third write replaces the oldest slot, and corruption falls back one checkpoint', () => {
  const storage = storageFixture();
  writeSave(storage, interview);
  const firstSlot = Array.from(storage.records.keys())[0]!;
  writeSave(storage, memory);
  writeSave(storage, review);
  assert.equal(storage.records.size, 2);
  assert.deepEqual(loadSave(storage), review);
  storage.records.set(firstSlot, '{unclosed');
  assert.deepEqual(loadSave(storage), memory);
});

test('unsupported save versions are neither loaded nor overwritten', () => {
  const storage = storageFixture();
  writeSave(storage, interview);
  writeSave(storage, memory);
  const latestSlot = Array.from(storage.records.keys())[1]!;
  const unsupported = JSON.stringify({ version: 2, revision: 2, data: memory });
  storage.records.set(latestSlot, unsupported);
  assert.deepEqual(loadSave(storage), interview);
  assert.equal(writeSave(storage, review), false);
  assert.equal(storage.records.get(latestSlot), unsupported);
});

test('invalid checkpoint data cannot replace a valid save', () => {
  const storage = storageFixture();
  writeSave(storage, memory);
  const invalidData: unknown[] = [
    null,
    { ...review, phase: 'rewind' },
    { ...review, room: -1 },
    { ...review, room: 0.5 },
    { ...review, chip: 'chrono' },
    { ...review, ledger: { ...review.ledger, receipt: 'yes' } },
    { ...review, ledger: { ...review.ledger, slips: [4] } },
    { ...review, ledger: { ...review.ledger, slips: new Array(1) } },
  ];
  for (const invalid of invalidData) assert.equal(writeSave(storage, invalid as Persisted), false);
  assert.deepEqual(loadSave(storage), memory);
});

test('parseable bad revisions and ledger shapes do not win selection', () => {
  const storage = storageFixture();
  writeSave(storage, interview);
  writeSave(storage, memory);
  const latestSlot = Array.from(storage.records.keys())[1]!;
  storage.records.set(latestSlot, JSON.stringify({ version: 1, revision: 2.5, data: memory }));
  assert.deepEqual(loadSave(storage), interview);
  storage.records.set(latestSlot, JSON.stringify({ version: 1, revision: 2, data: { ...memory, ledger: null } }));
  assert.deepEqual(loadSave(storage), interview);
});

test('storage failures become recoverable results rather than exceptions', () => {
  function fail(): never { throw new Error('Browser denied storage'); }
  const storage = storageFixture();
  writeSave(storage, interview);
  assert.equal(writeSave({ ...storage, setItem: fail }, memory), false);
  assert.deepEqual(loadSave(storage), interview);
  assert.equal(loadSave({ getItem: fail }), null);
  assert.equal(writeSave({ ...storage, getItem: fail }, memory), false);
  assert.equal(clearSave({ removeItem: fail }), false);
});

test('clearing drops both revisions without removing other site data', () => {
  const storage = storageFixture();
  storage.setItem('other-preferences', 'keep');
  writeSave(storage, interview);
  writeSave(storage, memory);
  assert.equal(clearSave(storage), true);
  assert.equal(loadSave(storage), null);
  assert.deepEqual(Array.from(storage.records.entries()), [['other-preferences', 'keep']]);
});
