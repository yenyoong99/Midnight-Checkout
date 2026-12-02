# Design: Midnight Checkout V4 (Phase 1 built; later phases outlined)

## Architecture
Two model layers, several listeners. Listeners never call each other.
```
 keys / clicks ─► Input ─► main.js ─► World.clickAt / interact ─┐
 lease buttons ─────────────────────────send(event)──────────────┼─► Machine (story state, timers)
                                                                 │      │ {state, ctx, prev, event}
 World.step(dt): movement, scripted walks, zones ──send(event)───┘      ├─► World   (subscribed first: positions per beat)
                                                                        ├─► Lease   (pages, clauses, rulings, stamp)
 main loop: world.step(dt) → scene.frame(dt) → prompt.update            ├─► Scene   (reads world bodies; lights, doors, hole, fades, camera)
                                                                        ├─► Scare   (full-screen pixel face)
                                                                        └─► Audio, inspect card, HUD data attributes
```
- **Machine** (`src/machine.js`): the only owner of story state. Transition table `state → event → { to, apply(ctx, payload), after }`. Timers go through `core/timers.js` (cancel on every transition, run id checked, pause/resume for hidden tabs). Silent context events (`SEEN`, `INSPECT`) change ctx without a transition and without notifying listeners.
- **World** (`src/world/`): positions and movement, no Three.js. Reads `machine.state/ctx`; sends events only from `step()`, never inside a listener (no re-entrancy).
- **Scene** (`src/scene.js`, `src/scene-build.js`): draws world bodies (x, z, yaw smoothed), owns vertical offsets (drop, hop, squash), lights, doors, hole, fades, focus marker and the camera.
- **main.js**: wires input, the single animation loop, UI plumbing (drawer, fullscreen, toggles, visibility pause).

## Control model
`FREE = { locked, unlocking, writing, ghost, lit, dark, desk }`: the player moves (WASD/arrows screen-relative, Shift sneak, click/tap to walk with A*), inspects objects, and walking into trigger zones sends story events. Every other state is a scripted beat: input is ignored and the world moves actors.

Walk-driven beats finish when the world reports arrival; their machine timer is a fallback (`CONFIG.fallback`, 6 s, scaled by reduced motion) so the machine alone (tests, no WebGL, stuck path) still completes.

## State machine
| Floor | State | Player | Leaves by |
|---|---|---|---|
| 313 | `locked` | free; LOCKED | UNLOCK → `unlocking` |
| 313 | `unlocking` → `writing` | free (doorway threshold reachable, corridor not) | DOOR_DONE, WRITE_DONE (timers) |
| 313 | `scare` | locked; ghost placed one tile behind the player | SCARE_DONE (min 1.3 s) → `ghost` |
| 313 | `ghost` | free; Try, Swap; **door zone → TRY** | TRY → `trying`, SWAP → `swapping` |
| 313 | `trying` → `tryBumped` | TENANT walks to the doorway (world: TRY_BUMP), bounces | TRY_DONE → `ghost` |
| 313 | `swapping` → `escaping` → `bumped` | ghost walks to door (world: BUMP); bounced; player walks to the hole spot (world: BUMP_DONE) | → `revenge` |
| 313 | `revenge` → `falling` | locked | REVENGE_DONE, FALL_DONE (floor = 2) |
| 213 | `landing` → `writing2` | locked | LAND_DONE, WRITE2_DONE |
| 213 | `lit` | free; ON, Walk; **near the guard → WALK** | WALK → `walking`, LIGHTS_OFF → `sneaking` |
| 213 | `walking` | walks to the door; ghost steps in when `ghostSees` (world: WALK_STOP) | `stopped` if seen, else `lit` |
| 213 | `stopped` | pushed back | STOP_DONE → `lit` |
| 213 | `sneaking` | locked; lights fade, ghost drifts away from the door | SNEAK_DONE → `dark` |
| 213 | `dark` | free; Sneak to the door; door open; **exit zone → EXIT** | EXIT → `relit` (counter-edit), SNEAK → `creeping` |
| 213 | `creeping` | auto-sneak to the exit (world: EXIT) | EXIT → `relit` |
| 213 | `relit` → `descending` | walks out; lights back; door slams | RELIT_DONE, DESC_DONE (floor = 1) |
| Lobby | `lobby` | walks in from the stairs to the desk (world: ARRIVE_DONE) | → `desk` |
| Lobby | `desk` | free; Sign out | SIGN → `toDesk` |
| Lobby | `toDesk` → `signing` → `leaving` | walks to the desk (AT_DESK), signs, walks out (LEAVE_DONE) | → `outro` |
| – | `outro` → `done` | camera tower; ghost in 313 | Replay |

