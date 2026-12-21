import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const output = process.env.JD_OUTPUT || 'evidence';
const executablePath = process.env.CHROMIUM || (existsSync('/tmp/chromium') ? '/tmp/chromium' : undefined);
const origin = process.env.JD_URL || 'http://127.0.0.1:4175/';
const server = process.env.JD_URL ? null : await createServer({
  server: { host: '127.0.0.1', port: 4175, strictPort: true },
});
const url = (search) => new URL(search, origin).href;
let browser;

function harness(page) {
  page.setDefaultTimeout(7_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const state = () => page.evaluate(() => {
    const { phase, room, x, y, chip, trial, ledger, route, trialRoute, timestamps, trialTimestamps } = window.jd.state;
    return { phase, room, x, y, chip, trial, ledger, route, trialRoute, timestamps, trialTimestamps };
  });
  const scene = (phase, room) => page.waitForFunction(
    ([phase, room]) => window.jd?.state.phase === phase && window.jd.state.room === room,
    [phase, room],
  );
  const xCrossed = (x, right) => page.waitForFunction(([x, right]) => {
    const s = window.jd.state;
    return s.phase !== 'memory' || (right ? s.x >= x : s.x <= x);
  }, [x, right]);
  const walk = async x => {
    const before = await state();
    if (Math.abs(x - before.x) < 2.1) return;
    const right = x > before.x;
    const key = right ? 'KeyD' : 'KeyA';
    await page.keyboard.down(key);
    try { await xCrossed(x, right); } finally { await page.keyboard.up(key); }
    assert.equal((await state()).phase, 'memory', 'movement interrupted before x=' + x);
  };
  const jumpRight = async x => {
    await page.keyboard.down('KeyD');
    await page.keyboard.down('KeyW');
    try { await xCrossed(x, true); } finally {
      await page.keyboard.up('KeyW');
      await page.keyboard.up('KeyD');
    }
    assert.equal((await state()).phase, 'memory');
  };
  const interact = () => page.keyboard.press('KeyE');
  const advance = () => page.keyboard.press('Enter');
  const action = async x => { await walk(x); await interact(); };
  const dismissStreet=async()=>{for(let i=0;i<8&&await page.evaluate(()=>!!window.jd.street);i++)await advance()};
  const screenshot = async name => {
    const file = join(output, 'v2-' + name + '.png');
    await page.screenshot({ path: file, animations: 'disabled' });
    console.log('Captured ' + file);
  };
  const checkpoint = (phase, room, route) => page.waitForFunction(([phase, room, route]) => {
    for (const key of ['judgement-day:save:a', 'judgement-day:save:b']) {
      const text = localStorage.getItem(key);
      if (!text) continue;
      const { data } = JSON.parse(text);
      if (data.phase === phase && data.room === room && (route === undefined || data.route === route)) return true;
    }
    return false;
  }, [phase, room, route]);
  return { state, scene, errors, walk, jumpRight, interact, advance, action, dismissStreet, screenshot, checkpoint };
}

async function enterHeatLane(page, h, route) {
  await h.scene('interview', 0);
  assert.equal(await page.locator('#reduce').isChecked(), true, 'system reduced-motion preference respected');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'dossier-close');
  assert.equal(await page.locator('#dossier').isVisible(), true);
  await page.locator('#mute').focus();
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#mute').isChecked(), true, 'mute toggles by keyboard');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#dossier').isVisible(), false);
  for (let i = 0; i < 12 && (await h.state()).phase === 'interview'; i++) await h.advance();
  await h.scene('memory', 0);
  await page.keyboard.press(route === 'paper' ? 'Digit1' : 'Digit2');
  await h.action(109);
  assert.equal((await h.state()).trial.witness, true);
  await h.dismissStreet();
  await h.action(368);
  await h.scene('memory', 1);
  await h.walk(130);
  await h.jumpRight(211);
  await h.interact();
  assert.equal((await h.state()).trial.damage, route === 'auto');
  await h.action(340);
  assert.equal((await h.state()).trial.receipt, true);
  await h.action(368);
  await h.scene('memory', 2);
  await h.walk(163);
  await page.waitForFunction(() => Math.sin((window.jd.state.simTime + 17 * .42) / 26) < -.35);
  await page.keyboard.down('ShiftLeft');
  try { await h.walk(248); } finally { await page.keyboard.up('ShiftLeft'); }
  await h.action(368);
  await h.scene('review', 2);
  const firstRecap = [];
  for (let i = 0; i < 12 && (await h.state()).phase === 'review'; i++) {
    firstRecap.push(await page.locator('#line').innerText());
    await h.advance();
  }
  await h.scene('done', 2);
  assert.match(firstRecap.join('\n'), /расписка, не распоряжение/i);
  assert.match(firstRecap.join('\n'), /проверить свидетеля/i);
  assert.match(firstRecap.join('\n'), route === 'paper' ? /повреждений нет/i : /дрон повреждён/i);
  assert.equal(await page.locator('#advance-caret').isVisible(), true, 'Act II must be reachable from the regular Act I ending');
  for (let i = 0; i < 12 && (await h.state()).phase !== 'memory'; i++) await h.advance();
  await h.scene('memory', 3);
  const { ledger, chip } = await h.state();
  assert.equal(chip, route === 'paper' ? 'quiet' : 'force');
  assert.deepEqual(ledger, { witness: true, receipt: true, damage: route === 'auto', slips: [] });
}

