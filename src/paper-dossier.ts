import './paper-dossier.css';

const sheet = `
  <header class="paper-head">
    <span class="paper-clip" aria-hidden="true"></span>
    <div class="paper-heading">
      <p class="paper-kicker">ВНУТРЕННИЙ АРХИВ / 04–16</p>
      <h1 id="dossier-title">Папка дела</h1>
    </div>
    <span class="paper-stamp">ДЕЛО № 04-16</span>
    <button id="dossier-close" class="paper-close" type="button" aria-label="Закрыть досье" title="Закрыть досье · Esc">×</button>
  </header>
  <div class="paper-tabs" role="tablist" aria-label="Разделы досье">
    <button id="paper-tab-materials" class="paper-tab" type="button" role="tab" aria-selected="true" aria-controls="paper-materials" tabindex="0">Материалы</button>
    <button id="paper-tab-medcard" class="paper-tab" type="button" role="tab" aria-selected="false" aria-controls="paper-medcard" tabindex="-1">Медкарта</button>
  </div>
  <div class="paper-pages">
    <section id="paper-materials" class="paper-panel" role="tabpanel" aria-labelledby="paper-tab-materials" tabindex="0">
      <p class="paper-kicker paper-form-line">СВЕРКА · ПРИЛОЖЕНИЕ А</p>
      <dl class="paper-facts">
        <div><dt>Время</dt><dd id="paper-time">Не сверено.</dd></div>
        <div><dt>Свидетель</dt><dd id="paper-witness">Имя не записано.</dd></div>
        <div class="paper-evidence"><dt>Улика</dt><dd id="paper-exhibit">Копия не подтверждена.</dd></div>
      </dl>
      <p id="dossier-route" class="paper-route">Источник не зафиксирован.</p>
      <p id="dossier-summary" class="dossier-summary"></p>
      <div class="paper-marginalia" aria-hidden="true"><span>КОПИЯ / ЛИСТ 01</span><span class="paper-redactions"><i></i><i></i></span></div>
    </section>
    <section id="paper-medcard" class="paper-panel" role="tabpanel" aria-labelledby="paper-tab-medcard" tabindex="0" hidden>
      <p class="paper-kicker paper-form-line">ВЫПИСКА · ИМПЛАНТЫ</p>
      <dl class="paper-facts paper-chip-row"><div><dt>Активный чип</dt><dd id="paper-chip">Тихий шаг</dd></div></dl>
      <div id="implant-choice" class="implants">
        <button id="quiet" type="button" aria-pressed="false">01 · Тихий шаг</button>
        <button id="force" type="button" aria-pressed="false">02 · Берсерк-М2</button>
      </div>
      <p id="implant-note" class="quiet-text"></p>
      <div class="paper-marginalia" aria-hidden="true"><span>ВЫПИСКА / ЛИСТ 02</span><span class="paper-redactions"><i></i><i></i></span></div>
    </section>
  </div>
  <footer class="paper-footer">
    <div class="settings paper-settings" role="group" aria-label="Настройки игры">
      <label><input id="mute" type="checkbox">Без звука</label>
      <label><input id="reduce" type="checkbox">Без эффектов</label>
      <label><input id="gray" type="checkbox">Серый макет</label>
      <button id="reset" type="button">С начала</button>
    </div>
    <p id="save-status" role="status"></p>
  </footer>
  <div id="reset-confirm" class="reset-confirm paper-reset" role="group" aria-labelledby="paper-reset-question" hidden>
    <p id="paper-reset-question">Стереть текущий проход?</p>
    <p class="paper-reset-note">Локальное сохранение будет удалено.</p>
    <button id="cancel-reset" type="button">Отмена</button>
    <button id="erase" type="button">Стереть</button>
  </div>
`;
const mounted = new WeakSet<HTMLElement>();

export function mountPaperDossier(root: HTMLElement): void {
  if (mounted.has(root)) return;
  mounted.add(root);
  root.classList.add('paper-dossier');
  root.innerHTML = sheet;

  const tablist = root.querySelector<HTMLElement>('.paper-tabs')!;
  const tabs = Array.from(tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const panels = tabs.map(tab => root.querySelector<HTMLElement>('#' + tab.getAttribute('aria-controls'))!);
  const pages = root.querySelector<HTMLElement>('.paper-pages')!;
  let active = 0;

  function select(index: number): void {
    if (active !== index) {
      active = index;
      tabs.forEach((tab, i) => {
        const selected = i === index;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        panels[i].hidden = !selected;
      });
      pages.scrollTop = 0;
    }
    tabs[index].focus({ preventScroll: true });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      let next: number;
      if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      else if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      event.stopPropagation();
      select(next);
    });
  });
}
