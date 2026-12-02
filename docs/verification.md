# Verification (run on the final build)

| Check | Result |
|---|---|
| `npm test` (6 tests: door rule for all role combinations, full run, double send, mid-run replay clears timers, replay after done) | pass |
| `npm run build` | pass |
| `node scripts/shots.mjs` against `vite preview` in Chrome (desktop 1280x720, narrow 390x780): double click on LOCKED, one swap only, stamp does not overlap Replay, Replay restores locked state | 18/18 pass |
| Keyboard-only run (Tab, Enter, Space), focus moves to Swap and Replay | pass |
| Mid-run Replay, then 6 s wait: no stale timer advances the state | pass |
| Sound toggle and Motion toggle change `aria-pressed`; full run with reduced motion finishes in under 3 s | pass |
| Console errors and warnings in all runs | none |
| Screenshots viewed: start, door open, ghost, bounce, end (desktop and narrow) in `docs/shots/` | door, ghost and light patch share one frame; clauses readable; stamp clear of Replay |

## Not verified
- Real audio output. Sounds were not heard, only checked to run without errors (headless Chrome).
- Real phones and Safari. Narrow layout was checked only in desktop Chrome at 390x780 with touch emulation.
- Reduced-motion visuals were checked through one screenshot and a timing test, not frame by frame.
- No Post Task Execution Hook was configured.

## To do by hand
- Deploy `dist/` to a static host and test the URL.
- Record the screen following `docs/demo-script.md`.
- Push to a public repo (keep `.kiro/` at the root, MIT license is included).
- Fill in the Devpost form: category, description, repo and demo links.