REPLAY is accepted in every state except `locked` and starts a new run id. R21.3 domain names map onto transitions: DOOR_UNLOCKED = UNLOCK, CLAUSE_2_WRITTEN = DOOR_DONE, SCARE_STARTED/COMPLETED = WRITE_DONE/SCARE_DONE, SIGNATURES_SWAPPED = SWAP, TENANT_BOUNCED = TRY_BUMP/BUMP, CLAUSE_3_WRITTEN = BUMP_DONE, FLOOR_OPENED = REVENGE_DONE, PLAYER_LANDED = FALL_DONE, LIGHTS_DISABLED = LIGHTS_OFF, PLAYER_ESCAPED_ROOM = EXIT, CHECKOUT_SIGNED = AT_DESK, GHOST_RECORD_WRITTEN = SIGN_DONE, GAME_COMPLETED = OUTRO_DONE.

## Context
`{ run, floor, doorOpen, clause1, clause2Visible, ghostVisible, tenant, tries, blocked, clause3Visible, lights, view: {dist, clear}, walks, stopped, signed, inspected: {id: count} }`

## Rules (`rules.js`)
```
blocksActor(ctx, a) = ctx.clause2Visible && ctx.tenant === a
ghostSees(ctx)      = ctx.floor === 2 && ctx.lights === 'ON' && ctx.view.clear && ctx.view.dist <= SIGHT_RANGE (8)
stoppedActor(ctx)   = ghostSees(ctx) ? 'player' : null
```
`ctx.view` is measured by the world (distance; line of sight blocked by `tall` solids) and sent as `SEEN` when it changes.

## World (`src/world/`)
- `layout.js`: floors, doors, furniture footprints (`tall` blocks sight), bounds, named spots, trigger zones.
- `nav.js`: `solidsFor(floor, openDoors)` (furniture + back-wall segments; a door gap is solid unless open), circle collision with sliding (`resolve`), 0.25-unit grid per actor radius, A* (8-way, no corner cutting) with string pulling and soft avoidance of the other actor, nearest walkable point, segment line of sight.
- `objects.js`: interactive objects with id, floor, name, footprint, pick height, range, priority and a state-dependent `text()`.
- `world.js`: bodies `{x, z, yaw, floor, present, speed}`, free control (acceleration 16, deceleration 22, walk 2.6, sneak 1.2 units/s), click paths (safe stop after 0.5 s without progress), per-actor job queues (walk, push, wait, call), per-state choreography, completion events, edge-triggered zones, interaction focus (priority, then distance), `SEEN` updates. Reduced motion snaps scripted walks.

## Scene and camera
- Floors are groups at `y = (floor - 3) * 3.6`; lights at the root (fixed count). Only the current floor is visible; the outro shows the tower.
- Camera: the V3 free-rectangle fit gives the whole-room scale. In play the camera zooms to `CONFIG.camera.zoom` (1.22) around the player, clamped so it never shows beyond the room and so the door, the player and the ghost (with badge room) stay inside the free area with a 26 px margin; if they cannot, the zoom steps down to 1. The scare zooms to 1.4 on the player. Reduced motion uses the static fit. The view is snapped to whole render pixels; easing time constant `CONFIG.camera.tau`.
- Render resolution: `CONFIG.render.pixel` CSS px per render pixel (`'auto'` = 2–6 by viewport), nearest-neighbour textures.
- Picking: ray against each object's box on the shown floor, then the floor plane.

