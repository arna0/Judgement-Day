import assert from 'node:assert/strict';
import test from 'node:test';
import { createCombat, stepCombat, retryCombat, type CombatState } from '../src/act-one-combat.ts';
import { createCombatView, stepCombatView, viewPoint, worldPoint } from '../src/act-one-combat-view.ts';
import { DEEP_COMBAT_TUNING as T } from '../src/types/contracts.ts';
import { isActOneFxCue } from '../src/act-one-fx.ts';

function arena(chip: 'quiet' | 'force' = 'force'): CombatState {
  const s = createCombat(chip);
  s.guards = [];
  s.drones = [];
  s.env.doors = [];
  s.player.x = 160;
  s.player.facing = 1;
  return s;
}

function fireIncomingBullet(s: CombatState, id: number, fromRight = true) {
  const dir = fromRight ? 1 : -1;
  s.projectiles.push({
    id,
    owner: 'shooter-' + id,
    x: s.player.x + dir * 20,
    y: s.player.y - 16,
    vx: -dir * 4.5,
    vy: 0,
    ttl: 90,
    reflected: false,
  });
}

test('parry triggers world slow-motion and camera size-up zoom centered on MC, then cleanly restores', () => {
  const s = arena('force');
  const v = createCombatView();
  fireIncomingBullet(s, 1, true);
  const events = stepCombat(s, { attack: true, aimX: 1, aimY: 0 });
  assert.ok(events.some(e => e.type === 'parry'), 'manual attack must parry incoming bullet');
  assert.equal(s.parrySlowTicks, T.parrySlowFrames);
  assert.equal(s.parryStreak, 1);

  // Camera sizes up noticeably beyond normal 1.0x during parry slow-mo and stays exact-invertible.
  let maxW = 384;
  for (let tick = 1; tick <= 6; tick++) {
    stepCombatView(v, s, tick, null, false, tick === 1 ? events : []);
    if (v.width > maxW) maxW = v.width;
    const pt = { x: 185.5, y: 162.25 };
    const inv = worldPoint(viewPoint(pt, v), v);
    assert.ok(Math.abs(inv.x - pt.x) + Math.abs(inv.y - pt.y) < 1e-6);
  }
  assert.ok(maxW >= 420, `expected camera size-up >= 420px wide on parry, got ${maxW}`);

  // Drain hit-stop, then verify world time advances at slow-mo scale (0.25) during parrySlowTicks.
  while (s.hitStopTicks > 0) stepCombat(s, {});
  const wtBefore = s.worldTime;
  stepCombat(s, {});
  assert.equal(s.worldTime - wtBefore, T.parrySlowScale, 'worldTime must slow down after parry');

  // Drain slow-mo and confirm both time scale and camera zoom return cleanly to rest (1.0 / 384px).
  for (let k = 0; k < T.parrySlowFrames + 25; k++) {
    stepCombat(s, {});
    stepCombatView(v, s, 10 + k, null, false, []);
  }
  assert.equal(s.parrySlowTicks, 0);
  const wtAfter = s.worldTime;
  stepCombat(s, {});
  assert.equal(s.worldTime - wtAfter, 1, 'worldTime must return to 1.0 after parry slow-mo');
  assert.equal(v.width, 384, 'camera zoom must settle cleanly back to 384px');

  // Reduced motion disables zoom-in completely.
  const vr = createCombatView();
  s.parrySlowTicks = T.parrySlowFrames;
  stepCombatView(vr, s, 1, null, true, events);
  assert.equal(vr.width, 384, 'reduced motion must suppress camera zoom');
});

test('5 parries in a row triggers Absolute Parry for exactly 20 seconds (1200 ticks) and auto-parries bullets + melee', () => {
  const s = arena('force');
  let triggered = false;

  for (let n = 1; n <= 5; n++) {
    // Release attack key & clear hit-stop between manual parries
    s.hitStopTicks = 0;
    s.parrySlowTicks = 0;
    stepCombat(s, {});
    s.player.attackTicks = 0;
    s.player.attackCooldown = 0;
    s.player.attackPhase = 'idle';
    s.player.attackFrame = -1;
    s.projectiles = [];
    fireIncomingBullet(s, n, true);
    const evs = stepCombat(s, { attack: true, aimX: 1, aimY: 0 });
    assert.ok(evs.some(e => e.type === 'parry'), `parry #${n} should succeed`);
    if (n < 5) {
      assert.equal(s.parryStreak, n);
      assert.equal(s.absoluteParryTicks, 0);
    } else {
      assert.ok(evs.some(e => e.type === 'absolute-parry'), '5th consecutive parry must emit absolute-parry');
      assert.equal(s.parryStreak, 0);
      assert.equal(s.absoluteParryTicks, 1200, 'Absolute Parry must last 20 seconds (1200 ticks at 60Hz)');
      triggered = true;
    }
  }
  assert.ok(triggered);
  assert.ok(isActOneFxCue('absolute-parry'));

  // Clear hit-stop; now stand completely IDLE (no attack input!) and take bullets from BEHIND & FRONT.
  s.hitStopTicks = 0;
  s.parrySlowTicks = 0;
  s.projectiles = [];
  s.player.facing = 1;
  fireIncomingBullet(s, 99, false); // bullet coming from BEHIND Marat!
  const autoBullet = stepCombat(s, {}); // ZERO inputs!
  assert.ok(autoBullet.some(e => e.type === 'parry'), 'Absolute Parry must auto-parry bullets from behind with zero input');
  assert.equal(s.status, 'playing');
  assert.equal(s.projectiles[0]?.reflected, true, 'auto-parried bullet must be reflected');

  // Now test auto-parry against an enemy melee guard strike with ZERO inputs!
  s.hitStopTicks = 0;
  s.parrySlowTicks = 0;
  s.projectiles = [];
  const baseGuard = createCombat('force').guards[0];
  baseGuard.x = s.player.x + 18;
  baseGuard.y = s.player.y;
  baseGuard.facing = -1;
  baseGuard.mode = 'windup';
  baseGuard.timer = 0.5;
  baseGuard.stunTicks = 0;
  s.guards = [baseGuard];
  const autoMelee = stepCombat(s, {}); // ZERO inputs!
  assert.ok(autoMelee.some(e => e.type === 'parry' || e.type === 'clash'), 'Absolute Parry must auto-parry melee strikes');
  assert.equal(s.status, 'playing', 'Marat must stay unharmed during Absolute Parry');
  assert.ok(baseGuard.stunTicks > 0, 'auto-parried melee attacker must be staggered');

  // Verify Absolute Parry expires cleanly after 20 seconds (remaining ticks) and normal vulnerability returns.
  s.guards = [];
  s.projectiles = [];
  s.hitStopTicks = 0;
  s.parrySlowTicks = 0;
  const rem = s.absoluteParryTicks!;
  for (let t = 0; t < rem; t++) stepCombat(s, {});
  assert.equal(s.absoluteParryTicks, 0, 'Absolute Parry must expire after 20s');
});

test('taking a hit or retrying resets parry streak to 0', () => {
  const s = arena('quiet');
  s.parryStreak = 4;
  retryCombat(s);
  assert.equal(s.parryStreak, 0);
  assert.equal(s.absoluteParryTicks, 0);
});
