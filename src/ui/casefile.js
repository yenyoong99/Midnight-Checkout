// Case file (R12): Items, Evidence (compare to combine), Notes, Lease history. UI only: it reads ctx and sends
// COMBINE / CODE to the machine; nothing here changes story state directly.
import { EVIDENCE, ITEMS, iconPalette, combine, notebook } from '../clues.js';
import { t } from '../i18n.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const TABS = ['Items', 'Evidence', 'Notes', 'Lease'];

function iconCanvas(rows) {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 8;
  c.className = 'icon';
  const g = c.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = iconPalette[ch]; g.fillRect(x, y, 1, 1); } }));
  return c;
}

export function createCaseFile({ send, getCtx, canOpen, onOpenChange = () => {}, say = () => {} }) {
  const $ = (id) => document.getElementById(id);
  const el = {
    panel: $('casePanel'), close: $('caseClose'), itemsBtn: $('itemsBtn'), notesBtn: $('notesBtn'),
    itemsCount: $('itemsCount'), notesCount: $('notesCount'),
    tabs: Object.fromEntries(TABS.map((t) => [t, $(`tab${t}`)])),
    panes: Object.fromEntries(TABS.map((t) => [t, $(`pane${t}`)])),
  };
  let tab = 'Items';
  let selected = new Set();
  let itemOpen = null;
  let message = '';
  let returnFocus = null;
  const seen = { items: 0, notes: 0 };

  const isOpen = () => !el.panel.hidden;
  const notesTotal = (c) => c.evidence.length + c.insights.length;

  function renderItems(c) {
    const pane = el.panes.Items;
    if (!c.items.length) { pane.innerHTML = `<p class="empty">${esc(t('Nothing yet. Look at things twice: some of them hide more.'))}</p>`; return; }
    pane.innerHTML = '<ul class="item-grid"></ul><div class="item-detail" id="itemDetail"></div>';
    const grid = pane.querySelector('.item-grid');
    for (const id of c.items) {
      const it = ITEMS[id];
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      b.setAttribute('aria-pressed', String(itemOpen === id));
      b.append(iconCanvas(it.icon), Object.assign(document.createElement('span'), { textContent: t(it.name) }));
      b.addEventListener('click', () => { itemOpen = itemOpen === id ? null : id; message = ''; render(); });
      li.append(b);
      grid.append(li);
    }
    const det = pane.querySelector('#itemDetail');
    if (!itemOpen || !c.items.includes(itemOpen)) return;
    const it = ITEMS[itemOpen];
    const opened = c.opened[itemOpen];
    det.innerHTML = `<h3>${esc(t(it.name))}</h3><p>${esc(t(opened ? it.textOpen : it.text))}</p>`;
    if (it.use) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'menu-btn';
      b.textContent = t(it.use);
      b.addEventListener('click', () => {
        const id = itemOpen;
        message = send('USE', { item: id }) ? t('Done. The flashlight is full again.') : t('You need the flashlight for that.');
        if (!getCtx().items.includes(id)) itemOpen = null;
        render();
        say(message);
      });
      det.append(b);
    }
    if (it.code && !opened) {
      const form = document.createElement('form');
      form.className = 'code-form';
      form.innerHTML = `<label for="codeInput">${esc(t('Dial code'))}</label><input id="codeInput" inputmode="numeric" maxlength="4" autocomplete="off" pattern="[0-9]*" size="5"><button class="menu-btn" type="submit">${esc(t('Try'))}</button>`;
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const code = form.querySelector('input').value.trim();
        if (send('CODE', { item: itemOpen, code })) { message = t('The dial clicks round and the diary falls open. New page in your notebook.'); }
        else message = t('The dial will not turn.');
        render();
        say(message);
      });
      det.append(form);
    }
    if (message) det.append(Object.assign(document.createElement('p'), { className: 'found', textContent: message }));
  }

  function renderEvidence(c, nb) {
    const pane = el.panes.Evidence;
    if (!nb.evidence.length) { pane.innerHTML = `<p class="empty">${esc(t('No evidence yet.'))}</p>`; return; }
    const cards = nb.evidence.map((e) => `
      <li class="card ${selected.has(e.id) ? 'sel' : ''}">
        <label><input type="checkbox" data-id="${e.id}" ${selected.has(e.id) ? 'checked' : ''}>
        <span class="ev-title">${esc(t(e.title))}</span>${e.date ? `<span class="ev-date">${esc(t(e.date))}</span>` : ''}</label>
        <p>${esc(t(e.text))}</p>
      </li>`).join('');
    const insights = nb.insights.map((i) => `<li class="insight ${i.kind === 'contradiction' ? 'contra' : ''}"><strong>${esc(t(i.title))}</strong><p>${esc(t(i.text))}</p></li>`).join('');
    pane.innerHTML = `
      <p class="hint-line">${esc(t('Tick two or three pieces that belong together, then compare them.'))}</p>
      <ul class="cards">${cards}</ul>
      <div class="compare"><button class="menu-btn" id="compareBtn" type="button" ${selected.size >= 2 ? '' : 'disabled'}>${esc(t('Compare'))} ${selected.size || ''}</button>
      <span class="compare-msg" role="status">${esc(message)}</span></div>
      ${insights ? `<h3>${esc(t('Insights'))}</h3><ul class="insights">${insights}</ul>` : ''}`;
    pane.querySelectorAll('input[type=checkbox]').forEach((box) => box.addEventListener('change', () => {
      if (box.checked) selected.add(box.dataset.id); else selected.delete(box.dataset.id);
      message = '';
      render();
      pane.querySelector(`input[data-id="${box.dataset.id}"]`)?.focus();
    }));
    pane.querySelector('#compareBtn').addEventListener('click', () => {
      const ids = [...selected];
      const hit = combine(ids);
      if (send('COMBINE', { ids })) { message = t('New insight: {title}.', { title: hit.title }); selected = new Set(); }
      else message = hit && getCtx().insights.includes(hit.id) ? t('You already worked that out.') : t('These do not fit together.');
      render();
      say(message);
      el.panes.Evidence.querySelector('#compareBtn')?.focus();
    });
  }

  function list(title, items, empty) {
    return `<h3>${esc(t(title))}</h3>${items.length ? `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>` : `<p class="empty">${esc(t(empty))}</p>`}`;
  }
  function renderNotes(nb) {
    el.panes.Notes.innerHTML = [
      list('Questions', nb.questions.map((q) => `${q.answered ? `<span class="tick" aria-label="${esc(t('answered'))}">✓</span> ` : ''}${esc(t(q.text))}`), ''),
      list('Important dates', nb.dates.map((x) => esc(t(x))), 'None yet.'),
      list('People', nb.identities.map((x) => esc(t(x))), ''),
      list('Ghost sightings', nb.sightings.map((x) => esc(t(x))), 'None yet.'),
      list('Observations', nb.observations.map((x) => esc(t(x))), 'None yet.'),
    ].join('');
  }
  function renderLease(nb) {
    const FLOOR = { 4: '4F Ballroom', 3: 'Room 313', 2: 'Room 213', 1: 'Lobby', 0: 'B1 Archive' };
    el.panes.Lease.innerHTML = nb.history.length
      ? `<ol class="history">${nb.history.map((h) => `<li class="${h.who}"><span class="who">${esc(t(h.who === 'ghost' ? 'Ghost' : 'Guest'))} · ${esc(t(FLOOR[h.floor] ?? ''))}</span> ${esc(t(h.text))}</li>`).join('')}</ol>`
      : `<p class="empty">${esc(t('No edits yet.'))}</p>`;
  }

  function counts(c) {
    el.itemsCount.textContent = String(c.items.length);
    el.notesCount.textContent = String(notesTotal(c));
    el.itemsBtn.classList.toggle('new', c.items.length > seen.items);
    el.notesBtn.classList.toggle('new', notesTotal(c) > seen.notes);
  }

  function render() {
    const c = getCtx();
    counts(c);
    if (!isOpen()) return;
    const nb = notebook(c);
    for (const t of TABS) {
      el.tabs[t].setAttribute('aria-selected', String(t === tab));
      el.tabs[t].tabIndex = t === tab ? 0 : -1;
      el.panes[t].hidden = t !== tab;
    }
    if (tab === 'Items') { renderItems(c); seen.items = c.items.length; }
    if (tab === 'Evidence') { renderEvidence(c, nb); seen.notes = notesTotal(c); }
    if (tab === 'Notes') renderNotes(nb);
    if (tab === 'Lease') renderLease(nb);
    counts(c);
  }

  function open(which) {
    if (!canOpen()) return false;
    if (!isOpen()) returnFocus = document.activeElement !== document.body ? document.activeElement : null;
    tab = which;
    message = '';
    el.panel.hidden = false;
    el.itemsBtn.setAttribute('aria-expanded', 'true');
    el.notesBtn.setAttribute('aria-expanded', 'true');
    onOpenChange(true);
    render();
    el.tabs[tab].focus({ preventScroll: true });
    return true;
  }
  function close() {
    if (!isOpen()) return false;
    el.panel.hidden = true;
    el.itemsBtn.setAttribute('aria-expanded', 'false');
    el.notesBtn.setAttribute('aria-expanded', 'false');
    selected = new Set();
    onOpenChange(false);
    if (returnFocus?.isConnected && !returnFocus.closest('[hidden]')) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
    return true;
  }
  const toggle = (which) => (isOpen() && tab === which ? close() : open(which));

  el.itemsBtn.addEventListener('click', () => toggle('Items'));
  el.notesBtn.addEventListener('click', () => toggle('Evidence'));
  el.close.addEventListener('click', close);
  for (const t of TABS) el.tabs[t].addEventListener('click', () => { tab = t; message = ''; render(); });
  // arrow keys move between tabs (WAI-ARIA tabs pattern)
  el.panel.querySelector('.tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    e.stopPropagation();
    tab = TABS[(TABS.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
    render();
    el.tabs[tab].focus();
  });
  // keys typed into the panel (arrows in a list, digits in the code box) must not walk the character
  el.panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || ((e.code === 'KeyI' || e.code === 'KeyJ') && e.target.tagName !== 'INPUT')) return;
    e.stopPropagation();
  });

  return {
    open, close, toggle, render,
    get isOpen() { return isOpen(); },
    reset() { seen.items = 0; seen.notes = 0; itemOpen = null; selected = new Set(); message = ''; close(); render(); },
    get counts() { return { items: Number(el.itemsCount.textContent), notes: Number(el.notesCount.textContent) }; },
  };
}
