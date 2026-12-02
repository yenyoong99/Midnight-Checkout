# Tasks

## V1 (done)
- [x] Machine, rules, scene, lease, audio, tests, browser checks, README, demo script

## V2 Phase 1: full-bleed layout and picture
- [x] 1.1 Update steering and spec (this folder)
- [x] 1.2 Full-viewport canvas, bottom-left lease card, bottom drawer, HUD (R6.1–6.3)
- [x] 1.3 Camera fit into the free rectangle, eased, stable against panel growth (R6.4)
- [x] 1.4 Fullscreen toggle with failure path (R6.5, R6.6)
- [x] 1.5 Hotel look: wallpaper, wood, room plate, lamp, vignette; Ghost-appears sample first (R7)
- [x] 1.6 Evaluate post-processing addons from a screenshot (decision: not needed, see docs/verification.md)
- [x] 1.7 Check 1280×720, 390×780, 780×390 for door open, ghost, bump

## V2 Phase 2: Try the door and rule feedback
- [x] 2.1 `blockedActor`, context fields, `trying` and `tryBumped` states, tests (R3, R5)
- [x] 2.2 Scene: try walk, barrier pulse, bounce back, role badges (R3.2, R4.2)
- [x] 2.3 Lease: two actions, ruling note, marked clause 2 (R3.3–3.5, R4.3)
- [x] 2.4 Audio: thud on `tryBumped`
- [x] 2.5 Replay clears try state, timers, animations (R5.1)

## Verify
- [x] 3.1 `npm test`, `npm run build`
- [x] 3.2 Direct run, try-then-swap run, replay mid-try, fullscreen in and out
- [x] 3.3 Save desktop and phone screenshots: door open, ghost, bump, end
- [x] 3.4 Update README, demo script, `docs/verification.md`
