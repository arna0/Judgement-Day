import {paintStreetDepth,paintStreetPools,paintLowerTransit} from './street-atmosphere.ts';
type Canvas = CanvasRenderingContext2D;
type Scene = {
  room: number;
  x: number;
  y: number;
  frame: number;
  simTime?: number;
  phase: string;
  trial?: { receipt: boolean };
  route?: string | null;
  trialRoute?: string | null;
  timestamps?: boolean;
  trialTimestamps?: boolean;
};

const W = 384, H = 216;
const black = '#070711', dusk = '#0e0f1f', horizon = '#191a2e';
const cyan = '#60e4eb', pink = '#f175bd', amber = '#f3bb80';
const outdoor = (room: number) => room === 0 || room === 1 || room === 3;
const inWorld = (s: Scene) => s.phase === 'memory' || s.phase === 'rewind';
const mod = (v: number, n: number) => ((v % n) + n) % n;
const seed = (n: number, limit: number) => ((Math.imul(n ^ 11567, 2246822519) ^ (n << 13)) >>> 7) % limit;

function box(c: Canvas, color: string, x: number, y: number, w: number, h: number): void {
  if (w <= 0 || h <= 0) return;
  c.fillStyle = color;
  c.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
}

type Plane = { step: number; roof: number; spread: number; base: number; parallax: number;
  body: string; lip: string; window: string };
const planes: readonly Plane[] = [
  {step:23, roof:80, spread:37, base:142, parallax:.065, body:'#16172c', lip:'#30334c', window:'#3a3f5a'},
  {step:41, roof:100, spread:53, base:163, parallax:.17, body:'#12172c', lip:'#303c5b', window:'#50618b'},
  {step:61, roof:126, spread:44, base:186, parallax:.32, body:'#101726', lip:'#283955', window:'#536985'},
];

function skylinePlane(c: Canvas, s: Scene, reduce: boolean, plane: Plane, depth: number): void {
  const offset = reduce ? 0 : Math.round((s.x - W / 2) * plane.parallax);
  for (let i = -3; i <= Math.ceil(W / plane.step) + 2; i++) {
    const salt = i * 91 + depth * 67 + s.room * 187;
    const w = plane.step - 3 - seed(salt + 2, depth === 0 ? 8 : 14);
    const x = i * plane.step + seed(salt + 9, 7) - offset;
    const y = plane.roof - seed(salt, plane.spread) + (s.room === 3 ? 8 : 0);
    if (x > W + 12 || x + w < -12) continue;
    box(c, plane.body, x, y, w, plane.base - y);
    box(c, plane.lip, x + 1, y, w - 2, 1);
    if (depth > 0) {
      box(c, dusk, x + w - 4, y + 3, 4, plane.base - y - 3);
      box(c, plane.lip, x + 3, y + 3, 1, plane.base - y - 3);
    }
    if (seed(salt + 11, 5) < 3) {
      const ax = x + 4 + seed(salt + 29, Math.max(1, w - 8));
      const mast = 4 + seed(salt + 15, depth > 0 ? 18 : 8);
      box(c, plane.lip, ax, y - mast, 1, mast);
      box(c, plane.lip, ax - 3, y - mast + 2, 7, 1);
      if (depth > 0) box(c, s.room === 3 ? '#806688' : '#a85480', ax, y - mast, 1, 1);
    }
    const spacing = 5 + depth * 3;
    for (let yy = y + 6; yy < plane.base - 8; yy += 9 + depth * 4) {
      for (let xx = x + 5; xx < x + w - 5; xx += spacing) {
        const lamp = seed(salt + yy * 47 + (xx - x) * 71, 13);
        if (lamp > 3) continue;
        const color = lamp === 0 && depth > 0 ? (s.room === 3 ? '#79616e' : '#846080') : plane.window;
        box(c, color, xx, yy, depth === 0 ? 1 : 2 + lamp % 2, 2 + depth % 2);
      }
    }
  }
}

