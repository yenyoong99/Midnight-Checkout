// The night report dialog and the achievements list (title screen). UI only.
import { ACHIEVEMENTS } from '../report.js';
import { t } from '../i18n.js';

export function achievementList(ul, earned, fresh = []) {
  ul.replaceChildren(...ACHIEVEMENTS.map((a) => {
    const li = document.createElement('li');
    const got = earned.includes(a.id);
    li.className = `${got ? 'got' : 'locked'}${fresh.includes(a.id) ? ' fresh' : ''}`;
    li.innerHTML = `<span class="ach-mark" aria-hidden="true">${got ? '★' : '☆'}</span><span><b></b><br><small></small></span>`;
    li.querySelector('b').textContent = got ? t(a.title) : t('{title} (locked)', { title: a.title });
    li.querySelector('small').textContent = t(a.text) + (fresh.includes(a.id) ? ` ${t('New tonight.')}` : '');
    return li;
  }));
}

export function createReport({ root, onReplay, onOpenChange = () => {} }) {
  const $ = (id) => document.getElementById(id);
  let returnFocus = null;
  function show(report, earned, fresh) {
    $('reportEnding').textContent = `${t(report.ending.title)}. ${t(report.ending.line)}`;
    $('reportRows').replaceChildren(...report.rows.map(([k, v]) => {
      const tr = document.createElement('tr');
      tr.innerHTML = '<th scope="row"></th><td></td>';
      tr.firstChild.textContent = t(k); tr.lastChild.textContent = t(v);
      return tr;
    }));
    $('reportCount').textContent = `${earned.length} / ${ACHIEVEMENTS.length}`;
    achievementList($('reportAch'), earned, fresh);
    returnFocus = document.activeElement;
    root.hidden = false;
    onOpenChange(true);
    $('reportReplay').focus({ preventScroll: true });
  }
  function close() {
    if (root.hidden) return false;
    root.hidden = true;
    onOpenChange(false);
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    return true;
  }
  $('reportClose').addEventListener('click', close);
  $('reportReplay').addEventListener('click', () => { close(); onReplay(); });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } e.stopPropagation(); });
  return { show, close, get isOpen() { return !root.hidden; } };
}
