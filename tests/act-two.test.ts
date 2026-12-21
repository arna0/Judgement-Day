import assert from 'node:assert/strict';
import test from 'node:test';
import * as game from '../src/game.ts';
import { loadSave, writeSave } from '../src/save.ts';

function pressAt(s: game.State, x: number) {
  s.x = x;
  game.interact(s);
}

function finishActOne(chip: game.Chip = 'quiet') {
  const s = game.create();
  game.start(s);
  game.select(s, chip);
  pressAt(s, 109);
  pressAt(s, 368);
  pressAt(s, 236);
  pressAt(s, 340);
  pressAt(s, 368);
  pressAt(s, 368);
  assert.equal(s.phase, 'review');
  assert.equal(s.ledger.receipt, true);
  game.close(s);
  assert.equal(s.phase, 'done');
  return s;
}

function startActTwo(s: game.State) {
  assert.equal(typeof game.startActTwo, 'function', 'Act I must connect to Act II');
  game.startActTwo(s);
}

function inLiftRoom(chip: game.Chip = 'quiet') {
  const s = finishActOne(chip);
  startActTwo(s);
  assert.equal(s.phase, 'interview');
  assert.equal(s.room, 3);
  game.start(s);
  assert.equal(s.phase, 'memory');
  assert.equal(s.room, 3);
  pressAt(s, 105);
  pressAt(s, 368);
  assert.equal(s.room, 4);
  return s;
}

function pickPaper(s: game.State) {
  pressAt(s, 108);
  assert.equal(s.y, 124, 'left lift puts the player on the upper floor');
  pressAt(s, 228);
}

function pickAutomation(s: game.State) {
  assert.equal(s.y, 186, 'automation is taken on the lower floor');
  game.tick(s, { ...game.neutral, chrono: true });
  pressAt(s, 235);
}

function finishLiftRoom(s: game.State) {
  if (s.y === 124) {
    pressAt(s, 315);
    assert.equal(s.y, 186, 'right lift reaches the exit floor');
  }
  pressAt(s, 368);
  assert.equal(s.room, 5);
}

test('Act II remains locked until the original Act I finale and keeps the original dossier', () => {
  const early = game.create();
  startActTwo(early);
  assert.equal(early.room, 0);
  assert.equal(early.phase, 'interview');
  const s = inLiftRoom('force');
  assert.deepEqual(s.ledger, { witness: true, receipt: true, damage: true, slips: [] });
  assert.equal(s.chip, 'force');
});

test('paper does not commit until exit and cannot be replaced by an automation interaction', () => {
  const s = inLiftRoom();
  pickPaper(s);
  assert.equal(s.trialRoute, 'paper');
  assert.equal(s.route, null);
  pressAt(s, 315);
  pickAutomation(s);
  assert.equal(s.trialRoute, 'paper');
  finishLiftRoom(s);
  assert.equal(s.route, 'paper');
});

test('automation does not commit until exit and cannot be replaced by a paper interaction', () => {
  const s = inLiftRoom();
  pickAutomation(s);
  assert.equal(s.trialRoute, 'auto');
  assert.equal(s.route, null);
  pickPaper(s);
  assert.equal(s.trialRoute, 'auto');
  finishLiftRoom(s);
  assert.equal(s.route, 'auto');
});

test('the archive reader confirms the same distinct times on both routes, not on entry', () => {
  assert.deepEqual(game.ACT_TWO_TIMESTAMPS, ['21:14', '21:19']);
  for (const choose of [pickPaper, pickAutomation]) {
    const s = inLiftRoom();
    choose(s);
    finishLiftRoom(s);
    assert.equal(s.timestamps, false);
    pressAt(s, 182);
    assert.equal(s.trialTimestamps, true);
    assert.equal(s.timestamps, false);
    pressAt(s, 368);
    assert.equal(s.phase, 'review');
    assert.equal(s.timestamps, true);
    game.close(s);
    assert.equal(s.phase, 'done');
  }
});

test('the browser save API preserves committed Act II fields and tolerates Act I snapshots', () => {
  for (const route of ['auto', 'paper'] as const) {
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, raw: string) => { values.set(key, raw); } };
    const v1 = { phase: 'done', room: 2, chip: 'force', ledger: { witness: true, receipt: true, damage: true, slips: [] } } as const;
    const actOne = { ...v1, ledger: { ...v1.ledger, slips: [] } };
    assert.equal(writeSave(storage, actOne), true);
    assert.deepEqual(loadSave(storage), actOne);
    const actTwo = { ...actOne, room: 5, route, timestamps: true };
    assert.equal(writeSave(storage, actTwo), true);
    assert.deepEqual(loadSave(storage), actTwo);
  }
});
