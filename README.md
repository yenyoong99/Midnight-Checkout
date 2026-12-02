# Midnight Checkout

A pixel horror puzzle in Hotel Midnight. You and a ghost trap each other with the same lease. Every edit you make changes the room, and the ghost answers with an edit of its own. Escape from Room 313 down to the front desk and check out. One run takes about 60–90 seconds. Made for the Kiroween Costume Contest.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # state machine and rule tests
npm run build      # static site in dist/
npm run preview    # serve dist/ on http://localhost:4173
node scripts/shots.mjs   # browser check against the preview server (needs Chrome)
```

`dist/` is plain static files with relative paths. Upload it to any static host.

## How to play

**Room 313**
1. Click **LOCKED**. Feet stop outside your door, then the door swings open on an empty corridor.
2. The ghost writes "The TENANT may not leave." The lights go out and its face fills the screen. When the lights come back it is behind you.
3. Optional: **Try the door**. You hold TENANT, so the door bounces you back.
4. **Swap signatures**. Now the ghost is TENANT and bounces off the door. It writes "The LANDLORD shall go DOWN." and the floor opens under you.

**Room 213**
5. You land next to the ghost, which guards the door. It writes "The ghost may stop any guest it can see."
6. Optional: **Walk to the door**. It sees you and blocks you.
7. Click **ON** to make it OFF. In the dark only its eyes show. It drifts to where it last saw you and you slip out.

**Lobby**
8. The ledger says you checked into 313 on Oct 31, 1987. **Sign out**. CHECKED OUT. A new line appears in red: the ghost has your room now.

**Replay** resets everything at any time. Keyboard: Tab and Enter or Space; focus moves to the next action by itself. **Sound** mutes. **Motion** turns reduced motion on or off (the scare becomes a still face, floor changes skip the black fade). **Fullscreen** keeps your progress. On phones the lease is a bottom drawer.

## Kiro features used

- **Spec**: `.kiro/specs/midnight-checkout/` holds V3 requirements (EARS), the design with the 26-state machine, and tasks. The two rules (door blocks the TENANT; the ghost stops guests it can see) are written as acceptance criteria before code.
- **Steering**: `.kiro/steering/project.md` fixes the stack, the three floors, the allowed actions, the one-scare limit, the no-flash rule, ink colours and the palette.
- **Vibe coding**: visual passes driven by screenshots of every scene at three screen sizes.
- Not used: MCP servers and hooks. Screenshots come from `scripts/shots.mjs` (playwright-core driving local Chrome).

## Structure

```
src/machine.js      state machine, timers (all gameplay state)
src/rules.js        blocksActor (313 door), ghostSees (213 lights)
src/timing.js       durations shared by machine and scene
src/lease.js        lease pages: 313, 213, Guest Ledger
src/scene.js        Three.js: lights, camera, behaviour per state
src/scene-build.js  floors, props, pixel textures, actors
src/scare.js        full-screen pixel ghost face
src/audio.js        WebAudio effects and heartbeat
src/ui.js           drawer and fullscreen plumbing
test/               node:test with a fake scheduler
scripts/shots.mjs   browser check: 3 sizes, every scene, replay, fullscreen, keyboard, reduced motion
```

## Credits

All art, textures and sounds are generated in code. Pixel font: Press Start 2P (OFL) via `@fontsource/press-start-2p`. 3D: three.js (MIT). Build: Vite. License: MIT.
