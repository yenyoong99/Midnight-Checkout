# Requirements: Midnight Checkout

A 30–45 second browser game. The player and a ghost trap each other with one lease. Editing the lease changes a 3D room.

## Glossary
- **Lease**: the paper document on the left (HTML).
- **Room**: the pixel 3D miniature on the right (Three.js, fixed orthographic camera).
- **TENANT / LANDLORD**: the two roles. Each is held by exactly one actor, the Player or the Ghost.
- **Door rule**: once clause 2 ("The TENANT may not leave.") is written, the door blocks whoever currently holds TENANT.

## User stories and acceptance criteria (EARS)

### R1 Open the door
1. WHEN the page loads, THE Lease SHALL show "After midnight, the door must remain LOCKED." with LOCKED as the only actionable word.
2. WHEN the player activates LOCKED, THE Lease SHALL strike it and write UNLOCKED, AND THE Room SHALL swing the door open around its hinge and spread a cold-blue light patch from the threshold onto the floor.
3. WHILE the door is open and before clause 2, THE Room SHALL hold still for about one second.

### R2 Ghost rewrites the lease
1. WHEN the hold ends, THE Lease SHALL write "The TENANT may not leave." by itself.
2. WHEN that text is complete, THE Audio SHALL play one short knock AND THE Ghost SHALL appear one cell behind the Player.
3. THE open door and the Ghost SHALL both be fully visible in the same camera frame (door leaf never covers the Ghost).
4. WHEN the Ghost has appeared, THE Lease SHALL show "Swap signatures" as the only actionable item.

### R3 Swap and escape (core rule)
1. WHEN the player activates "Swap signatures", THE system SHALL exchange the TENANT and LANDLORD signatures, so the Ghost becomes TENANT and the Player becomes LANDLORD.
2. **Only the actor currently holding TENANT is blocked by the door.** The LANDLORD passes through freely.
3. WHEN the Ghost (TENANT) walks into the doorway, THE Room SHALL bounce it back and play a thud.
4. WHEN the Player (LANDLORD) walks into the doorway, THE Player SHALL leave through the door.
5. THE rule SHALL be a pure function `blocksActor(ctx, actor)` covered by automated tests, including the pre-swap case where the Player holds TENANT and would be blocked.

### R4 Check out and replay
1. WHEN the Player has left, THE Lease SHALL show a slightly tilted red "CHECKED OUT" stamp that does not cover the Replay control.
2. WHEN the player activates Replay, THE system SHALL restore door, signatures, clauses, light, actor positions and facing, AND cancel every pending timer and animation.
3. WHEN an action is activated more than once (double click, key repeat), THE system SHALL perform it once. Events that are not valid in the current state SHALL be ignored.

### R5 Presentation and accessibility
1. Desktop: Lease left, Room right. Mobile: Room above, current actionable clause visible without scrolling, including during the ghost scene.
2. Actionable words SHALL look clickable and have a visible keyboard focus ring. All actions SHALL work from the keyboard.
3. THE app SHALL provide a mute toggle and a reduced-motion toggle (defaulting to `prefers-reduced-motion`). Reduced motion snaps animations and skips typing.
4. THE app SHALL NOT produce full-screen flashes. Light changes ramp over at least 300 ms.
5. THE app SHALL run as a static site (`npm run build`) with no backend.

## Out of scope
Multiple rooms, saving, accounts, camera control, more than the two main actions (unlock, swap).
