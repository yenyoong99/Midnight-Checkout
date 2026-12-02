// Durations in ms, shared by the machine (timers) and the scene (animations).
export const T = {
  doorSwing: 900,
  doorHold: 1000,
  typeChar: 42,
  typeTail: 250,
  ghostPop: 320,
  swap: 900,
  ghostWalk: 1300,
  bounce: 600,
  playerDelay: 250,
  playerWalk: 1500,
  stampDelay: 350,
  tryWalk: 1100,
  tryBounce: 800,
};
T.unlocking = T.doorSwing + T.doorHold;
export const CLAUSE2 = 'The TENANT may not leave.';
T.writing = CLAUSE2.length * T.typeChar + T.typeTail;
T.escaping = T.ghostWalk;
T.bumped = Math.max(T.bounce, T.playerDelay + T.playerWalk) + T.stampDelay;