/** Base pass: paint this before the built props, so even the closest skyline stays behind the level. */
export function worldSky(c: Canvas, s: Scene, reduce: boolean): void {
  if (!inWorld(s)) return;
  c.save();
  box(c, black, 0, 0, W, H);
  const kiosk=s.room===0;
  box(c, kiosk?'#0a0c18':dusk, 0, 18, W, 162);
  const cobalt = s.room === 3;
  box(c, cobalt ? '#141b32' : kiosk?'#111426':horizon, 0, 62, W, 122);
  box(c, cobalt ? '#1b2943' : kiosk?'#191d34':'#252644', 0, 96, W, 40);
  box(c, cobalt ? '#202e4a' : kiosk?'#20223a':'#2d2a47', 0, 113, W, 15);
  if (outdoor(s.room)) {
    const glide = reduce ? 0 : Math.floor((s.x - W / 2) * .03);
    for (let i = 0; i < 8; i++) {
      const x = 11 + seed(i * 121 + s.room, 288) - glide;
      box(c, cobalt ? '#1d243f' : '#221e37', x, 31 + i * 7, 32 + seed(i + 2, 75), i % 3 + 1);
    }
    for (let depth = 0; depth < planes.length; depth++) skylinePlane(c, s, reduce, planes[depth], depth);
  }
  paintStreetDepth(c, s.room, s.x, s.frame, reduce);
  c.restore();
}

// Discrete additive bands make a light bloom without blur, filters, or affecting the foreground pass.
function glow(c: Canvas, col: string, x: number, y: number, w: number, h: number, power: number): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const sw = Math.round(w * (1 - i * .17)), sh = Math.round(h * (1 - i * .19));
    c.globalAlpha = power * (.22 + i * .17);
    box(c, col, x - sw / 2, y - sh / 2, sw, sh);
  }
  c.restore();
}

type Zone = readonly [x:number, y:number, w:number, h:number];
const scenery: readonly (readonly Zone[])[] = [
  [[0,87,48,99],[51,113,138,20],[191,93,151,93]],
  [[0,112,135,73],[255,99,61,86],[154,173,50,43]],
  [[0,49,144,137],[236,56,109,130]],
  [[0,123,88,63],[149,120,193,64]],
  [[0,41,91,145],[122,43,81,62],[251,52,56,58],[333,42,51,60]],
  [[0,44,145,141],[224,44,118,141]],
];
const nightTints = ['#ab97d4','#a298d1','#7f9dbf','#7eaff9','#c782c1','#879eb7'];
function grade(c: Canvas, room: number): void {
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.globalAlpha = room === 3 ? .46 : .69;
  for (const [x, y, w, h] of scenery[room]) box(c, nightTints[room], x, y, w, h);
  if (room < 3) {
    c.globalCompositeOperation = 'color';
    c.globalAlpha = .48;
    for (const [x, y, w, h] of scenery[room]) box(c, room === 2 ? '#435c76' : '#33446e', x, y, w, h);
  }
  c.restore();
}

function beam(c: Canvas, col: string, x: number, y: number, h: number, narrow: number, wide: number): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let dy = 0; dy < h; dy += 3) {
    const progress = dy / Math.max(1, h - 1);
    const w = narrow + (wide - narrow) * progress;
    c.globalAlpha = .115 * (1 - progress * .7);
    box(c, col, x - w / 2, y + dy, w, Math.min(3, h - dy));
  }
  c.restore();
}

function cable(c: Canvas, x: number, y: number, w: number, sag: number, time: number): void {
  for (let dx = 0; dx < w; dx += 2) {
    const u = dx / w;
    const sway = Math.sin(time / 49 + u * 3) * Math.sin(Math.PI * u) * 1.8;
    const at = Math.floor(y + 4 * sag * u * (1 - u) + sway);
    box(c, '#0c101f', x + dx, at, 2, 2);
    if (dx % 12 < 6) box(c, '#37445b', x + dx, at, 2, 1);
  }
  for (const sx of [x, x+w-2]) {
    box(c, '#252840', sx-2, y-2, 5, 6);
    box(c, '#53617a', sx-2, y-2, 5, 1);
  }
}

