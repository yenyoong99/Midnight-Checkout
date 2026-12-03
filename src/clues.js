// Phase 2 investigation data (R12, R27, R30): evidence, inventory items, clue combinations and notebook pages.
// Pure data and functions; the machine stores what was found, the UI reads it.

export const EVIDENCE = {
  lease313: {
    title: 'Room 313 lease', kind: 'document', date: 'Oct 31, 1987',
    text: 'Clause 1: after midnight, the door must remain LOCKED. Clause 2, in red: the TENANT may not leave. Signed by a Guest and a Ghost.',
  },
  carving: {
    title: 'Carved jack-o\'-lantern', kind: 'clue', date: 'Oct 31, 1987',
    text: "Carved into the back of the Room 313 pumpkin, small and careful: 'Rm 313 · 10/31/87'.",
  },
  registration: {
    title: 'Guest registration form', kind: 'document', date: 'Oct 31, 1987',
    text: 'Room 313. Arrived Oct 31, 1987, 11:40 PM, "for the Halloween ball". Name left blank. The signature is a smudge of blue ink.',
  },
  lease213: {
    title: 'Room 213 lease', kind: 'document', date: 'Oct 31, 1987',
    text: 'After midnight, the lights must stay ON. In red: the ghost may stop any guest it can see.',
  },
  maintenance213: {
    title: 'Maintenance tag, lamp 213', kind: 'document', date: 'Oct 31, 1987',
    text: 'Wall switch removed by order of the manager. "The lights answer to the lease." Signed, night porter.',
  },
  ballTicket: {
    title: 'Ball ticket', kind: 'document', date: 'Oct 31, 1987',
    text: 'HOTEL MIDNIGHT HALLOWEEN BALL · ADMIT ONE · Oct 31, 1987 · Guest of Room 313. Torn at midnight. The stub is still in your pocket.',
  },
  ghostPhoto: {
    title: 'Halloween ball photograph', kind: 'photo', date: 'Oct 31, 1987',
    text: 'Guests in costume under the lobby chandelier, Oct 31, 1987. At the back, one guest in plain clothes holds a key tag: 313. The face is yours.',
  },
  newspaper: {
    title: 'Newspaper notice', kind: 'document', date: 'Oct 31, 1987',
    text: '"Hotel Midnight Halloween Ball, tonight, Oct 31. Every guest welcome. Nobody leaves before midnight," says the manager.',
  },
  missingReport: {
    title: 'Missing guest report', kind: 'document', date: 'Nov 1, 1987',
    text: 'Guest of Room 313 not seen since the Halloween ball. Room locked from the inside. Ledger: checked in Oct 31, 1987, never checked out.',
  },
  diaryLocked: {
    title: 'Locked staff diary', kind: 'clue', date: '',
    text: "A night porter's diary with a four-digit dial lock. Someone scratched a pumpkin next to the dial.",
  },
  staffDiary: {
    title: "Night porter's diary", kind: 'document', date: 'Oct 31, 1987',
    text: '"11:59. The guest in 313 wants to check out. The manager says the lease forbids it. 12:00. The hall light went out. 12:02. Room 313 is quiet. The ledger has a new name in red. 12:10. I took the original lease down to the archive, B1, and locked the hatch in the floor by the stair door. The key is taped inside this cover. Whoever reads this: burn it."',
  },
  burned: {
    title: 'Ashes', kind: 'clue', date: 'tonight',
    text: 'The 1987 lease burned in the archive boiler. The red ink went last.',
  },
  lease1987: {
    title: 'The 1987 lease of Room 313', kind: 'document', date: 'Oct 31, 1987',
    text: 'The original lease. TENANT: Guest. LANDLORD: Hotel Midnight. Clause 1: "The TENANT may not leave." No end date. In the margin, in the ghost\'s red ink: "Find another guest. Then you may go." The ghost was the guest of 1987.',
  },
  mimic: {
    title: 'Your double', kind: 'clue', date: 'tonight',
    text: 'A second Guest in Room 313 copied every step you took, a beat late and the wrong way round. No shadow, no name on the lease, and white eyes in the flashlight.',
  },
  falseNote: {
    title: 'A note in your handwriting', kind: 'clue', date: 'tonight',
    text: '"The key is under the bed." It is your handwriting, but you never wrote it, and there was no key under the bed.',
  },
  ledgerRecord: {
    title: 'Guest Ledger: your line', kind: 'record', date: 'tonight',
    text: '313 · Guest · in Oct 31, 1987 · out: signed tonight, in your hand.',
  },
  ghostEntry: {
    title: 'Guest Ledger: the red line', kind: 'record', date: 'tonight',
    text: '313 · Ghost · in tonight · out never. In red ink, below your signature.',
  },
};

