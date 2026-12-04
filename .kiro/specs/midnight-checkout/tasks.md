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

## V4 Phase 3: Ghost AI & Survival (done)
- [x] `ai/fsm.js`: explicit transition table per ghost, unknown states rejected, pause/resume for story beats (R13.3)
- [x] `ai/senses.js`: per-ghost sight (range, light, field of view, line of sight), hearing (noise radius × sensitivity), movement sense, hiding; player looking / flashlight beam tests (R13.4)
- [x] `ai/ghosts.js`: Mimic (313), Floater (213), Watcher (lobby), Rulekeeper; only ghosts on your floor think (R13.1, R13.2, R23.1)
- [x] Rulekeeper's AI state follows the story; in the dark it searches and follows footsteps but keeps 1.8 from the exit (R13.7)
- [x] Fairness: extra ghosts never collide, never act during story beats, chases time out, a touch only pushes you a tile; spawns fade in outside your view (R13.5, R13.6)
- [x] Noise events: footsteps (sneaking is quiet), the bell, the wardrobe, the chair, the flashlight click (R15.3, R15.4)
- [x] Hiding in the wardrobe, the bath and under the front desk; movement off; sight rule cannot see you; story beats bring you out (R15.2)
- [x] Flashlight from the wardrobe: F / button, 75 s battery with a meter, spare battery under the 213 chair; it drives the Floater away, sends the Watcher off faster and shows the Mimic's white eyes (R15.1)
- [x] Notebook lines for each ghost; on-screen alerts for things you would only hear; a chill vignette on a touch; heartbeat follows ghost tension (R12.2, R17.3, R20.2)
- [x] Mimic evidence and a false note in your handwriting; new contradiction insight and question

## V4 Phase 4: Cinematic Horror (done)
- [x] Intro (skippable), title screen, horror warning, ENTER HOTEL audio unlock (built ahead, see R28 above)
- [x] Audio channels (music, ambient, sfx, ghost, heart) with master volume and six sliders in Settings, kept between visits (R17.1, R17.6)
- [x] `audio-mood.js`: music and ambience per state (R17.2): title theme, 313, 213 lit hum, 213 dark, the lobby's own piano waltz (R29.3), silence at checkout, ending; wind, rain, owls, clock, distant footsteps (R29.1, R29.2); crossfades, no autoplay (R29.6)
- [x] Tension music from ghost tension: drone when near, rising pulse when detected or chased (R17.2); heartbeat stops at the end (R17.3)
- [x] Spatial ghost audio: stereo position from the screen, fades with distance (R17.5); ghost glide sound; Halloween event sounds (R29.4); paper, strike-through, chandelier (R17.4)
- [x] Mute stops every loop and restarts the right one; hidden tab suspends audio; Replay stops old loops (E. Audio tests)
- [x] `anomalies.js`: the 313 clock ticks backwards after the face and forwards in the outro; STAY written on the 213 wall in the dark (inspectable); the mirror shows you, then your back, then a face behind you (R18.3, R18.4)
- [x] A shadow crosses 313 and the lobby with no ghost in sight (R26.7, R18.4); the screen edges darken per level as the night goes on (R30.5)
- [x] Outro card: HOTEL MIDNIGHT, OCTOBER 31, 1987, and a last line that depends on what you found (R30.6)
- [x] Fixes: the mirror over the tub could not be inspected by clicking; a click path stopped by a corner now inspects if already in reach; extra ghosts can be calmed (`world.calm`, story mode hook) so Phase 2 browser checks are not knocked off course by the Watcher
- [x] Tests: `audio.test.js`, `anomalies.test.js`, click-to-inspect for every object; browser groups `audio` and `cinematic`

## V4 Phase 5: Polish & Release
- [ ] Virtual joystick, touch buttons, compact HUD with floor indicator, pause menu, settings (volumes, pixel density)
- [ ] Loading screen, performance pass, browser compatibility, Replay stress tests

## V5.1 Danger: candles, checkpoints, the checkout clock (done)
- [x] R31 written into `requirements.md` (section 20) with the approved scope changes
- [x] Machine: `mode` (hunt/story), `lives`, `deaths`, `elapsed`, `checkpoint`; `HURT` with a grace period; `caught` and `expired` states; `RESPAWN` replays the floor arrival (`landing`, `lobby`) keeping evidence, items and the clock; `tick(ms)` checkout clock that pauses with the game
- [x] World: a ghost touch sends `HURT`; respawn clears ghosts, hiding and paths; Story mode calms the extra ghosts
- [x] UI: candles and hotel clock (12:02 → 1:00 AM, red in the last two minutes), a card for the last candle and for closing time, Difficulty in Settings, lease restored on respawn
- [x] Scene: fade on caught, room 213 restored on respawn; audio: snuffed candle, closing chime
- [x] Tests: `hunt.test.js`; browser group `hunt` on three sizes