const warrantyGlyph: Record<string, readonly string[]> = {
  'Г':['11111','10000','10000','10000','10000','10000','10000'],
  'А':['01110','11011','10001','11111','10001','10001','10001'],
  'Р':['11110','10001','10001','11110','10000','10000','10000'],
  'Н':['10001','10001','10001','11111','10001','10001','10001'],
  'Т':['11111','00100','00100','00100','00100','00100','00100'],
  'И':['10001','10011','10011','10101','11001','11001','10001'],
  'Я':['01111','10001','10001','01111','00101','01001','10001'],
};
function neonText(c: Canvas, time: number, reduced: boolean): void {
  const x = 64, y = 58;
  // One faulty letter makes a slow local dip once every seven seconds; no strobing.
  const age = reduced ? -1 : mod(Math.floor(time), 420) - 326;
  const dim = age >= 0 && age <= 13;
  glow(c, '#b72b83', x + 54, y + 10, 124, 31, .25);
  box(c, '#0e0d1c', x + 3, y + 3, 113, 25);
  box(c, '#292039', x, y, 111, 23);
  box(c, '#59344f', x + 1, y + 1, 109, 2);
  box(c, '#151323', x + 4, y + 4, 103, 17);
  box(c, '#713f63', x + 4, y + 21, 103, 1);
  for (const dx of [2, 106]) {
    box(c, '#6a6076', x + dx, y + 4, 2, 2);
    box(c, '#40405c', x + dx, y + 18, 2, 2);
  }
  const word = 'ГАРАНТИЯ';
  for (let n = 0; n < word.length; n++) {
    const px = x + 9 + n * 12, py = y + 5;
    const ink = n === 6 && dim ? (age >= 4 && age <= 9 ? '#ac669e' : '#dc88bc') : pink;
    for (const [r, row] of warrantyGlyph[word[n]].entries()) {
      for (let q = 0; q < row.length; q++) if (row[q] === '1') {
        box(c, '#612647', px + q * 2 + 1, py + r * 2 + 1, 2, 2);
        box(c, ink, px + q * 2, py + r * 2, 2, 2);
      }
    }
  }
  if (age === 10 || age === 11) {
    box(c, '#f5a798', x + 81, y + 5, 1, 2);
    box(c, '#e694aa', x + 84, y + 3, 1, 1);
  }
}

function fan(c: Canvas, x: number, y: number, t: number, tint: string): void {
  box(c, black, x - 11, y - 10, 22, 20);
  box(c, '#35334c', x - 10, y - 9, 20, 18);
  box(c, dusk, x - 7, y - 7, 14, 14);
  for (let i = 0; i < 3; i++) {
    const angle = t / 30 + i * 2.094;
    for (let d = 2; d <= 6; d += 2) {
      const xx = x + Math.sin(angle + .13 * d) * d, yy = y + Math.cos(angle + .13 * d) * d;
      box(c, tint, xx - 1, yy - 1, 3, 2);
    }
  }
  for (let v = -6; v <= 6; v += 4) box(c, '#1f253a', x - 8, y + v, 16, 1);
  box(c, '#6e657b', x - 1, y - 1, 3, 3);
}

function duct(c: Canvas, x: number, y: number, w: number, t: number, color: string): void {
  box(c, black, x, y, w, 7);
  box(c, '#34324d', x + 1, y + 1, w - 2, 4);
  box(c, color, x + 2, y + 2, w - 4, 1);
  for (let dx = 8; dx <= w - 7; dx += 19) {
    box(c, '#181a33', x + dx, y-1, 4, 9);
    box(c, '#4d4864', x + dx, y-1, 1, 8);
  }
  const pulse = x + 4 + mod(Math.floor(t / 3), w - 12);
  box(c, '#aaaa9b', pulse, y+3, 3, 1);
}

function puddle(c: Canvas, x: number, y: number, w: number, t: number, color: string): void {
  box(c, '#080e1b', x + 7, y, w - 11, 1);
  box(c, '#11162a', x + 3, y + 1, w - 6, 2);
  box(c, '#14223b', x, y + 3, w, 2);
  box(c, '#101729', x + 5, y + 5, w - 9, 1);
  box(c, color, x + Math.floor(w * .32), y + 2, Math.floor(w * .34), 1);
  box(c, '#405275', x + Math.floor(w * .46), y + 4, Math.floor(w * .33), 1);
  const ripple = Math.floor(mod(t / 6 + x, 9));
  box(c, color, x + 5 + ripple, y + 5, 4, 1);
}