// Pixel icons are 8x8 strings; '.' is empty, other letters index PAL.
const PAL = { k: '#28201e', g: '#d3ab4e', o: '#e0782e', p: '#6a4c8c', w: '#e8d6b2', b: '#1f3d52', r: '#a8443c', s: '#7d7b90' };
export const ITEMS = {
  keytag: {
    name: 'Key tag 313', text: 'A brass key tag from under the pillow in Room 313. The key itself is missing, like the one on the lobby rack.',
    icon: ['...gg...', '..g..g..', '...gg...', '...gg...', '..gggg..', '..gkkg..', '..gggg..', '...gg...'],
  },
  candy: {
    name: 'Candy marked 313', text: 'A wrapped candy from the lobby basket, "313" pencilled on the wrapper. The black cat keeps looking at it.',
    icon: ['........', 'o......o', 'oo.pp.oo', '.opppo..', '.oppppo.', 'oo.pp.oo', 'o......o', '........'],
  },
  photo: {
    name: 'Old photograph', text: 'The Halloween ball, Oct 31, 1987. At the back, a guest with your face holds a 313 key tag.',
    icon: ['wwwwwwww', 'wsssssw.', 'wskssks.', 'wssssss.', 'wsksskw.', 'wssssss.', 'wwwwwwww', '........'],
  },
  flashlight: {
    name: 'Flashlight', text: 'A heavy hotel flashlight from the 313 wardrobe. F turns it on. The battery will not last long.',
    icon: ['........', '.kkk....', 'kwwwk...', 'kwwwkggg', 'kwwwkggg', 'kwwwk...', '.kkk....', '........'],
  },
  battery: {
    name: 'Spare battery', text: 'A fresh battery from under the chair in Room 213.', use: 'Put it in the flashlight',
    icon: ['...kk...', '..rrrr..', '..rwwr..', '..rrrr..', '..rrrr..', '..rrrr..', '..rrrr..', '........'],
  },
  b1key: {
    name: 'Iron key, B1', text: 'From inside the night porter\'s diary. It fits the padlock on the hatch in the lobby floor.',
    icon: ['..kkk...', '.k...k..', '.k...k..', '..kkk...', '...k....', '...kk...', '...k....', '...kk...'],
  },
  lease1987: {
    name: 'The 1987 lease', text: 'The original lease of Room 313, from the archive. It has no end date. The boiler is hot enough.',
    icon: ['.wwwwww.', '.wkkkkw.', '.wwwwww.', '.wkkkww.', '.wwwwww.', '.wkkkkw.', '.wwwrrw.', '.wwwwww.'],
  },
  pen: {
    name: 'Fountain pen', text: 'From the locked nightstand drawer in 313. The ink is still wet, and the same dark red as the ghost\'s clauses.',
    icon: ['......k.', '.....kg.', '....kg..', '...kg...', '..kg....', '.kr.....', 'kr......', 'r.......'],
  },
  diary: {
    name: 'Staff diary', text: "A night porter's diary. A four-digit dial lock holds it shut.", code: '1031',
    textOpen: 'Open at Oct 31, 1987. The last entries are in your notebook. Taped inside the back cover was an iron key marked B1. It is in your items.',
    icon: ['.rrrrrr.', '.rwwwwr.', '.rwkkwr.', '.rwwwwr.', '.rwkkwr.', '.rrggrr.', '.rrggrr.', '.rrrrrr.'],
  },
};
export const iconPalette = PAL;

// Comparing exactly these pieces of evidence in the notebook reveals an insight (R12.4).
export const INSIGHTS = [
  {
    id: 'ballGuest', needs: ['carving', 'registration'], answers: 'who',
    title: 'The guest of 1987',
    text: 'The pumpkin and the form agree: someone came to Room 313 for the Halloween ball on Oct 31, 1987, and never wrote down a name.',
  },
  {
    id: 'diaryCode', needs: ['diaryLocked', 'carving'],
    title: 'The dial code',
    text: 'The diary has a pumpkin scratched by its lock, and the pumpkin has a date carved in it: 10/31. Try 1031.',
  },
  {
    id: 'lightsLease', needs: ['lease213', 'maintenance213'],
    title: 'Only the lease controls the light',
    text: 'The switch was removed so that the lamp follows the lease. Change the word, and the room changes.',
  },
  {
    id: 'faceInPhoto', needs: ['ghostPhoto', 'missingReport'], answers: 'missing',
    title: 'The missing guest has your face',
    text: 'The guest who vanished from 313 in 1987 is in the photograph, with your face and your key tag.',
  },
  {
    id: 'noCheckout', needs: ['newspaper', 'registration'], kind: 'contradiction',
    title: 'Contradiction: nobody leaves before midnight',
    text: 'The form says you arrived at 11:40 PM. The manager promised nobody leaves before midnight. Every clock in the hotel stopped at 12:02.',
  },
  {
    id: 'mimicLies', needs: ['mimic', 'falseNote'], kind: 'contradiction', answers: 'double',
    title: 'Contradiction: the hotel can copy you',
    text: 'The note is in your handwriting, and it lies. Whatever copied your steps in 313 can copy your writing too.',
  },
  {
    id: 'neverLeft', needs: ['missingReport', 'ledgerRecord', 'ghostEntry'], answers: 'stays',
    title: 'Someone always stays in 313',
    text: 'In 1987 the guest of 313 never checked out. Tonight you did, and the ghost signed in. The room is never empty.',
  },
  // ---- V5 floors in the case
  {
    id: 'atTheBall', needs: ['ballTicket', 'registration'], answers: 'ball',
    title: 'You were at the ball',
    text: 'The ticket stub in your pocket and the form under the bed are for the same guest of Room 313. You danced at the 1987 ball, and the ticket was torn at midnight.',
  },
  {
    id: 'ghostWasGuest', needs: ['lease1987', 'ghostPhoto'], answers: 'ghost',
    title: 'The ghost is the guest of 1987',
    text: 'The guest in the photograph signed the 1987 lease, and it never ended. The ghost is not the hotel. It is the last guest who could not leave, looking for the next one.',
  },
  {
    id: 'burnIt', needs: ['lease1987', 'staffDiary'], answers: 'leave',
    title: 'How to leave for good',
    text: 'The night porter knew: a lease with no end date only ends when it is gone. Burn the 1987 lease and nobody has to take the room.',
  },
  {
    id: 'stoppedClocks', needs: ['staffDiary', 'missingReport'], kind: 'contradiction',
    title: 'Contradiction: the night that never ended',
    text: 'The missing-guest report is dated Nov 1, 1987, yet the diary stops at 12:10 on Oct 31 and every clock shows 12:02. For the hotel, it has been the same night ever since.',
  },
];

