import assert from 'node:assert/strict';
import test from 'node:test';
import * as hero from '../src/hero-fsm.ts';

function sample(tick: number, changes: Partial<hero.HeroSample> = {}): hero.HeroSample {
  return { tick, room: 1, x: 30, y: 186, vy: 0, facing: 1, grounded: true,
    moving: false, dash: false, attackSerial: 0, reduce: false, ...changes };
}
const moving = { moving: true };

test('ground motion starts with walk; skipped render calls preserve tick age and run cadence', () => {
  const fx = hero.createHeroFxState();
  assert.equal(hero.stepHeroFx(fx, sample(0)).pose, 'idle');
  const walk = hero.stepHeroFx(fx, sample(1, moving));
  assert.equal(walk.pose, 'walk');
  assert.equal(walk.age, 0);
  assert.strictEqual(hero.stepHeroFx(fx, sample(1, moving)), walk);
  assert.equal(hero.stepHeroFx(fx, sample(3, moving)).frame, 1);
  const run = hero.stepHeroFx(fx, sample(23, moving));
  assert.equal(run.pose, 'run');
  assert.equal(run.age, 10);
  assert.equal(run.frame, 2);
  assert.equal(hero.stepHeroFx(fx, sample(52, moving)).frame, 7);
  assert.equal(hero.stepHeroFx(fx, sample(53, moving)).frame, 0);
});

test('ground reversal brakes in the former direction, then facing remains stable at a stop', () => {
  const fx = hero.createHeroFxState();
  hero.stepHeroFx(fx, sample(0));
  hero.stepHeroFx(fx, sample(1, moving));
  hero.stepHeroFx(fx, sample(18, moving));
  const reverse = { ...moving, facing: -1 };
  const brake = hero.stepHeroFx(fx, sample(19, reverse));
  assert.equal(brake.pose, 'brake');
  assert.equal(brake.facing, 1);
  assert.equal(brake.turnSerial, 1);
  assert.strictEqual(hero.stepHeroFx(fx, sample(19, reverse)), brake);
  assert.equal(hero.stepHeroFx(fx, sample(20, reverse)).turnSerial, 1);
  const turn = hero.stepHeroFx(fx, sample(21, reverse));
  assert.equal(turn.pose, 'walk');
  assert.equal(turn.facing, -1);
  assert.equal(hero.stepHeroFx(fx, sample(22)).pose, 'brake');
  const stopped = hero.stepHeroFx(fx, sample(25));
  assert.equal(stopped.pose, 'idle');
  assert.equal(stopped.facing, -1);
  assert.equal(stopped.turnSerial, 1);
});

test('upward takeoff reads as two visual anticipation ticks, then rise, apex, fall and bounded landing', () => {
  const fx = hero.createHeroFxState();
  hero.stepHeroFx(fx, sample(0));
  const airborne = { grounded: false, vy: -5.6, y: 180 };
  const immutable = Object.freeze(sample(1, airborne));
  const first = hero.stepHeroFx(fx, immutable);
  assert.equal(first.pose, 'anticipation');
  assert.deepEqual(immutable, sample(1, airborne), 'presentation cannot delay the physical jump');
  assert.equal(hero.stepHeroFx(fx, sample(2, airborne)).pose, 'anticipation');
  assert.equal(hero.stepHeroFx(fx, sample(3, airborne)).pose, 'rise');
  assert.equal(hero.stepHeroFx(fx, sample(12, { ...airborne, vy: .1 })).pose, 'apex');
  assert.equal(hero.stepHeroFx(fx, sample(15, { ...airborne, vy: 2 })).pose, 'fall');
  const land = hero.stepHeroFx(fx, sample(22));
  assert.equal(land.pose, 'land');
  assert.equal(land.landSerial, 1);
  assert.strictEqual(hero.stepHeroFx(fx, sample(22)), land);
  assert.equal(hero.stepHeroFx(fx, sample(24)).pose, 'land');
  const rest = hero.stepHeroFx(fx, sample(25));
  assert.equal(rest.pose, 'idle');
  assert.equal(rest.landSerial, 1);
});

test('stepping off a ledge falls immediately without a fake jump or apex', () => {
  const fx = hero.createHeroFxState();
  hero.stepHeroFx(fx, sample(0));
  for (const init of [{ tick: 1, vy: .26 }, { tick: 2, vy: .52 }]) {
    assert.equal(hero.stepHeroFx(fx, sample(init.tick, { grounded: false, vy: init.vy })).pose, 'fall');
  }
});

