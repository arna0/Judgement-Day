import assert from 'node:assert/strict';
import test from 'node:test';
const fx = await import('../src/hero-vfx.ts').catch(error => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  return null;
});

type Paint = { source?: unknown; numbers: number[]; ink: string; alpha: number; mode: string };
class Brush {
  readonly calls: Paint[] = [];
  readonly state: [number, string, string, boolean][] = [];
  readonly canvas = {};
  fillStyle = '#121319';
  globalAlpha = .8;
  globalCompositeOperation = 'source-over';
  imageSmoothingEnabled = true;
  save() { this.state.push([this.globalAlpha, this.globalCompositeOperation, this.fillStyle, this.imageSmoothingEnabled]); }
  restore() {
    [this.globalAlpha, this.globalCompositeOperation, this.fillStyle, this.imageSmoothingEnabled] = this.state.pop()!;
  }
  fillRect(...numbers: number[]) { this.record(numbers); }
  clearRect() {}
  drawImage(source: unknown, ...numbers: number[]) { this.record(numbers, source); }
  private record(numbers: number[], source?: unknown) {
    this.calls.push({ source, numbers, ink: this.fillStyle, alpha: this.globalAlpha, mode: this.globalCompositeOperation });
  }
}
class Surface {
  readonly context = new Brush();
  width: number;
  height: number;
  constructor(width: number, height: number) { this.width=width;this.height=height; }
  getContext() { return this.context; }
}
const native = (c: Brush) => c as unknown as CanvasRenderingContext2D;
const pose = { pose: 'strike', frame: 1, age: 3, facing: 1, chip: 'quiet', armed: true, reduce: false, tick: 27 };
const copper = { ...pose, chip: 'force' };

test('fictional arc is local, color differs by implant, and its direction mirrors', () => {
  assert.ok(fx, 'the VFX module exists');
  const right = new Brush(), left = new Brush(), warm = new Brush();
  fx.drawHeroFX(native(right), 50, 186, pose);
  fx.drawHeroFX(native(left), 50, 186, { ...pose, facing: -1 });
  fx.drawHeroFX(native(warm), 50, 186, copper);
  assert.ok(right.calls.length > 0);
  assert.equal(right.calls.length, left.calls.length);
  assert.ok(right.calls.every(({ numbers:[x,y,w,h], alpha }) => x >= 50 && x+w <= 90 && y >= 142 && y+h < 195 && alpha <= .65));
  assert.deepEqual(right.calls.map(({ numbers:[x,y,w,h] }) => [100-x-w,y,w,h]), left.calls.map(c => c.numbers));
  assert.notDeepEqual(right.calls.map(c => c.ink), warm.calls.map(c => c.ink));
  assert.equal(right.state.length, 0);
  assert.equal(right.globalAlpha, .8);
});

test('reduced mode skips decorative motion; ground splash stays local and fades', () => {
  assert.ok(fx, 'the VFX module exists');
  const brush = new Brush();
  fx.drawHeroFX(native(brush), 50, 186, { ...pose, reduce: true });
  fx.drawHeroFX(native(brush), 50, 186, { ...pose, armed: false });
  fx.drawHeroFX(native(brush), 50, 186, { ...pose, pose: 'idle' });
  assert.equal(brush.calls.length, 0);
  fx.drawHeroFX(native(brush), 50, 186, { ...pose, pose: 'land' });
  assert.ok(brush.calls.length > 0);
  assert.ok(brush.calls.every(({ numbers:[x,y,w,h], alpha }) => x >= 25 && x+w <= 75 && y >= 174 && y+h <= 194 && alpha < .5));
  const count = brush.calls.length;
  fx.drawHeroFX(native(brush), 50, 186, { ...pose, pose: 'land', age: 30 });
  assert.equal(brush.calls.length, count);
});

test('wet reflection mirrors from foot rows outwards, falls down with aerial height, and avoids both dry rooms and the gap', t => {
  assert.ok(fx, 'the VFX module exists');
  const prior = globalThis.OffscreenCanvas;
  Object.defineProperty(globalThis, 'OffscreenCanvas', { configurable:true, writable:true, value:Surface });
  t.after(() => { if (prior) globalThis.OffscreenCanvas=prior; else delete (globalThis as { OffscreenCanvas?:unknown }).OffscreenCanvas; });
  const sprite = new Surface(68,48) as unknown as CanvasImageSource;
  const spec = { x:150,y:186,anchorX:34,anchorY:41,width:68,height:48,room:1,tick:20,reduce:true };
  const ground = new Brush(), rise = new Brush(), still = new Brush(), dry = new Brush();
  fx.drawWetReflection(native(ground), sprite, spec);
  fx.drawWetReflection(native(rise), sprite, {...spec,y:166});
  fx.drawWetReflection(native(still), sprite, {...spec,tick:220});
  fx.drawWetReflection(native(dry), sprite, {...spec,room:4});
  const rows = ground.calls.map(c => c.numbers);
  assert.ok(rows.length > 7);
  assert.ok(rows[0][1] > rows.at(-1)![1]);
  assert.ok(rise.calls[0].numbers[5] > rows[0][5]);
  assert.ok(rows.every(([,,,,x,y,w,h]) => (x+w<=154 || x>=204) && y>=200 && y+h<=216));
  assert.ok(ground.calls.every(({alpha}) => alpha<=.52));
  assert.deepEqual(rows, still.calls.map(c => c.numbers));
  assert.equal(dry.calls.length, 0);
  assert.equal(ground.state.length, 0);
  assert.equal(ground.globalAlpha, .8);
});
