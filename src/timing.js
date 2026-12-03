// Durations in ms, shared by the machine (timers) and the scene (animations).
export const CLAUSE2 = 'The TENANT may not leave.';
export const CLAUSE3 = 'The LANDLORD shall go DOWN.';
export const CLAUSE213 = 'The ghost may stop any guest it can see.';

export const T = {
  doorSwing: 900, doorHold: 1000, typeChar: 42, typeTail: 250,
  scareDark: 450, scareIn: 300, scareHold: 850, scareOut: 350, scareMin: 1300,
  swap: 900, ghostWalk: 1300, bounce: 600, bumpWalk: 900,
  tryWalk: 1100, tryBounce: 800,
  holeOpen: 250, drop: 480, fadeOut: 400,
  land: 1100,
  walk2: 1100, stop2: 800,
  lightsOff: 600, ghostLeave: 1700, relit: 1400,
  caught: 2400,
  burn: 3200,
  descend: 1000, arrive: 1700, sign: 1600, leave: 1900, outro: 2600,
  // R28 intro shots (about 26 s); with reduced motion each shot is a still held for shotMin
  shotMoon: 4500, shotHotel: 4500, shotArrive: 4800, shotLobby: 5000, shotCorridor: 3400, shotTitle: 3600, shotMin: 1800,
};
T.unlocking = T.doorSwing + T.doorHold;
T.writing = CLAUSE2.length * T.typeChar + T.typeTail;
T.scare = T.scareDark + T.scareIn + T.scareHold + T.scareOut;
T.escaping = T.ghostWalk;
T.bumped = Math.max(T.bounce, T.bumpWalk) + 150;
T.revenge = CLAUSE3.length * T.typeChar + T.typeTail;
T.falling = 700 + T.fadeOut + 50;
T.writing2 = CLAUSE213.length * T.typeChar + T.typeTail;
T.sneaking = T.lightsOff + T.ghostLeave;
