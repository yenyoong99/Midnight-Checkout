// Language: English (the source) or Chinese. Every sentence the player sees goes through t() at the moment it is
// shown, keyed by its English text, so story state (the machine ctx, lease history, notebook lines) stays in one
// language and a missing translation simply falls back to English. Chinese strings live in i18n-zh.js.
import { ZH } from './i18n-zh.js';

export const LANGS = { en: 'English', zh: '中文' };
let lang = 'en';
try { if (globalThis.localStorage?.getItem('mc-lang') === 'zh') lang = 'zh'; } catch { /* storage blocked */ }
const listeners = new Set();

export const getLang = () => lang;
export function setLang(l) {
  lang = l === 'zh' ? 'zh' : 'en';
  try { globalThis.localStorage?.setItem('mc-lang', lang); } catch { /* storage blocked */ }
  if (globalThis.document) document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en';
  listeners.forEach((fn) => fn(lang));
}
export const onLang = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

// t('Hello {name}', { name }) -> the translation with the values filled in (values are translated too when they
// are known sentences, so a name or a floor coming from data reads in the same language)
export function t(s, vars) {
  if (s === null || s === undefined || s === '') return s ?? '';
  const key = String(s);
  let out = lang === 'zh' ? ZH[key] ?? key : key;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? (lang === 'zh' ? ZH[String(vars[k])] ?? String(vars[k]) : String(vars[k])) : m));
  return out;
}
export const hasZh = (s) => Object.hasOwn(ZH, s);

// Static text in index.html: each text node (and aria-label / title / placeholder) is translated from the English it
// had when the page loaded. Called once at start and on every language change.
const ORIGINAL = new WeakMap();
const ATTRS = ['aria-label', 'title'];
export function translatePage(root = document.body) {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.parentElement?.closest('[data-i18n-skip], script, style')) continue;
    if (!ORIGINAL.has(n)) ORIGINAL.set(n, n.nodeValue);
    const src = ORIGINAL.get(n), core = src.trim();
    if (!core || !/[A-Za-z]/.test(core)) continue;
    const out = t(core);
    // Chinese does not put spaces around words: drop the English spacing around a translated piece
    n.nodeValue = /[\u4e00-\u9fff]/.test(out) ? out : src.replace(core, out);
  }
  for (const el of root.querySelectorAll('[aria-label], [title]')) {
    if (el.closest('[data-i18n-skip]')) continue;
    for (const a of ATTRS) {
      if (!el.hasAttribute(a)) continue;
      const k = a === 'title' ? 'i18nTitle' : 'i18nLabel';
      if (!el.dataset[k]) el.dataset[k] = el.getAttribute(a);
      el.setAttribute(a, t(el.dataset[k]));
    }
  }
}
