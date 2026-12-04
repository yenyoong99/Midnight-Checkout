---
inclusion: fileMatch
fileMatchPattern: ["index.html", "play/index.html", "src/landing/**", "src/style.css", "guide/.vitepress/theme/**"]
---
# Look and feel

When you change the website, the game's interface or the guide's theme, follow `DESIGN.md` (#[[file:DESIGN.md]]):
colour roles (amber is the only call to action; red belongs to the ghost), pixel type only for titles, labels and
buttons, the serif for reading, the hand font only for what the ghost writes, square corners, 48 px buttons,
dark only. Respect `prefers-reduced-motion` and the game's Reduced motion setting: no flashes, light changes ramp
over at least 300 ms. Every new sentence goes through `t()` with its Chinese in `src/i18n-zh.js`.
