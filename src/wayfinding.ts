import { autoWindowOpen, atPumpStop, PUMP_STOP_X } from './game.ts';

type Canvas = CanvasRenderingContext2D;
type Scene = {
  room: number;
  x: number;
  y: number;
  phase: string;
  simTime: number;
  trial: { receipt: boolean; witness: boolean };
  drone: boolean;
  quietFrames?:number;
  pumpStopped?:boolean;
  trialRoute?: string | null;
  route?: string | null;
  trialTimestamps?: boolean;
  chronoActive?: boolean;
};
type Icon = 'talk' | 'exit' | 'bot' | 'slip' | 'up' | 'down' | 'book' | 'meter' | 'reader' | 'lock' | 'notch';
type Marker = {
  x: number;
  y: number;
  icon: Icon;
  near: boolean;
  done?: boolean;
  locked?: boolean;
};

const W = 384;
const shade = '#111a24';
const metal = '#7c8e88';
const glyphs: Record<Icon, readonly string[]> = {
  talk: ['.#####.', '#.....#', '#.#.#.#', '#.....#', '.#####.', '..#....', '.#.....'],
  exit: ['####...', '#..#...', '#....#.', '#.#####', '#....#.', '#..#...', '####...'],
  bot: ['...#...', '.#####.', '#.#.#.#', '#.....#', '#.###.#', '.#####.', '..#.#..'],
  slip: ['.####..', '.#..##.', '.#...#.', '.#.#.#.', '.#...#.', '.#.#.#.', '.#####.'],
  up: ['...#...', '..###..', '.#.#.#.', '...#...', '...#...', '...#...', '.#####.'],
  down: ['.#####.', '...#...', '...#...', '...#...', '.#.#.#.', '..###..', '...#...'],
  book: ['###.###', '#..#..#', '#..#..#', '#.##.##', '#..#..#', '###.###', '...#...'],
  meter: ['.#####.', '#.....#', '#.#...#', '##.#.##', '#...#.#', '#.....#', '.#####.'],
  reader: ['#.....#', '#######', '...#...', '..###..', '.#...#.', '.#.#.#.', '.#####.'],
  lock: ['..###..', '.#...#.', '.#...#.', '#######', '#..#..#', '#.....#', '#######'],
  notch: ['.......', '......#', '.....#.', '#...#..', '.#.#...', '..#....', '.......'],
};
const keyboardE = ['####', '#...', '###.', '#...', '####'];

