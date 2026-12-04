// V5 R34: the puzzle dialog. UI only: it collects an answer and sends PUZZLE; the machine decides.
// Every puzzle works with keyboard (Tab, Enter, digits), mouse and touch.
import { PUZZLES, showHint } from '../puzzles.js';
import { t } from '../i18n.js';

const PATTERN_XY = (i) => [20 + (i % 3) * 40, 20 + Math.floor(i / 3) * 40];

export function createPuzzle({ send, getCtx, onOpenChange = () => {}, say = () => {} }) {
  const $ = (id) => document.getElementById(id);
  const el = { root: $('puzzle'), title: $('puzzleTitle'), text: $('puzzleText'), body: $('puzzleBody'), msg: $('puzzleMsg'), hint: $('puzzleHint'), close: $('puzzleClose') };
  let openId = null, returnFocus = null, trail = [];

  function close() {
    if (!openId) return false;
    openId = null;
    el.root.hidden = true;
    onOpenChange(false);
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
    return true;
  }
  function answer(value) {
    const res = send('PUZZLE', { id: openId, answer: value });
    const p = PUZZLES[openId], ctx = getCtx();
    if (res === 'solved') {
      el.msg.textContent = t(p.done);
      el.body.replaceChildren();
      el.close.focus({ preventScroll: true });
    } else if (res === 'wrong') {
      el.msg.textContent = t(p.wrong ?? 'Nothing happens. That is not it.');
    } else return;
    say(el.msg.textContent);
    paintHint(ctx);
  }
  function paintHint(ctx) {
    const on = openId && showHint(ctx, openId) && !ctx.solved?.[openId];
    el.hint.hidden = !on;
    if (on) el.hint.textContent = t('Hint: {text}', { text: PUZZLES[openId].hint });
  }

  function dial() {
    const f = document.createElement('form');
    f.className = 'code-form';
    f.innerHTML = `<label for="puzzleCode">${t('Code')}</label><input id="puzzleCode" inputmode="numeric" maxlength="4" autocomplete="off" pattern="[0-9]*" size="5"><button class="menu-btn" type="submit">${t('Try')}</button>`;
    f.addEventListener('submit', (e) => { e.preventDefault(); answer(f.querySelector('input').value); f.querySelector('input').select(); });
    return f;
  }
  function circuit(p) {
    const row = document.createElement('div');
    row.className = 'switches';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', t('Switches'));
    for (const o of p.options) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'switch';
      b.innerHTML = `<span class="lever" aria-hidden="true"></span>${o}`;
      b.setAttribute('aria-label', t('Switch {o}', { o }));
      b.addEventListener('click', () => { b.classList.add('flipped'); answer(o); setTimeout(() => b.classList.remove('flipped'), 500); });
      row.append(b);
    }
    return row;
  }
  function pattern(p, ctx) {
    trail = [];
    const wrap = document.createElement('div');
    wrap.className = 'pattern';
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 120 120');
    svg.setAttribute('aria-hidden', 'true');
    if (p.guide(ctx)) {
      // the old signature, pressed into the paper
      const g = document.createElementNS(NS, 'polyline');
      g.setAttribute('points', p.answers[0].split(',').map((i) => PATTERN_XY(+i).join(',')).join(' '));
      g.setAttribute('class', 'guide');
      svg.append(g);
    }
    const line = document.createElementNS(NS, 'polyline');
    line.setAttribute('class', 'ink');
    svg.append(line);
    const grid = document.createElement('div');
    grid.className = 'dots';
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', t('Signature dots, top left to bottom right'));
    const draw = () => { line.setAttribute('points', trail.map((i) => PATTERN_XY(i).join(',')).join(' ')); grid.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', trail.includes(i))); };
    for (let i = 0; i < 9; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dot';
      b.setAttribute('aria-label', t('Dot {n}', { n: i + 1 }));
      b.addEventListener('click', () => { if (!trail.includes(i)) { trail.push(i); draw(); } });
      grid.append(b);
    }
    wrap.append(svg, grid);
    const row = document.createElement('div');
    row.className = 'pattern-row';
    const clear = document.createElement('button');
    clear.type = 'button'; clear.className = 'menu-btn'; clear.textContent = t('Clear');
    clear.addEventListener('click', () => { trail = []; draw(); });
    const sign = document.createElement('button');
    sign.type = 'button'; sign.className = 'hot'; sign.textContent = t('Sign');
    sign.addEventListener('click', () => { answer(trail.slice()); if (getCtx().solved?.[openId] !== true) { trail = []; draw(); } });
    row.append(clear, sign);
    const box = document.createElement('div');
    box.append(wrap, row);
    return box;
  }

  function open(id) {
    const p = PUZZLES[id], ctx = getCtx();
    if (!p) return;
    openId = id;
    returnFocus = document.activeElement !== document.body ? document.activeElement : null;
    el.title.textContent = t(p.title);
    el.text.textContent = t(p.text);
    el.msg.textContent = '';
    el.body.replaceChildren(p.kind === 'dial' ? dial() : p.kind === 'circuit' ? circuit(p) : pattern(p, ctx));
    paintHint(ctx);
    el.root.hidden = false;
    onOpenChange(true);
    (el.body.querySelector('input, button') || el.close).focus({ preventScroll: true });
  }
  el.close.addEventListener('click', close);
  // keys typed here (digits, arrows on buttons) must not walk the character
  el.root.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
  return { open, close, get isOpen() { return Boolean(openId); } };
}
