// R17.2 / R29: which music and ambience each story state gets. Pure, so it is tested without WebAudio.
// The audio module plays whatever this returns; it never reads game state itself.
import { SHOTS } from './machine.js';

// Channels the player can set (R17.1, R17.6). `master` scales all of them.
export const CHANNELS = ['master', 'music', 'ambient', 'sfx', 'ghost', 'heart'];
export const DEFAULT_VOLUMES = { master: 0.8, music: 0.7, ambient: 0.8, sfx: 0.9, ghost: 0.9, heart: 0.8 };

// Music pieces (all original, generated in `audio.js`):
//   theme   music-box waltz in D minor for the title screen (R29.1)
//   room    sparse celesta notes and a low pedal, Room 313 and the corridor feeling
//   hum     no melody: 213 under the bulb is just the electrical hum (ambience) and a held cluster
//   dark    slow minor arpeggio, 213 in the dark
//   lobby   the lobby's own Halloween piece: a slightly detuned vintage piano waltz (R29.3)
//   silence the bell, then nothing (checkout)
//   ending  slow atmospheric piano for the outro
// Ambience:
//   wind    wind and owls (intro, title)
//   rain    rain and wind (intro shots)
//   corridor wind through the window and distant footsteps (313)
//   buzz    electrical hum (213 lit)
//   moon    moonlit night air and distant footsteps (213 dark)
//   clock   the lobby clock ticking, the old hotel settling
const FLOOR3 = new Set(['locked', 'unlocking', 'writing', 'ghost', 'trying', 'tryBumped', 'swapping', 'escaping', 'bumped', 'revenge']);
const LIT = new Set(['falling', 'landing', 'writing2', 'lit', 'walking', 'stopped']);
const DARK = new Set(['sneaking', 'dark', 'creeping', 'relit']);
const LOBBY = new Set(['descending', 'lobby', 'desk', 'toDesk']);

export function moodFor(state) {
  if (state === 'warning') return { music: null, ambient: null };
  if (SHOTS.includes(state)) return { music: null, ambient: state === 'introMoon' || state === 'introHotel' ? 'wind' : 'rain' };
  if (state === 'title') return { music: 'theme', ambient: 'wind' };
  if (state === 'ball' || state === 'ballExit') return { music: 'ballroom', ambient: 'hall' };
  // V5.4b B1: the boiler's roar under a slow arpeggio; the fire takes the music; a gentler ending after
  if (state === 'toArchive' || state === 'archive' || state === 'toBoiler' || state === 'toLobby') return { music: 'dark', ambient: 'boiler' };
  if (state === 'burning') return { music: 'silence', ambient: 'boiler' };
  if (state === 'trueOutro' || state === 'trueDone') return { music: 'ending', ambient: 'wind' };
  if (state === 'scare') return { music: null, ambient: 'corridor' }; // the knock and the sting own this moment
  if (FLOOR3.has(state)) return { music: 'room', ambient: 'corridor' };
  if (LIT.has(state)) return { music: 'hum', ambient: 'buzz' };
  if (DARK.has(state)) return { music: 'dark', ambient: 'moon' };
  if (LOBBY.has(state)) return { music: 'lobby', ambient: 'clock' };
  if (state === 'signing') return { music: 'silence', ambient: 'clock' };
  if (state === 'caught') return { music: null, ambient: 'wind' };
  if (state === 'expired') return { music: 'silence', ambient: 'clock' };
  if (state === 'leaving' || state === 'outro' || state === 'done') return { music: 'ending', ambient: 'wind' };
  return { music: null, ambient: null };
}

// R17.2 "ghost nearby: low drone; ghost detected: rising tension". 0 calm .. 3 pursuit.
// Returns the gains of the two tension layers, so a level change is a ramp, never a jump.
export function tensionLayers(level) {
  const l = Math.max(0, Math.min(3, level | 0));
  return { drone: [0, 0.5, 0.8, 1][l], pulse: [0, 0, 0.55, 1][l] };
}

// R17.5: a ghost's sound is placed by where it is on screen relative to you, and fades with distance.
// dx is the screen-space offset (pixels), half the viewport width; d is the world distance.
export function placeSound(dx, halfWidth, d) {
  const pan = Math.max(-0.9, Math.min(0.9, dx / Math.max(1, halfWidth)));
  const gain = Math.max(0.15, Math.min(1, 1.6 / Math.max(0.5, d)));
  return { pan, gain };
}

// Volumes from storage: unknown keys dropped, values clamped, missing ones defaulted.
export function readVolumes(raw) {
  let v = {};
  try { v = JSON.parse(raw ?? '{}') ?? {}; } catch { v = {}; }
  const out = {};
  for (const c of CHANNELS) {
    const n = Number(v[c]);
    out[c] = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : DEFAULT_VOLUMES[c];
  }
  return out;
}
