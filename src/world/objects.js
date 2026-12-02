// Interactive objects. `rect` is the floor footprint used for range, highlight and walking up to it;
// `y` is the vertical extent used for mouse picking; `text` returns the description for the current state.
// Descriptions depend on story state and on how often the object was inspected (ctx.inspected[id]).
import { D3, D2, DS, DF } from './layout.js';
import { PLAYER } from '../rules.js';

const doorRect = (d) => [d.x0, -0.12, d.x1, 0.1];
const after313 = (s) => !['locked', 'unlocking', 'writing'].includes(s);

export const OBJECTS = [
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
      ? 'Under the bed: dust, and a single shoe print, pointing at the door.'
      : 'Made with hospital corners. Nobody has slept in it, but the pillow is still warm.'),
  },
  {
    id: 'phone313', floor: 3, name: 'Telephone', rect: [1.95, 0.1, 2.45, 0.55], y: [0, 0.85], range: 0.7,
    text: ({ n }) => (n > 1
      ? 'The line clicks. A recorded voice: "Front desk. Please remain in your room until checkout."'
      : 'A rotary phone on the nightstand. You lift the receiver. Someone is breathing on the line.'),
  },
  {
    id: 'wardrobe', floor: 3, name: 'Wardrobe', rect: [2.6, 0, 3.7, 0.6], y: [0, 2.3], range: 0.7,
    text: ({ n }) => (n > 1 ? 'Still empty. The hanger has stopped swinging.' : 'Empty hangers. One of them is still swinging.'),
  },
  {
    id: 'clock313', floor: 3, name: 'Clock', rect: [0, 3.05, 0.1, 3.55], y: [1.6, 2.3], range: 0.9,
    text: ({ state }) => (state === 'locked'
      ? 'Two minutes past midnight. The second hand twitches, but never moves on.'
      : 'Two minutes past midnight. It has been two minutes past midnight since you arrived.'),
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
  },
  {
    id: 'garland313', floor: 3, name: 'Paper bats', rect: [0.3, 0, 1.7, 0.1], y: [2.0, 2.55], range: 3.0, halloween: true,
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
    text: ({ ctx }) => (ctx.lights === 'ON'
      ? 'The only light in the room. The switch is jammed; only the lease can turn it off.'
      : 'Off. The bulb ticks as it cools.'),
  },
  {
    id: 'tub', floor: 2, name: 'Bathtub', rect: [0.15, 4.0, 1.45, 6.4], y: [0, 0.75], range: 0.7,
    text: ({ n }) => (n > 1 ? 'You do not put your hand in.' : 'Full to the brim with black water. The surface is perfectly still.'),
  },
  {
    id: 'mirror213', floor: 2, name: 'Mirror', rect: [0, 4.8, 0.1, 5.6], y: [1.25, 2.25], range: 1.6,
    text: ({ ctx }) => (ctx.lights === 'ON'
      ? 'Your reflection, and behind it the ghost by the door. In the mirror it is looking at you.'
      : 'Two pale points in the dark glass. They are not where the ghost is.'),
  },
  {
    id: 'chair213', floor: 2, name: 'Chair', rect: [4.66, 5.66, 5.34, 6.36], y: [0, 1.2], range: 0.7,
    text: () => 'A chair facing the wall, as if someone was sent to sit in the corner.',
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
    text: ({ ctx }) => (ctx.signed
      ? 'Below your signature, in red ink: 313 · Ghost · tonight · never.'
      : 'Open at Room 313. The last entry is yours: Guest, checked in Oct 31, 1987. The OUT column is empty.'),
  },
  {
    id: 'bell', floor: 1, name: 'Service bell', rect: [1.65, 2.95, 1.95, 3.25], y: [1.0, 1.25], range: 1.15, priority: 2,
    text: ({ ctx }) => (ctx.signed ? 'Still humming.' : 'A brass service bell. You do not ring it. Something might answer.'),
  },
  {
    id: 'desk', floor: 1, name: 'Front desk', rect: [1.27, 2.3, 2.23, 5.7], y: [0, 1.06], range: 0.7,
    text: () => 'Thick dust everywhere, except on the ledger. Someone has been reading it.',
  },
  {
    id: 'keyrack', floor: 1, name: 'Key rack', rect: [0, 3.1, 0.1, 4.9], y: [1.35, 2.15], range: 0.9,
    text: () => 'A hook for every room. The hook for 313 is empty.',
  },
  {
    id: 'chandelier', floor: 1, name: 'Chandelier', rect: [3.3, 3.3, 3.9, 3.9], y: [2.3, 3.0], range: 0.6,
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
      return n > 1 ? 'Every wrapper is printed with the same date: Oct 31, 1987.' : 'A basket of wrapped candy for trick-or-treaters. One piece has "313" written on it in pencil.';
    },
  },
];

export const OBJECT_BY_ID = Object.fromEntries(OBJECTS.map((o) => [o.id, o]));
export const objectsOn = (floor) => OBJECTS.filter((o) => o.floor === floor);
export const describe = (id, state, ctx) => OBJECT_BY_ID[id]?.text({ state, ctx, n: ctx.inspected?.[id] ?? 0 }) ?? '';