export const QUESTIONS = [
  { id: 'who', text: 'Who stayed in Room 313 on Oct 31, 1987?' },
  { id: 'missing', text: 'What happened to the guest who went missing?' },
  { id: 'stays', text: 'Why does nobody ever check out of Room 313?' },
  { id: 'double', text: 'Who was the other Guest in Room 313?' },
  { id: 'ball', text: 'Where were you at midnight on Oct 31, 1987?' },
  { id: 'ghost', text: 'Who is the ghost?' },
  { id: 'leave', text: 'How does anyone leave Room 313 for good?' },
];

// Ghost encounters written into the notebook (R12.2.5 sightings, R12.2.6 observations)
export const NOTES = {
  mimic: { kind: 'sighting', text: 'Room 313: a second Guest across the room, copying you a beat late.' },
  mimicFound: { kind: 'sighting', text: 'Room 313: you walked into your double, and it was gone.', evidence: 'mimic' },
  mimicEyes: { kind: 'observation', text: 'In the flashlight the double\'s eyes are white. Yours are not.' },
  floater: { kind: 'sighting', text: 'Room 213: a sheet drifting through the wall, above the bath.' },
  floaterTouch: { kind: 'sighting', text: 'Room 213: the floating sheet went straight through you. Cold.' },
  floaterLight: { kind: 'observation', text: 'The floating sheet flees from the flashlight. It only notices you when you move fast.' },
  dancer: { kind: 'sighting', text: '4F Ballroom: a masked dancer, closer than a moment ago.' },
  dancerTouch: { kind: 'sighting', text: '4F Ballroom: a gloved hand took yours for a turn of the waltz. It was ice cold.' },
  dancerStare: { kind: 'observation', text: 'The masked dancers only move while you look away, like the guests of 1987 in the photograph.' },
  watcher: { kind: 'sighting', text: 'Lobby: a tall figure at the far end of the room.' },
  watcherTouch: { kind: 'sighting', text: 'Lobby: the tall figure reached you. A hand on your shoulder, then nothing.' },
  watcherStare: { kind: 'observation', text: 'The tall figure only moves while you look away. Stare at it and it goes.' },
};

const key = (ids) => [...new Set(ids)].sort().join('|');
const BY_SET = new Map(INSIGHTS.map((i) => [key(i.needs), i]));
// The insight these evidence ids make together, or null. Only an exact match counts.
export const combine = (ids) => BY_SET.get(key(ids)) ?? null;

// Notebook pages derived from what the machine recorded (R12.2).
export function notebook(ctx) {
  const ev = ctx.evidence.map((id) => ({ id, ...EVIDENCE[id] }));
  const insights = ctx.insights.map((id) => INSIGHTS.find((i) => i.id === id));
  const dates = [...new Set(ev.map((e) => e.date).filter(Boolean))];
  const answered = new Set(insights.map((i) => i.answers).filter(Boolean));
  const identities = [
    `Guest: you. You hold ${ctx.tenant === 'player' ? 'TENANT' : 'LANDLORD'} on the Room 313 lease.`,
    `Ghost: holds ${ctx.tenant === 'player' ? 'LANDLORD' : 'TENANT'}. It edits the lease in red ink.`,
  ];
  if (ctx.evidence.includes('registration')) identities.push('The 1987 guest of Room 313: name left blank on the form.');
  if (ctx.insights.includes('faceInPhoto')) identities.push('The 1987 guest of Room 313 has your face.');
  return {
    evidence: ev,
    documents: ev.filter((e) => e.kind === 'document'),
    insights,
    dates,
    identities,
    sightings: ctx.sightings,
    observations: ctx.observations,
    questions: QUESTIONS.map((q) => ({ ...q, answered: answered.has(q.id) })),
    history: ctx.history,
  };
}
