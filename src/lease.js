import { T, CLAUSE2 } from './timing.js';
import { PLAYER, landlordOf } from './rules.js';

const NAMES = { [PLAYER]: 'Guest', ghost: 'Ghost' };
const $ = (id) => document.getElementById(id);

export function createLease({ send, getScale, onWrite }) {
  const el = {
    c1word: $('c1word'), clause1: $('clause1'), clause2: $('clause2'), c2text: $('c2text'), ruling: $('ruling'),
    tryBtn: $('tryBtn'), swapBtn: $('swapBtn'), stamp: $('stamp'), replay: $('replayBtn'), lease: $('lease'),
    sigTenant: $('sigTenant'), sigLandlord: $('sigLandlord'), live: $('live'),
  };
  let typer = null;
  let lastKeyboard = false;
  addEventListener('keydown', () => { lastKeyboard = true; }, true);
  addEventListener('pointerdown', () => { lastKeyboard = false; }, true);
  const focusIf = (node) => { if (lastKeyboard && !node.hidden && !node.disabled) node.focus({ preventScroll: true }); };
  const say = (t) => { el.live.textContent = t; };
  const fmt = (s) => s.replace('TENANT', '<strong>TENANT</strong>');

  function lockedWord() {
    el.c1word.innerHTML = '<button class="hot" type="button" id="lockedBtn">LOCKED</button>';
    $('lockedBtn').addEventListener('click', () => send('UNLOCK'));
  }
  const unlockedWord = () => { el.c1word.innerHTML = '<s class="struck">LOCKED</s> <span class="written">UNLOCKED</span>'; };

  function setSigs(ctx, animate) {
    el.sigTenant.textContent = NAMES[ctx.tenant];
    el.sigLandlord.textContent = NAMES[landlordOf(ctx)];
    if (!animate) return;
    for (const n of [el.sigTenant, el.sigLandlord]) { n.classList.remove('swapped'); void n.offsetWidth; n.classList.add('swapped'); }
  }

  function stopTyper() { if (typer) { clearInterval(typer); typer = null; } }
  function typeClause() {
    stopTyper();
    const scale = getScale();
    if (scale < 0.1) { el.c2text.innerHTML = fmt(CLAUSE2); return; }
    let i = 0;
    el.c2text.innerHTML = '';
    typer = setInterval(() => {
      i++;
      el.c2text.innerHTML = fmt(CLAUSE2.slice(0, i)) + '<span class="caret"></span>';
      onWrite();
      if (i >= CLAUSE2.length) { stopTyper(); el.c2text.innerHTML = fmt(CLAUSE2); }
    }, T.typeChar * scale);
  }

  // The ruling note names who the door stopped and which clause did it.
  function ruling(ctx, state) {
    if (!ctx.blocked) return '';
    let t = `Blocked: ${NAMES[ctx.blocked]} (TENANT), clause 2.`;
    if (state === 'bumped' || state === 'done') t += ` ${NAMES[landlordOf(ctx)]} (LANDLORD) may leave.`;
    return t;
  }

  function showActions({ tryOn, swapOn, enabled }) {
    el.tryBtn.hidden = !tryOn;
    el.swapBtn.hidden = !swapOn;
    el.tryBtn.disabled = !enabled;
    el.swapBtn.disabled = !enabled;
  }

  function reset(ctx) {
    stopTyper();
    lockedWord();
    el.clause2.classList.add('pending');
    el.clause2.classList.remove('blocked');
    el.clause1.classList.add('latest');
    el.clause2.classList.remove('latest');
    el.c2text.textContent = '';
    el.ruling.textContent = '';
    showActions({ tryOn: false, swapOn: false, enabled: true });
    el.stamp.classList.remove('on');
    el.lease.dataset.state = 'locked';
    setSigs(ctx, false);
  }

  el.tryBtn.addEventListener('click', () => send('TRY'));
  el.swapBtn.addEventListener('click', () => send('SWAP'));
  el.replay.addEventListener('click', () => send('REPLAY'));

  return {
    reset,
    update({ state, ctx, prev }) {
      el.lease.dataset.state = state;
      el.replay.classList.toggle('show', state !== 'locked');
      el.replay.tabIndex = state === 'locked' ? -1 : 0;
      if (state === 'locked') { reset(ctx); say('Lease reset.'); return; }

      el.ruling.textContent = ruling(ctx, state);
      el.clause2.classList.toggle('blocked', Boolean(ctx.blocked));

      if (state === 'unlocking') { unlockedWord(); say('Door unlocked.'); }
      if (state === 'writing') {
        el.clause2.classList.remove('pending');
        el.clause1.classList.remove('latest');
        el.clause2.classList.add('latest');
        typeClause();
      }
      if (state === 'ghost') {
        showActions({ tryOn: true, swapOn: true, enabled: true });
        if (prev === 'writing') {
          say('A ghost stands behind you. The lease says the tenant may not leave. Try the door, or swap signatures.');
          focusIf(el.swapBtn);
        } else {
          say(ruling(ctx, state));
          focusIf(el.tryBtn);
        }
      }
      if (state === 'trying') { showActions({ tryOn: true, swapOn: true, enabled: false }); say('You try the door.'); }
      if (state === 'tryBumped') say(ruling(ctx, state));
      if (state === 'swapping') {
        showActions({ tryOn: false, swapOn: true, enabled: false });
        setSigs(ctx, true);
        say('Signatures swapped. The ghost is now the tenant.');
      }
      if (state === 'escaping') showActions({ tryOn: false, swapOn: false, enabled: false });
      if (state === 'bumped') say(ruling(ctx, state));
      if (state === 'done') { el.stamp.classList.add('on'); say('Checked out.'); focusIf(el.replay); }
    },
  };
}
