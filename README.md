# Midnight Checkout

A pixel horror puzzle in Hotel Midnight. Walk the rooms, inspect what you find, and escape by editing the lease. You and a ghost trap each other with the same lease. Every edit you make changes the room, and the ghost answers with an edit of its own. Escape from Room 313 down to the front desk and check out. One run takes about 60–90 seconds. Made for the Kiroween Costume Contest.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # state machine, rules, collision, pathfinding and world tests
npm run build      # static site in dist/
npm run preview    # serve dist/ on http://localhost:4173
node scripts/shots.mjs   # browser check against the preview server (needs Chrome)
```

`dist/` is plain static files with relative paths. Upload it to any static host.

## How to play
**Start.** The game opens with a content warning. **ENTER HOTEL** turns sound on (you can mute it with Sound at any time) and plays a 26-second Halloween intro: the moon, the hotel in fog, your arrival, the bell that rings by itself, the ledger writing Room 313. **Skip intro** or Esc jumps to the title screen; **New Game** starts in Room 313.

**Moving and looking.** WASD or the arrow keys walk (up on the keyboard is up on screen), Shift sneaks, click or tap the floor to walk there. When something is in reach it gets a dashed outline and a prompt: press **E** (or Space, or click/tap it) to inspect. Esc closes the card. M mutes. During scripted moments you cannot move.

**Investigating.** Some things show more the second time you look. A black cat waits on every floor: look at it (in the lobby, offer it the candy) and it leads you to something hidden. Everything you find goes into the case file: **Items** (I) and **Notebook** (J). In the notebook, tick two or three pieces of evidence and press **Compare**; the right ones give an insight and answer the open questions. The diary needs a four-digit code, and the evidence tells you which. None of this is needed to finish.

You can play the whole story from the lease alone, or by walking: walking into the open door while you hold TENANT is the same as **Try the door**, walking up to the ghost in Room 213 is the same as **Walk to the door**, and in the dark you can walk out yourself.


**Room 313**
1. Click **LOCKED**. Feet stop outside your door, then the door swings open on an empty corridor.
2. The ghost writes "The TENANT may not leave." The lights go out and its face fills the screen. When the lights come back it is behind you.
3. Optional: **Try the door**. You hold TENANT, so the door bounces you back.
4. **Swap signatures**. Now the ghost is TENANT and bounces off the door. It writes "The LANDLORD shall go DOWN." and the floor opens under you.

**Room 213**
5. You land next to the ghost, which guards the door. It writes "The ghost may stop any guest it can see."
6. Optional: **Walk to the door**. It sees you and blocks you.
7. Click **ON** to make it OFF. In the dark only its eyes show and it drifts away from the door. Walk out, or **Sneak to the door**. Only once you are through does it turn the lights back on.

**Lobby**
8. The ledger says you checked into 313 on Oct 31, 1987. **Sign out** (you walk to the desk first). CHECKED OUT. A new line appears in red: the ghost has your room now.

**Replay** resets everything at any time. Keyboard: Tab and Enter or Space; focus moves to the next action by itself. **Sound** mutes. **Motion** turns reduced motion on or off (the scare becomes a still face, floor changes skip the black fade). **Fullscreen** keeps your progress. On phones the lease is a bottom drawer.

## Halloween Night
It is October 31, 1987. Each floor is dressed for the hotel's Halloween ball: a jack-o'-lantern and paper bats in 313, a jack-o'-lantern on the corner chair, black candles and cobwebs in 213, jack-o'-lanterns at the front door, a candy basket and pennants in the lobby. Bats cross the moonlit windows. Inspect the decorations: they remember 1987, and some of them change after the ghost shows up.

## Kiro features used

- **Spec**: `.kiro/specs/midnight-checkout/` holds the V4 requirements (R1–R25), the design (machine, world layer, camera) and tasks by phase. Phase 1 is built. The two rules (door blocks the TENANT; the ghost stops guests it can see) are written as acceptance criteria before code.
- **Steering**: `.kiro/steering/project.md` fixes the stack, the three floors, state ownership (machine, world, listeners), controls, the one-scare limit, the no-flash rule, ink colours and the palette.
- **Vibe coding**: visual passes driven by screenshots of every scene at three screen sizes.
- Not used: MCP servers and hooks. Screenshots come from `scripts/shots.mjs` (playwright-core driving local Chrome).

## Structure

```
src/machine.js      state machine (all story state), walk-driven beats, silent SEEN/INSPECT events
src/core/timers.js  managed timers: cancel, run id, pause
src/core/input.js   keyboard and pointer intent
src/config.js       movement, camera, render and fallback numbers
src/rules.js        blocksActor (313 door), ghostSees (213: lights, line of sight, distance)
src/world/          layout, collision + A* + line of sight, interactive objects, world controller
src/ui/inspect.js   inspection card and prompt
src/timing.js       durations shared by machine and scene
src/lease.js        lease pages: 313, 213, Guest Ledger
src/scene.js        Three.js: draws world bodies, lights, follow camera, picking, effects per state
src/scene-build.js  floors, props, pixel textures, actors
src/scene-intro.js  Halloween intro: exterior, front desk, 313 corridor
src/scene-halloween.js  decorations for the three floors
src/ui/screens.js   warning, intro captions, title menu
src/ui/casefile.js  Items, Evidence (compare), Notes, Lease history
src/clues.js        evidence, items, insights, notebook pages
src/scare.js        full-screen pixel ghost face
src/audio.js        WebAudio effects and heartbeat
src/ui.js           drawer and fullscreen plumbing
test/               node:test with a fake scheduler (machine only, and machine + world at 60 fps)
scripts/shots.mjs   browser check: 3 sizes, lease run, movement run, replay, fullscreen, keyboard, reduced motion
```

## Credits

All art, textures and sounds are generated in code. Pixel font: Press Start 2P (OFL) via `@fontsource/press-start-2p`. 3D: three.js (MIT). Build: Vite. License: MIT.
