// Inspection card and the "E · Object" prompt. UI only: the machine records the inspection, the world decides what is in reach.
import { OBJECT_BY_ID, describe, actionsFor } from '../world/objects.js';
import { EVIDENCE, ITEMS } from '../clues.js';
import { t } from '../i18n.js';

// what an inspection added, as one readable line (R12.2: new evidence is added automatically)
export function foundLine(before, after) {
  const ev = after.evidence.filter((e) => !before.evidence.includes(e)).map((e) => t(EVIDENCE[e].title));
  const it = after.items.filter((i) => !before.items.includes(i)).map((i) => t(ITEMS[i].name));
  const parts = [];
  if (ev.length) parts.push(t('Notebook: {list}', { list: ev.join(t(', ')) }));
  if (it.length) parts.push(t('Items: {list}', { list: it.join(t(', ')) }));
  return parts.length ? t('Added to your case file. {parts}.', { parts: parts.join(t('. ')) }) : '';
}

export function createInspect({ root, title, text, closeBtn, found, actions, onAction = () => false, onOpenChange = () => {} }) {
  let openId = null;
  let returnFocus = null;

  function close() {
    if (!openId) return;
    openId = null;
    root.hidden = true;
    onOpenChange(false);
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }
  function fill(id, state, ctx, line) {
    title.textContent = t(OBJECT_BY_ID[id].name);
    text.textContent = t(describe(id, state, ctx));
    found.textContent = line || '';
    found.hidden = !line;
    actions.replaceChildren(...actionsFor(id, state, ctx).map((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hot';
      b.textContent = t(a.label);
      b.addEventListener('click', () => {
        const res = onAction(a);
        if (!res) return;
        fill(id, res.state, res.ctx, t(a.done));
        closeBtn.focus({ preventScroll: true });
      });
      return b;
    }));
  }
  function open(id, state, ctx, line = '') {
    const o = OBJECT_BY_ID[id];
    if (!o) return;
    openId = id;
    fill(id, state, ctx, line);
    root.hidden = false;
    returnFocus = document.activeElement !== document.body ? document.activeElement : null;
    (actions.querySelector('button') || closeBtn).focus({ preventScroll: true });
    onOpenChange(true);
  }
  closeBtn.addEventListener('click', close);
  return {
    open, close,
    get isOpen() { return Boolean(openId); },
  };
}

export function createPrompt({ el, onPress }) {
  const coarse = matchMedia('(pointer: coarse)');
  let shown = null;
  el.addEventListener('click', () => onPress());
  return {
    // anchor: css px in the game container, or null for the bottom-centre fallback
    update(obj, anchor, blocked) {
      if (!obj || blocked) {
        if (shown !== null) { el.hidden = true; shown = null; }
        return;
      }
      const key = coarse.matches ? t('Tap') : 'E', name = t(obj.name);
      const label = `${key} · ${name}`;
      if (shown !== obj.id) {
        el.hidden = false;
        el.innerHTML = `<kbd>${key}</kbd> ${name}`;
        el.setAttribute('aria-label', t('Inspect {name}', { name }));
        el.title = label;
        shown = obj.id;
      }
      if (anchor) el.style.transform = `translate(${Math.round(anchor.x)}px, ${Math.round(anchor.y)}px) translate(-50%, -100%)`;
    },
  };
}
