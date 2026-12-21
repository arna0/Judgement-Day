type Canvas = CanvasRenderingContext2D;
type Dot = readonly [number, number];
type PoseFX = {
  pose: string; frame: number; age: number; facing: number; chip: string;
  armed: boolean; reduce: boolean; tick: number;
};
type Reflection = {
  x: number; y: number; anchorX: number; anchorY: number;
  width: number; height: number; room: number; tick: number; reduce: boolean; alpha?: number;
};

const FLOOR = 186, WATER = 200, BOTTOM = 216, WIDTH = 384;
const FULL: readonly Dot[] = [[0, WIDTH]];
const SPAN: readonly Dot[] = [[0, 154], [204, WIDTH]];
const outside = (room: number) => room === 0 || room === 1 || room === 3;
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const num = (v: number) => Number.isFinite(v) ? v : 0;
const mod = (v: number, n: number) => ((v % n) + n) % n;

const ribbons: readonly (readonly Dot[])[] = [
  [[6,-28],[10,-32],[17,-35],[26,-35],[32,-33]],
  [[7,-31],[15,-34],[23,-33],[30,-29],[34,-23],[36,-17]],
  [[12,-28],[22,-27],[29,-24],[34,-20],[36,-14],[34,-9],[29,-6]],
  [[16,-22],[24,-20],[30,-16],[33,-12],[33,-8],[29,-5],[23,-3]],
  [[20,-15],[27,-14],[31,-10],[30,-6],[26,-4]],
];
const splinters: readonly Dot[] = [[-14,7],[-10,5],[-6,8],[-2,6],[5,9],[9,6],[13,8]];

function dot(c: Canvas, x: number, y: number, facing: number, dx: number, dy: number, w = 1, h = 1): void {
  c.fillRect(facing > 0 ? x + dx : x - dx - w, y + dy, w, h);
}

function thread(c: Canvas, x: number, y: number, facing: number, path: readonly Dot[], radius: number,
  lift: number, stride: number): void {
  const w = 1 + radius * 2;
  let phase = 0;
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i-1], [bx, by] = path[i];
    const steps = Math.max(Math.abs(bx-ax), Math.abs(by-ay));
    for (let j = 0; j <= steps; j++, phase++) {
      if (phase % stride) continue;
      const dx = Math.round(ax + (bx-ax) * j / steps);
      const dy = Math.round(ay + (by-ay) * j / steps) + lift;
      dot(c, x, y, facing, dx - radius, dy - radius, w, w);
    }
  }
}

function arc(c: Canvas, x: number, y: number, facing: number, a: PoseFX, opacity: number): void {
  const age = a.age, cell = Math.min(ribbons.length - 1, Math.floor(age / 2));
  const path = ribbons[cell], force = a.chip === 'force';
  const ink = force ? '#e8763c' : '#36b8d9';
  const light = force ? '#ffad69' : '#78e8f0';
  const cream = force ? '#ffe0ac' : '#c5fcff';
  const strength = [0.54, 1, .93, .57, .27][cell];
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = opacity * strength * .105;
  c.fillStyle = ink;
  thread(c,x,y,facing,path,2,0,2);
  c.globalCompositeOperation = 'source-over';
  if (cell > 0) {
    c.globalAlpha = opacity * strength * .19;
    c.fillStyle = ink;
    thread(c,x,y,facing,ribbons[cell - 1],0,3,2);
  }
  c.globalAlpha = opacity * strength * .43;
  c.fillStyle = light;
  thread(c,x,y,facing,path,1,0,1);
  c.globalAlpha = opacity * strength * .67;
  c.fillStyle = cream;
  thread(c,x,y,facing,path,0,0,1);

  const [tipX, tipY] = path.at(-1)!;
  const offset = mod(Math.floor(num(a.tick) + num(a.frame)), 3);
  c.globalAlpha = opacity * strength * .28;
  dot(c, x, y, facing, tipX - 2, tipY + 2 + offset);
  dot(c, x, y, facing, tipX - 5, tipY - 1 - offset, 2);
}

