# Verification

How the game is checked, and what has not been checked. Commands: `npm test`, `npm run build`, `npm run preview`, `node scripts/shots.mjs` (see the README, Testing).

## Unit tests (`npm test`, about 100, all passing)

| Area | What is checked |
|---|---|
| Story machine | every transition and state, optional loops, repeated and out-of-order events, Replay from every state (no timers left, run id), pause and resume, reduced motion |
| Rules | the 313 door blocks whoever holds TENANT; the 213 ghost stops guests it can see (lights, line of sight, distance) |
| World | collision, A* paths around furniture, click-to-inspect for every object (also behind furniture), keyboard movement at every view angle, joystick, every walk-driven beat finished by the world |
| Investigation | clue data, exact-set combining, hidden clues after the cat, the diary code, a complete night that finds every piece of evidence and every insight |
| Ghosts | state tables, senses, the Mimic, Floater, Watcher, dancers and Rulekeeper, hiding, the flashlight, chases always end, no ghost acts in a story beat |
| V5 | candles, grace period, checkpoints on every floor, the checkout clock, Story mode; the four puzzles; the ballroom dance walked tile by tile; B1, the true ending and the way back up |
| Content | music and ambience per state, anomalies, night report and achievements (each one can be earned) |
| Stability | a seeded stress test: 400 random runs with Replay at random moments always return to a clean start |
| Translation | every player-facing sentence has Chinese, placeholders match |

## Browser checks (`scripts/shots.mjs`, 528 checks, all passing, no console errors)

Desktop Chrome at 1280×720, 390×780 and 780×390 (phone sizes emulated, with touch). Groups: intro and title, lease-only runs, movement runs (keyboard, mouse, taps), detective, ghosts, Replay in many states, fullscreen, keyboard only, reduced motion, audio, anomalies, Hunt mode, view angles and atmosphere, puzzles, ballroom, archive and true ending, loading screen and pause, night report and achievements, Chinese, fullscreen on start, landscape suggestion. Door, player and ghost are checked to stay on screen and clear of the lease and top bar in the story's key moments. Average frame time on the test machine: 16.7 ms.

## Not verified
- Safari, Firefox and real phones; Android landscape lock (only checked that a refusal is silent).
- Real audio output (only the audio graph's state is checked).
- Frame rate on low-end devices.
- A manual photosensitivity review (by design: one scare per run, every light change ramps over at least 300 ms, no flashes, reduced motion available).