function roomDetail(c: Canvas, s: Scene, reduced: boolean): void {
  const t = reduced ? 0 : s.frame;
  const motor = reduced ? 0 : s.simTime ?? s.frame;
  switch (s.room) {
    case 0:
      cable(c, 29, 68, 307, 22, t);
      neonText(c, t, reduced);
      beam(c, '#488caf', 84, 143, 38, 14, 64);
      glow(c, '#2c9bb9', 84, 145, 38, 19, .23);
      box(c, '#13282e', 74, 141, 21, 11); box(c, '#427180', 75, 142, 19, 1);
      box(c, cyan, 77, 144, 13, 1); box(c, '#4e9da9', 77, 147, 9, 1);
      box(c, '#93d2c7', 90, 148, 2, 2);
      puddle(c, 47, 200, 56, t, '#53687f');
      puddle(c, 117, 201, 55, t, '#804d72');
      puddle(c, 284, 202, 64, t, '#455c78');
      break;
    case 1:
      cable(c, 16, 82, 312, 22, t);
      glow(c, '#3998b9', 81, 145, 85, 23, .13);
      glow(c, '#b13984', 286, 119, 73, 29, .15);
      duct(c, 29, 132, 91, t, '#508094');
      beam(c, '#318692', 74, 136, 46, 33, 87);
      beam(c, '#833674', 285, 120, 59, 22, 71);
      box(c, '#80cad2', 55, 134, 21, 1);
      box(c, '#b576a2', 271, 118, 25, 1);
      for (const x of [262, 276, 299]) {
        box(c, '#1d1c35', x, 121, 10, 9);
        box(c, '#825c86', x + 2, 122, 6, 1);
        box(c, '#493951', x + 2, 125, 6, 2);
      }
      puddle(c, 41, 201, 66, t, '#4b6a83');
      puddle(c, 221, 200, 63, t, '#625573');
      puddle(c, 318, 202, 48, t, '#614b71');
      break;
    case 2:
      glow(c, '#397c9b', 85, 53, 109, 21, .14);
      duct(c, 22, 55, 124, motor, '#516b89');
      duct(c, 251, 46, 104, motor, '#5b7082');
      beam(c, '#3c748e', 84, 59, 43, 52, 91);
      box(c, '#749eae', 61, 57, 45, 1);
      fan(c, 262, 71, motor, '#535b79');
      glow(c, '#856470', 261, 71, 33, 28, .10);
      puddle(c, 43, 201, 29, t, '#41475e');
      break;
    case 3:
      cable(c, 8, 68, 359, 16, t);
      glow(c, '#396ac1', 247, 143, 129, 31, .13);
      glow(c, '#b27547', 105, 119, 42, 31, .16);
      glow(c, '#93634f', 132, 176, 39, 22, .13);
      box(c, '#f1b88b', 132, 166, 6, 1);
      box(c, '#c68b6b', 123, 172, 1, 5);
      puddle(c, 75, 201, 60, t, '#7e6672');
      puddle(c, 159, 201, 71, t, '#4d709b');
      puddle(c, 280, 200, 63, t, '#4c6690');
      break;
    case 4:
      glow(c, '#ff2a85', 80, 55, 110, 35, .28);
      glow(c, '#b537f2', 264, 62, 105, 44, .26);
      glow(c, '#00f0ff', 58, 159, 110, 35, .15);
      duct(c, 3, 42, 86, motor, '#92567f');
      duct(c, 256, 30, 109, motor, '#ae629a');
      beam(c, '#7e3775', 279, 35, 64, 39, 84);
      box(c, '#dd8cae', 262, 32, 31, 1);
      fan(c, 59, 72, motor * .84, '#965b8a');
      fan(c, 278, 87, motor, '#666985');
      for (const x of [24, 73, 144, 284, 336]) {
        box(c, '#251b34', x, 158, 12, 4);
        box(c, '#97708d', x + 2, 159, 3, 1);
        box(c, '#4c7e88', x + 7, 159, 2, 1);
      }
      puddle(c, 126, 200, 39, t, '#6a597d');
      puddle(c, 259, 202, 41, t, '#645774');
      break;
    case 5:
      glow(c, '#356c85', 72, 60, 101, 21, .15);
      glow(c, '#447880', 180, 153, 57, 31, .15);
      duct(c, 11, 47, 130, motor, '#4b7382');
      duct(c, 244, 48, 99, motor, '#5d757c');
      fan(c, 267, 65, motor / 2, '#525c71');
      box(c, '#89c7c7', 175, 168, 11, 1);
      puddle(c, 91, 199, 40, t, '#465d67');
      break;
  }
  const doorX = s.room >= 3 ? 370 : 371;
  const ready = s.room === 1 ? s.trial?.receipt : s.room === 4 ? s.route || s.trialRoute :
    s.room === 5 ? s.trialTimestamps || s.timestamps : true;
  if (ready) glow(c, s.room === 3 ? '#4877ac' : '#875647', doorX, 157, 21, 28, .16);
  box(c, '#352f3e', doorX - 1, 152, 4, 9);
  box(c, ready ? (s.room === 3 ? '#7cacc9' : '#aa816d') : '#62546a', doorX, 154, 1, 5);
  if (ready) box(c, s.room === 3 ? '#c3dce5' : amber, doorX, 154, 1, 1);
}

