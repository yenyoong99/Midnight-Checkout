# Design: Midnight Checkout V2

## Architecture
Pure front end. One state machine drives three listeners. Listeners never call each other. `main.js` wires UI plumbing (drawer, fullscreen, resize) and holds no game state.

```
 click / key ─► Lease (DOM) ─send(event)─► Machine ─state, ctx, prev─► Lease  (text, actions, ruling note, stamp)
                                              │                      ► Scene  (Three.js: door, light, actors, badges)
                                              │                      ► Audio  (WebAudio: knock, thud, stamp)
                               timers (owned by machine, cleared on every transition)
```

Files: `machine.js`, `rules.js`, `timing.js`, `lease.js`, `scene.js`, `audio.js`, `main.js` (as V1) plus `ui.js` (drawer, fullscreen, status line).

## State machine
| State | Entered by | Actionable | Leaves by |
|---|---|---|---|
| `locked` | start, REPLAY | LOCKED | UNLOCK → `unlocking` |
| `unlocking` | UNLOCK | none | timer DOOR_DONE → `writing` |
| `writing` | DOOR_DONE | none | timer WRITE_DONE → `ghost` |
| `ghost` | WRITE_DONE, TRY_DONE | Try the door, Swap signatures | TRY → `trying`, SWAP → `swapping` |
| `trying` | TRY | none | timer TRY_BUMP → `tryBumped` |
| `tryBumped` | TRY_BUMP | none | timer TRY_DONE → `ghost` |
| `swapping` | SWAP | none | timer SWAP_DONE → `escaping` |
| `escaping` | SWAP_DONE | none | timer BUMP → `bumped` |
| `bumped` | BUMP | none | timer ESCAPE_DONE → `done` |
| `done` | ESCAPE_DONE | Replay | REPLAY → `locked` |

REPLAY is accepted from every state except `locked`. `send()` returns `false` for an event the current state does not list. Timers belong to the state that created them and are cleared on each transition. Entering `ghost` from `tryBumped` is not a new reveal: listeners check `prev === 'writing'` for the knock and the ghost pop.

## Context
`{ doorOpen, clause1, clause2Visible, ghostVisible, tenant, stamped, tries, blocked }`.
`blocked` is `null` or the actor the door just stopped. It is set at TRY_BUMP and BUMP from `blockedActor(ctx)` and cleared on SWAP and REPLAY.

## Door rule (`rules.js`)
```
blocksActor(ctx, actor) = ctx.clause2Visible && ctx.tenant === actor
blockedActor(ctx)       = the actor for whom blocksActor is true, or null
```
The machine records `blocked` through `blockedActor`. The scene asks `blocksActor` per actor to choose "walk to the door and bounce" or "walk out". Try the door walks only the TENANT.

## Layout
- `.game` is the fullscreen target. `.room` (canvas) fills it. Overlays: `.hud` (top right: Sound, Motion, Fullscreen) and `.lease-panel`.
- Desktop: panel bottom-left, `min(440px, 40vw)`. Phones (≤ 760 px wide): panel is a full-width bottom drawer. Short landscape (≤ 500 px high): a narrow 300 px card, collapsed by default.
- Collapsed panel hides the signatures and every clause except `.latest`. The action row, ruling note and Replay stay visible, so the current action is always usable.
- Open panel reserves space for later content (clause 2, ruling note) so its size does not change during play.

## Camera fit
Fixed direction (1, 0.95, 1). Per resize:
1. Project the room bounds (walls, porch, door, ghost height) into camera space.
2. Free rectangles: above the panel, and right of the panel. Both start 44 px below the top (control bar). The panel top used is the smallest seen for the current open/closed mode and viewport, so content growth never re-zooms the room.
3. For each rectangle compute the zoom that fits the bounds. Use the rectangle with the larger scale, centre the room in it.
4. The frustum eases to the target (snaps in reduced motion). Canvas resolution is `CSS size / pix`, pix = clamp(round(max(w,h)/430), 2, 6).

`scene.keyPoints()` returns the projected screen position of door, Player and Ghost, used by the browser check to test they are inside the viewport and outside the panel.

## Hotel look
Canvas-drawn nearest-filtered textures: striped wallpaper, wood floor, wood wainscot with chair rail, brass room plate with a 3×5 pixel "313". Amber point light at the lamp, cold point light at the door, a faint cold rim light on the Ghost while it is visible. A CSS vignette ramps in over 0.9 s when the Ghost appears.

## Role badges
HTML badges ("TENANT" cream, "LANDLORD" brass) projected from each actor's head each frame. Text comes from `ctx.tenant`. A short scale pulse marks the swap.

## Fullscreen
`#game.requestFullscreen()` (or the webkit variant). Hidden when `document.fullscreenEnabled` is false. A rejected request writes "Fullscreen is not available here." to the status line and changes nothing. `fullscreenchange` calls `scene.resize()`. Nothing reloads, so state is kept.

## Post-processing evaluation
First build the Ghost-appears frame with the existing renderer, lights and CSS vignette. Add `RenderPixelatedPass` or outline passes only if a screenshot shows the Ghost or door unclear. **Decision (V2): no addons.** The Ghost-appears frame reads clearly with the low-res canvas, a faint cold rim light and the CSS vignette. The ghost is white against a dark wall, the eyes and badge are legible at 390 px wide. Skipping `EffectComposer` also keeps the bundle and the per-frame cost down.

## Testing
`node --test`: transitions, double-send, replay mid-run and mid-try clears timers, door rule for all role pairs, try → swap → done, direct swap → done, `blocked` bookkeeping. Browser check (`scripts/shots.mjs`): three viewports × open/ghost/bump/end screenshots, key point overlap test, fullscreen enter/exit, failed fullscreen, keyboard, replay mid-try, console errors.
