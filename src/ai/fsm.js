// Explicit ghost state machine (R13.3). Every ghost type supplies its own transition table:
// { STATE: { event: NEXT_STATE } }. An event that the current state does not list is ignored.
export const AI_STATES = ['IDLE', 'PATROL', 'OBSERVE', 'INVESTIGATE', 'DETECT', 'CHASE', 'ATTACK', 'SCARE', 'SEARCH', 'DISAPPEAR', 'SCRIPTED_EVENT'];

export function createFsm(table, initial = 'IDLE') {
  for (const [s, edges] of Object.entries(table)) {
    if (!AI_STATES.includes(s)) throw new Error(`unknown AI state ${s}`);
    for (const to of Object.values(edges)) if (!AI_STATES.includes(to)) throw new Error(`unknown AI state ${to}`);
  }
  let state = initial;
  let time = 0; // seconds in the current state
  const log = [];
  return {
    get state() { return state; },
    get time() { return time; },
    get log() { return log; },
    tick(dt) { time += dt; },
    can: (event) => Boolean(table[state]?.[event]),
    fire(event) {
      const to = table[state]?.[event];
      if (!to) return false;
      log.push([state, event, to]);
      if (log.length > 40) log.shift();
      state = to;
      time = 0;
      return true;
    },
    reset() { state = initial; time = 0; log.length = 0; },
  };
}