// Keep weather off character silhouettes, text and interaction badges.
const fixedClear: readonly (readonly (readonly [number,number,number,number])[])[] = [
  [[55,53,181,85],[88,90,133,190],[341,88,383,173]],
  [[219,107,258,184],[318,119,353,172],[341,86,383,173]],
  [],
  [[85,118,128,191],[341,88,383,173]],
];
function hitBody(s: Scene, x: number, y: number): boolean {
  return x < s.x + 20 && x + 1 > s.x - 20 && y < s.y + 4 && y + 2 > s.y - 52;
}
function rain(c: Canvas, s: Scene, reduced: boolean, foreground: boolean): void {
  const time = reduced ? 0 : s.frame;
  const count = foreground ? (reduced ? 13 : 39) : 48;
  const dx = foreground ? 1.96 : .82, dy = foreground ? 4.1 : 2.31;
  const region = fixedClear[s.room] ?? [];
  c.save();
  c.globalAlpha = foreground ? .40 : .22;
  for (let i = 0; i < count; i++) {
    const id = i + s.room * 133 + (foreground ? 325 : 0);
    const speed = 0.78 + seed(id + 43, 15) * .028;
    const x = Math.floor(mod(seed(id * 13, W + 38) - time * speed * dx, W + 38)) - 12;
    const iy = Math.floor(mod(seed(id * 83, H) + time * speed * dy, H + 17)) - 10;
    const len = (foreground ? 3 : 2) + seed(id + 84, 3);
    for (let p = 0; p < len; p++) {
      const xx = x - p, yy = iy + p * 2;
      if (xx < 0 || xx >= W || yy < 0 || yy >= 209) continue;
      if (foreground && (hitBody(s, xx, yy) || region.some(([l, a, r, b]) => xx >= l && xx <= r && yy+2 >= a && yy <= b))) continue;
      const color = p === len - 1 ? (s.room === 3 ? '#6882ab' : '#7481a8') : foreground ? '#485b8b' : '#687da4';
      box(c, color, xx, yy, 1, 2);
    }
  }
  c.restore();
}

export function worldUnder(c: Canvas, s: Scene, reduce: boolean): void {
  if (!inWorld(s) || s.room < 0 || s.room >= scenery.length) return;
  c.save();
  grade(c, s.room);
  if (outdoor(s.room)) rain(c, s, reduce, false);
  roomDetail(c, s, reduce);
  paintStreetPools(c, s.room, s.frame, reduce);
  c.restore();
}

export function worldOver(c: Canvas, s: Scene, reduce: boolean): void {
  if (!inWorld(s) || !outdoor(s.room)) return;
  rain(c, s, reduce, true);
  paintLowerTransit(c, s.room, s.frame, reduce);
}
