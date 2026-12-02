import { T, CLAUSE2 } from './timing.js';
import { PLAYER, landlordOf } from './rules.js';

const NAMES = { [PLAYER]: 'Guest', ghost: 'Ghost' };
const $ = (id) => document.getElementById(id);

export function createLease({ send, getScale, onWrite }) {
  const el = {
    c1word: $('c1word'), clause2: $('clause2'), c2text: $('c2text'),
    swap: $('swapBtn'), stamp: $('stamp'), replay: $('replayBtn'), lease: $('lease'),
    sigTenant: $('sigTenant'), sigLandlord: $('sigLandlord'), sigs: $('sigs'), live: $('live'),
  };
  let typer = null;
  let lastKeyboard = false;
  addEventListener('keydown', () => { lastKeyboard = true; }, true);
  addEventListener('pointerdown', () => { lastKeyboard = false; }, true);

  const focusIf = (node) => { if (lastKeyboard) node.focus({ preventScroll: true }); };

  function lockedWord() {
    el.c1word.innerHTML = '<button class="hot" type="button" id="lockedBtn">LOCKED</button>';
    $('lockedBtn').addEventListener('click', () => send('UNLOCK'));
  }
  function unlockedWord() {
    el.c1word.innerHTML = '<s class="struck">LOCKED</s> <span class="written">UNLOCKED</span>';
  }
  function setSigs(ctx, animate) {
    const tenant = NAMES[ctx.tenant];
    const landlord = NAMES[landlordOf(ctx)];
    el.sigTenant.textContent = tenant;
    el.sigLandlord.textContent = landlord;
    if (animate) {
      for (const n of [el.sigTenant, el.sigLandlord]) {
        n.classList.remove('swapped');
        void n.offsetWidth;
        n.classList.add('swapped');
      }
    }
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
  const fmt = (s) => s.replace('TENANT', '<strong>TENANT</strong>');

  function reset(ctx) {
    stopTyper();
    lockedWord();
    el.clause2.hidden = true;
    el.c2text.textContent = '';
    el.swap.hidden = true;
    el.swap.disabled = false;
    el.stamp.classList.remove('on');
    el.lease.dataset.state = 'locked';
    setSigs(ctx, false);
  }

  el.swap.addEventListener('click', () => send('SWAP'));
  el.replay.addEventListener('click', () => send('REPLAY'));

  const say = (t) => { el.live.textContent = t; };

  return {
    reset,
    update({ state, ctx, prev }) {
      el.lease.dataset.state = state;
      el.replay.classList.toggle('show', state !== 'locked');
      el.replay.tabIndex = state === 'locked' ? -1 : 0;
      if (state === 'locked') { reset(ctx); say('Lease reset.'); return; }
      if (state === 'unlocking') { unlockedWord(); say('Door unlocked.'); }
      if (state === 'writing') { el.clause2.hidden = false; typeClause(); }
      if (state === 'ghost') {
        el.swap.hidden = false;
        say('A ghost stands behind you. The lease says the tenant may not leave. Swap signatures.');
        focusIf(el.swap);
      }
      if (state === 'swapping') { el.swap.disabled = true; setSigs(ctx, true); say('Signatures swapped. The ghost is now the tenant.'); }
      if (state === 'escaping') { el.swap.hidden = true; }
      if (state === 'done') { el.stamp.classList.add('on'); say('Checked out.'); focusIf(el.replay); }
    },
  };
}
