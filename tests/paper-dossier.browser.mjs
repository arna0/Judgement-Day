import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const html = '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>' +
  '<body><main id="game" class="game"><canvas width="384" height="216"></canvas>' +
  '<section id="dossier" class="dossier" role="dialog" aria-modal="true" aria-labelledby="dossier-title" hidden>Старый экран</section></main>' +
  '<script type="module">try { await import("/src/style.css"); const { mountPaperDossier } = await import("/src/paper-dossier.ts");' +
  'const root = document.getElementById("dossier"); mountPaperDossier(root); mountPaperDossier(root); root.hidden = false;' +
  'window.fixture = { ok: true }; } catch(error) { window.fixture = { ok: false, message: String(error) }; }</script></body></html>';
const required = [
  'dossier-close', 'dossier-title', 'dossier-summary', 'dossier-route', 'implant-choice', 'quiet', 'force',
  'implant-note', 'mute', 'reduce', 'gray', 'reset', 'reset-confirm', 'erase', 'cancel-reset', 'save-status',
  'paper-time', 'paper-witness', 'paper-exhibit', 'paper-chip',
];

const server = await createServer({ server: { host: '127.0.0.1', port: 4191, strictPort: true } });
const browserPath = process.env.CHROMIUM || (existsSync('/tmp/chromium') ? '/tmp/chromium' : undefined);
const evidence = process.env.JD_PAPER_OUTPUT;
if (evidence) await mkdir(evidence, { recursive: true });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-sandbox'] });
  for (const viewport of [{ width: 1100, height: 760 }, { width: 390, height: 844 }]) {
    const mobile = viewport.width === 390;
    const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/fixture-paper.html', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
    await page.goto('http://127.0.0.1:4191/fixture-paper.html');
    await page.waitForFunction(() => !!window.fixture, undefined, { timeout: 4_000 });
    const result = await page.evaluate(() => window.fixture);
    assert.equal(result.ok, true, 'mounted implementation: ' + (result.message ?? ''));
    const root = page.locator('#dossier.paper-dossier');
    const materials = root.getByRole('tab', { name: 'Материалы', exact: true });
    const medcard = root.getByRole('tab', { name: 'Медкарта', exact: true });
    const panel = title => root.getByRole('tabpanel', { name: title, exact: true });
    for (const id of required) assert.equal(await root.locator('#' + id).count(), 1, 'host contract for #' + id);
    assert.equal(await root.getByRole('tablist').count(), 1);
    assert.equal(await materials.getAttribute('aria-selected'), 'true');
    assert.equal(await medcard.getAttribute('tabindex'), '-1');
    assert.equal(await panel('Материалы').isVisible(), true);
    assert.equal(await panel('Медкарта').isVisible(), false);
    assert.match(await root.innerText(), /ДЕЛО № 04-16/u);
    if (evidence) {
      await root.evaluate(el => {
        const items = { 'paper-time': '21:14 / 21:19', 'paper-witness': 'Ада', 'paper-exhibit': 'Оборот квитанции', 'dossier-route': 'Источник: бумажный журнал.' };
        for (const [id, value] of Object.entries(items)) el.querySelector('#' + id).textContent = value;
      });
      await page.screenshot({ path: join(evidence, 'materials-' + viewport.width + '.png') });
    }
    await materials.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await medcard.getAttribute('aria-selected'), 'true');
    assert.equal(await medcard.evaluate(el => el === document.activeElement), true);
    assert.equal(await panel('Материалы').isVisible(), false);
    assert.equal(await panel('Медкарта').isVisible(), true);
    assert.equal(await root.locator('#quiet').isVisible(), true);
    assert.equal(await root.locator('#mute').isVisible(), true, 'shared footer is reachable on both tabs');
    if (evidence) await page.screenshot({ path: join(evidence, 'medcard-' + viewport.width + '.png') });
    await page.keyboard.press('Home');
    assert.equal(await materials.getAttribute('aria-selected'), 'true');
    await page.keyboard.press('End');
    assert.equal(await medcard.getAttribute('aria-selected'), 'true');
    if (mobile) await materials.tap();
    else await page.keyboard.press('ArrowLeft');
    assert.equal(await materials.getAttribute('aria-selected'), 'true');
    assert.equal(await root.locator('#reset-confirm').isVisible(), false, 'nothing destructive opens on mount');
    assert.equal(await root.locator('#erase').isVisible(), false);
    if (mobile) {
      await root.locator('#paper-exhibit').evaluate(el => { el.textContent = 'Длинное показание. '.repeat(75); });
      const metric = await root.evaluate(el => {
        const scroller = el.querySelector('.paper-pages');
        scroller.scrollTop = 32;
        return {
          stage: document.getElementById('game').getBoundingClientRect().height, bounds: el.getBoundingClientRect().toJSON(),
          controls: el.querySelector('#reset').getBoundingClientRect().toJSON(), scroll: scroller.scrollTop,
          bodyHeight: document.documentElement.scrollHeight, viewportHeight: document.documentElement.clientHeight,
          bodyWidth: document.documentElement.scrollWidth, viewportWidth: document.documentElement.clientWidth,
          fill: getComputedStyle(el).backgroundColor,
        };
      });
      assert.ok(metric.stage <= 220);
      assert.ok(metric.bounds.height <= metric.stage && metric.controls.bottom <= metric.bounds.bottom);
      assert.equal(metric.bodyHeight, metric.viewportHeight);
      assert.equal(metric.bodyWidth, metric.viewportWidth);
      assert.ok(metric.scroll > 0, 'long content scrolls inside the paper, not the document');
      assert.match(metric.fill, /223, 211, 184|232, 223, 200/);
    }
    assert.deepEqual(errors, []);
    console.log(viewport.width + 'px: tabs, navigation, host IDs, and compact layout passed');
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
