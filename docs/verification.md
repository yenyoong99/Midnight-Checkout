# Verification (V3, final build)

Commands: `npm test`, `npm run build`, `npm run preview`, `node scripts/shots.mjs` in local Chrome.

| Check | Result |
|---|---|
| `npm test`: door rule, sight rule, direct run visits all 21 states in order, floor changes, both optional loops, repeated and out-of-order events, Replay from 16 different states (timers cleared, nothing restarts), reduced-motion scare minimum | 10/10 pass |
| `npm run build` | pass |
| `scripts/shots.mjs` | 100/100 pass |
| Full run with Try the door and Walk to the door at 1280×720, 390×780, 780×390 | pass |
| Scare overlay covers the whole game at all three sizes, then disappears | pass |
| Door, Player, Ghost on screen and clear of the lease and top bar in: 313 door open, ghost, try bump, bump; 213 lit, stopped, dark; lobby (door, Player) | pass at all three sizes |
| Double click on LOCKED, Try, Walk and Sign out acts once | pass |
| Ruling notes: "Blocked: Guest (TENANT), clause 2", "Blocked: Ghost (TENANT)", "Stopped: the ghost can see you (lights ON), clause 2" | pass |
| Stamp clear of Replay and ledger rows; ghost's ledger line shown; all three floors visible in the outro | pass |
| Replay during scare, trying, falling, walking, sneaking, outro: floor 313, page, lights, door, hole, Player position, overlay and fade all reset, nothing restarts after 6 s | pass |
| Fullscreen entered in Room 213 and left again with progress kept; rejected request keeps the layout | pass |
| Keyboard-only run: focus moves to Swap, Try, ON, Walk, Sign out and Replay; visible focus ring | pass |
| Reduced motion: still face (no lunge or shake), no black fade between floors, whole run in seconds; mute toggle | pass |
| Console errors and warnings | none |

Screenshots (viewed): `docs/shots/v3/{desktop,phone,landscape}-{01-start … 12-end}.png` and `desktop-13-fullscreen.png`.

## Not verified
- Real audio output. Effects and heartbeat were only checked to run without errors.
- Real phones and Safari; phone sizes were emulated in desktop Chrome.
- Fullscreen with a real user gesture on a real display.
- A manual photosensitivity review. By design the scare and all fades ramp over at least 300 ms, use no white, and happen once.

## To do by hand
- Deploy `dist/`, re-test the live URL.
- Record the screen following `docs/demo-script.md`.
- Push to a public repo with `.kiro/` at the root; fill in the Devpost form.