function splash(c: Canvas, x: number, y: number, facing: number, a: PoseFX, opacity: number): void {
  const age = a.age, land = a.pose === 'land';
  const spread = age * (land ? .62 : .92);
  const lift = Math.max(0, 1 - (age / 5 - 1) ** 2);
  const fade = 1 - age / 9;
  c.fillStyle = '#4a819d';
  c.globalAlpha = opacity * (.27 * fade);
  const w = 8 + Math.floor(spread * 2);
  dot(c, x, y, facing, (land ? 2 : -4) - w, 2, w * 2, 1);
  dot(c, x, y, facing, (land ? 2 : -4) - (w - 3), 4, (w - 3) * 2, 1);
  c.fillStyle = '#95c9d9';
  c.globalAlpha = opacity * (.46 * fade);
  for (const [i, [start, height]] of splinters.entries()) {
    if (!land && i > 4) continue;
    const k = start + Math.sign(start) * spread - (land ? 0 : 3);
    const dx = Math.round(k), dy = -Math.round(lift * height);
    if (age >= 5 && i % 2 && land) continue;
    dot(c, x, y, facing, dx, dy + 1, i % 3 === 0 ? 2 : 1);
  }
}

/** A fictional visual echo only. Nothing here changes simulation, collision, or poses. */
export function drawHeroFX(c: Canvas, x: number, y: number, a: PoseFX): void {
  if (a.reduce || !Number.isFinite(a.age) || a.age < 0 || !Number.isFinite(x) || !Number.isFinite(y)) return;
  const isArc = a.pose === 'strike' && a.armed && a.age < 10;
  const isSplash = (a.pose === 'land' || a.pose === 'brake') && a.age < 9;
  if (!isArc && !isSplash) return;
  c.save();
  const opacity = c.globalAlpha;
  const facing = a.facing < 0 ? -1 : 1;
  x = Math.round(x); y = Math.round(y);
  c.globalCompositeOperation = 'source-over';
  if (isArc) arc(c, x, y, facing, a, opacity);
  else splash(c, x, y, facing, a, opacity);
  c.restore();
}

type ScratchCanvas = HTMLCanvasElement | OffscreenCanvas;
type ScratchContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Scratch = { surface: ScratchCanvas; ctx: ScratchContext };
const actorScratch = new WeakMap<Canvas, Scratch>();
const signScratch = new WeakMap<Canvas, Scratch>();

function scratch(map: WeakMap<Canvas, Scratch>, owner: Canvas, w: number, h: number, read = false): Scratch | null {
  const old = map.get(owner);
  if (old && old.surface.width === w && old.surface.height === h) return old;
  const options: CanvasRenderingContext2DSettings = { willReadFrequently: read };
  try {
    if (typeof OffscreenCanvas !== 'undefined') {
      const surface = new OffscreenCanvas(w,h);
      const ctx = surface.getContext('2d', options);
      if (ctx) { const made = { surface, ctx }; map.set(owner, made); return made; }
    }
  } catch { /* Some browsers expose OffscreenCanvas but not its 2D context. */ }
  const doc = owner.canvas?.ownerDocument ?? (typeof document !== 'undefined' ? document : null);
  if (!doc) return null;
  const surface = doc.createElement('canvas');
  surface.width = w; surface.height = h;
  const ctx = surface.getContext('2d', options);
  if (!ctx) return null;
  const made = { surface, ctx };
  map.set(owner, made);
  return made;
}

function slice(c: Canvas, source: CanvasImageSource, bands: readonly Dot[], width: number,
  row: number, from: number, to: number, left: number): void {
  for (const [lo, hi] of bands) {
    const x = Math.max(lo, left), right = Math.min(hi, left + width), w = right - x;
    if (w > 0) c.drawImage(source, x-left, from, w, to-from, x, row, w, 1);
  }
}

