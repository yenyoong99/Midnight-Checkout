# Midnight Checkout

You and a ghost trap each other with the same lease. Edit the paper on the left and the pixel room on the right changes. One round takes about 30–45 seconds. Made for the Kiroween Costume Contest.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # state machine and door rule tests
npm run build      # static site in dist/
npm run preview    # serve dist/ on http://localhost:4173
```

`dist/` is plain static files with relative paths (`base: './'`). Upload it to any static host (GitHub Pages, Netlify, Vercel, Cloudflare Pages).

## How to play

1. Click **LOCKED** in clause 1. The door swings open and cold light spills in.
2. Wait. The lease writes "The TENANT may not leave." There is a knock and a ghost stands behind you.
3. Click **Swap signatures**. You and the ghost trade TENANT and LANDLORD.
4. Watch. The door blocks only the current TENANT, so the ghost bounces off it and you walk out. The lease is stamped CHECKED OUT.
5. **Replay** resets everything, at any time.

Keyboard: Tab to the highlighted word, Enter or Space to activate. Focus moves to the next action by itself when you use the keyboard. **Sound** mutes audio. **Motion** switches reduced motion on or off (it follows `prefers-reduced-motion` at start).

## Kiro features used

- **Spec (Quick Spec flow)**: `.kiro/specs/midnight-checkout/` holds requirements (EARS, with the "only the current TENANT is blocked" criterion R3.2), design (state machine table) and tasks.
- **Steering**: `.kiro/steering/project.md` fixes the stack, one room, one fixed camera, two main actions, original blocky art and the palette. It is always included.
- **Vibe coding**: visual polish was done from real screenshots, one or two changes per pass (camera fit, actor brightness, stamp position, tag size).
- Not used: MCP servers and hooks. Screenshots came from `scripts/shots.mjs` (playwright-core driving local Chrome).

## Structure

```
src/machine.js   state machine, timers (only source of truth)
src/rules.js     blocksActor(): the door rule
src/timing.js    durations shared by machine and scene
src/lease.js     paper UI        src/scene.js  Three.js room        src/audio.js  WebAudio synth
test/            node:test, fake scheduler
scripts/shots.mjs  browser check: screenshots, keyboard, double click, replay, console errors
```

Lease, scene and audio each subscribe to the machine. They never call each other.

## Credits

Original blocky art generated in code. Sounds are synthesized with WebAudio. Pixel font: Press Start 2P (OFL), bundled through `@fontsource/press-start-2p`. 3D: [three.js](https://threejs.org) (MIT). Build: Vite. License: MIT.
