---
inclusion: always
---
# Midnight Checkout: project rules

- Pure front end: HTML, CSS, JavaScript, Three.js, Vite. No backend, no accounts, no network calls at runtime.
- One room, one fixed orthographic camera. Never add camera controls.
- Exactly two main player actions: click LOCKED, click "Swap signatures". Replay is the only other control.
- All visuals are original blocky shapes built from boxes in code. No imported models, textures or copyrighted characters.
- One state machine (`src/machine.js`) is the only source of truth. Lease, scene and audio react to it and never call each other.
- Door rule: only the actor holding TENANT is blocked. Keep it in `src/rules.js` with tests.
- Body text uses a readable system font. The pixel font is for the title and the stamp only.
- No full-screen flashes. Support mute and reduced motion.
- Palette: bg #151319, wall #382E3B, paper #E8D6B2, ink #28201E, cold #A8DBE8, stamp #A8443C.
- Verify with `npm test` and `npm run build` before calling a task done.