const sourceLine = {
  paper: /бумажн[а-яё]*\s+журнал/i,
  auto: /журнал\s+автоматик|автоматик[а-яё]*\s+(?:журнал|запис|зафиксиров)/i,
};
const recapSource = {
  paper: /дежурная\s+помнит|бумажн[а-яё]*\s+журнал/i,
  auto: /контрольн[а-яё]*\s+лент[а-яё]*\s+подтверд|журнал\s+автоматик/i,
};

async function checkRoute(route) {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1100, height: 830 } });
  const page = await context.newPage();
  const h = harness(page);
  let stage = 'Act I';
  try {
    await page.goto(url('?test&fresh'));
    await enterHeatLane(page, h, route);
    stage = 'heat lane';
    await h.action(89);
    assert.match(await page.locator('#street-line').innerText(), /жетон|тепл|батаре/i);
    await h.screenshot('room3-' + route);
    await h.dismissStreet();
    await h.action(368);
    await h.scene('memory', 4);
    stage = 'lift room';
    if (route === 'paper') {
      await h.action(108);
      assert.equal((await h.state()).y, 124);
      await h.action(228);
    } else {
      await h.walk(235);
      await page.keyboard.down('ShiftLeft');
      try {
        await page.waitForFunction(() => window.jd.state.chronoActive);
        await h.interact();
      } finally { await page.keyboard.up('ShiftLeft'); }
      assert.equal((await h.state()).y, 186);
    }
    assert.equal((await h.state()).trialRoute, route);
    assert.equal((await h.state()).route, null, 'lifting/panel is provisional before the exit');
    assert.match(await page.locator('#memory-note').innerText(), sourceLine[route]);
    await h.screenshot('room4-' + route);
    if (route === 'paper') {
      await h.action(315);
      assert.equal((await h.state()).y, 186);
    }
    await h.action(368);
    await h.scene('memory', 5);
    stage = 'archive reload';
    await h.checkpoint('memory', 5, route);
    await page.goto(url('?test'));
    await h.scene('memory', 5);
    assert.equal((await h.state()).route, route);
    assert.equal((await h.state()).timestamps, false);
    assert.equal((await h.state()).ledger.receipt, true);
    assert.equal((await h.state()).ledger.damage, route === 'auto');
    await h.action(182);
    assert.equal((await h.state()).trialTimestamps, true);
    assert.equal((await h.state()).timestamps, false);
    const reader = await page.locator('#memory-note').innerText();
    assert.match(reader, /21:14/);
    assert.match(reader, /21:19/);
    assert.match(reader, /независим[а-яё]*\s+журнал/i);
    await h.action(368);
    await h.scene('review', 5);
    stage = 'Act II recap';
    const transcript = [];
    let shot = false;
    for (let i = 0; i < 16 && (await h.state()).phase === 'review'; i++) {
      const row = await page.locator('#line').innerText();
      transcript.push(row);
      if (!shot && recapSource[route].test(row)) {
        shot = true;
        await h.screenshot('recap-' + route);
      }
      await h.advance();
    }
    await h.scene('done', 5);
    const text = transcript.join('\n');
    assert.equal(transcript.length, 5, 'recap plays each authored line once and never returns to the first line after Enter');
    assert.equal(new Set(transcript).size, 5, 'no repeated recap lines');
    assert.ok(shot, 'recap must name the chosen source');
    assert.doesNotMatch(text, recapSource[route === 'paper' ? 'auto' : 'paper'], 'do not imply the unplayed source was collected');
    assert.match(text, /21:14/);
    assert.match(text, /21:19/);
    assert.match(text, /независим[а-яё]*\s+журнал/i);
    assert.match(text, /не доказыва|не указыва|не подтвержда|не устанавлива|не знаем почему|кто.{0,62}не |чь[яеё].{0,48}не /i);
    assert.equal((await h.state()).timestamps, true);
    await h.checkpoint('done', 5, route);
    await page.reload();
    await h.scene('done', 5);
    assert.equal((await h.state()).route, route);
    assert.equal((await h.state()).timestamps, true);
    assert.deepEqual(h.errors, [], 'unhandled browser errors');
    console.log(route + ': Act I → Act II via keyboard; archive/recap/reload pass\n' + text);
    return { route, reader, routeLine: transcript.find(row => recapSource[route].test(row)) };
  } catch (error) {
    const view = await h.state().catch(() => null);
    throw new Error(route + ' / ' + stage + ': ' + error.message + '\nstate=' + JSON.stringify(view), { cause: error });
  } finally {
    await context.close();
  }
}

