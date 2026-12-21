import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import * as game from '../src/game.ts';

function memory(room: number, x: number) {
  const s = game.create();
  game.enter(s, room);
  s.x = x;
  return s;
}

test('dash is opt-in, locks direction, and cannot be started again until cooldown expires', () => {
  const s = memory(0, 200);
  s.facing = -1;
  assert.equal(game.requestDash(s), true);
  assert.ok(s.dashTicks > 0);
  assert.equal(game.requestDash(s), false);
  game.tick(s, { ...game.neutral, right: true });
  assert.ok(s.x < 197);
  assert.equal(s.facing, -1);
  assert.ok(s.dashTicks > 0);
  for (let n = 0; n < 12 && s.dashTicks > 0; n++) game.tick(s, game.neutral);
  assert.equal(s.dashTicks, 0);
  assert.ok(s.dashCooldown > 0);
  assert.equal(game.requestDash(s), false);
  for (let n = 0; n < 60 && s.dashCooldown > 0; n++) game.tick(s, game.neutral);
  assert.equal(s.dashCooldown, 0);
  assert.equal(game.requestDash(s), true);
});

test('dash is unavailable outside memories and stops at either world edge', () => {
  const s = game.create();
  for (const phase of ['interview', 'rewind', 'review', 'done'] as const) {
    s.phase = phase;
    assert.equal(game.requestDash(s), false);
    assert.equal(s.dashTicks, 0);
    assert.equal(s.dashCooldown, 0);
  }
  for (const [start, facing, edge] of [[11, -1, 9], [373, 1, 375]] as const) {
    const m = memory(3, start);
    m.facing = facing;
    assert.equal(game.requestDash(m), true);
    game.tick(m, game.neutral);
    assert.equal(m.x, edge);
    assert.equal(m.dashTicks, 0);
    assert.equal(m.phase, 'memory');
  }
});

test('dash cannot tunnel through the maintenance sensor when both end poses are clear', () => {
  const s = memory(1, 248);
  s.y = 175.8; s.vy = -4; s.grounded = false; s.facing = -1;
  s.trial.receipt = true;
  assert.equal(game.requestDash(s), true);
  game.tick(s, game.neutral);
  assert.equal(s.phase, 'rewind');
  assert.deepEqual(s.ledger.slips, ['service']);
  assert.equal(s.trial.receipt, false);
  assert.equal(s.dashTicks, 0);
  assert.equal(s.dashCooldown, 0);
});

test('dash sweeps against the moving pump while Chrono still uses its original clock', () => {
  const s = memory(2, 208);
  s.y = 170; s.vy = 6.3; s.grounded = false;
  assert.equal(game.requestDash(s), true);
  game.tick(s, { ...game.neutral, chrono: true });
  assert.equal(s.phase, 'rewind');
  assert.deepEqual(s.ledger.slips, ['archive']);
  assert.equal(s.simTime, 0.42);
  assert.equal(s.chronoEnergy, 154);
});

test('dashing past a doorway or an archive reader does not interact; transition clears the burst', () => {
  const s = memory(0, 353);
  assert.equal(game.requestDash(s), true);
  game.tick(s, game.neutral);
  assert.ok(s.x >= 354);
  assert.equal(s.room, 0);
  assert.equal(s.revision, 0);
  game.interact(s);
  assert.equal(s.room, 1);
  assert.equal(s.dashTicks, 0);
  assert.equal(s.dashCooldown, 0);
  const archive = memory(5, 159);
  assert.equal(game.requestDash(archive), true);
  game.tick(archive, game.neutral);
  assert.equal(archive.trialTimestamps, false);
  assert.equal(archive.phase, 'memory');
  game.interact(archive);
  assert.equal(archive.trialTimestamps, true);
  archive.x = 354;
  game.interact(archive);
  assert.equal(archive.phase, 'review');
  assert.equal(archive.dashTicks, 0);
  assert.equal(archive.dashCooldown, 0);
});

test('2,520 seeded frames without Q exactly match the pre-dash simulation', () => {
  // Hash recorded on the unmodified game.ts. This omits only visual dash fields
  // and samples physics, hazards, cues, rewinds and Chrono across every room.
  const hash = createHash('sha256');
  let seed = 0xd45c7901;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000);
  for (let room = 0; room < 6; room++) {
    const s = memory(room, [28, 125, 186, 352, 310, 168][room]);
    let axis = 1;
    for (let n = 0; n < 420; n++) {
      if (rand() < .08) axis = [-1, 0, 1][Math.floor(rand() * 3)];
      game.tick(s, { left: axis < 0, right: axis > 0, jump: rand() < .06, chrono: rand() < .41 });
      hash.update(JSON.stringify([s.room, s.phase, s.x, s.y, s.vy, s.grounded, s.facing,
        s.flash, s.simTime, s.chronoEnergy, s.chronoActive, s.quietFrames, s.coyote,
        s.buffer, s.jumpHeld, s.ledger.slips, s.notice, s.cue, s.revision]) + '\n');
    }
  }
  assert.equal(hash.digest('hex'), '57082ca589a21034520a7484bc8a5b661c3260979812a4552f32b9592e2f5426');
});
