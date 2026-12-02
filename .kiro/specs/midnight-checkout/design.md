# Design: Midnight Checkout V3

## Architecture
One state machine, four listeners. Listeners never call each other.

```
 click / key ─► Lease ─send(event)─► Machine ─{state, ctx, prev}─► Lease   (pages, clauses, rulings, stamp)
                                        │                       ► Scene   (floors, lights, actors, hole, camera, fades)
                                        │                       ► Scare   (full-screen pixel face overlay)
                                        │                       ► Audio   (sfx + heartbeat level)
                           timers owned by the machine, cleared on every transition
```
`main.js` maps state to heartbeat level and vignette tension, and wires drawer, fullscreen and resize.

## State machine
| Floor | State | Actions | Leaves by |
|---|---|---|---|
| 313 | `locked` | LOCKED | UNLOCK → `unlocking` |
| 313 | `unlocking` | – | DOOR_DONE → `writing` |
| 313 | `writing` | – | WRITE_DONE → `scare` |
| 313 | `scare` | – | SCARE_DONE → `ghost` (min 1.3 s even with reduced motion) |
| 313 | `ghost` | Try, Swap | TRY → `trying`, SWAP → `swapping` |
| 313 | `trying` → `tryBumped` | – | TRY_BUMP, TRY_DONE → `ghost` |
| 313 | `swapping` → `escaping` → `bumped` | – | SWAP_DONE, BUMP, BUMP_DONE → `revenge` |
| 313 | `revenge` | – | REVENGE_DONE → `falling` |
| 313 | `falling` | – | FALL_DONE → `landing` (floor = 2) |
| 213 | `landing` → `writing2` | – | LAND_DONE, WRITE2_DONE → `lit` |
| 213 | `lit` | ON, Walk | WALK → `walking`, LIGHTS_OFF → `sneaking` |
| 213 | `walking` → `stopped` | – | WALK_STOP, STOP_DONE → `lit` |
| 213 | `sneaking` → `relit` → `descending` | – | SNEAK_DONE, RELIT_DONE, DESC_DONE → `lobby` (floor = 1) |
| Lobby | `lobby` | – | ARRIVE_DONE → `desk` |
| Lobby | `desk` | Sign out | SIGN → `signing` |
| Lobby | `signing` → `leaving` → `outro` | – | SIGN_DONE, LEAVE_DONE, OUTRO_DONE → `done` |
| – | `done` | Replay | REPLAY → `locked` |

REPLAY is accepted in every state except `locked`. A timer entry may carry a minimum duration that ignores the reduced-motion scale (used by `scare`).

## Context
`{ floor, doorOpen, clause1, clause2Visible, ghostVisible, tenant, tries, blocked, clause3Visible, lights, walks, stopped, signed }`

## Rules (`rules.js`)
```
blocksActor(ctx, a) = ctx.clause2Visible && ctx.tenant === a
blockedActor(ctx)   = the actor blocksActor is true for, or null
ghostSees(ctx)      = ctx.lights === 'ON'
stoppedActor(ctx)   = ghostSees(ctx) ? 'player' : null
```

## Scene
- Floors are groups at `y = (floor - 3) * 3.6`, each with its own shell (wallpaper, wainscot, floor texture, doors), props and display base. Only the current floor is visible; the outro shows all three and hides the upper bases.
- Lights live at the scene root so the light count never changes (no shader recompiles). Each floor's lights are set to 0 when it is not shown.
- Ghost eyes have their own material. "Eyes only" darkness lowers the ghost body emissive and raises the eye emissive.
- Room 313 adds: door-gap light strip and moving feet shadows (locked only), crack decal, hole plane, debris tiles.
- Floor changes happen under a black fade (skipped in reduced motion). After a change the camera starts slightly higher and eases down.
- Camera fit is the V2 free-rectangle fit, per floor or for the whole tower.

## Scare overlay (`scare.js`)
A canvas sized to the viewport aspect (shorter side 40 px) holds a procedural pixel face: shaded grey skin, two black eye voids with drips, a mouth that tears open over three frames. CSS scales it to fill the game with nearest-neighbour filtering. Timeline: 450 ms dark, 300 ms fade/lunge in, 850 ms hold with slight shake, 350 ms out. Reduced motion: no lunge or shake, 300 ms fade, 700 ms hold.

## Audio
WebAudio only. New: sting (scare), rumble, crack, whoosh, land, click, slam, steps, bell. Heartbeat loop with levels 0–3 (off, 60, 90, 130 bpm), silent when muted.

## Testing
`node --test`: rules, every transition, both optional loops, repeated events, Replay in each floor, reduced-motion scare minimum. Browser (`scripts/shots.mjs`): three viewports, screenshots per key scene, key-object visibility, scare coverage, fullscreen, keyboard full run, console errors.
