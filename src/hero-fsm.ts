export type HeroPose = 'idle' | 'walk' | 'run' | 'brake' | 'anticipation' | 'rise' | 'apex' | 'fall' |
  'land' | 'dash' | 'windup' | 'strike' | 'recover';

type Facing = -1 | 1;

export type HeroSample = Readonly<{
  tick: number;
  room: number;
  x: number;
  y: number;
  vy: number;
  facing: number;
  grounded: boolean;
  moving: boolean;
  dash: boolean;
  attackSerial: number;
  reduce: boolean;
}>;

export type HeroFrame = Readonly<{
  pose: HeroPose;
  frame: number;
  age: number;
  facing: Facing;
  attackSerial: number;
  holdVisual: boolean;
  landSerial: number;
  turnSerial: number;
}>;

type Brake = { at: number; until: number; direction: Facing; onTurn: boolean };

export type HeroFxState = {
  previous: HeroSample | null;
  direction: Facing;
  movingAt: number | null;
  brake: Brake | null;
  takeoffAt: number | null;
  rose: boolean;
  landedAt: number | null;
  attackAt: number | null;
  attackFacing: Facing;
  attackSerial: number;
  landSerial: number;
  turnSerial: number;
  posedAt: number;
  result: HeroFrame | null;
};

const WALK_TICKS = 12;
const LAND_TICKS = 3;
const STOP_TICKS = 3;
const TURN_TICKS = 2;
const APEX_SPEED = .65;
const WINDUP_TICKS = 2;
const STRIKE_TICKS = 3;
const RECOVER_TICKS = 3;

export function createHeroFxState(): HeroFxState {
  return {
    previous: null, direction: 1, movingAt: null, brake: null,
    takeoffAt: null, rose: false, landedAt: null,
    attackAt: null, attackFacing: 1, attackSerial: 0,
    landSerial: 0, turnSerial: 0, posedAt: 0, result: null,
  };
}

function facingOf(sample: HeroSample, fallback: Facing): Facing {
  return sample.facing < 0 ? -1 : sample.facing > 0 ? 1 : fallback;
}

function resetAt(fx: HeroFxState, sample: HeroSample, serial: number): void {
  Object.assign(fx, createHeroFxState());
  fx.direction = facingOf(sample, 1);
  fx.rose = !sample.grounded && sample.vy < -APEX_SPEED;
  fx.movingAt = sample.moving ? sample.tick : null;
  fx.attackFacing = fx.direction;
  // A checkpoint/rewind inherits the caller's counter but never replays an old effect.
  fx.attackSerial = serial;
  fx.previous = { ...sample };
  fx.posedAt = sample.tick;
}

function observeTick(fx: HeroFxState, previous: HeroSample, sample: HeroSample): void {
  const { tick, grounded, moving, dash, vy } = sample;
  const requested = facingOf(sample, fx.direction);
  const priorDirection = fx.direction;
  const turned = requested !== priorDirection;
  if (moving || dash || !grounded) {
    fx.direction = requested;
    if (turned && grounded) ++fx.turnSerial;
  }
  if (fx.brake && (tick >= fx.brake.until || !grounded || dash)) fx.brake = null;
  if (moving && !previous.moving) {
    fx.movingAt = tick;
    if (!fx.brake?.onTurn) fx.brake = null;
  }
  if (grounded && previous.grounded && !dash) {
    if ((previous.moving || previous.dash) && !moving) {
      fx.movingAt = null;
      fx.brake = { at: tick, until: tick + STOP_TICKS, direction: priorDirection, onTurn: false };
    } else if (moving && previous.moving && !previous.dash && turned && !fx.brake) {
      const until = tick + TURN_TICKS;
      fx.brake = { at: tick, until, direction: priorDirection, onTurn: true };
      fx.movingAt = until;
    }
  }
  if (grounded) {
    fx.takeoffAt = null;
    fx.rose = false;
    if (!previous.grounded) {
      fx.brake = null;
      fx.landedAt = tick;
      fx.movingAt = moving ? tick + LAND_TICKS : null;
      ++fx.landSerial;
    }
  } else {
    fx.landedAt = null;
    if (previous.grounded) fx.takeoffAt = vy < -APEX_SPEED ? tick : null;
    if (vy < -APEX_SPEED) fx.rose = true;
  }
  fx.previous = { ...sample };
}

type Decision = { pose: HeroPose; facing: Facing; since?: number };

