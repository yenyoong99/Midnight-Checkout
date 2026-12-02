# Design: Midnight Checkout

## Architecture
Pure front end. One state machine drives three listeners. Listeners never call each other: knock, thud and stamp sounds are triggered by state entry, not by the scene.

```
 click / key ──► Lease (DOM) ──send(event)──► Machine ──state, ctx──► Lease  (text, actionable words, stamp)
                                                 │                 ► Scene  (Three.js: door, light, actors)
                                                 │                 ► Audio  (WebAudio synth: knock, thud, stamp)
                                   timers (owned by machine, cancelled on exit/replay)
```

Files: `src/machine.js` (states, timers), `src/rules.js` (door rule), `src/timing.js` (durations shared by machine and scene), `src/lease.js`, `src/scene.js`, `src/audio.js`, `src/main.js`.

## State machine
| State | Entered by | Actionable | Leaves by |
|---|---|---|---|
| `locked` | start, REPLAY | LOCKED | UNLOCK → `unlocking` |
| `unlocking` | UNLOCK | none | timer DOOR_DONE (open anim + 1 s hold) → `writing` |
| `writing` | DOOR_DONE | none | timer WRITE_DONE → `ghost` |
| `ghost` | WRITE_DONE | Swap signatures | SWAP → `swapping` |
| `swapping` | SWAP | none | timer SWAP_DONE → `escaping` |
| `escaping` | SWAP_DONE | none | timer BUMP → `bumped` (the TENANT reaches the doorway) |
| `bumped` | BUMP | none | timer ESCAPE_DONE → `done` (TENANT bounced, LANDLORD walks out) |
| `done` | ESCAPE_DONE | Replay | REPLAY → `locked` |

REPLAY is accepted from every state except `locked`. `send()` returns `false` and does nothing for an event the current state does not list, which makes repeated clicks safe. Timers belong to the state that created them and are cleared on every transition.

## Context
`{ doorOpen, clause1: 'LOCKED'|'UNLOCKED', clause2Visible, ghostVisible, tenant: 'player'|'ghost', stamped }`.
`landlord` is always the other actor, so the two roles cannot be held by the same actor.

## Door rule (`rules.js`)
```
blocksActor(ctx, actor) = ctx.clause2Visible && ctx.tenant === actor
```
Only the TENANT is blocked. The Scene asks this function when an actor reaches the doorway: blocked → bounce back, otherwise → walk out. Before the swap the Player holds TENANT, but no walk is scripted, so the test covers the rule directly.

## Scene
- `OrthographicCamera` at (1,1,1) direction, fitted on resize by projecting room corners (door, porch, walls) so the frame never crops them. Room is x 0..7, z 0..7; back wall z=0 (right on screen) holds the door, side wall x=0 (left on screen) holds the bed.
- Door swings **inward** around a hinge at the wall end, so the leaf lies along the wall edge and never lies between camera and Ghost (Ghost stands at z≥3.4).
- Low-res WebGL canvas (CSS size / 3), `image-rendering: pixelated`. Flat Lambert materials, blocky characters, no shadow maps.
- Light patch: transparent trapezoid with a canvas gradient texture on the floor, opacity ramps 0 → 0.8. Blob contact shadows under actors.
- Ghost faces the camera when it appears so its two eyes read. Player turns toward camera on the knock.
- Animations live in one list updated by the render loop, cleared by `reset()`.

## Audio
WebAudio synthesis only (no assets): creak, knock, chime, thud, stamp. Muted state is stored in `localStorage`; audio context starts on the first user gesture.

## Reduced motion
`motionScale()` returns 0.001 when on. Typing is skipped, tweens snap, timers shrink. State order stays the same.

## Fallback
If WebGL is unavailable, the page shows a notice. A CSS Grid room is only built if the 3D scene blocks delivery.

## Testing
`node --test`: machine transitions, double-send, replay mid-run clearing timers (fake scheduler), door rule for all role combos. Browser check with Chrome via playwright-core for screenshots.