/** Draw from the actual animated sprite buffer, not a second silhouette. */
export function drawWetReflection(c: Canvas, sprite: CanvasImageSource, o: Reflection): void {
  if (!outside(o.room) || ![o.x,o.y,o.width,o.height,o.anchorX,o.anchorY].every(Number.isFinite) || o.y > FLOOR + 1) return;
  const w = Math.floor(o.width), h = Math.floor(o.height);
  if (w < 1 || h < 1 || w > 384 || h > 216 || o.anchorY <= 0 || o.anchorY > h) return;
  const elevation = Math.max(0,FLOOR - o.y);
  const base = WATER + Math.floor(elevation * .27);
  if (base >= BOTTOM) return;
  const image = scratch(actorScratch,c,w,h);
  if (!image) return;
  const shade = image.ctx;
  shade.globalCompositeOperation = 'source-over'; shade.globalAlpha = 1;
  shade.imageSmoothingEnabled = false;
  shade.clearRect(0,0,w,h);
  shade.drawImage(sprite,0,0,w,h);
  // Color only pixels covered by this particular cel; leave transparency intact.
  shade.globalCompositeOperation = 'source-atop'; shade.globalAlpha = .46;
  shade.fillStyle = '#4388a7'; shade.fillRect(0,0,w,h);
  shade.globalCompositeOperation = 'source-over'; shade.globalAlpha = 1;

  const bands = o.room === 1 ? SPAN : FULL;
  const scale = Math.min(.48,15 / o.anchorY);
  const opacity = c.globalAlpha * (o.alpha === undefined ? .49 : clamp(num(o.alpha), 0, .58));
  const airFade = Math.max(.36, 1 - elevation / 85);
  const origin = Math.round(o.x - o.anchorX);
  c.save();
  c.imageSmoothingEnabled = false; c.globalCompositeOperation = 'source-over';
  for(let row = base; row < BOTTOM; row++) {
    const depth = row - base;
    const from = Math.max(0, Math.floor(o.anchorY - (depth + 1) / scale));
    const to = Math.min(h, Math.ceil(o.anchorY - depth / scale));
    if (to <= from) break;
    const phase = num(o.tick) / 7 + row * 1.13 + o.x / 58;
    const dx = o.reduce ? 0 : Math.round(Math.sin(phase) * (1.2 + depth / 14));
    const glint = o.reduce ? 1 : .91 + Math.sin(phase + 1.7) * .09;
    c.globalAlpha = opacity * airFade * glint * (1 - (row - WATER) * .035);
    slice(c,image.surface,bands,w,row,from,to,origin+dx);
  }
  c.restore();
}

const SIGN = { x:72, y:62, w:98, h:16 };
const SIGN_WATER: readonly Dot[] = [[59,109],[114,176]];

/** Sample only the real illuminated Cyrillic strokes, never the rest of the storefront. */
export function drawSignReflection(c: Canvas, room: number, tick: number, reduce: boolean): void {
  if (room !== 0) return;
  const { x,y,w,h } = SIGN;
  const image = scratch(signScratch,c,w,h,true);
  if (!image) return;
  const local = image.ctx;
  try {
    local.clearRect(0,0,w,h);
    local.drawImage(c.canvas,x,y,w,h,0,0,w,h);
    const sample = local.getImageData(0,0,w,h);
    const pixels = sample.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i], g = pixels[i+1], b = pixels[i+2];
      if (r < 113 || r < g + 32 || b < g + 17) pixels[i+3] = 0;
    }
    local.putImageData(sample,0,0);
  } catch {
    // A foreign/tainted canvas must never break the frame.
    return;
  }
  const opacity = c.globalAlpha;
  c.save(); c.imageSmoothingEnabled = false; c.globalCompositeOperation = 'source-over';
  for (let j=0;j<9;j++) {
    const row = 204+j;
    const top = Math.max(0, Math.floor(h - (j+1)*h/9));
    const bottom = Math.ceil(h-j*h/9);
    const shift = reduce ? 0 : Math.round(Math.sin(num(tick)/7+j*.92)*2);
    c.globalAlpha = opacity * (.28 - j * .013);
    slice(c,image.surface,SIGN_WATER,w,row,top,bottom,x+shift);
  }
  c.restore();
}
