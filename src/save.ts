export type Persisted = {
  phase: 'interview' | 'memory' | 'review' | 'done';
  room: number;
  chip: 'quiet' | 'force';
  ledger: { witness: boolean; receipt: boolean; damage: boolean; slips: string[] };
  route?: 'paper' | 'auto';
  timestamps?: boolean;
};

const VERSION = 1;
const KEYS = ['judgement-day:save:a', 'judgement-day:save:b'] as const;

type Slot =
  | { kind: 'invalid' | 'unsupported' }
  | { kind: 'valid'; revision: number; data: Persisted };

const INVALID: Slot = { kind: 'invalid' };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isPersisted(value: unknown): value is Persisted {
  if (!isRecord(value)) return false;
  const { phase, room, chip, ledger, route, timestamps } = value;
  if (phase !== 'interview' && phase !== 'memory' && phase !== 'review' && phase !== 'done') return false;
  if (typeof room !== 'number' || !Number.isSafeInteger(room) || room < 0 || room > 5) return false;
  if (chip !== 'quiet' && chip !== 'force') return false;
  if (!isRecord(ledger)) return false;
  const { witness, receipt, damage, slips } = ledger;
  if (typeof witness !== 'boolean' || typeof receipt !== 'boolean' || typeof damage !== 'boolean') return false;
  if (!Array.isArray(slips)) return false;
  for (const slip of slips) if (typeof slip !== 'string') return false;
  if (route !== undefined && route !== 'paper' && route !== 'auto') return false;
  if (timestamps !== undefined && typeof timestamps !== 'boolean') return false;
  if (room === 5 && (phase === 'interview' || route === undefined || ((phase === 'review' || phase === 'done') && !timestamps))) return false;
  if (room === 4 && phase !== 'memory') return false;
  if (room === 3 && phase !== 'interview' && phase !== 'memory') return false;
  if (room < 5 && (route !== undefined || timestamps === true)) return false;
  return true;
}

function decode(raw: string | null): Slot {
  if (raw === null) return INVALID;
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value)) return INVALID;
    const { version, revision, data } = value;
    if (!isPositiveInteger(version) || !isPositiveInteger(revision)) return INVALID;
    if (version !== VERSION) return { kind: 'unsupported' };
    return isPersisted(data) ? { kind: 'valid', revision, data } : INVALID;
  } catch {
    return INVALID;
  }
}

function newest([first, second]: readonly [Slot, Slot]): 0 | 1 | null {
  if (second.kind === 'valid' && (first.kind !== 'valid' || second.revision > first.revision)) return 1;
  return first.kind === 'valid' ? 0 : null;
}

export function loadSave(storage: Pick<Storage, 'getItem'>): Persisted | null {
  const read = (key: (typeof KEYS)[number]): Slot => {
    try { return decode(storage.getItem(key)); } catch { return INVALID; }
  };
  const slots = [read(KEYS[0]), read(KEYS[1])] as const;
  const index = newest(slots);
  if (index === null) return null;
  const slot = slots[index];
  return slot.kind === 'valid' ? slot.data : null;
}

export function writeSave(storage: Pick<Storage, 'getItem' | 'setItem'>, data: Persisted): boolean {
  try {
    if (!isPersisted(data)) return false;
    const slots = [decode(storage.getItem(KEYS[0])), decode(storage.getItem(KEYS[1]))] as const;
    // A game using an earlier schema must not erase progress made with a newer one.
    if (slots.some(slot => slot.kind === 'unsupported')) return false;
    const index = newest(slots);
    const prior = index === null ? INVALID : slots[index];
    const revision = prior.kind === 'valid' ? prior.revision + 1 : 1;
    if (!Number.isSafeInteger(revision)) return false;
    const { phase, room, chip, route, timestamps, ledger: { witness, receipt, damage, slips } } = data;
    const snapshot: Persisted = { phase, room, chip, ledger: { witness, receipt, damage, slips: [...slips] } };
    if (route !== undefined) snapshot.route = route;
    if (timestamps !== undefined) snapshot.timestamps = timestamps;
    // Write one complete snapshot without touching the last good slot.
    storage.setItem(KEYS[index === 0 ? 1 : 0], JSON.stringify({ version: VERSION, revision, data: snapshot }));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(storage: Pick<Storage, 'removeItem'>): boolean {
  let cleared = true;
  for (const key of KEYS) {
    try { storage.removeItem(key); } catch { cleared = false; }
  }
  return cleared;
}