## Warning, intro and title (R16, R28)
- Machine states before play (`PREGAME`): `warning` → `introMoon` → `introHotel` → `introArrive` → `introLobby` → `introCorridor` → `introTitle` → `title` → NEW_GAME → `locked`. Each shot advances on a machine timer (`T.shot*`, about 26 s in all); with reduced motion each shot is held for `T.shotMin` (1.8 s). SKIP in any shot goes to `title`. REPLAY is ignored before play and restarts play directly afterwards.
- `scene-intro.js` is a second THREE.Scene with a perspective camera, rendered through the same low-res renderer. Three sets: the exterior (sky, stars, moon with halo, bats, hotel with lit windows and the 313 window, HOTEL MIDNIGHT sign, canopy, double doors, jack-o'-lanterns, twisted trees from a fixed seed, drifting fog planes, road, car with headlights, the guest), the front desk (clock at 11:59, bell, key rack with 313's hook empty, ledger texture that writes itself, pen, jack-o'-lantern) and the 313 corridor (doors 307–311, 313 plate, light under the door, eyes). Each shot is a pose function of its progress; reduced motion uses one still pose per shot. Black fades of 400 ms at cuts.
- `ui/screens.js` shows the warning, captions, the title card and the menu; it focuses ENTER HOTEL, Skip and New Game in turn.
- Audio: ENTER HOTEL calls `unlockAudio()` inside the gesture. Intro cues are scheduled on a bus that `cutCues()` silences when a shot is skipped; a wind loop runs from the intro through the title. Mute stops both.

## Investigation (Phase 2: R11, R12, R14.3, R27, R30)
- Machine ctx: `evidence`, `items`, `insights`, `opened`, `cat {3,2,1}`, `history`, `sightings`, `observations`. Story transitions append lease history (guest or ghost ink), sightings and observations, and add the lease / ledger evidence. Silent events, validated and listened to through `machine.onCtx`:
  - `INSPECT {id}`: object must be on the floor, not hidden, in a free state; `finds()` may add evidence, items or a cat guide.
  - `COMBINE {ids}`: all held, exact match in `INSIGHTS`, not known yet.
  - `USE {item: 'candy', on: 'cat1'}`: lobby, candy held, cat not yet guided.
  - `CODE {item, code}`: item held and locked; the right code adds the diary's evidence.
- `clues.js` holds the data and `notebook(ctx)`, which derives the Notes pages. The case file UI only renders and sends events.
- Black cat: a third world body (radius 0.18, never collides). It sits at `SPOTS.catSit[floor]` when you arrive; when `ctx.cat[floor]` turns true it walks its own path to `SPOTS.catSpot[floor]`. Objects with `follows: 'cat'` take their footprint from the cat; hidden clue objects (`hidden(ctx)`) are skipped by focus, picking and the machine until the cat has led you there.
- Picking: the nearest box hit along the ray, unless a higher-priority object is within 0.6 units behind it (a pumpkin on a table, a clue under the cat).

## Halloween Night (R26–R30)
- `scene-halloween.js` builds the decorations in code: jack-o'-lanterns (body, ribs, stem, glowing pixel face), paper-bat garland, black candles, cobweb, pennants, candy basket, moon and a bat per window. Palette constants in `HALLOWEEN`.
- Only the two lobby jack-o'-lanterns are solid; they are listed in `FURNITURE[1]` in wall corners beside the front door, so collision and paths stay correct. Everything else sits on furniture or walls. `DECOR` in `world/layout.js` holds positions.
- One candle light per floor (fixed light count). `pump[f]` (0..1) is how lit a floor's candles are: the scare dims 313's, lights OFF puts out 213's, relit restores them. Flicker is two slow sines (±16 %), steady with reduced motion. Window bats cross every 9 s, hidden with reduced motion.
- State reactions (reset in `resetAll`): a paper bat flips after the scare; the 213 jack-o'-lantern turns from the wall to the room in the dark; the lobby pair turns to watch the front door at checkout; the candy basket is empty once you leave.
- Decorations are objects in `world/objects.js` (flag `halloween`) with state-based text.

## UI
- Prompt above the object in reach (`E · Clock`, `Tap · Clock` on touch); dashed cold outline on the floor under it.
- Inspection card (dialog): bottom-right on desktop, top on phones; Close/Esc/E closes; movement held while open; closes on any scripted beat or Replay.
- Controls hint top-left; on phones it fades after the first move.

## Testing
- `node --test`: rules (door, sight incl. LOS/distance/room), every transition, optional loops, unseen walk, dark room waits for EXIT, repeated/out-of-order events, inspect validation, Replay from 18 states (timers, run id), pause/resume, reduced-motion scare minimum; nav (detours, wall clicks, sliding, LOS); world (keyboard acceleration and collision, click paths, click-to-inspect, focus and hold, ghost one tile behind, doorway as TRY, all walk-driven beats complete from the world, swap choreography, 213 stop and push-back, dark exit, Replay during movement, reduced motion).
- Browser (`scripts/shots.mjs`): three viewports, lease-only full run, movement-driven run on desktop (keyboard + mouse) and phone (taps), Replay in 8 states, fullscreen, keyboard-only run, reduced motion, console errors.

## Later phases (not built yet)
- Phase 2: inventory, notebook, evidence and clue relations stored in machine ctx; lease history of counter-edits; more R11 objects (mirror, footprints, light switch, notice board).
- Phase 3: per-ghost AI state machines (IDLE … SCRIPTED_EVENT) with transition tables; Watcher, Floater, Mimic; noise events; hiding; flashlight.
- Phase 4: intro, title, horror warning, audio channels and music, mirror events, anomalies.
- Phase 5: virtual joystick and touch buttons, settings, pause menu, loading screen, performance pass.
