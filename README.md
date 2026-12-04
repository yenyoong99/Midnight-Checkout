# Midnight Checkout

A pixel horror puzzle in Hotel Midnight. Walk the rooms, inspect what you find, and escape by editing the lease. You and a ghost trap each other with the same lease. Every edit you make changes the room, and the ghost answers with an edit of its own. Escape from Room 313 down to the front desk and check out. One run takes about 60–90 seconds. Made for the Kiroween Costume Contest.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # state machine, rules, collision, pathfinding and world tests
npm run build      # static site in dist/
npm run preview    # serve dist/ on http://localhost:4173
node scripts/shots.mjs   # browser check against the preview server (needs Chrome); ONLY=<group> runs one group
```

`dist/` is plain static files with relative paths. Upload it to any static host.

## How to play
**Start.** The game opens with a content warning. **ENTER HOTEL** goes fullscreen (on Android phones also sideways; Settings can turn this off), turns sound on (you can mute it with Sound at any time) and plays a 26-second Halloween intro: the moon, the hotel in fog, your arrival, the bell that rings by itself, the ledger writing Room 313. **Skip intro** or Esc jumps to the title screen; **New Game** starts in Room 313.

**Moving and looking.** **P** (or the II button) pauses, with all the settings, Restart and Quit to title. On a touch screen a joystick sits bottom-left (a light push sneaks). **Q** / **R** (or the ↺ ↻ buttons) turn the view between three angles. WASD or the arrow keys walk (up on the keyboard is up on screen, at any angle), Shift sneaks, click or tap the floor to walk there. When something is in reach it gets a dashed outline and a prompt: press **E** (or Space, or click/tap it) to inspect. Esc closes the card. M mutes. During scripted moments you cannot move.

**Investigating.** Some things show more the second time you look. A black cat waits on every floor: look at it (in the lobby, offer it the candy) and it leads you to something hidden. Everything you find goes into the case file: **Items** (I) and **Notebook** (J). In the notebook, tick two or three pieces of evidence and press **Compare**; the right ones give an insight and answer the open questions. The diary needs a four-digit code, and the evidence tells you which. None of this is needed to finish.

**Hunt or Story.** Settings on the title screen sets the difficulty. **Hunt** (default): you carry three candles. A ghost that reaches you puts one out; lose the last and the hotel sends you back to where you arrived on that floor (you keep what you found). The hotel clock in the top bar runs from 12:02 AM; the front desk closes at 1:00 AM, about twelve minutes of play. **Story**: no candles, no clock, no wandering ghosts.

**Puzzles (Hunt mode).** Each floor's way out waits for a puzzle. In 313 you need a pen to swap signatures, and it is in the locked nightstand drawer. In 213 the lamp is wired to a fuse box: find its circuit before the lease can turn it off (the wrong switch lets the ghost see you). In the lobby the ledger only takes the signature you checked in with in 1987. Everything you need is in the room; three misses bring a hint. Story mode skips the puzzles.

**Ghosts.** The Rulekeeper is not alone. In 313 a double of you appears after the scare and copies your steps. In 213 a sheet ghost drifts through the walls and dives at fast movement: hold **Shift** to sneak, or turn on the flashlight (**F**, from the wardrobe) and it flees. In the lobby a tall figure only moves while you look away: keep your eyes on it and it goes. You can hide in the wardrobe, the bath and under the front desk. A touch pushes you away, goes in your notebook and, in Hunt mode, puts out a candle.

You can play the whole story from the lease alone, or by walking: walking into the open door while you hold TENANT is the same as **Try the door**, walking up to the ghost in Room 213 is the same as **Walk to the door**, and in the dark you can walk out yourself.


**4F Ballroom** (the night starts here)
0. The 1987 Halloween ball is still going on, and no guest leaves before the last dance. Play the gramophone: it calls five tiles and lights them in order. Dance them (stand on each, in order); the dance card lists and maps the steps. Masked dancers only move while you look away. Then **Leave the ball** and go down to your room. (Story mode can leave at once.)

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

**Settings** on the title screen has a volume slider for each sound channel (master, music, ambience, effects, ghosts, heartbeat), reduced motion and pixel size.

**The true ending.** Signing out is one ending: you leave, and the ghost keeps Room 313. There is another. The night porter's diary in the lobby (find it with the cat, open it with the code the clues give you) holds a key to a hatch in the lobby floor. Below is the B1 Archive, the boiler room, and in a filing cabinet the original 1987 lease of Room 313. Burn it.

**中文.** Settings on the title screen switches the whole game to Chinese (Simplified), and back.

**Night report and achievements.** Every ending has a **Report**: your time, candles lost, evidence, insights and puzzles. Ten achievements, kept on your device and listed on the title screen, ask for different nights: no candle lost, out before 12:30, every piece of evidence, every insight, the true ending, and more.

**Replay** resets everything at any time. Keyboard: Tab and Enter or Space; focus moves to the next action by itself. **Sound** mutes. **Motion** turns reduced motion on or off (the scare becomes a still face, floor changes skip the black fade). **Fullscreen** keeps your progress. On phones the lease is a bottom drawer.

## Halloween Night
It is October 31, 1987. Each floor is dressed for the hotel's Halloween ball: a jack-o'-lantern and paper bats in 313, a jack-o'-lantern on the corner chair, black candles and cobwebs in 213, jack-o'-lanterns at the front door, a candy basket and pennants in the lobby. Bats cross the moonlit windows. Inspect the decorations: they remember 1987, and some of them change after the ghost shows up.

The lights fail now and then, someone knocks at a door you are not looking at, and a figure stands at the edge of the room until you turn to face it. The hotel grows stranger as you go down. After the face, the clock in 313 ticks backwards and a shadow crosses the floor with nobody to cast it. In 213 the mirror stops copying you, and when the lights go out something writes on the wall. Every part of the hotel has its own original music, generated in code: a music-box waltz on the title screen, the lobby's out-of-tune piano, a drone that rises when a ghost gets close.

## Kiro features used

- **Spec**: `.kiro/specs/midnight-checkout/` holds the V4 requirements (R1–R25), the design (machine, world layer, camera) and tasks by phase. Phases 1–4 are built (movement, detective systems, ghost AI, cinematic horror). The two rules (door blocks the TENANT; the ghost stops guests it can see) are written as acceptance criteria before code.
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
src/ai/             ghost state machines, senses, the four ghosts
src/scene-ghosts.js ghost models, flashlight beam
src/scare.js        full-screen pixel ghost face
src/audio.js        WebAudio: five channels, score and ambience, effects, heartbeat
src/audio-mood.js   music and ambience per state, tension layers, sound placement (pure)
src/anomalies.js    mirror, clock, wall writing, shadows, strangeness, outro card, light failures, figures (pure)
src/puzzles.js      the floor puzzles and their gates (pure)
src/report.js       night report and achievements (pure)
src/i18n.js         language switch and t(); src/i18n-zh.js holds the Chinese
src/ui/report.js    report dialog, achievements list
src/ui/puzzle.js    puzzle dialog: dial, switches, signature grid
src/ui/pause.js     pause menu
src/ui/joystick.js  touch joystick
src/boot.js         loading screen and chunk loading (the page entry)
src/ui.js           drawer and fullscreen plumbing
test/               node:test with a fake scheduler (machine only, and machine + world at 60 fps)
scripts/shots.mjs   browser check: 3 sizes, lease run, movement run, detective, ghosts, audio, anomalies, replay, fullscreen, keyboard, reduced motion
```

## Credits

All art, textures and sounds are generated in code. Pixel font: Press Start 2P (OFL) via `@fontsource/press-start-2p`. 3D: three.js (MIT). Build: Vite. License: MIT.
