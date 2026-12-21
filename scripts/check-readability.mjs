import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const before = process.env.JD_BEFORE || '../judgementday-deliverables/Judgement-Day-Acts-I-II.html';
const after = process.env.JD_AFTER || 'dist/Judgement-Day-Visual-Refresh.html';
const out = process.env.JD_OUTPUT || 'evidence/readability';
const baselineOnly = process.env.JD_BASELINE_ONLY === '1';
const browserPath = process.env.CHROMIUM || (existsSync('/tmp/chromium') ? '/tmp/chromium' : undefined);

const desktop = { width: 1100, height: 830 };
const mobile = { width: 390, height: 844 };
const scenes = [
  { name: 'kiosk', phase: 'memory', room: 0, x: 89, y: 186, notice: 'Подойди к стойке или к выходу.' },
  { name: 'heat-lane', phase: 'memory', room: 3, x: 89, y: 186, notice: 'Тепловой проулок. Можно поговорить с дежурной у батареи или пройти дальше.' },
  { name: 'gallery', phase: 'memory', room: 4, x: 176, y: 186, notice: 'Лифт у входа ведёт к бумажному журналу. Внизу терминал автоматики. Первый источник попадёт в дело.' },
  { name: 'portrait', phase: 'interview', room: 3, x: 28, y: 186, notice: '' },
];
const evidence = [];

function gameUrl(value, chapter) {
  const u = /^[a-z][a-z\d+.-]*:\/\//i.test(value) ? new URL(value) : pathToFileURL(resolve(value));
  if (u.protocol === 'file:') assert.ok(existsSync(u), 'Standalone file not found: ' + value);
  u.searchParams.set('test', '');
  u.searchParams.set('fresh', '');
  if (chapter) u.searchParams.set('act', '2');
  return u.href;
}

function installCaptureClock() {
  let clock;
  let next = 1;
  const pending = new Map();
  window.requestAnimationFrame = callback => {
    const id = next++;
    pending.set(id, callback);
    return id;
  };
  window.cancelAnimationFrame = id => { pending.delete(id); };
  window.__readabilityPaint = () => {
    clock ??= performance.now();
    const frames = [...pending.values()];
    pending.clear();
    for (const callback of frames) callback(clock);
  };
}

async function open(browser, value, { viewport, frozen = false, chapter = false, touch = false }) {
  const target = gameUrl(value, chapter);
  const offline = target.startsWith('file:');
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, reducedMotion: 'reduce', offline,
    isMobile: touch, hasTouch: touch,
  });
  if (frozen) await context.addInitScript(installCaptureClock);
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  const problems = [];
  page.on('pageerror', error => problems.push(error.message));
  if (offline) page.on('request', request => {
    if (/^https?:/.test(request.url())) problems.push('Standalone attempted to load ' + request.url());
  });
  try {
    await page.goto(target);
    await page.waitForFunction(() => window.jd?.state && document.querySelector('canvas'), undefined, { polling: 20 });
    assert.equal(await page.locator('#reduce').isChecked(), true, 'prefers-reduced-motion initializes in the game');
    return { context, page, problems, cdp: await context.newCDPSession(page) };
  } catch (error) {
    await context.close();
    throw new Error('Could not open ' + value + ': ' + error.message + '\n' + problems.join('\n'), { cause: error });
  }
}

async function screenshot(cdp, name) {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  const target = join(out, name + '.png');
  await writeFile(target, Buffer.from(data, 'base64'));
  return target;
}