function decision(fx: HeroFxState, sample: HeroSample): Decision {
  const { tick, grounded, vy, moving, dash } = sample;
  const direction = fx.direction;
  if (fx.attackAt !== null) {
    const start = fx.attackAt;
    const age = tick - start;
    if (age < WINDUP_TICKS) return { pose: 'windup', facing: fx.attackFacing, since: start };
    if (age < WINDUP_TICKS + STRIKE_TICKS) {
      return { pose: 'strike', facing: fx.attackFacing, since: start + WINDUP_TICKS };
    }
    if (age < WINDUP_TICKS + STRIKE_TICKS + RECOVER_TICKS) {
      return { pose: 'recover', facing: fx.attackFacing, since: start + WINDUP_TICKS + STRIKE_TICKS };
    }
    fx.attackAt = null;
  }
  if (dash) return { pose: 'dash', facing: facingOf(sample, direction) };
  if (!grounded) {
    if (fx.takeoffAt !== null && tick - fx.takeoffAt < 2) {
      return { pose: 'anticipation', facing: direction, since: fx.takeoffAt };
    }
    if (vy < -APEX_SPEED) return { pose: 'rise', facing: direction };
    if (fx.rose && Math.abs(vy) <= APEX_SPEED) return { pose: 'apex', facing: direction };
    return { pose: 'fall', facing: direction };
  }
  if (fx.landedAt !== null && tick - fx.landedAt < LAND_TICKS) {
    return { pose: 'land', facing: direction, since: fx.landedAt };
  }
  if (fx.brake && tick < fx.brake.until) {
    return { pose: 'brake', facing: fx.brake.direction, since: fx.brake.at };
  }
  if (moving) {
    const since = Math.min(tick, fx.movingAt ?? tick);
    if (tick >= since + WALK_TICKS) return { pose: 'run', facing: direction, since: since + WALK_TICKS };
    return { pose: 'walk', facing: direction, since };
  }
  return { pose: 'idle', facing: direction };
}

function cel(pose: HeroPose, age: number): number {
  switch (pose) {
    case 'walk': return Math.floor(age / 2) % 6;
    case 'run': return Math.floor(age / 5) % 8;
    case 'strike': return 1; // The contact cel holds for three presentation ticks only.
    case 'anticipation': case 'windup': return Math.min(1, age);
    case 'brake': case 'land': case 'dash': case 'rise': case 'fall': case 'recover':
      return Math.min(1, Math.floor(age / 2));
    default: return 0;
  }
}

export function stepHeroFx(fx: HeroFxState, input: HeroSample): HeroFrame {
  const tick = Number.isFinite(input.tick) ? Math.max(0, Math.floor(input.tick)) : fx.previous?.tick ?? 0;
  const sample = tick === input.tick ? input : { ...input, tick };
  const serial = Number.isSafeInteger(sample.attackSerial) && sample.attackSerial >= 0
    ? sample.attackSerial : fx.attackSerial;
  const previous = fx.previous;
  if (!previous || sample.room !== previous.room || tick < previous.tick) {
    resetAt(fx, sample, serial);
  } else {
    if (tick > previous.tick) observeTick(fx, previous, sample);
    // An E interaction may arrive between ticks. Accept its new serial without advancing the clock twice.
    if (serial > fx.attackSerial) {
      fx.attackAt = tick;
      fx.attackFacing = facingOf(sample, fx.direction);
    } else if (serial < fx.attackSerial) {
      fx.attackAt = null;
    }
    fx.attackSerial = serial;
  }

  const selected = decision(fx, sample);
  const last = fx.result;
  if (selected.since !== undefined) fx.posedAt = selected.since;
  else if (!last || last.pose !== selected.pose) fx.posedAt = tick;
  const age = tick - fx.posedAt;
  const frame = sample.reduce ? 0 : cel(selected.pose, age);
  const holdVisual = selected.pose === 'strike' && !sample.reduce;
  const { pose, facing } = selected;
  const { attackSerial, landSerial, turnSerial } = fx;
  if (last && last.pose === pose && last.frame === frame && last.age === age && last.facing === facing &&
      last.attackSerial === attackSerial && last.holdVisual === holdVisual &&
      last.landSerial === landSerial && last.turnSerial === turnSerial) return last;
  return (fx.result = { pose, frame, age, facing, attackSerial, holdVisual, landSerial, turnSerial });
}
