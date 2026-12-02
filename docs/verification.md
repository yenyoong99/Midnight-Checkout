# Verification (V2, final build)

Commands: `npm test`, `npm run build`, then `npm run preview` and `node scripts/shots.mjs` in local Chrome.

| Check | Result |
|---|---|
| `npm test` (11 tests: door rule for all role pairs, `blockedActor`, direct run, try then swap, repeated and out-of-order events, replay during `trying` and `tryBumped` clears timers) | 11/11 pass |
| `npm run build` | pass |
| `scripts/shots.mjs`: 75 browser checks | 75/75 pass |
| Direct run (LOCKED → Swap → CHECKED OUT) at 1280×720, 390×780, 780×390 | pass |
| Try then swap (and try twice) at the same three sizes (780×390 without replay-mid-try) | pass |
| Double click on LOCKED, Try and Swap act once; both actions disabled during a try | pass |
| Replay during `trying` and during `tryBumped` (desktop and phone): state, ruling note, clause mark, try count, actor position and facing, badges all reset, and nothing restarts after 5.5 s | pass |
| Fullscreen: enter (state `ghost` kept, canvas 1280×720), exit (state kept), game still finishes; rejected request keeps the layout and reports "Fullscreen is not available here." | pass |
| Key objects (door, Player, Ghost) projected to screen are inside the viewport and outside the lease panel and top bar at door open, ghost appears, door bump, try bump, after fullscreen exit | pass at all three sizes |
| Phone drawer collapsed: Try the door and Swap signatures visible and clickable; drawer toggles by keyboard; expanded drawer shows signatures | pass |
| Keyboard: first Tab in the lease, Swap gets focus when the ghost appears, Shift+Tab reaches Try, focus returns to Try after a try, full run by keyboard, Replay by keyboard, visible focus ring | pass |
| Reduced motion (emulated) and mute toggle; try + swap run finishes in under 4 s | pass |
| Console errors and warnings in every run | none |

Screenshots (viewed): `docs/shots/v2/{desktop,phone,landscape}-{01-start,02-door-open,03-ghost,04-bump,04t-try-bump,05-end}.png`, plus `desktop-06-fullscreen.png` and `phone-00-drawer-open.png`. In them the door, Player and Ghost are in one frame, the lease does not cover them, the 313 plate, wallpaper and wood read, role badges do not overlap, and the stamp stays clear of Replay and the clauses.

## Decisions
- **Post-processing addons: not used.** The Ghost-appears frame already reads from the low-res canvas, a faint cold rim light and a CSS vignette that ramps in over 0.9 s.
- Camera fit uses the larger of two free areas (above the panel, right of the panel) and eases between fits. The panel top is the highest seen per mode and viewport, so the room does not re-zoom when text appears.

## Not verified
- Real audio output (only checked to run without errors).
- Real phones and Safari. Phone sizes were checked in desktop Chrome with touch emulation. Fullscreen on iPhone is not supported by Safari, so the button is hidden there by design (untested on a device).
- Fullscreen was tested in headless-style automation. A real user gesture on a real display was not tried.
- Frame-by-frame look of reduced motion, and a manual photosensitivity review (no flash was designed in: light, vignette and barrier ramp over ≥ 300 ms).
- No Post Task Execution Hook was configured.

## To do by hand
- Deploy `dist/` to a static host and re-test the live URL (including fullscreen).
- Record the screen following `docs/demo-script.md`.
- Push to a public repo (keep `.kiro/` at the root; MIT license included).
- Fill in the Devpost form.
