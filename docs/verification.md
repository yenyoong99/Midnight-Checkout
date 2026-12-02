# Verification (V4 Phase 1, R28 intro, Phase 2)
Commands: `npm test`, `npm run build`, `npm run preview`, `node scripts/shots.mjs` in local Chrome.

| Check | Result |
|---|---|
| `npm test`: rules (door; sight with lights, line of sight, distance, room), direct run through all 24 states, floor changes, both optional loops, unseen walk, dark room waits for the exit, repeated and out-of-order events, inspect validation, Replay from 18 states (no timers left, run id +1, nothing restarts), pause/resume, reduced-motion scare minimum | pass |
| `npm test`: pathfinding detours, wall and furniture clicks, sliding collision, line of sight, keyboard acceleration and deceleration, click paths never inside furniture, click-to-inspect, focus and movement hold, ghost one tile behind after the scare, doorway walk = Try the door, every walk-driven beat finishes from the world (not the fallback), swap choreography, 213 stop and push-back, dark exit, Replay during movement, reduced motion, decorations keep spots and objects reachable, Halloween text follows the story and resets | 33/33 pass |
| `npm run build` | pass |
| `npm test` intro: warning → six shots → title → New Game, Skip from every shot cancels timers, reduced-motion stills held | pass |
| `npm test` Phase 2: clue data references, exact-set combining, looking twice finds evidence and items without duplicates, hidden clue only after the cat, lease history / sightings / observations from the story, candy → cat → tile → diary → code 1031, wrong code refused, Replay clears all, the story ends with no clues at all; world: the cat walks to its spot and only then is the clue in reach | pass (44/44 in total) |
| `scripts/shots.mjs` | 206/206 pass, no console errors or warnings |
| Phase 2 on desktop (mouse + I/J keys) and phone (taps): click the cat, it walks to the bed, the hidden spot gives the registration form, Notebook count and new mark, carving on the second look, no walking while the case file is open, Compare gives an insight and a wrong set changes nothing, Notes question ticked, key tag with icon, lease history in both inks, touch Inspect button (phone), lobby candy → Offer the candy → loose tile → diary, code 0000 refused and 1031 accepted without moving the character, Notebook open at the end, Replay clears everything and puts the cat back | pass |
| Intro at three sizes: warning first with ENTER HOTEL focused, Skip visible, captions per shot, title card HOTEL MIDNIGHT / OCTOBER 31, 1987, title menu with Settings (sound, motion, pixel size) and Credits, New Game starts Room 313; keyboard Enter → Esc → Enter lands on LOCKED; reduced motion plays stills and ends by itself in about 11 s | pass |
| Lease-only full run with Try the door, Walk to the door and Sneak to the door at 1280×720, 390×780, 780×390 | pass |
| Movement-driven run on desktop (A key, mouse clicks, E) and on a phone (taps only): walk around the table, inspect the wardrobe, clock and ledger, no movement during the scare, ghost one tile behind, doorway blocks the TENANT, walking up to the 213 ghost gets you stopped, walking out in the dark triggers the counter-edit only after the exit, Sign out walks to the desk first, no page overflow | pass |
| Door, Player, Ghost on screen and clear of the lease and top bar in: 313 door open, ghost, try bump, bump; 213 lit, stopped, dark; lobby (door, Player) | pass at all three sizes |
| Replay during scare, trying, falling, walking, sneaking, creeping, toDesk, outro: floor 313, page, lights, door, hole, Player position, overlay, fade, path and inspection card all reset, nothing restarts after 6 s | pass |
| Fullscreen in Room 213 and back with progress kept; rejected request keeps the layout and is reported | pass |
| Keyboard-only run: focus moves to Swap, Try, ON, Walk, Sneak to the door, Sign out and Replay; visible focus ring | pass |
| Reduced motion: still face, no black fade between floors, static camera, scripted walks snap, steady candles, no window bats; mute toggle | pass |

Screenshots (viewed): intro `docs/shots/v4/{size}-00-warning.png`, `desktop-01…06-intro*.png`, `{size}-07-title.png`; play `docs/shots/v4/{desktop,phone,landscape}-{01-start … 12-end}.png`, `desktop-13-fullscreen.png`, `{desktop,phone}-20-inspect.png`, Phase 2 `{desktop,phone}-{30-clue,31-notebook,32-lease-history}.png`, `desktop-33-diary.png`.

## Not verified
- Real audio output; real phones and Safari (phone sizes were emulated in desktop Chrome); fullscreen with a real user gesture; a manual photosensitivity review of the candle flicker (by design ±16 % brightness on one small light, two slow sines, steady with reduced motion).
- Frame rate on low-end devices.

## Not built yet (later phases)
Watcher, Floater and Mimic ghosts with AI states; hiding, noise, flashlight; audio channels and music; virtual joystick, settings, pause menu, loading screen. See `.kiro/specs/midnight-checkout/tasks.md`.
