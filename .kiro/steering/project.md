---
inclusion: always
---
# Midnight Checkout: project rules (V3)

- Pure front end: HTML, CSS, JavaScript, Three.js, Vite. No backend, no network calls at runtime.
- Hotel Midnight has three spaces stacked as floors: Room 313, Room 213, Lobby. Only the current floor is shown during play; the outro shows the whole tower.
- One camera angle. The player never controls the camera. Code may re-fit, pan down between floors and zoom out for the outro.
- The 3D canvas fills the viewport. The lease is an overlay: bottom-left card on desktop, bottom drawer on phones.
- Player actions: 313 LOCKED, optional Try the door, Swap signatures. 213 the word ON, optional Walk to the door. Lobby Sign out. Other controls: Replay, Sound, Motion, Fullscreen, drawer toggle.
- One full-screen scare per run (313 reveal), drawn as an original pixel face in code. Opacity ramps over at least 300 ms, never white, never strobing. Reduced motion shows a still face without lunge or shake.
- All shapes and textures are original and generated in code. No imported models, images or copyrighted characters.
- One state machine (`src/machine.js`) owns all gameplay state. Lease, scene, scare overlay and audio react to it and never call each other. `main.js` wires UI plumbing only.
- Rules live in `src/rules.js` with tests: `blocksActor` (door blocks the TENANT) and `ghostSees` (the ghost stops guests it can see, i.e. lights ON).
- Ink colours: player writes in blue, ghost writes in dark red, system rulings in black italic, stamp in red pixel font.
- Body text uses a readable font. The pixel font is for titles, the stamp and role badges only.
- No full-screen flashes: light, fade and vignette changes ramp over at least 300 ms. Support mute, reduced motion and keyboard.
- Palette: bg #151319, wall #382E3B, paper #E8D6B2, ink #28201E, cold #A8DBE8, stamp #A8443C, lamp #FFB868.
- Verify with `npm test` and `npm run build` before calling a task done.