## V5.2 Turning the view and atmosphere (done)
- [x] R32 revised: three fixed angles (20°, 45°, 70°) instead of 90° turns (the rooms are two-wall dioramas); Q / R and two HUD buttons; 0.6 s ease, a cut with reduced motion; door and actors stay in view at every angle (browser-checked)
- [x] World movement is screen-relative to the current angle (`getViewYaw`); unit-tested at all three angles
- [x] The outro sways slowly over the tower
- [x] R33 (`anomalies.js`, pure and tested): the room lights sag to a fifth for about 3 s every 47 s in 313, 213 lit and the lobby (ramped; applied only while drawing); a figure at the far edge of 313 and the lobby that is gone when you face it; a knock at the door, steps and whispers from off screen, placed left/right
- [x] Depth haze (fog), drifting dust, film grain (Settings toggle, still with reduced motion); alerts for the sounds (R20.2)
- [x] Browser group `atmo` on three sizes

## V5.3 A puzzle on every floor (done)
- [x] `puzzles.js` (pure): drawer313 (dial, 1202 or 0002, gives the pen, gates SWAP), fuse213 (circuit C, a wrong switch costs a candle, gates LIGHTS_OFF), sign1 (a G on a 3 x 3 grid, guide after reading the ledger twice or finding the registration form, gates SIGN)
- [x] Machine: `PUZZLE` event (solved / wrong / refused), `solved` and `fails` in ctx, kept by checkpoints, reset by Replay; gates apply in Hunt mode only (`createMachine({ puzzles })`, `?puzzles=off` for checks of the original story)
- [x] Clues in the room: the drawer's scratched note and the wall clock; the maintenance tag names circuit C; the ledger shows the pressed signature on a second look; a hint after three misses
- [x] UI: puzzle dialog (digits, switches, dot grid with Clear / Sign) for keyboard, mouse and touch; gated lease buttons stay pressable and explain themselves (lock mark, note under the clauses, `aria-describedby`); fuse box and drawer lock drawn in the rooms
- [x] Tests: `puzzles.test.js`; browser group `puzzles` (three sizes, solved through the real UI)

## V5.4a 4F Ballroom (done)
- [x] Layout: floor 4 (parquet, 4 x 4 dance floor A1-D4, bandstand, gramophone, punch table, a frozen couple, double doors to the stairs), black cat with a hidden ticket stub (`ballTicket`)
- [x] Machine: `ball` (free) and `ballExit` (walk-driven) states; New Game and Replay start in the ballroom (`prologue` option, `?ball=off` for checks of the original story); checkpoint at the ballroom doors and again at 313; the clock runs here too
- [x] The last dance (R34-style gate on Leave the ball, Hunt mode): play the gramophone, then settle on D2, C2, C3, B3, A3 in order (`STEP` from the world after 0.22 s on a tile, so crossing a corner never counts); a wrong tile starts again; tiles light in order, danced tiles stay lit; the dance card lists and ticks the steps and shows a map turned like the room
- [x] Masked dancers (Watcher behaviour on floor 4) that move only while you look away; their touch costs a candle
- [x] The ballroom's own waltz and a murmuring hall; step chimes rising, applause at the end; the tower outro now has four floors
- [x] Tests: `ballroom.test.js` (walking the dance, wrong tile, checkpoints, Story mode, Replay); browser group `ballroom`

## V5.4b B1 Archive and the true ending (done)
- [x] The key evidence: opening the night porter's diary (code 1031) gives the iron B1 key; the diary says where the hatch is
- [x] Lobby hatch (by the stair door) → `toArchive` → `archive` (free, floor 0, checkpoint): boiler with a glowing fire door, pipes, filing cabinets, records desk, crates, the ladder; the ghost waits by the fire; the black cat warms itself
- [x] The 1987 drawer holds the original lease (`lease1987`: the ghost was the 1987 guest); B1 lease page with Burn
- [x] R36 true ending: `toBoiler` → `burning` (the fire flares in a ramp, the ghost lets go) → `trueOutro` (all five floors lit, no ghost) → `trueDone` with its own card; two endings now: checked out (the ghost keeps 313) or the true checkout
- [x] Boiler roar ambience, release chord; strangeness drops to 0 after the fire
- [x] Tests: `archive.test.js`; browser group `archive` (three sizes)

## V4 Phase 5 (moved after V5): polish and release (done)
- [x] R23.5 loading screen: plain HTML styled inline (paints before any script), real progress steps (engine and game chunks, fonts, first frames), animated moon and bat (still with reduced motion), an error line if loading fails; `src/boot.js` is a 3 KB entry
- [x] R23.4 bundle: named three.js imports (tree-shaken, 743 KB → 543 KB, 133 KB gzip) in their own cached chunk; the game code is a separate 203 KB chunk; no size warning
- [x] R10.4 touch joystick bottom-left above the lease drawer: analogue, a light push sneaks, pointer capture, stops on lift, cancel or blur; hidden with a mouse
- [x] R19.1 pause: II button and P; the clock, story timers and movement stop; Resume (Esc / P), all settings (sound, six volumes, reduced motion, film grain, pixel size), Restart the night, Quit to title (`QUIT`); a hidden tab never resumes a paused game
- [x] R19.1 current floor in the top bar (short names on phones), shown in Story mode too
- [x] Replay stress: 400 seeded random runs with Replay at random moments always return to a clean ballroom with no timers or ghosts left over; Quit to title leaves nothing running
- [x] Browser group `polish`: loading screen, pause, joystick drag, floor tag, average frame time (16.7 ms on the test machine)
- [ ] Browser compatibility beyond Chrome: the checks drive desktop Chrome only (playwright-core with the system browser); Safari and Firefox are untested

