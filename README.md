# Midnight Checkout

A pixel horror puzzle in one hotel room. You and a ghost trap each other with the same lease. Edit the paper and the room changes. One round takes about 30–60 seconds. Made for the Kiroween Costume Contest.

The rule you discover: **the door blocks whoever holds TENANT.**

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # state machine and door rule tests
npm run build      # static site in dist/
npm run preview    # serve dist/ on http://localhost:4173
node scripts/shots.mjs   # browser check against the preview server (needs Chrome)
```

`dist/` is plain static files with relative paths (`base: './'`). Upload it to any static host.

## How to play

1. Click **LOCKED** in clause 1. The door opens and cold light spills in.
2. The lease writes "The TENANT may not leave." There is a knock and a ghost stands behind you.
3. Optional: click **Try the door**. You are the TENANT, so the door bounces you back and the lease says who was blocked and by which clause. Try as often as you like.
4. Click **Swap signatures**. You and the ghost trade TENANT and LANDLORD (watch the badges over your heads). The ghost walks at the door and bounces. You walk out. CHECKED OUT.
5. **Replay** resets everything at any time, also in the middle of a try.

Keyboard: Tab to the highlighted words, Enter or Space to activate. Focus moves to the next action when you use the keyboard. **Sound** mutes. **Motion** toggles reduced motion (starts from your system setting). **Fullscreen** (when the browser supports it) fills the screen with the game and keeps your progress. On phones the lease is a bottom drawer: **Show / Hide** opens it. When collapsed it still shows the latest clause, the ruling note and the current buttons.

## Kiro features used

- **Spec (Quick Spec flow)**: `.kiro/specs/midnight-checkout/` holds V2 requirements (EARS, R3.6 and R4.3 state who is blocked), design (state table, camera fit) and tasks.
- **Steering**: `.kiro/steering/project.md` fixes the stack, one room, one camera angle, the allowed controls (including Try the door), the hotel look and the palette. Always included.
- **Vibe coding**: visual passes were driven by real screenshots (badge overlap, stamp spacing, room plate legibility, barrier colour).
- Not used: MCP servers and hooks. Screenshots come from `scripts/shots.mjs` (playwright-core driving local Chrome).

## Structure

```
src/machine.js   state machine, timers (only gameplay state)
src/rules.js     blocksActor / blockedActor: the door rule
src/timing.js    durations shared by machine and scene
src/lease.js     paper UI        src/scene.js  Three.js room, camera fit, badges
src/audio.js     WebAudio synth  src/ui.js     drawer and fullscreen plumbing
test/            node:test with a fake scheduler
scripts/shots.mjs  browser check: 3 viewports, screenshots, key-object overlap, fullscreen, keyboard, replay
docs/            demo script, verification notes, screenshots (docs/shots/v2)
```

Lease, scene and audio each subscribe to the machine and never call each other.

## Credits

Original blocky art and pixel textures are drawn in code. Sounds are synthesized with WebAudio. Pixel font: Press Start 2P (OFL) via `@fontsource/press-start-2p`. 3D: [three.js](https://threejs.org) (MIT). Build: Vite. License: MIT.
