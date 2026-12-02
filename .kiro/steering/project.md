---
inclusion: always
---
# Midnight Checkout: project rules (V2)

- Pure front end: HTML, CSS, JavaScript, Three.js, Vite. No backend, no accounts, no network calls at runtime.
- One room, one fixed orthographic camera angle. The player never controls the camera. The code may re-fit the frame (zoom and pan) to the free screen area, and nothing else.
- The 3D canvas fills the viewport. The lease is an overlay: a bottom-left card on desktop, a bottom drawer on phones. A Fullscreen button is allowed when the browser supports it.
- Player actions: click LOCKED, optional **Try the door**, click **Swap signatures**. Replay, Sound, Motion, Fullscreen and the drawer toggle are the only other controls.
- Art direction: midnight old hotel. Room number plate, wallpaper, wood grain, amber lamp, cold blue door light, red stamp. All shapes are original and built from boxes, planes and canvas-drawn pixel textures in code. No imported models, images or copyrighted characters.
- One state machine (`src/machine.js`) is the only source of truth for gameplay. Lease, scene and audio react to it and never call each other. `main.js` may wire UI plumbing (drawer, fullscreen, resize) but holds no game state.
- Door rule: only the actor holding TENANT is blocked. It lives in `src/rules.js` (`blocksActor`) with tests. Scene and lease ask it; they never re-implement it.
- Body text uses a readable system font. The pixel font is for the title, the stamp and the short role badges only.
- No full-screen flashes (light and vignette changes ramp over at least 300 ms). Support mute, reduced motion and keyboard.
- Palette: bg #151319, wall #382E3B, paper #E8D6B2, ink #28201E, cold #A8DBE8, stamp #A8443C, lamp amber #FFB868.
- Post-processing addons only after the base picture is clear, and only if a screenshot shows they fix a real readability problem.
- Verify with `npm test` and `npm run build` before calling a task done.