test('dash wins over ordinary motion without leaving a sticky dash pose', () => {
  const fx = hero.createHeroFxState();
  hero.stepHeroFx(fx, sample(0));
  assert.equal(hero.stepHeroFx(fx, sample(1, { dash: true })).pose, 'dash');
  assert.equal(hero.stepHeroFx(fx, sample(5, { dash: true })).pose, 'dash');
  assert.equal(hero.stepHeroFx(fx, sample(6)).pose, 'brake');
  assert.equal(hero.stepHeroFx(fx, sample(9)).pose, 'idle');
});

test('one new serial triggers 2+3+3 attack ticks, with exactly three visual-hold ticks', () => {
  const fx = hero.createHeroFxState();
  hero.stepHeroFx(fx, sample(10));
  const event = { attackSerial: 1 };
  const started = hero.stepHeroFx(fx, sample(10, event));
  assert.equal(started.pose, 'windup', 'an event between physics ticks is observed immediately');
  assert.strictEqual(hero.stepHeroFx(fx, sample(10, event)), started);
  const timeline = Array.from({ length: 9 }, (_, i) => {
    const r = hero.stepHeroFx(fx, sample(10 + i, event));
    return [r.pose, r.age, r.holdVisual];
  });
  assert.deepEqual(timeline, [
    ['windup', 0, false], ['windup', 1, false],
    ['strike', 0, true], ['strike', 1, true], ['strike', 2, true],
    ['recover', 0, false], ['recover', 1, false], ['recover', 2, false], ['idle', 0, false],
  ]);
  assert.equal(hero.stepHeroFx(fx, sample(600, event)).pose, 'idle', 'holding the same serial cannot replay the event');
});

test('attack milestones use ticks, not number of calls, and capture direction for the event', () => {
  const fx = hero.createHeroFxState();
  hero.stepHeroFx(fx, sample(1));
  hero.stepHeroFx(fx, sample(2, { attackSerial: 1, facing: -1 }));
  const skipped = hero.stepHeroFx(fx, sample(6, { attackSerial: 1, moving: true, facing: 1 }));
  assert.deepEqual([skipped.pose, skipped.age, skipped.facing], ['strike', 2, -1]);
  assert.equal(hero.stepHeroFx(fx, sample(100, { ...moving, attackSerial: 1 })).pose, 'run');
});

test('a different attack facing alone cannot start a stationary locomotion brake or turn', () => {
  const fx = hero.createHeroFxState();
  hero.stepHeroFx(fx, sample(0));
  const swing = hero.stepHeroFx(fx, sample(1, { facing: -1, attackSerial: 1 }));
  assert.deepEqual([swing.pose, swing.facing, swing.turnSerial], ['windup', -1, 0]);
  const rested = hero.stepHeroFx(fx, sample(100, { attackSerial: 1 }));
  assert.deepEqual([rested.pose, rested.facing, rested.turnSerial], ['idle', 1, 0]);
});

test('room changes, a backward tick, and a recreated attempt clear ephemeral effects', () => {
  const fx = hero.createHeroFxState();
  hero.stepHeroFx(fx, sample(20, { attackSerial: 3 }));
  assert.equal(hero.stepHeroFx(fx, sample(21, { attackSerial: 4 })).pose, 'windup');
  const room = hero.stepHeroFx(fx, sample(21, { attackSerial: 4, room: 2 }));
  assert.deepEqual([room.pose, room.age, room.attackSerial, room.holdVisual, room.landSerial, room.turnSerial], ['idle', 0, 4, false, 0, 0]);
  hero.stepHeroFx(fx, sample(22, { attackSerial: 5, room: 2 }));
  assert.equal(hero.stepHeroFx(fx, sample(0, { attackSerial: 5, room: 2 })).pose, 'idle');
  assert.equal(hero.stepHeroFx(hero.createHeroFxState(), sample(1, { attackSerial: 5 })).pose, 'idle');
});

test('reduced motion makes atlas frames still and suppresses hit hold without altering the pose clock', () => {
  const fx = hero.createHeroFxState();
  hero.stepHeroFx(fx, sample(0));
  hero.stepHeroFx(fx, sample(1, { attackSerial: 1 }));
  const reduced = hero.stepHeroFx(fx, sample(4, { attackSerial: 1, reduce: true }));
  const full = hero.stepHeroFx(fx, sample(4, { attackSerial: 1 }));
  assert.deepEqual([reduced.pose, reduced.age, reduced.frame, reduced.holdVisual], ['strike', 1, 0, false]);
  assert.deepEqual([full.pose, full.age, full.holdVisual], ['strike', 1, true]);
  hero.stepHeroFx(fx, sample(10, moving));
  const run = hero.stepHeroFx(fx, sample(55, { ...moving, reduce: true }));
  assert.equal(run.pose, 'run');
  assert.equal(run.frame, 0);
  assert.equal(run.holdVisual, false);
});
