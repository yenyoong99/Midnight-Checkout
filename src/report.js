// The night report and achievements shown at every ending. Pure: from the machine ctx and the ending state.
// Earned achievements are kept between visits by main.js (localStorage); this file only decides.
import { EVIDENCE, INSIGHTS } from './clues.js';
import { CONFIG } from './config.js';
import { hotelTime } from './machine.js';

export const ENDINGS = {
  done: { id: 'checkedOut', title: 'Checked out', line: 'You left. The ghost kept Room 313.' },
  trueDone: { id: 'trueCheckout', title: 'The true checkout', line: 'The 1987 lease is ash. Nobody has to stay.' },
  expired: { id: 'closingTime', title: 'Closing time', line: 'The front desk closed. Room 313 is yours now.' },
};
// evidence you can only get in one of the endings does not count towards "every scrap"
const ENDING_ONLY = new Set(['ledgerRecord', 'ghostEntry', 'burned']);
export const COLLECTABLE = Object.keys(EVIDENCE).filter((id) => !ENDING_ONLY.has(id));
const PUZZLE_IDS = ['dance4', 'drawer313', 'fuse213', 'sign1'];

export const ACHIEVEMENTS = [
  { id: 'checkedOut', title: 'Checked out', text: 'Sign out of Hotel Midnight.', test: (c, end) => end === 'done' },
  { id: 'trueCheckout', title: 'The lease is ash', text: 'Burn the 1987 lease in the archive boiler.', test: (c, end) => end === 'trueDone' },
  { id: 'closingTime', title: 'Permanent guest', text: 'Still in the hotel when the front desk closes at 1:00 AM.', test: (c, end) => end === 'expired' },
  { id: 'lastDance', title: 'The last dance', text: 'Dance the last dance in the 4F Ballroom.', test: (c) => Boolean(c.solved?.dance4) },
  { id: 'untouched', title: 'Not a hair out of place', text: 'Finish in Hunt mode without losing a single candle.', test: (c, end) => c.mode === 'hunt' && (end === 'done' || end === 'trueDone') && c.hits === 0 },
  { id: 'early', title: 'Early checkout', text: 'Finish in Hunt mode before 12:30 AM.', test: (c, end) => c.mode === 'hunt' && (end === 'done' || end === 'trueDone') && c.elapsed < (CONFIG.hunt.deadline * 28) / 58 },
  { id: 'caseClosed', title: 'Case closed', text: 'Find every insight in one night.', test: (c) => INSIGHTS.every((i) => c.insights?.includes(i.id)) },
  { id: 'everyScrap', title: 'Every scrap', text: 'Collect every piece of evidence in one night.', test: (c) => COLLECTABLE.every((id) => c.evidence?.includes(id)) },
  { id: 'catFriend', title: 'Friend of the cat', text: 'Follow the black cat on every floor where it leads somewhere.', test: (c) => [4, 3, 2, 1].every((f) => c.cat?.[f]) },
  { id: 'bedtimeStory', title: 'Bedtime story', text: 'Finish the night in Story mode.', test: (c, end) => c.mode === 'story' && (end === 'done' || end === 'trueDone') },
];

export function nightReport(ctx, end) {
  const e = ENDINGS[end];
  if (!e) return null;
  const evidence = COLLECTABLE.filter((id) => ctx.evidence.includes(id)).length;
  return {
    ending: e,
    rows: [
      ['Ending', e.title],
      ...(ctx.mode === 'hunt' ? [['Hotel time', hotelTime(ctx.elapsed)], ['Candles lost', String(ctx.hits ?? 0)], ['Sent back', String(ctx.deaths ?? 0)]] : [['Mode', 'Story']]),
      ['Evidence', `${evidence} / ${COLLECTABLE.length}`],
      ['Insights', `${ctx.insights.length} / ${INSIGHTS.length}`],
      ...(ctx.mode === 'hunt' ? [['Puzzles', `${PUZZLE_IDS.filter((id) => ctx.solved?.[id]).length} / ${PUZZLE_IDS.length}`]] : []),
    ],
    earned: ACHIEVEMENTS.filter((a) => a.test(ctx, end)).map((a) => a.id),
  };
}

// stored ids -> a clean, de-duplicated list of known ids
export function readEarned(raw) {
  let list = [];
  try { list = JSON.parse(raw ?? '[]'); } catch { list = []; }
  const known = new Set(ACHIEVEMENTS.map((a) => a.id));
  return [...new Set(Array.isArray(list) ? list : [])].filter((id) => known.has(id));
}