async function checkMobile() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const h = harness(page);
  try {
    await page.goto(url('?test&fresh&act=2'));
    await page.waitForFunction(() => window.jd?.state.room === 3);
    for (let i = 0; i < 12 && (await h.state()).phase === 'interview'; i++) await page.locator('#game').tap({position:{x:205,y:72}});
    await h.scene('memory', 3);
    const strip = page.locator('#controls');
    const button = strip.getByRole('button', { name: 'Вправо', exact: true });
    const rect = await button.boundingBox();
    assert.ok(rect && rect.height >= 42, 'touch control has a usable height');
    assert.equal(await strip.getByRole('button', { name: 'Действие', exact: true }).isVisible(), true);
    const w = await page.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth]);
    assert.equal(w[0], w[1], 'no horizontal scrolling on a 390px mobile viewport');
    const stage = await page.locator('#game').boundingBox();
    assert.ok(stage && Math.abs(stage.width / stage.height - 16 / 9) < .05, 'mobile preserves the scene aspect ratio');
    const cdp = await context.newCDPSession(page);
    const point = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    try {
      await page.waitForFunction(() => window.jd.state.x >= 89);
    } finally {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await strip.getByRole('button', { name: 'Действие', exact: true }).tap();
    assert.match(await page.locator('#street-line').innerText(), /жетон|тепл|батаре/i);
    await h.screenshot('room3-mobile');
    assert.deepEqual(h.errors, [], 'unhandled mobile browser errors');
    console.log('Mobile 390px: no overflow, stage ratio and real touch movement/action pass');
  } finally {
    await context.close();
  }
}

try {
  await mkdir(output, { recursive: true });
  if (server) await server.listen();
  browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
  const outcomes = await Promise.allSettled([checkRoute('paper'), checkRoute('auto'), checkMobile()]);
  const failures = outcomes.filter(result => result.status === 'rejected');
  if (failures.length) throw new AggregateError(failures.map(result => result.reason), 'Act II browser journey failed');
  assert.equal(outcomes[0].value.reader, outcomes[1].value.reader, 'independent archive text is not a route-dependent fact');
  assert.notEqual(outcomes[0].value.routeLine, outcomes[1].value.routeLine, 'recaps distinguish the chosen route');
  console.log('Verified both routes share the same independent archive facts.');
} finally {
  await browser?.close();
  await server?.close();
}
