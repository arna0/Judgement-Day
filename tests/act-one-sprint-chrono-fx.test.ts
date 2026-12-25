import assert from 'node:assert/strict';
import test from 'node:test';
import { createCombat, stepCombat } from '../src/act-one-combat.ts';
import { createActOneAftermath, stepActOneAftermath } from '../src/act-one-aftermath.ts';

function cleanArena() {
  const s = createCombat('force');
  s.guards = [];
  s.drones = [];
  s.env.doors = [];
  s.player.x = 60;
  return s;
}

test('holding Shift (sprint) makes MC run noticeably faster and emits sprint step particles', () => {
  const walk = cleanArena();
  const sprint = cleanArena();
  let sprintStepSeen = false;
  for (let i = 0; i < 30; i++) {
    stepCombat(walk, { right: true });
    const evs = stepCombat(sprint, { right: true, sprint: true });
    if (evs.some(e => e.type === 'step' && e.id === 'sprint')) sprintStepSeen = true;
  }
  assert.ok(sprint.player.x - walk.player.x >= 14, `expected sprint to outpace walk, delta=${sprint.player.x - walk.player.x}`);
  assert.ok(sprintStepSeen, 'sprinting must tag step events for dust particle kicks');
});

test('Chrono slows world time to 25% while making MC quicker than normal speed', () => {
  const normal = cleanArena();
  const chrono = cleanArena();
  for (let i = 0; i < 30; i++) {
    stepCombat(normal, { right: true });
    stepCombat(chrono, { right: true, chrono: true });
  }
  assert.ok(chrono.chronoActive);
  assert.ok(Math.abs(chrono.worldTime / normal.worldTime - 0.25) < 1e-6);
  assert.ok(chrono.player.x > normal.player.x + 8, `Chrono MC should move quicker: chrono=${chrono.player.x} vs normal=${normal.player.x}`);
});

test('expanded particle system spawns richer sparks for combat, sprint, and Absolute Parry while obeying reduced motion', () => {
  const fx = createActOneAftermath();
  stepActOneAftermath(fx, {
    room: 0,
    floor: 184,
    clockMs: 16,
    chip: 'force',
    events: [
      { type: 'step', id: 'sprint', x: 100, y: 184, dx: 1 },
      { type: 'jump', x: 110, y: 184, dx: 1 },
      { type: 'parry', x: 120, y: 164, dx: 1, dy: 0 },
      { type: 'absolute-parry', x: 120, y: 164, dx: 1, dy: 0 },
    ],
  });
  assert.ok(fx.sparks.length >= 60, `expected rich multi-layer spark burst, got ${fx.sparks.length}`);

  const reduced = createActOneAftermath();
  stepActOneAftermath(reduced, {
    room: 0,
    floor: 184,
    clockMs: 16,
    chip: 'force',
    reducedMotion: true,
    events: [
      { type: 'step', id: 'sprint', x: 100, y: 184, dx: 1 },
      { type: 'parry', x: 120, y: 164, dx: 1, dy: 0 },
      { type: 'absolute-parry', x: 120, y: 164, dx: 1, dy: 0 },
    ],
  });
  assert.equal(reduced.sparks.length, 0, 'reducedMotion must suppress spark bursts cleanly');
});