async function capture(browser, value, label) {
  const h = await open(browser, value, { viewport: desktop, frozen: true });
  const captures = {};
  try {
    for (const fixture of scenes) {
      const sample = await h.page.evaluate(({ phase, room, x, y, notice }) => {
        const s = window.jd.state;
        window.__readabilityPaint();
        Object.assign(s, {
          phase, room, x, y, notice, facing: 1, grounded: true, vy: 0, frame: 72, simTime: 36,
          chip: 'quiet', route: null, trialRoute: null, timestamps: false, trialTimestamps: false,
          drone: true, quietFrames: 0, chronoActive: false, chronoEnergy: 155, flash: 0,
          cue: null, revision: 0,
        });
        window.__readabilityPaint();
        const c = document.querySelector('canvas');
        const bytes = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let opaque = 0;
        for (let i = 3; i < bytes.length; i += 4) if (bytes[i] > 0) opaque++;
        let encoded = '';
        for (let i = 0; i < bytes.length; i += 8192) encoded += String.fromCharCode(...bytes.subarray(i, i + 8192));
        return {
          state: { phase: s.phase, room: s.room, x: s.x, y: s.y, frame: s.frame, simTime: s.simTime },
          width: c.width, height: c.height, dpr: devicePixelRatio, opaque,
          png: c.toDataURL('image/png'), rgbs: btoa(encoded),
        };
      }, fixture);
      assert.deepEqual(sample.state, {
        phase: fixture.phase, room: fixture.room, x: fixture.x, y: fixture.y, frame: 72, simTime: 36,
      }, 'matched fixture has not advanced between render and readback');
      assert.deepEqual([sample.width, sample.height, sample.dpr], [384, 216, 1]);
      assert.ok(sample.opaque > 75_000, 'Canvas is not blank for ' + fixture.name);
      const native = join(out, fixture.name + '-' + label + '-canvas.png');
      await writeFile(native, Buffer.from(sample.png.split(',')[1], 'base64'));
      const frame = await screenshot(h.cdp, fixture.name + '-' + label);
      captures[fixture.name] = { ...sample, native, frame };
      console.log(label + ': ' + fixture.name + ' ' + sample.state.x + '×' + sample.state.y + ' captured');
    }
    assert.deepEqual(h.problems, [], label + ' has no script errors or standalone network dependencies');
    return captures;
  } finally { await h.context.close(); }
}