function box(c: Canvas, color: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function ink(c: Canvas, icon: readonly string[], x: number, y: number, color: string, scale = 1): void {
  for (let r = 0; r < icon.length; r++) {
    const row = icon[r];
    for (let p = 0; p < row.length;) {
      const begin = p++;
      if (row[begin] !== '#') continue;
      while (row[p] === '#') p++;
      box(c, color, x + begin * scale, y + r * scale, (p - begin) * scale, scale);
    }
  }
}

function deck(c: Canvas, x: number, y: number, w: number, color: string, elevated = false): void {
  const cut = elevated ? '#252b39' : shade;
  const middle = elevated ? '#526576' : '#3f5159';
  // Exposed lip, front face and lower caulk line; never a beam behind open space.
  box(c, color, x, y, w, 2);
  box(c, middle, x, y + 2, w, 4);
  box(c, cut, x, y + 6, w, 5);
  box(c, middle, x, y + 8, w, 1);
  for (let p = x + 6; p + 19 <= x + w; p += 26) {
    box(c, color, p + 1, y + 3, 2, 1);
    box(c, cut, p + 7, y + 2, 1, 5);
    box(c, middle, p + 12, y + 9, 7, 1);
  }
}

function brokenSpan(c: Canvas, color: string): void {
  deck(c, 0, 186, 154, color);
  deck(c, 204, 186, 180, color);
  // The disconnected steel faces are inside the platforms, not across the gap.
  box(c, '#222d32', 150, 188, 4, 20);
  box(c, '#222d32', 204, 188, 4, 20);
  box(c, '#ad895e', 152, 190, 2, 12);
  box(c, '#ad895e', 204, 190, 2, 12);
  for (const x of [137, 206]) {
    for (let i = 0; i < 3; i++) {
      box(c, '#20292e', x + i * 5, 186, 3, 2);
      box(c, '#ad895e', x + i * 5 + 3, 186, 2, 2);
    }
  }
}

function marker(c: Canvas, m: Marker, hot: boolean, key=true): void {
  const x = m.x - 7;
  const y = m.y;
  const border = hot ? '#e5b572' : m.locked ? '#846e6f' : metal;
  const fill = hot ? '#543d32' : shade;
  const preview = m.locked ? '#b6a1a1' : '#ced7ca';
  box(c, '#10151e', x + 1, y + 2, 15, 15);
  box(c, border, x, y, 15, 15);
  box(c, fill, x + 1, y + 1, 13, 13);
  ink(c, glyphs[m.locked ? 'lock' : m.icon], x + 4, y + 4, hot ? '#ffe6ae' : preview);
  box(c, border, m.x, y + 15, 1, 3);
  if (m.done) {
    box(c, '#122322', x + 10, y + 8, 10, 9);
    ink(c, glyphs.notch, x + 12, y + 9, '#b5d6b3');
  }
  if (!hot||!key) return;
  const keyX = m.x > 347 ? x - 14 : x + 17;
  box(c, shade, keyX - 1, y, 13, 15);
  box(c, '#ffe2a5', keyX, y + 1, 11, 13);
  ink(c, keyboardE, keyX + 2, y + 3, '#24242a', 2);
}

export function drawWayfinding(c: Canvas, s: Scene, key=true): void {
  if ((s.phase !== 'memory' && s.phase !== 'rewind') || s.room < 0 || s.room > 5) return;
  const lip = s.room === 3 ? '#829bb5' : s.room === 4 ? '#85959f' : '#91a59d';
  c.save();
  if (s.room === 1) brokenSpan(c, lip);
  else deck(c, 0, 186, W, lip);
  if (s.room === 4) deck(c, 108, 124, 213, '#a0bfba', true);

  const near = (x: number, range: number) => Math.abs(s.x - x) <= range;
  const low = s.y >= 172;
  const upper = s.y === 124;
  const lower = s.y === 186;
  const route = s.trialRoute ?? s.route;
  const targets: Marker[] = [];
  if (s.room === 0) targets.push({ x: 109, y: 94, icon: 'talk', near: near(109, 25), done: s.trial.witness });
  if (s.room === 1) {
    if (s.drone) targets.push({ x: 236, y: 111, icon: 'bot', near: !s.quietFrames&&near(236, 36),done: !!s.quietFrames });
    targets.push({ x: 340, y: 124, icon: 'slip', near: near(340, 22) && (!s.trial.receipt || s.x < 354), done: s.trial.receipt });
  }
  if (s.room === 2) targets.push({x:PUMP_STOP_X,y:141,icon:'meter',near:!s.pumpStopped&&atPumpStop(s.x,s.y),done:!!s.pumpStopped});
  if (s.room === 3) targets.push({ x: 105, y: 124, icon: 'talk', near: low && near(105, 24) });
  if (s.room === 4) {
    for (const x of [108, 315]) {
      const above = s.y < 151;
      targets.push({ x, y: above ? 54 : 127, icon: above ? 'down' : 'up',
        near: (above ? upper : lower) && near(x, 16) });
    }
    targets.push({ x: 228, y: 46, icon: 'book', near: upper && near(228, 21) && !route, done: route === 'paper' });
    const available = s.chronoActive === true || autoWindowOpen(s.simTime);
    targets.push({ x: 235, y: 126, icon: 'meter', near: lower && near(235, 21) && !route,
      locked: !route && !available, done: route === 'auto' });
  }
  if (s.room === 5) targets.push({ x: 182, y: 116, icon: 'reader', near: low && near(182, 21),
    done: s.trialTimestamps });
  targets.push({ x: 365, y: 92, icon: 'exit', near: s.x >= (s.room === 1 ? 356 : 354) && (s.room < 3 || low),
    locked: (s.room === 1 && !s.trial.receipt) || (s.room === 4 && !route) ||
      (s.room === 5 && !s.trialTimestamps) });

  // Action priority is the same as the state machine when ranges touch.
  const active = s.phase === 'memory' ? targets.find(m => m.near && !m.locked) : undefined;
  for (const m of targets) if (m !== active) marker(c, m, false);
  if (active) marker(c, active, true, key);
  c.restore();
}
