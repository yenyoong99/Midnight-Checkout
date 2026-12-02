// Inspection card and the "E · Object" prompt. UI only: the machine records the inspection, the world decides what is in reach.
import { OBJECT_BY_ID, describe } from '../world/objects.js';

export function createInspect({ root, title, text, closeBtn, onOpenChange = () => {} }) {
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
  function open(id, state, ctx) {
    const o = OBJECT_BY_ID[id];
    if (!o) return;
    openId = id;
    title.textContent = o.name;
    text.textContent = describe(id, state, ctx);
    root.hidden = false;
    returnFocus = document.activeElement !== document.body ? document.activeElement : null;
    closeBtn.focus({ preventScroll: true });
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
      const label = `${coarse.matches ? 'Tap' : 'E'} · ${obj.name}`;
      if (shown !== obj.id) {
        el.hidden = false;
        el.innerHTML = `<kbd>${coarse.matches ? 'Tap' : 'E'}</kbd> ${obj.name}`;
        el.setAttribute('aria-label', `Inspect ${obj.name}`);
        el.title = label;
        shown = obj.id;
      }
      if (anchor) el.style.transform = `translate(${Math.round(anchor.x)}px, ${Math.round(anchor.y)}px) translate(-50%, -100%)`;
    },
  };
}
