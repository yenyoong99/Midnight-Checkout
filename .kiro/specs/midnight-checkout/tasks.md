# Tasks

## V1–V3 (done)
- [x] Single room, door rule, swap, try the door, full-bleed layout, fullscreen (V1, V2)
- [x] Hotel Midnight: three floors, scare, fall, dark room, lobby checkout, outro (V3). Snapshot: branch `backup/v3-before-v4`.

## V4 Phase 1: Core Game Foundation (done)
- [x] 1. Steering and spec for V4 (`requirements.md` is the V4 document; design and tasks updated)
- [x] 2. Managed timers with run id and pause (`core/timers.js`); config (`config.js`)
- [x] 3. World layout, solids, collision, grid A*, line of sight (`world/layout.js`, `world/nav.js`) (R10.5)
- [x] 4. Interactive objects with contextual text (`world/objects.js`): 7 in 313, 6 in 213, 8 in the lobby (R11 basic)
- [x] 5. World controller: free movement, click paths, scripted walks, trigger zones, focus, `SEEN` (`world/world.js`) (R10, R2.4, R3, R5)
- [x] 6. Machine: payload and silent events, FREE states, walk-driven beats with fallback, `dark`/`creeping`/`toDesk`; `ghostSees` with LOS and distance (R5.2, R5.5, R21)
- [x] 7. Scene: draws world bodies, follow camera with must-see clamp and pixel snap, scare zoom, picking, focus marker; wardrobe, nightstand phone, wall clock (R1.2, R8.5, R10.6)
- [x] 8. Input (`core/input.js`), inspection card and prompt (`ui/inspect.js`), hint, lease Sneak and walk-to-desk states, single loop, hidden-tab pause (`main.js`)
- [x] 9. Tests: `npm test` (machine, rules, nav, world)
- [x] 10. Browser checks at 1280×720, 390×780, 780×390 (`scripts/shots.mjs`), screenshots in `docs/shots/v4/`
- [x] 11. README, verification notes

## R26–R30 Halloween Night: Phase 1 slice (done)
- [x] Halloween palette (R26.3) in CSS and scene; midnight-blue night windows with a full moon
- [x] Decorations on every floor (R26.4): 313 jack-o'-lantern and paper-bat garland; 213 jack-o'-lantern on the chair, black candles, cobweb; lobby jack-o'-lanterns at the door, candy basket, pennants
- [x] Inspectable decorations with state-based text that hints at 1987 (R26.6, R27.2 text only, R27.3 text only, R30.1)
- [x] Flickering pumpkins and candles, bats crossing the windows (R26.7 partly; moving shadows later)
- [x] Decorations react to the story and reset on Replay (R30.3, R27.8): paper bat flips after the scare, 213 pumpkin turns in the dark and its candle goes out, lobby pumpkins turn to the door at checkout
- [x] Decorations keep paths and every object reachable (R26.8, tested)

## R28 Halloween intro + R16 warning and title (done, moved ahead of Phase 2)
- [x] Machine states `warning` → six intro shots → `title` → New Game → `locked`; Skip from any shot; Replay restarts play directly (R16.2)
- [x] Horror warning first; ENTER HOTEL unlocks audio (R16.3, R16.4, R29.6)
- [x] Intro drawn in code (`scene-intro.js`): full moon and bats, hotel reveal in fog with twisted trees and jack-o'-lanterns, car arrives, guest enters, doors close, bell rings by itself, ledger writes 313, knock and eyes in the 313 corridor, HOTEL MIDNIGHT / OCTOBER 31, 1987 (R28.1–10, R26.5)
- [x] Captions from R16.1; Skip intro button and Esc (R28.11, R16.5); reduced motion = stills with fades, about 11 s (R28.12)
- [x] Intro sounds: wind, owl, bats, drone, car, footsteps, doors, bell, pen, knock, clock chime, all cut on Skip (R29.2 partly)
- [x] Title screen: MIDNIGHT CHECKOUT / THE HOTEL REMEMBERS; New Game, Settings (sound, reduced motion, pixel size), Credits

## V4 Phase 2: Lease & Detective Systems (done)
- [x] Investigation state in the machine: evidence, items, insights, opened items, cat guides, lease history, sightings, observations; silent INSPECT / COMBINE / USE / CODE with validation; ctx listeners (R12, R21)
- [x] `clues.js`: 12 pieces of evidence, 4 items with pixel icons, 6 insights (incl. a contradiction and a password clue), 3 questions, notebook pages (R12.2–12.4)
- [x] Clues found by looking twice (pumpkin carving, key tag, maintenance tag, missing-guest report), by the candy basket, the notice board, and by following the cat (R11.6, R27.2, R27.3)
- [x] Black cat on every floor; inspect it (or, in the lobby, offer the candy) and it leads you to a hidden clue that is not discoverable before (R27.4, R27.5, R10.6)
- [x] Halloween photograph with a hidden guest (R30.2); the manager's portrait follows you with its eyes and smiles after checkout (R30.3, R30.4); 213 wall vent, notice board, loose tile
- [x] Inspection card: what was added to the case file, and actions (Offer the candy) (R11.5)
- [x] Case file panel: Items (with a 4-digit dial code), Evidence (tick and Compare), Notes (questions, dates, people, sightings, observations), Lease history in guest and ghost ink (R12.1, R12.2, R14.3)
- [x] Items / Notebook buttons with counts and a "new" mark; I and J keys; touch Inspect button above the drawer (R10.4 partly, R20.2)
- [x] Animated lease page change (R14.1); everything resets on Replay; nothing optional blocks the story (R12.5, R27.7, R27.8)

## V4 Phase 3: Ghost AI & Survival
- [ ] Ghost entity model and per-ghost AI state machine with transition tables; Rulekeeper on top of the story beats
- [ ] Watcher, Floater, Mimic; detection (distance, LOS, light, noise, hiding); patrol, chase, search; fairness rules
- [ ] Hiding, sneaking noise, noise events, flashlight with battery

## V4 Phase 4: Cinematic Horror
- [ ] R29: original Halloween soundtrack, wind, bats, owls, clock chimes, lobby music, event sounds; mute and volumes; no autoplay
- [ ] R26.7 moving shadows; R30.5 the hotel grows stranger as you go; R30.6 outro reinforces 1987
- [ ] Intro (skippable), title screen, horror warning, ENTER HOTEL audio unlock
- [ ] Audio channels and music per state, ghost audio, spatial audio, footsteps
- [ ] Mirror events, environmental anomalies, lighting effects, floor-collapse and checkout cinematics

## V4 Phase 5: Polish & Release
- [ ] Virtual joystick, touch buttons, compact HUD with floor indicator, pause menu, settings (volumes, pixel density)
- [ ] Loading screen, performance pass, browser compatibility, Replay stress tests
