import { T, CLAUSE2, CLAUSE3, CLAUSE213 } from './timing.js';
import { PLAYER, landlordOf } from './rules.js';
import { PREGAME } from './machine.js';

const NAMES = { [PLAYER]: 'Guest', ghost: 'Ghost' };
const TITLES = { 0: 'B1 Archive · The 1987 lease', 4: '4F Ballroom · Dance card', 3: 'Room 313 · Lease', 2: 'Room 213 · Lease', 1: 'Guest Ledger' };
const $ = (id) => document.getElementById(id);
const bold = (word) => (s) => s.replace(t(word), `<strong>${t(word)}</strong>`);

import { PUZZLES, PUZZLE_FOR_GATE, gateOpen } from './puzzles.js';
import { t } from './i18n.js';
import { DANCE, tileName } from './world/layout.js';

export function createLease({ send, getScale, onWrite, getCtx = () => null, getState = null, puzzlesOn = true }) {
  const el = {
    lease: $('lease'), title: $('leaseTitle'), replay: $('replayBtn'), live: $('live'),
    pages: { 0: $('page0'), 4: $('page4'), 3: $('page3'), 2: $('page2'), 1: $('page1') },
    burn: $('burnBtn'), ruling0: $('ruling0'), leaveBall: $('leaveBallBtn'), danceSteps: $('danceSteps'), danceMap: $('danceMap'), danceMapWrap: $('danceMapWrap'),
    // 313
    c1word: $('c1word'), clause1: $('clause1'), clause2: $('clause2'), c2text: $('c2text'), clause3: $('clause3'), c3text: $('c3text'),
    ruling: $('ruling'), tryBtn: $('tryBtn'), swapBtn: $('swapBtn'), sigTenant: $('sigTenant'), sigLandlord: $('sigLandlord'),
    // 213
    lightWord: $('lightWord'), l2: $('l2'), l2text: $('l2text'), ruling2: $('ruling2'), walkBtn: $('walkBtn'), sneakBtn: $('sneakBtn'),
    // ledger
    outCell: $('outCell'), signBtn: $('signBtn'), rowGhost: $('rowGhost'), stamp: $('stamp'),
  };

  let typer = null;
  let lastKeyboard = false;
  addEventListener('keydown', () => { lastKeyboard = true; }, true);
  addEventListener('pointerdown', () => { lastKeyboard = false; }, true);
  const focusIf = (node) => { if (lastKeyboard && node && !node.hidden && !node.disabled) node.focus({ preventScroll: true }); };
  const say = (x) => { el.live.textContent = t(x); };

  function stopTyper() { if (typer) { clearInterval(typer); typer = null; } }
  function type(node, text, fmt) {
    stopTyper();
    const scale = getScale();
    if (scale < 0.1) { node.innerHTML = fmt(text); return; }
    let i = 0;
    node.innerHTML = '';
    typer = setInterval(() => {
      i++;
      node.innerHTML = fmt(text.slice(0, i)) + '<span class="caret"></span>';
      onWrite();
      if (i >= text.length) { stopTyper(); node.innerHTML = fmt(text); }
    }, T.typeChar * scale);
  }
  const reveal = (li) => li.classList.remove('pending');
  const makeLatest = (li, ...others) => { li.classList.add('latest'); others.forEach((o) => o.classList.remove('latest')); };

  function showPage(floor) {
    for (const [k, node] of Object.entries(el.pages)) node.hidden = Number(k) !== floor;
    el.title.textContent = t(TITLES[floor]);
  }

  // ---- 313
  function lockedWord() {
    el.c1word.innerHTML = `<button class="hot" type="button" id="lockedBtn">${t('LOCKED')}</button>`;
    $('lockedBtn').addEventListener('click', () => send('UNLOCK'));
  }
  const unlockedWord = () => { el.c1word.innerHTML = `<s class="struck">${t('LOCKED')}</s> <span class="written">${t('UNLOCKED')}</span>`; };
  function setSigs(ctx, animate) {
    el.sigTenant.textContent = t(NAMES[ctx.tenant]);
    el.sigLandlord.textContent = t(NAMES[landlordOf(ctx)]);
    if (!animate) return;
    for (const n of [el.sigTenant, el.sigLandlord]) { n.classList.remove('swapped'); void n.offsetWidth; n.classList.add('swapped'); }
  }
  function ruling313(ctx, state) {
    if (!ctx.blocked || state === 'revenge' || state === 'falling') return '';
    let r = t('Blocked: {who} (TENANT), clause 2.', { who: NAMES[ctx.blocked] });
    if (state === 'bumped') r += ` ${t('{who} (LANDLORD) may leave.', { who: NAMES[landlordOf(ctx)] })}`;
    return r;
  }
  function actions313({ tryOn, swapOn, enabled }) {
    el.tryBtn.hidden = !tryOn;
    el.swapBtn.hidden = !swapOn;
    el.tryBtn.disabled = el.swapBtn.disabled = !enabled;
  }

  // ---- 213
  function lightsWord(mode) {
    if (mode === 'plain') el.lightWord.textContent = t('ON');
    if (mode === 'hot') {
      el.lightWord.innerHTML = `<button class="hot" type="button" id="lightsBtn">${t('ON')}</button>`;
      $('lightsBtn').addEventListener('click', () => gated('LIGHTS_OFF'));
      paintGates();
    }
    if (mode === 'disabled') { const b = $('lightsBtn'); if (b) b.disabled = true; }
    if (mode === 'off') el.lightWord.innerHTML = `<s class="struck">${t('ON')}</s> <span class="written">${t('OFF')}</span>`;
    if (mode === 'relit') el.lightWord.innerHTML = `<s class="struck">${t('ON')}</s> <s class="struck">${t('OFF')}</s> <span class="ghost-written">${t('ON')}</span>`;
  }
  const lightsBtn = () => $('lightsBtn');

  // ---- ledger
  function resetLedger() {
    el.outCell.innerHTML = `<button class="hot" type="button" id="signBtn" hidden>${t('Sign out')}</button>`;
    el.signBtn = $('signBtn');
    el.signBtn.addEventListener('click', () => gated('SIGN'));
    el.rowGhost.classList.add('gone');
    el.rowGhost.classList.remove('appear');
    el.stamp.classList.remove('on');
  }

  function reset(ctx) {
    stopTyper();
    showPage(3);
    lockedWord();
    for (const li of [el.clause2, el.clause3]) { li.classList.add('pending'); li.classList.remove('latest', 'blocked'); }
    el.clause1.classList.add('latest');
    el.c2text.textContent = '';
    el.c3text.textContent = '';
    el.ruling.textContent = '';
    actions313({ tryOn: false, swapOn: false, enabled: true });
    setSigs(ctx, false);
    lightsWord('plain');
    el.l2.classList.add('pending');
    el.l2text.textContent = '';
    el.ruling2.textContent = '';
    el.walkBtn.hidden = true;
    el.walkBtn.disabled = false;
    el.sneakBtn.hidden = true;
    el.sneakBtn.disabled = false;
    resetLedger();
    el.lease.dataset.state = 'locked';
  }

  el.tryBtn.addEventListener('click', () => send('TRY'));
  el.swapBtn.addEventListener('click', () => gated('SWAP'));

  // ---- V5 R34: in Hunt mode a floor's exit action waits for that floor's puzzle. The button stays focusable and
  // says why when pressed; a lock note under the clauses tells you where to look.
  const GATE_BTN = { LEAVE_BALL: () => el.leaveBall, SWAP: () => el.swapBtn, LIGHTS_OFF: () => $('lightsBtn'), SIGN: () => el.signBtn };
  const NOTE = { LEAVE_BALL: 'gate4', SWAP: 'gate3', LIGHTS_OFF: 'gate2', SIGN: 'gate1' };
  el.leaveBall.addEventListener('click', () => gated('LEAVE_BALL'));
  el.burn.addEventListener('click', () => send('BURN'));
  $('climbBtn').addEventListener('click', () => send('CLIMB'));
  function gated(event) {
    const ctx = getCtx();
    if (ctx && !gateOpen(ctx, event, puzzlesOn)) {
      const msg = t(PUZZLES[PUZZLE_FOR_GATE[event]].locked);
      $(NOTE[event]).textContent = msg;
      say(msg);
      return false;
    }
    return send(event);
  }
  function paintGates() {
    const ctx = getCtx();
    if (!ctx) return;
    // B1: the burn button needs the lease from the cabinet
    if (ctx.floor === 0) {
      const has = ctx.items.includes('lease1987');
      el.burn.disabled = !has || !['archive'].includes(getState?.() ?? 'archive');
      el.ruling0.textContent = t(ctx.burned ? 'Burned. The lease is ash.' : has ? 'You hold the original. The boiler is behind you.' : 'The original is somewhere in this archive.');
    }
    // the dance card: once the gramophone has played, the steps are written on it, ticked as you dance them
    if (ctx.dance) {
      el.danceSteps.hidden = !ctx.dance.played;
      if (ctx.dance.played) {
        const done = ctx.solved?.dance4 ? DANCE.steps.length : ctx.dance.progress;
        el.danceSteps.innerHTML = t('The last dance:') + ' ' + DANCE.steps.map((k, i) => `<span class="${i < done ? 'danced' : ''}">${tileName(k)}</span>`).join(' · ');
        // a map of the floor turned like the room on screen, the steps numbered
        el.danceMap.innerHTML = Array.from({ length: DANCE.n * DANCE.n }, (_, i) => {
          const k = DANCE.steps.indexOf(i);
          return `<span class="${k >= 0 ? (k < done ? 'step danced' : 'step') : ''}"><b>${k >= 0 ? k + 1 : ''}</b></span>`;
        }).join('');
        el.danceMap.setAttribute('aria-label', t('Dance floor map: {steps}. Row A is by the doors, column 1 by the left wall.', { steps: DANCE.steps.map((k, i) => t('step {n} {tile}', { n: i + 1, tile: tileName(k) })).join(t(', ')) }));
      }
      el.danceMapWrap.hidden = !ctx.dance.played;
    }
    for (const [event, btn] of Object.entries(GATE_BTN)) {
      const open = gateOpen(ctx, event, puzzlesOn);
      const b = btn();
      if (b) { b.classList.toggle('gated', !open); if (open) b.removeAttribute('aria-describedby'); else b.setAttribute('aria-describedby', NOTE[event]); }
      const note = $(NOTE[event]);
      if (open) note.textContent = '';
      else if (!note.textContent) note.textContent = t(PUZZLES[PUZZLE_FOR_GATE[event]].locked);
    }
  }
  el.walkBtn.addEventListener('click', () => send('WALK'));
  el.sneakBtn.addEventListener('click', () => send('SNEAK'));
  el.replay.addEventListener('click', () => send('REPLAY'));

  return {
    reset, paintGates,
    update({ state, ctx, prev }) {
      if (PREGAME.has(state)) return;
      el.lease.dataset.state = state;
      // Replay is offered everywhere except at the very start of a run (the ballroom, or 313 without the prologue)
      const atStart = state === 'ball' || (state === 'locked' && ctx.checkpoint?.state !== 'locked');
      el.replay.classList.toggle('show', !atStart);
      el.replay.tabIndex = atStart ? -1 : 0;
      if (state === 'ball') {
        showPage(4);
        el.leaveBall.disabled = false;
        say('The 4F Ballroom. The Halloween ball of 1987 is still going on. No guest leaves before the last dance.');
        paintGates();
        if (prev === 'title') focusIf(el.leaveBall);
        return;
      }
      if (state === 'toLobby') { say('You climb back up into the lobby.'); return; }
      if (['toArchive', 'archive', 'toBoiler', 'burning', 'trueOutro', 'trueDone'].includes(state)) {
        if (state === 'toArchive') { say('You unlock the hatch and climb down the ladder.'); return; }
        $('climbBtn').hidden = state !== 'archive';
        showPage(0);
        if (state === 'archive') { say('B1 Archive. The boiler roars. The ghost is here, by the fire, and does not move.'); if (prev === 'toArchive') focusIf(el.burn.disabled ? null : el.burn); }
        if (state === 'burning') { el.pages[0].classList.add('burnt'); say('The 1987 lease goes into the fire. The ghost watches it burn, and lets go.'); }
        if (state === 'trueDone') focusIf(el.replay);
        if (state === 'archive' || state === 'toArchive') el.pages[0].classList.remove('burnt');
        paintGates();
        return;
      }
      if (state === 'ballExit') { el.leaveBall.disabled = true; say('You slip out through the double doors and down the stairs.'); return; }
      if (state === 'locked') {
        reset(ctx);
        say(prev === 'title' || prev === 'ballExit' ? 'Room 313. The lease says: after midnight, the door must remain LOCKED.' : 'Lease reset.');
        if (prev === 'title' || prev === 'ballExit') focusIf($('lockedBtn'));
        return;
      }
      showPage(ctx.floor);

      if (ctx.floor === 3) {
        el.ruling.textContent = ruling313(ctx, state);
        el.clause2.classList.toggle('blocked', Boolean(ctx.blocked) && state !== 'revenge' && state !== 'falling');
      }

      switch (state) {
        // ---- 313
        case 'unlocking': unlockedWord(); say('Door unlocked.'); break;
        case 'writing':
          reveal(el.clause2); makeLatest(el.clause2, el.clause1);
          type(el.c2text, t(CLAUSE2), bold('TENANT'));
          break;
        case 'scare': say('Something is right behind you.'); break;
        case 'ghost':
          actions313({ tryOn: true, swapOn: true, enabled: true });
          if (prev === 'scare') {
            say('A ghost stands behind you. The tenant may not leave. Try the door, or swap signatures.');
            focusIf(el.swapBtn);
          } else {
            say(el.ruling.textContent);
            focusIf(el.tryBtn);
          }
          break;
        case 'trying': actions313({ tryOn: true, swapOn: true, enabled: false }); say('You try the door.'); break;
        case 'tryBumped': say(el.ruling.textContent); break;
        case 'swapping':
          actions313({ tryOn: false, swapOn: true, enabled: false });
          setSigs(ctx, true);
          say('Signatures swapped. The ghost is now the tenant.');
          break;
        case 'escaping': actions313({ tryOn: false, swapOn: false, enabled: false }); break;
        case 'bumped': say(el.ruling.textContent); break;
        case 'revenge':
          reveal(el.clause3); makeLatest(el.clause3, el.clause2);
          type(el.c3text, t(CLAUSE3), bold('LANDLORD'));
          say('The ghost adds a clause: the landlord shall go down.');
          break;
        case 'falling': say('The floor gives way.'); break;

        // ---- 213
        case 'landing':
          if (prev === 'caught') { el.sneakBtn.hidden = true; el.walkBtn.hidden = true; el.ruling2.textContent = ''; }
          lightsWord('plain'); say('You fall into Room 213. The ghost is already here, by the door.'); break;
        case 'writing2': reveal(el.l2); type(el.l2text, t(CLAUSE213), (s) => s); break;
        case 'lit':
          lightsWord('hot');
          el.walkBtn.hidden = false;
          el.walkBtn.disabled = false;
          if (prev === 'stopped') { say(el.ruling2.textContent); focusIf(el.walkBtn); }
          else if (prev === 'walking') { say('The ghost did not see you.'); focusIf(el.walkBtn); }
          else { say('The ghost may stop any guest it can see. Walk to the door, or change the lights.'); focusIf(lightsBtn()); }
          break;
        case 'walking': lightsWord('disabled'); el.walkBtn.disabled = true; el.ruling2.textContent = ''; say('You walk to the door.'); break;
        case 'stopped':
          el.ruling2.textContent = t('Stopped: the ghost can see you (lights ON), clause 2.');
          say(el.ruling2.textContent);
          break;
        case 'sneaking':
          lightsWord('off');
          el.walkBtn.hidden = true;
          el.ruling2.textContent = t('Lights OFF: the ghost cannot see you.');
          say('Lights off. The ghost cannot see you. It drifts away from the door.');
          break;
        case 'dark':
          el.sneakBtn.hidden = false;
          el.sneakBtn.disabled = false;
          say('The door is open. Walk out in the dark, or sneak to the door.');
          focusIf(el.sneakBtn);
          break;
        case 'creeping': el.sneakBtn.disabled = true; say('You sneak to the door.'); break;
        case 'relit':
          el.sneakBtn.hidden = true;
          lightsWord('relit');
          el.ruling2.textContent = t('The ghost turned the lights back ON. You are already out.');
          say(el.ruling2.textContent);
          break;

        // ---- lobby
        case 'lobby': say('The lobby. The front desk is empty. The ledger is open.'); break;
        case 'desk': el.signBtn.hidden = false; say('Room 313, checked in October 31, 1987. Sign out.'); focusIf(el.signBtn); break;
        case 'toDesk': el.signBtn.disabled = true; say('You walk to the front desk.'); break;
        case 'signing':
          el.outCell.innerHTML = `<span class="written sig-ink">${t('Guest')}</span>`;
          el.stamp.classList.add('on');
          say('Checked out.');
          break;
        case 'leaving':
          el.rowGhost.classList.remove('gone');
          el.rowGhost.classList.add('appear');
          say('A new line appears in red ink: Room 313, Ghost, checked in tonight, out never.');
          break;
        case 'done': focusIf(el.replay); break;
        case 'expired': focusIf(el.replay); break;
        default: break;
      }
      paintGates();
    },
  };
}
