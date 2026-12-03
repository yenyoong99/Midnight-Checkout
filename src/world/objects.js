// Interactive objects (R11.1). `rect` is the floor footprint used for range, highlight and walking up to it;
// `y` is the vertical extent used for mouse picking; `text` returns the description for the current state.
// Descriptions depend on story state and on how often the object was inspected (n = ctx.inspected[id]).
// Optional: `finds` (clue reference: evidence, items, cat guide), `hidden(ctx)` (not discoverable yet),
// `actions(ctx)` (buttons on the inspection card), `follows: 'cat'` (the footprint moves with the cat).
import { D3, D2, DS, DF, DB4, HIDES, FALSE_NOTE, DANCE, tileName, HATCH1 } from './layout.js';

const hideAction = (spot) => [{ label: HIDES[spot].label, world: 'hide', spot }];
import { PLAYER } from '../rules.js';
import { SCRAWL, scrawlShown, clockMode } from '../anomalies.js';
import { PUZZLES } from '../puzzles.js';

// V5 R34: a puzzle action on its object's card, in Hunt mode until it is solved
const puzzleAction = (id) => ({ ctx }) => (ctx.mode === 'hunt' && !ctx.solved?.[id] ? [{ label: PUZZLES[id].label, world: 'puzzle', puzzle: id }] : []);

const doorRect = (d) => [d.x0, -0.12, d.x1, 0.1];
const after313 = (s) => !['locked', 'unlocking', 'writing'].includes(s);