## V5.5 More content: the whole case, the night report, achievements (done)
- [x] Four new insights tie the new floors into the case: You were at the ball (ticket + form), The ghost is the guest of 1987 (1987 lease + photograph), How to leave for good (1987 lease + diary), and a contradiction, The night that never ended (diary + Nov 1 report); three new questions (where were you at midnight, who is the ghost, how does anyone leave)
- [x] B1 has a way back up (ladder, Climb back up): you can keep the 1987 lease and sign out instead, so every insight fits in one night
- [x] Night report at every ending (Report button by Replay): ending, hotel time, candles lost, times sent back, evidence, insights, puzzles
- [x] Ten achievements (`report.js`, pure): Checked out, The lease is ash, Permanent guest, The last dance, Not a hair out of place, Early checkout, Case closed, Every scrap, Friend of the cat, Bedtime story; kept on the device; announced when earned; listed on the title screen
- [x] Tests: `report.test.js` plays a complete night that finds every piece of evidence and every insight, and shows every achievement can be earned; browser group `report`

## V5.6 Chinese interface (done)
- [x] `i18n.js`: English or 中文 (Settings on the title screen, kept on the device); every sentence goes through `t()` when shown, keyed by its English text, so story state stays in one language and anything missing falls back to English; `{placeholders}` for numbers and names
- [x] `i18n-zh.js`: about 560 sentences (objects in every state, clues, insights, questions, notebook, lease and ledger, alerts, puzzles, report, achievements, menus, the static page); glossary: Guest 客人, Ghost 鬼魂, TENANT 租客, LANDLORD 房东, lease 租约, ledger 住客登记簿
- [x] Static page text and aria labels translated in place; Chinese fonts fall back from the pixel font to a system Chinese sans (PingFang, Noto Sans SC, Microsoft YaHei), sized up in the pixel slots
- [x] Tests: `i18n.test.js` collects every player-facing sentence (`test/i18n-keys.js`: t() literals, alerts, story records, all data across states, index.html) and fails on any missing translation or placeholder mismatch; browser group `i18n`
- [ ] A Chinese pixel font (the pixel look is English-only for now)

## Fullscreen and landscape on start (done)
- [x] ENTER HOTEL also goes fullscreen inside that click, then the intro plays; a refusal is silent; Settings "Fullscreen on start" (on by default, kept on the device); the warning card says so; the fullscreen and drawer buttons are translated
- [x] Phones: Android also locks landscape once fullscreen; iOS cannot be turned by a page, so an upright phone gets a small card suggesting landscape, gone when the phone turns or on "Keep portrait" (for the visit); never blocks play
- [x] Browser groups `autofs` and `rotate`

## Player's guide and deployment (done)
- [x] `guide/`: VitePress site in English and Chinese: how to play, controls, walkthrough per floor, graded hints (collapsed), ghosts, case file, endings and achievements (R39)
- [x] GitHub Pages workflow: lint, test, build game and guide; the guide's base path comes from `actions/configure-pages`, so it works on the custom domain and on `<user>.github.io/<repo>/`
- [x] ESLint, `npm run check`, `.githooks/pre-commit` (lint and unit tests before every commit), Kiro hooks in `.kiro/hooks/`

## V5.7 Website, installable app, phones on their side (done)
- [x] Website at `/` (`index.html`, `src/landing/`), the game moved to `/play/` (`play/index.html`), the guide at `/guide/`; one Vite build with two inputs; `DESIGN.md` holds the shared look (R37.1)
- [x] PWA: `public/manifest.webmanifest` (opens `/play/`, fullscreen, landscape), icons drawn by `scripts/make-icons.mjs`, iOS tags, network-first offline worker `public/play/sw.js` (R37.2, R37.4)
- [x] iPhone / iPad: Add to Home Screen note on the warning screen, the fullscreen line hidden there; Chromium: Install app on the title screen (`src/ui/install.js`) (R37.3)
- [x] Landscape phones: joystick bottom-left, lease and Inspect bottom-right, trimmed top bar, status beside the joystick, safe-area margins on every overlay, camera fits beside the card (R38)
- [x] Browser groups `pwa`, `landscape` and `site`; the other groups block the service worker so they load the page exactly as before
- [ ] Real devices: iPhone home-screen app, Android install and landscape lock, Safari and Firefox

