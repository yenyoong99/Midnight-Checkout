---
inclusion: always
---
# Midnight Checkout: project rules (V4 "The Hotel Remembers")

- Pure front end: HTML, CSS, JavaScript, Three.js, Vite. No backend, no network calls at runtime. Static build via `npm run build`.
- Spec: `.kiro/specs/midnight-checkout/requirements.md` (V4, R1–R25). Build it in the phases of R25, one phase at a time, and report after each phase (features, files, limitations, tests, build, remaining work).
- Theme: Halloween Night, October 31, 1987 (R26–R30). Every floor has its own Halloween decorations; they are inspectable where it makes sense, react to story state, reset on Replay, and never block collision, paths or mandatory interactions.
- The original R1–R9 story (Room 313 → Room 213 → Lobby) must always stay completable, from the lease alone and by moving the character. Optional investigation never blocks it.
- Hotel Midnight has three floors: Room 313, Room 213, Lobby. Only the current floor is shown during play; the outro shows the whole tower.
- Start: horror warning (ENTER HOTEL unlocks audio) → skippable Halloween intro → title screen → New Game. No audio before that click. Replay restarts play directly.
- Camera: one fixed angled top-down view. The player never controls it. Code may follow the player inside the room, re-fit, zoom for story beats, pan between floors and zoom out for the outro. Door, Player and the Rulekeeper ghost stay on screen in the R8.3 story states. Reduced motion uses the static whole-room fit.
- Movement: WASD / arrows (screen-relative), Shift to sneak, click or tap to walk (A* on the same solids as collision), E / Space to inspect, F flashlight, I items, J notebook, Esc to close, M to mute. Movement is locked during scripted beats.
- The 3D canvas fills the viewport. The lease is an overlay: bottom-left card on desktop, bottom drawer on phones.
- One full-screen scare per run (313 reveal), drawn as an original pixel face in code. Opacity ramps over at least 300 ms, never white, never strobing. Reduced motion shows a still face without lunge or shake.
- All shapes, textures and sounds are original and generated in code. No imported models, images or copyrighted characters.
- State ownership:
  - `src/machine.js` owns all story state (floor, roles, clauses, lights, doors, counters, inspections, run id) and all story timers (`src/core/timers.js`: cancellable, run-tagged, pausable).
  - Investigation (evidence, items, insights, lease history, the cat's guides) is story state too: it lives in the machine ctx and changes only through validated events (`INSPECT`, `COMBINE`, `USE`, `CODE`).
  - `src/world/` owns positions and movement (collision, paths, scripted walks, trigger zones, interaction focus). It reads the machine and sends events back only from `step()`.
  - Lease, scene, scare overlay, audio and UI panels react to the machine (and the scene reads world positions). They never call each other. `main.js` wires input, the loop and UI plumbing only.
- Music, ambience and anomalies are pure functions of story state, case file and position (`src/audio-mood.js`, `src/anomalies.js`): deterministic, reset by Replay, never solid, never on a path. Audio has five channels (music, ambient, sfx, ghost, heart) with volumes; nothing plays before ENTER HOTEL.
- Ghost AI lives in `src/ai/` (state machines, senses, ghost types). Extra ghosts must never collide, never act during story beats, and always give up a chase; only the Rulekeeper touches story rules.
- Rules live in `src/rules.js` with tests: `blocksActor` (door blocks the TENANT) and `ghostSees` (the ghost stops guests it can see: Room 213, lights ON, clear line of sight, within range).
- Ink colours: player writes in blue, ghost writes in dark red, system rulings in black italic, stamp in red pixel font.
- Body text uses a readable font. The pixel font is for titles, the stamp, role badges and key caps only.
- No full-screen flashes: light, fade and vignette changes ramp over at least 300 ms. Support mute, reduced motion, keyboard and touch.
- Palette: bg #151319, paper #E8D6B2, ink #28201E, cold #A8DBE8, plus the Halloween five: midnight blue #1C2340, dark purple #382E3B (wall), pumpkin orange #E0782E, muted blood red #A8443C (stamp), candle gold #FFB868 (lamp).
- Candle and pumpkin flicker is a slow, small brightness wobble on one object, never a flash; steady with reduced motion.
- Verify with `npm test`, `npm run build` and `node scripts/shots.mjs` (against `npm run preview`) before calling a phase done.