export const OBJECTS = [
  // ---- V5.4b B1 Archive and the lobby hatch
  {
    id: 'hatch1', floor: 1, name: 'Hatch', rect: HATCH1, y: [0, 0.1], range: 0.8, priority: 2,
    text: ({ ctx }) => (ctx.items.includes('b1key')
      ? 'A hatch in the floor with an iron padlock stamped B1. The key from the diary fits.'
      : 'A hatch in the floor, half under the rug, with an iron padlock stamped B1. STAFF ONLY.'),
    actions: ({ ctx }) => (ctx.items.includes('b1key') ? [{ label: 'Unlock the hatch and climb down', event: 'DESCEND_B1', done: 'The padlock opens. A ladder goes down into the warm dark.' }] : []),
  },
  {
    id: 'cabinet0', floor: 0, name: 'Filing cabinets', rect: [0.1, 2.6, 0.75, 6.5], y: [0, 1.6], range: 0.8, priority: 2,
    // the card is written after the inspection, so the first look is the one that finds it
    text: ({ n }) => (n <= 1
      ? 'Guest files, one drawer per year since the hotel opened. The drawer marked 1987 is the only one without dust. Inside: the original lease of Room 313. You take it.'
      : 'Guest files, one drawer per year. The drawer for 1987 is empty now.'),
    finds: () => ({ evidence: 'lease1987', items: 'lease1987' }),
  },
  {
    id: 'boiler0', floor: 0, name: 'Boiler', rect: [4.8, 0.15, 6.7, 1.7], y: [0, 2.2], range: 0.9, priority: 2,
    text: ({ ctx }) => (ctx.burned
      ? 'The fire has gone quiet. The pipes tick as they cool.'
      : 'The hotel boiler, roaring. The fire door glows red. Everything that goes in here is gone for good.'),
    actions: ({ ctx }) => (ctx.items.includes('lease1987') ? [{ label: 'Burn the 1987 lease', event: 'BURN' }] : []),
  },
  {
    id: 'records0', floor: 0, name: 'Records desk', rect: [2.9, 5.7, 4.7, 6.5], y: [0, 1.0], range: 0.8,
    text: ({ n }) => (n > 1
      ? 'A list of guests of Room 313, one per year since 1987. Every name is yours.'
      : 'The night porter\'s desk. A cold cup of coffee, a calendar stopped at October 1987, a stack of identical leases waiting to be signed.'),
  },
  {
    id: 'ladder0', floor: 0, name: 'Ladder', rect: [0.6, -0.05, 1.4, 0.15], y: [0, 2.6], range: 0.9,
    text: () => 'The ladder up to the lobby. The hatch above is open.',
    actions: () => [{ label: 'Climb back up to the lobby', event: 'CLIMB' }],
  },
  {
    id: 'cat0', floor: 0, name: 'Black cat', follows: 'cat', rect: [0, 0, 0, 0], y: [0, 0.5], range: 0.8, priority: 3, npc: true,
    text: () => 'The black cat sits by the boiler, warming itself, and watches the fire door. It has been waiting for this.',
  },
  // ---- V5 R35 4F Ballroom: the 1987 Halloween ball, frozen
  {
    id: 'gramophone', floor: 4, name: 'Gramophone', rect: [0.25, 0.3, 0.95, 0.95], y: [0, 1.4], range: 0.8, priority: 2,
    text: ({ ctx }) => (ctx.solved?.dance4
      ? 'The record has stopped. The needle rests in the run-out groove.'
      : `You lower the needle. A slow waltz, and a voice calls the steps of the last dance: ${DANCE.steps.map(tileName).join(', ')}. The tiles light one by one.`),
  },
  {
    id: 'door4', floor: 4, name: 'Double doors', rect: [DB4.x0, -0.12, DB4.x1, 0.1], y: [0, DB4.h], range: 0.9,
    text: ({ ctx }) => (ctx.mode === 'hunt' && !ctx.solved?.dance4
      ? 'Locked, from this side. A card on the handle: "No guest leaves before the last dance."'
      : 'The doors to the stairs. Room 313 is one floor down.'),
  },
  {
    id: 'couple4', floor: 4, name: 'Dancing couple', rect: [5.9, 5.7, 6.6, 6.4], y: [0, 1.9], range: 0.8,
    text: ({ n }) => (n > 1 ? 'Behind the papier-mache masks there is nothing at all. The costumes stand by themselves.' : 'A couple in costume, a witch and a skeleton, stopped mid-turn. They have not breathed since 1987.'),
  },
  {
    id: 'punch4', floor: 4, name: 'Punch bowl', rect: [5.5, 0.25, 6.7, 0.85], y: [0, 1.1], range: 0.8, halloween: true,
    text: () => 'Blood-red punch, still cold, with a plastic eyeball floating in it. The ladle is warm, as if someone just put it down.',
  },
  {
    id: 'bandstand4', floor: 4, name: 'Bandstand', rect: [0.1, 5.0, 1.7, 6.9], y: [0, 1.6], range: 0.9,
    text: () => 'Instruments on empty chairs. A banner over the stand: HOTEL MIDNIGHT HALLOWEEN BALL · OCT 31 1987.',
  },
  {
    id: 'cat4', floor: 4, name: 'Black cat', follows: 'cat', rect: [0, 0, 0, 0], y: [0, 0.5], range: 0.8, priority: 3, npc: true,
    text: ({ ctx }) => (ctx.cat[4] ? 'The cat sits by the bandstand, staring at something on the floor.' : 'The cat watches the dance floor. When it sees you, it trots towards the bandstand.'),
    finds: () => ({ cat: 4 }),
  },
  {
    id: 'ticket4', floor: 4, name: 'Ticket stub', rect: [1.85, 6.1, 2.35, 6.6], y: [0, 0.1], range: 0.7, priority: 4,
    hidden: (ctx) => !ctx.cat[4],
    text: ({ n }) => (n > 1 ? 'Just the floor, and the cat.' : 'Under the cat: a ticket stub for the 1987 ball, torn at midnight. Room 313.'),
    finds: () => ({ evidence: 'ballTicket' }),
  },
  // ---- Room 313
  {
    id: 'door313', floor: 3, name: 'Door', rect: doorRect(D3), y: [0, D3.h], range: 0.9,
    text: ({ state, ctx }) => {
      if (state === 'locked') return 'Old brass lock, cold to the touch. Someone is standing on the other side; you can see their feet under the door. The lease says it must remain LOCKED.';
      if (!after313(state)) return 'The door stands open on an empty corridor. Wet footprints lead up to the threshold and stop.';
      return ctx.tenant === PLAYER
        ? 'Open, but clause 2 says the TENANT may not leave. You signed as TENANT.'
        : 'Open. The ghost holds TENANT now, and the door knows it.';
    },
  },
  {
    id: 'window313', floor: 3, name: 'Window', rect: [0, 4.65, 0.12, 6.15], y: [1.2, 2.3], range: 0.9,
    text: ({ state, n }) => {
      if (after313(state)) return 'In the glass, your reflection. Behind it, something pale that is not in the room when you look.';
      return n > 1 ? 'Every window across the courtyard is dark. Every one of them is numbered 313.' : 'Rain on the glass. Across the courtyard one window is lit: Room 313. You are standing in it.';
    },
  },
  {
    id: 'bed', floor: 3, name: 'Bed', rect: [0.1, 0.1, 1.8, 2.65], y: [0, 0.8], range: 0.7,
    text: ({ n }) => (n > 1
      ? 'Under the pillow: a brass key tag, 313. No key.'
      : 'Made with hospital corners. Nobody has slept in it, but the pillow is still warm.'),
    finds: ({ n }) => (n > 1 ? { items: 'keytag' } : null),
  },
  {
    id: 'underbed', floor: 3, name: 'Under the bed', rect: [1.72, 1.55, 1.85, 2.35], y: [0, 0.4], range: 0.75, priority: 4,
    hidden: (ctx) => !ctx.cat[3],
    text: ({ n }) => (n > 1 ? 'Only dust now, and the cat.' : 'Where the cat is staring, under the bed: a folded guest registration form.'),
    finds: () => ({ evidence: 'registration' }),
  },
  {
    id: 'cat3', floor: 3, name: 'Black cat', follows: 'cat', rect: [0, 0, 0, 0], y: [0, 0.5], range: 0.8, priority: 3, npc: true,
    text: ({ n }) => (n > 1
      ? 'The cat sits by the bed and stares underneath it.'
      : 'A black cat with a brass collar tag: 313. It looks at you, then at the bed, and pads over to it.'),
    finds: () => ({ cat: 3 }),
  },
  {
    id: 'phone313', floor: 3, name: 'Telephone', rect: [1.95, 0.1, 2.45, 0.55], y: [0, 0.85], range: 0.7,
    text: ({ n }) => (n > 1
      ? 'The line clicks. A recorded voice: "Front desk. Please remain in your room until checkout."'
      : 'A rotary phone on the nightstand. You lift the receiver. Someone is breathing on the line. The drawer under it has a brass lock.'),
    actions: puzzleAction('drawer313'),
  },
  {
    id: 'wardrobe', floor: 3, name: 'Wardrobe', rect: [2.6, 0, 3.7, 0.6], y: [0, 2.3], range: 0.7,
    text: ({ n }) => (n > 1 ? 'Still empty. The hanger has stopped swinging. There is room to hide in here.' : 'Empty hangers. One of them is still swinging. On the shelf: a heavy flashlight. You take it.'),
    finds: ({ n }) => (n === 1 ? { items: 'flashlight' } : null),
    actions: () => hideAction('wardrobe'),
    noise: 1.5,
  },
  {
    id: 'mimic313', floor: 3, name: 'The other Guest', follows: 'mimic', rect: [0, 0, 0, 0], y: [0, 1.4], range: 1.0, priority: 3, npc: true,
    text: () => 'It looks exactly like you. It has no shadow, and its name is not on the lease. As you reach for it, it is gone.',
    finds: () => ({ evidence: 'mimic' }),
  },
  {
    id: 'falseNote', floor: 3, name: 'Note', rect: [FALSE_NOTE[0] - 0.2, FALSE_NOTE[1] - 0.2, FALSE_NOTE[0] + 0.2, FALSE_NOTE[1] + 0.2], y: [0, 0.1], range: 0.7, priority: 3,
    hidden: (ctx) => !ctx.evidence.includes('mimic'),
    text: () => 'A folded note where your double stood, in your handwriting: "The key is under the bed."',
    finds: () => ({ evidence: 'falseNote' }),
  },
  {
    id: 'clock313', floor: 3, name: 'Clock', rect: [0, 3.05, 0.1, 3.55], y: [1.6, 2.3], range: 0.9,
    text: ({ state }) => {
      if (state === 'locked') return 'Two minutes past midnight. The second hand twitches, but never moves on.';
      if (clockMode(state) === 'backwards') return 'The second hand is ticking backwards. Two minutes past midnight, then one, then two again.';
      return 'Two minutes past midnight. It has been two minutes past midnight since you arrived.';
    },
  },
  {
    id: 'lamp313', floor: 3, name: 'Lamp', rect: [2.55, 4.0, 3.65, 4.8], y: [0, 1.0], range: 0.7,
    text: () => 'A brass lamp on a low table. A wet ring where a glass stood a moment ago.',
  },
  // ---- Halloween decorations (R26.6, R30.1, R30.3)
  {
    id: 'pumpkin313', floor: 3, name: "Jack-o'-lantern", rect: [3.27, 4.03, 3.57, 4.33], y: [0.5, 0.85], range: 0.75, priority: 2, halloween: true,
    text: ({ n }) => (n > 1
      ? "Carved into the back, small and careful: 'Rm 313 · 10/31/87'."
      : 'A jack-o\'-lantern with a crooked grin. The candle inside is fresh. Someone lit it tonight, in a room nobody has rented since 1987.'),
    finds: ({ n }) => (n > 1 ? { evidence: 'carving' } : null),
  },
  {
    id: 'garland313', floor: 3, name: 'Paper bats', rect: [0.3, 0, 1.7, 0.1], y: [2.0, 2.55], range: 1.2, halloween: true,
    text: ({ state }) => (after313(state)
      ? 'Paper bats on a string above the bed. One of them has turned around to face you.'
      : 'Paper bats on a string above the bed, faded grey. Decorations from a Halloween party a long time ago.'),
  },

  // ---- Room 213
  {
    id: 'door213', floor: 2, name: 'Door', rect: doorRect(D2), y: [0, D2.h], range: 2.0,
    text: ({ ctx }) => (ctx.lights === 'ON'
      ? 'The ghost stands in front of the door. It has not blinked.'
      : 'The door is open a crack. Cold air from the stairwell.'),
  },
  {
    id: 'lamp213', floor: 2, name: 'Floor lamp', rect: [5.95, 5.35, 6.45, 5.85], y: [0, 1.9], range: 0.8,
    text: ({ ctx, n }) => {
      if (n > 1) return 'A paper tag is tied to the cord: a maintenance note, dated Oct 31, 1987. "Lamp 213 rewired to circuit C, on its own."';
      return ctx.lights === 'ON' ? 'The only light in the room, and it has no switch. Only the lease can turn it off.' : 'Off. The bulb ticks as it cools.';
    },
    finds: ({ n }) => (n > 1 ? { evidence: 'maintenance213' } : null),
  },
  {
    id: 'vent213', floor: 2, name: 'Wall vent', rect: [4.4, 0, 4.95, 0.1], y: [0.08, 0.55], range: 0.8, priority: 4,
    hidden: (ctx) => !ctx.cat[2],
    text: ({ n }) => (n > 1 ? 'Nothing else behind the grille. A cold draught from the floor below.' : 'The grille where the cat sits is loose. Behind it: an old photograph, curled at the edges.'),
    finds: () => ({ evidence: 'ghostPhoto', items: 'photo' }),
  },
  {
    id: 'cat2', floor: 2, name: 'Black cat', follows: 'cat', rect: [0, 0, 0, 0], y: [0, 0.5], range: 0.8, priority: 3, npc: true,
    text: ({ ctx, n }) => {
      if (n <= 1) return 'The black cat again. It got here before you. It blinks at you and walks to the vent in the wall.';
      return ctx.lights === 'ON' ? 'It waits by the vent, tail curled around its paws.' : 'Two green eyes by the vent. The cat can see in the dark; the ghost cannot.';
    },
    finds: () => ({ cat: 2 }),
  },
  {
    id: 'tub', floor: 2, name: 'Bathtub', rect: [0.15, 4.0, 1.45, 6.4], y: [0, 0.75], range: 0.7,
    text: ({ n }) => (n > 1 ? 'You could lie down in it. Nothing that floats would feel you there.' : 'Full to the brim with black water. The surface is perfectly still.'),
    actions: () => hideAction('tub'),
  },
  {
    id: 'mirror213', floor: 2, name: 'Mirror', rect: [0, 4.8, 0.1, 5.6], y: [1.25, 2.25], range: 1.6,
    // R18.3: after the first look, the reflection stops matching you
    text: ({ ctx, n }) => {
      if (ctx.lights !== 'ON') return 'Two pale points in the dark glass, right behind your shoulder. They are not where the ghost is.';
      return n > 1
        ? 'Your reflection has turned its back to you. When you raise your hand, it does not.'
        : 'Your reflection, and behind it the ghost by the door. In the mirror it is looking at you.';
    },
  },
  {
    // V5 R34: the fuse box on the back wall of 213, right of the door
    id: 'fuse213', floor: 2, name: 'Fuse box', rect: [5.75, 0, 6.25, 0.1], y: [1.0, 1.55], range: 1.0, priority: 2,
    text: ({ ctx }) => (ctx.solved?.fuse213
      ? 'Circuit C is down. The lamp runs on the lease alone now.'
      : 'A grey fuse box, warm to the touch. Four switches, A to D, the labels worn away.'),
    actions: puzzleAction('fuse213'),
  },
  {
    // R18.4 writing on the wall: it appears when the lights go out (drawn by the scene from anomalies.js)
    id: 'scrawl213', floor: 2, name: 'Writing on the wall', rect: [SCRAWL.x - SCRAWL.w / 2, 0, SCRAWL.x + SCRAWL.w / 2, 0.1], y: [SCRAWL.y - 0.3, SCRAWL.y + 0.3], range: 1.3, priority: 3,
    hidden: (ctx, state) => !scrawlShown(state),
    text: ({ n }) => (n > 1
      ? 'The letters are still wet. Under STAY, much smaller: 31.10.87.'
      : 'Dark red letters on the wallpaper, in the same ink as the ghost\'s clauses: STAY.'),
  },
  {
    id: 'chair213', floor: 2, name: 'Chair', rect: [4.66, 5.66, 5.34, 6.36], y: [0, 1.2], range: 0.7,
    text: ({ n }) => (n > 1 ? 'Nothing else under the seat.' : 'A chair facing the wall, as if someone was sent to sit in the corner. Taped under the seat: a spare battery.'),
    finds: ({ n }) => (n === 1 ? { items: 'battery' } : null),
    noise: 2.0,
  },
  {
    id: 'window213', floor: 2, name: 'Window', rect: [0, 1.85, 0.12, 3.35], y: [1.2, 2.3], range: 0.9,
    text: () => 'A full moon over the courtyard. Bats cross it now and then. Far below, the lobby lights are still on.',
  },
  {
    id: 'pumpkin213', floor: 2, name: "Jack-o'-lantern", rect: [4.85, 5.83, 5.15, 6.13], y: [0.53, 0.9], range: 0.85, priority: 2, halloween: true,
    text: ({ ctx }) => (ctx.lights === 'ON'
      ? "A jack-o'-lantern on the chair, facing the wall like a guest sent to stand in the corner."
      : 'Its candle went out with the lights. It is facing you now.'),
  },
  {
    id: 'candles213', floor: 2, name: 'Candles', rect: [1.0, 4.1, 1.4, 4.4], y: [0.72, 0.98], range: 0.8, priority: 2, halloween: true,
    text: () => 'Three black candles on the rim of the tub, burned down to exactly the same height. Halloween candles, the kind they sold in 1987.',
  },

  // ---- Lobby
  {
    id: 'ledger', floor: 1, name: 'Guest Ledger', rect: [1.55, 4.1, 1.95, 4.7], y: [1.0, 1.15], range: 1.15, priority: 2,
    // R34 lobby: the 1987 signature is pressed into the page; you notice it on a second look
    text: ({ ctx, n }) => (ctx.signed
      ? 'Below your signature, in red ink: 313 · Ghost · tonight · never.'
      : 'Open at Room 313. The last entry is yours: Guest, checked in Oct 31, 1987. The OUT column is empty.'
        + (n > 1 ? ' Under the light, your 1987 signature is pressed deep into the paper: one stroke, like a G.' : '')),
    actions: puzzleAction('sign1'),
  },
  {
    id: 'bell', floor: 1, name: 'Service bell', rect: [1.65, 2.95, 1.95, 3.25], y: [1.0, 1.25], range: 1.15, priority: 2,
    text: ({ ctx, n }) => {
      if (ctx.signed) return 'Still humming.';
      return n > 1 ? 'You ring it again. Ding. The far end of the lobby goes very quiet.' : 'A brass service bell. You tap it before you can stop yourself. Ding. Something heard that.';
    },
    noise: 7,
  },
  {
    id: 'desk', floor: 1, name: 'Front desk', rect: [1.27, 2.3, 2.23, 5.7], y: [0, 1.06], range: 0.7,
    text: ({ n }) => (n > 1 ? 'Under the ledger: a typed report, dated Nov 1, 1987.' : 'Thick dust everywhere, except on the ledger. Someone has been reading it. There is space to crouch under the desk.'),
    finds: ({ n }) => (n > 1 ? { evidence: 'missingReport' } : null),
    actions: () => hideAction('desk'),
  },
  {
    id: 'board', floor: 1, name: 'Notice board', rect: [0, 5.9, 0.1, 6.7], y: [1.2, 2.2], range: 0.9,
    text: () => 'A poster for the Hotel Midnight Halloween Ball, Oct 31, 1987, and a newspaper notice pinned next to it.',
    finds: () => ({ evidence: 'newspaper' }),
  },
  {
    id: 'portrait', floor: 1, name: 'Portrait', rect: [2.45, 0, 3.55, 0.1], y: [1.35, 2.45], range: 1.2, halloween: true,
    text: ({ ctx }) => (ctx.signed
      ? 'The manager is smiling now.'
      : 'The manager of Hotel Midnight, painted in 1987. Its eyes follow you around the lobby.'),
  },
  {
    id: 'tile1', floor: 1, name: 'Loose tile', rect: [1.84, 0.62, 2.36, 1.14], y: [0, 0.08], range: 0.7, priority: 4,
    hidden: (ctx) => !ctx.cat[1],
    text: ({ n }) => (n > 1 ? 'An empty hollow under the tile.' : 'The tile the cat is sitting on lifts. Underneath: a staff diary with a dial lock.'),
    finds: () => ({ items: 'diary', evidence: 'diaryLocked' }),
  },
  {
    id: 'cat1', floor: 1, name: 'Black cat', follows: 'cat', rect: [0, 0, 0, 0], y: [0, 0.5], range: 0.8, priority: 3, npc: true,
    text: ({ ctx }) => {
      if (ctx.cat[1]) return 'The cat sits on a loose tile under the portrait, purring.';
      return ctx.items.includes('candy') ? 'The cat sits up and stares at the candy in your pocket.' : 'The cat stares at the candy basket on the desk, then at you.';
    },
    actions: ({ ctx }) => (!ctx.cat[1] && ctx.items.includes('candy') ? [{ label: 'Offer the candy', event: 'USE', payload: { item: 'candy', on: 'cat1' }, done: 'The cat takes the candy, then trots off to a loose tile under the portrait and sits on it.' }] : []),
  },
  {
    id: 'keyrack', floor: 1, name: 'Key rack', rect: [0, 3.1, 0.1, 4.9], y: [1.35, 2.15], range: 0.9,
    text: () => 'A hook for every room. The hook for 313 is empty.',
  },
  {
    id: 'chandelier', floor: 1, name: 'Chandelier', rect: [3.3, 3.3, 3.9, 3.9], y: [2.48, 2.75], range: 0.6,
    text: () => 'It sways a little, though there is no draught.',
  },
  {
    id: 'frontdoor', floor: 1, name: 'Front door', rect: doorRect(DF), y: [0, DF.h], range: 0.9,
    text: ({ ctx }) => (ctx.signed ? 'Open. Rain and streetlight.' : 'Glass doors to the street. Locked. Guests must check out first.'),
  },
  {
    id: 'stairdoor', floor: 1, name: 'Stair door', rect: doorRect(DS), y: [0, DS.h], range: 0.9,
    text: () => 'The stairs you came down. You can hear the lights buzzing on the second floor.',
  },
  {
    id: 'pumpkins1', floor: 1, name: "Jack-o'-lanterns", rect: [3.75, 0.1, 4.15, 0.5], y: [0, 0.6], range: 0.75, halloween: true,
    text: ({ ctx }) => (ctx.signed
      ? 'Both grins have turned to watch the door you are leaving by.'
      : 'Two jack-o\'-lanterns guard the front door. A card between them: HOTEL MIDNIGHT HALLOWEEN BALL · OCTOBER 31, 1987 · ALL GUESTS WELCOME.'),
  },
  {
    id: 'candy', floor: 1, name: 'Candy basket', rect: [1.6, 5.1, 1.9, 5.4], y: [1.06, 1.3], range: 1.15, priority: 2, halloween: true,
    text: ({ ctx, n }) => {
      if (ctx.signed) return 'The basket is empty now.';
      return n > 1 ? 'Every wrapper is printed with the same date: Oct 31, 1987.' : 'A basket of wrapped candy for trick-or-treaters. One piece has "313" pencilled on it. You take it.';
    },
    finds: ({ ctx, n }) => (n === 1 && !ctx.signed ? { items: 'candy' } : null),
  },
];

export const OBJECT_BY_ID = Object.fromEntries(OBJECTS.map((o) => [o.id, o]));
export const objectsOn = (floor) => OBJECTS.filter((o) => o.floor === floor);
export const describe = (id, state, ctx) => OBJECT_BY_ID[id]?.text({ state, ctx, n: ctx.inspected?.[id] ?? 0 }) ?? '';
export const actionsFor = (id, state, ctx) => OBJECT_BY_ID[id]?.actions?.({ state, ctx }) ?? [];
export const isHidden = (o, ctx, state) => Boolean(o.hidden?.(ctx, state));
