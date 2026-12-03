// V5 R34: one puzzle per floor. In Hunt mode each one gates that floor's exit on the lease; Story mode keeps the
// original lease-only path. Pure data and checks: the machine validates answers, the UI only collects them.
export const PUZZLES = {
  // 313: you cannot swap signatures without something to sign with; the pen is in the locked nightstand drawer
  drawer313: {
    floor: 3, kind: 'dial', object: 'phone313', gate: 'SWAP',
    title: 'Nightstand drawer', label: 'Try the drawer lock',
    text: 'A four-digit brass lock. Scratched into the wood beside it: "when the clocks stopped".',
    answers: ['1202', '0002'],
    hint: 'Every clock in this hotel stopped at the same minute. The one on the wall still shows it.',
    gives: { items: 'pen' },
    done: 'The lock clicks. Inside: a fountain pen, still wet. You take it.',
    locked: 'You need a pen to swap signatures. The nightstand drawer is locked.',
  },
  // 213: the lamp is wired to the fuse box; until its circuit is cut, the lease cannot turn it off
  fuse213: {
    floor: 2, kind: 'circuit', object: 'fuse213', gate: 'LIGHTS_OFF',
    title: 'Fuse box', label: 'Open the fuse box',
    text: 'Four switches with worn labels, A to D. One of them feeds the lamp.',
    options: ['A', 'B', 'C', 'D'], answers: ['C'],
    hint: 'The maintenance tag on the lamp cord names its circuit.',
    wrongHurts: true,
    wrong: 'The lamp flares bright. Across the room, the ghost turns its head to you.',
    done: 'Circuit C clicks down. The lamp hums, then holds. Now the lease can turn it off.',
    locked: 'Clause 1 will not change: the lamp is wired to the fuse box. Find its circuit.',
  },
  // 4F Ballroom: nobody leaves before the last dance; the gramophone calls out five tiles, you dance them in order
  dance4: {
    floor: 4, kind: 'walk', object: 'gramophone', gate: 'LEAVE_BALL',
    title: 'The last dance', label: null,
    hint: 'Play the gramophone, then step on the five tiles it names, in order. Walk straight from one to the next.',
    done: 'The record ends on the last step. Somewhere, applause. The doors unlock.',
    locked: 'The doors stay shut until the last dance. Play the gramophone.',
  },
  // lobby: the ledger only takes the signature you checked in with in 1987 (a G, for Guest, on a 3 x 3 grid)
  sign1: {
    floor: 1, kind: 'pattern', object: 'ledger', gate: 'SIGN',
    title: 'Your 1987 signature', label: 'Practise your signature',
    text: 'The ledger will only take the signature you signed with in 1987. Trace it dot by dot.',
    answers: ['2,1,0,3,6,7,8,5,4'],
    // the shape is pressed into the page; you can see it once you have read the ledger twice, or found the registration form
    guide: (ctx) => (ctx.inspected?.ledger ?? 0) >= 2 || (ctx.evidence ?? []).includes('registration'),
    hint: 'Read the ledger page twice: your old signature is pressed into the paper.',
    done: 'The pen follows the old groove by itself. The ledger accepts it. You can sign out now.',
    locked: 'The ledger wants your 1987 signature first. Look at the ledger.',
  },
};
export const PUZZLE_FOR_GATE = Object.fromEntries(Object.entries(PUZZLES).map(([id, p]) => [p.gate, id]));
export const HINT_AFTER = 3;

export const normalise = (p, answer) => (p.kind === 'pattern' ? [].concat(answer ?? []).join(',') : String(answer ?? '').trim().toUpperCase());
export const isRight = (id, answer) => { const p = PUZZLES[id]; return Boolean(p) && p.answers.includes(normalise(p, answer)); };
// whether a gated lease action is open: always outside Hunt mode, or once its puzzle is solved
export const gateOpen = (ctx, event, enabled = true) => {
  const id = PUZZLE_FOR_GATE[event];
  return !enabled || !id || ctx.mode !== 'hunt' || Boolean(ctx.solved?.[id]);
};
export const showHint = (ctx, id) => (ctx.fails?.[id] ?? 0) >= HINT_AFTER;
