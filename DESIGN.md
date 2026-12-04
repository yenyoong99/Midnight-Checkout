# Design: Midnight Checkout

One look for the website (`index.html`, `src/landing/`), the game (`play/`, `src/style.css`) and the guide.
Hotel Midnight on Halloween night 1987: dark only, pixel type for anything the hotel "prints", serif for reading,
handwriting for whatever the ghost writes.

## Colour (roles)
| Token | Hex | Role |
|---|---|---|
| `--night` | `#07080f` | page background, the dark between sections |
| `--bg` / `--bg-2` | `#100e16` / `#151319` | cards, panels |
| `--midnight` | `#1c2340` | sky, cool section washes |
| `--wall` | `#382e3b` | purple wallpaper, ghost section wash |
| `--paper` | `#e8d6b2` | body text; the lease card surface |
| `--paper-dim` | `#e8d6b2b3` | secondary text |
| `--paper-faint` | `#e8d6b226` | hairlines, card borders |
| `--ink` | `#28201e` | text on paper and on amber buttons |
| `--amber` | `#ffb868` | candle light: primary buttons, links, focus ring, numbers |
| `--pumpkin` | `#e0782e` | the title, eyebrows, floor numbers |
| `--stamp` | `#a8443c` | the ghost's red ink on paper |
| `--blood` | `#c23b2f` | the wall scrawl, the clock, the elevator needle |
| `--cold` | `#a8dbe8` | moonlight, rare accents |

Amber on night is the only call to action colour. Red is never a button: it belongs to the ghost.

## Type
- **Pixel** (`Press Start 2P`, CJK falls back to PingFang / Noto Sans SC): titles, h2/h3, eyebrows, buttons, numbers. Never body text.
- **Body** (Iowan Old Style / Palatino / Georgia; Songti / Noto Serif SC): paragraphs, 18px, line-height 1.6.
- **Hand** (Bradley Hand / Segoe Print / Kaiti): only what the ghost writes, signatures, the "Try it" note.
- h2: `clamp(20px, 3.4vw, 34px)`; hero title `clamp(30px, 8.4vw, 76px)` with a dark-orange 4px drop shadow.

## Space and shape
- Content width 1120px; side gutter 16px on phones, 32px from 700px.
- Section padding `clamp(72px, 12vw, 140px)`.
- Radius 3px (2px on paper). No pill shapes; the hotel is square.
- Buttons: 48px tall, pixel label; primary is amber with a 4px darker "key" shadow that presses down on click.

## Mood and motion
Fog, grain, vignette, a candle that follows the pointer, flickering windows, eyes that flare in the dark window,
bats now and then. Nothing jumps at the visitor on the website: the scares stay in the game.
`prefers-reduced-motion` turns every animation off and shows everything at once.

## Components
Lease card (paper, ruled lines, red ink clauses, signatures), elevator dial (sticky on desktop), floor rows
(screenshot + text, alternating), ghost cards (pixel figure on a dark stage), fact strip (`dl`), guide link list.