async function compare(browser, previous, current) {
  const changed = [];
  for (const fixture of scenes) {
    const a = previous[fixture.name], b = current[fixture.name];
    assert.deepEqual(a.state, b.state, 'same simulation sample');
    assert.deepEqual([a.width, a.height, a.dpr], [b.width, b.height, b.dpr]);
    const prior = Buffer.from(a.rgbs, 'base64'), next = Buffer.from(b.rgbs, 'base64');
    let pixels = 0;
    for (let i = 0; i < prior.length; i += 4) {
      if (prior[i] !== next[i] || prior[i + 1] !== next[i + 1] || prior[i + 2] !== next[i + 2] || prior[i + 3] !== next[i + 3]) pixels++;
    }
    assert.ok(pixels > 100, fixture.name + ': candidate Canvas is unchanged or differs only by a few pixels');
    changed.push({ scene: fixture.name, ...a.state, changedPixels: pixels, percent: Math.round(10000 * pixels / (a.width * a.height)) / 100 });
  }
  const context = await browser.newContext({ viewport: { width: 1180, height: 525 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  try {
    for (const fixture of scenes) {
      const labels = { kiosk: 'Киоск · Акт I', 'heat-lane': 'Тепловой проулок · Акт II', gallery: 'Ночная смена · два яруса', portrait: 'Допрос · Акт II' };
      const view = value => '<img width="540" height="304" src="' + value + '">';
      await page.setContent('<!doctype html><html lang="ru"><body style="margin:0;padding:35px;background:#191d1b;color:#f2e8d0;font:18px system-ui"><div style="font-size:13px;color:#d0c4a3;letter-spacing:.12em">JUDGEMENT DAY / СРАВНЕНИЕ КАДРОВ</div><h1 style="margin:8px 0 18px;font-size:25px">' +
        labels[fixture.name] +
        '</h1><div style="display:flex;gap:22px"><div>До / v0.2<div style="margin-top:7px;image-rendering:pixelated">' +
        view(previous[fixture.name].png) +
        '</div></div><div>После / v0.3<div style="margin-top:7px;image-rendering:pixelated">' +
        view(current[fixture.name].png) +
        '</div></div></div><p style="font-size:13px;color:#cbc6b3">Одинаковая камера 384×216, координаты и время. Уменьшенное движение включено.</p></body></html>');
      await page.evaluate(() => Promise.all(Array.from(document.images, image => image.decode())));
      evidence.push(await screenshot(cdp, fixture.name + '-compare'));
    }
  } finally { await context.close(); }
  await writeFile(join(out, 'matched-scenes.json'), JSON.stringify(changed, null, 2) + '\n');
  return changed;
}

function verifyRasterSigns(current) {
  function check(scene, name, x, y, stride, glyph, darkOnLight = false) {
    const bytes = Buffer.from(scene.rgbs, 'base64');
    const strokes = [], empty = [];
    for (let row = 0; row < glyph.length; row++) {
      for (let col = 0; col < glyph[row].length; col++) {
        const i = 4 * ((y + row * stride) * scene.width + x + col * stride);
        const luma = 0.2126 * bytes[i] + 0.7152 * bytes[i + 1] + 0.0722 * bytes[i + 2];
        (glyph[row][col] === '#' ? strokes : empty).push(luma);
      }
    }
    const separation = darkOnLight ? Math.min(...empty) - Math.max(...strokes) : Math.min(...strokes) - Math.max(...empty);
    assert.ok(separation >= 80, name + ' glyph strokes remain well separated from their background: ' + separation.toFixed(1));
  }
  const key = ['####', '#...', '###.', '#...', '####'];
  check(current.kiosk, 'kiosk E', 121, 97, 2, key, true);
  check(current['heat-lane'], 'heat lane E', 117, 127, 2, key, true);
  check(current.gallery, 'upper book', 225, 50, 1, ['###.###', '#..#..#', '#..#..#', '#.##.##', '#..#..#', '###.###', '...#...']);
  check(current.gallery, 'lower terminal', 232, 130, 1, ['.#####.', '#.....#', '#.#...#', '##.#.##', '#...#.#', '#.....#', '.#####.']);
  console.log('Both E key glyphs, the upper book and lower terminal are distinct in the reduced-motion Canvas.');
}

async function openKioskKeyboard(browser) {
  const h = await open(browser, after, { viewport: desktop });
  const { page } = h;
  try {
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'next', 'keyboard starts at the dialogue control');
    assert.equal(await page.locator('#next').evaluate(button => button.matches(':focus-visible')), true);
    for (let i = 0; i < 8 && await page.evaluate(() => window.jd.state.phase === 'interview'); i++) await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.jd.state.phase === 'memory' && window.jd.state.room === 0);
    assert.match(await page.locator('#objective').innerText(), /найди служебный проход/iu);
    await page.keyboard.down('KeyD');
    try { await page.waitForFunction(() => window.jd.state.x >= 89); } finally { await page.keyboard.up('KeyD'); }
    const prompt = page.locator('#near-action');
    await prompt.waitFor({ state: 'visible' });
    assert.equal(await page.locator('#near-key').isVisible(), true, 'available action shows the E key');
    assert.equal(await page.locator('#near-key').innerText(), 'E');
    assert.match(await prompt.innerText(), /поговорить с дежурной/iu);
    await page.keyboard.press('KeyE');
    assert.equal(await page.evaluate(() => window.jd.state.trial.witness), true, 'the visible kiosk prompt leads to the real action');
    assert.deepEqual(h.problems, []);
  } finally { await h.context.close(); }
}

async function checkSmallScreen(browser) {
  const h = await open(browser, after, { viewport: mobile, chapter: true, touch: true });
  const { page, cdp } = h;
  const act = () => page.locator('#controls').getByRole('button', { name: /действие/i }).tap();
  const move = async target => {
    const initialX = await page.evaluate(() => window.jd.state.x);
    const rightward = initialX < target;
    const control = page.locator('#controls').getByRole('button', { name: rightward ? 'Вправо' : 'Влево', exact: true });
    const box = await control.boundingBox();
    assert.ok(box && box.width >= 40 && box.height >= 42, 'usable movement touch target');
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    });
    try {
      await page.waitForFunction(([x, right]) => right ? window.jd.state.x >= x : window.jd.state.x <= x, [target, rightward]);
    } finally {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
  };
  try {
    for (let i = 0; i < 8 && await page.evaluate(() => window.jd.state.phase === 'interview'); i++) await page.locator('#next').tap();
    await page.waitForFunction(() => window.jd.state.phase === 'memory' && window.jd.state.room === 3);
    await move(367);
    await act();
    await page.waitForFunction(() => window.jd.state.phase === 'memory' && window.jd.state.room === 4);
    const layout = await page.evaluate(() => ({
      available: document.documentElement.clientWidth,
      used: document.documentElement.scrollWidth,
      canvas: document.querySelector('canvas').getBoundingClientRect().toJSON(),
    }));
    assert.equal(layout.available, layout.used, 'no horizontal scrolling at 390px');
    assert.ok(Math.abs(layout.canvas.width / layout.canvas.height - 16 / 9) < 0.05, 'responsive canvas is not stretched');
    assert.ok(layout.canvas.left >= 0 && layout.canvas.right <= 390);
    const objective = page.locator('#objective');
    assert.equal(await objective.isVisible(), true, 'gallery routes are exposed as HTML, not color-only marks');
    assert.match(await objective.innerText(), /выбери.{0,20}источник/iu);
    const legend = page.locator('#wayfinding');
    assert.equal(await legend.isVisible(), true);
    assert.match(await legend.innerText(), /верх.{0,10}бумажн[а-яё]+\s+журнал/iu);
    assert.match(await legend.innerText(), /низ.{0,10}терминал\s+автоматик[а-яё]*/iu);
    await move(367);
    const lock = page.locator('#near-action');
    await lock.waitFor({ state: 'visible' });
    assert.match(await lock.innerText(), /сначала выбери источник/iu);
    assert.equal(await page.locator('#near-key').isVisible(), false, 'a locked exit does not advertise E as usable');
    await act();
    assert.equal(await page.evaluate(() => window.jd.state.room), 4, 'the locked exit remains closed');
    await move(105);
    const lift = page.locator('#near-action');
    await lift.waitFor({ state: 'visible' });
    assert.match(await lift.innerText(), /лифт|подня|ярус/iu);
    assert.equal(await page.locator('#near-key').isVisible(), true, 'the lift exposes a usable E action');
    evidence.push(await screenshot(cdp, 'gallery-mobile-390'));
    await act();
    assert.equal(await page.evaluate(() => window.jd.state.y), 124, 'lift works on touch');
    await move(219);
    await act();
    assert.equal(await page.evaluate(() => window.jd.state.trialRoute), 'paper', 'route sign corresponds to the actual interaction');
    assert.deepEqual(h.problems, []);
    console.log('390px: objective identifies both routes; the exposed lift and paper actions work with touch.');
  } finally { await h.context.close(); }
}

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-sandbox'] });
try {
  const previous = await capture(browser, before, 'before');
  if (!baselineOnly) {
    const current = await capture(browser, after, 'after');
    const delta = await compare(browser, previous, current);
    verifyRasterSigns(current);
    await openKioskKeyboard(browser);
    await checkSmallScreen(browser);
    console.log('Verified fixed before/after fixtures, keyboard prompts, reduced motion, and 390px touch paths.');
    console.log(JSON.stringify({ delta, evidence }, null, 2));
  }
} finally { await browser.close(); }
