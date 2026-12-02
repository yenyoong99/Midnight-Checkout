# Requirements: Midnight Checkout V2

An immersive single-room pixel horror puzzle. The player learns one rule by trying the door and swapping signatures: **the door blocks whoever holds TENANT**.

## Glossary
- **Lease**: the paper contract (HTML) shown as an overlay.
- **Room**: the full-viewport Three.js scene, fixed orthographic camera.
- **Panel**: the lease container. Bottom-left card on desktop, bottom drawer on phones.
- **TENANT / LANDLORD**: the two roles. Each is held by exactly one actor, the Player ("Guest") or the Ghost.
- **Door rule**: once clause 2 ("The TENANT may not leave.") exists, the door blocks whoever currently holds TENANT.
- **Key objects**: the door, the Player and the Ghost.

## R1 Open the door
1. WHEN the page loads, THE Lease SHALL show "After midnight, the door must remain LOCKED." with LOCKED as the only actionable word.
2. WHEN the player activates LOCKED, THE Lease SHALL strike it and write UNLOCKED, AND THE Room SHALL swing the door open around its hinge and spread a cold-blue light patch from the threshold across the floor.
3. WHILE the door is open and before clause 2, THE Room SHALL hold still for about one second.

## R2 Ghost rewrites the lease
1. WHEN the hold ends, THE Lease SHALL write "The TENANT may not leave." by itself.
2. WHEN that text is complete, THE Audio SHALL play one short knock AND THE Ghost SHALL appear one cell behind the Player.
3. THE open door and the Ghost SHALL be fully visible in the same frame, and the door leaf SHALL NOT cover the Ghost.
4. WHEN the Ghost has appeared, THE Lease SHALL show two actions: **Try the door** and **Swap signatures**.

## R3 Try the door (optional)
1. WHEN the player activates Try the door, THE current TENANT SHALL walk to the doorway.
2. WHEN the TENANT reaches the doorway, THE Room SHALL show a barrier pulse and bounce the TENANT back to the start cell, AND THE Audio SHALL play a thud.
3. WHEN the bounce starts, THE Lease SHALL name the blocked actor and the clause: "Blocked: Guest (TENANT), clause 2." AND SHALL mark clause 2.
4. WHEN the bounce ends, THE Lease SHALL show Try the door and Swap signatures again. The player MAY try again.
5. WHILE a try is running, THE Lease SHALL disable both actions, AND repeated activation SHALL be ignored.
6. **Only the actor holding TENANT is blocked.** Which actor is blocked SHALL be decided by `blocksActor(ctx, actor)`, never by the scene or the lease.

## R4 Swap and escape
1. WHEN the player activates Swap signatures, THE system SHALL exchange TENANT and LANDLORD, so the Ghost becomes TENANT and the Player becomes LANDLORD. Swap SHALL work with or without a prior try.
2. WHEN roles change, THE Room SHALL update the role badge over each actor (TENANT or LANDLORD) AND THE Lease SHALL swap the two signatures.
3. WHEN the Ghost (TENANT) walks into the doorway, THE Room SHALL bounce it back with the barrier pulse and thud, AND THE Lease SHALL name the Ghost and clause 2 as blocked.
4. WHEN the Player (LANDLORD) walks to the doorway, THE Player SHALL leave through the door.
5. WHEN the Player has left, THE Lease SHALL show a slightly tilted red "CHECKED OUT" stamp that does not cover Replay or the active clause.

## R5 Replay and repeated input
1. WHEN the player activates Replay at any time, THE system SHALL restore door, signatures, clauses, ruling note, try count, light, role badges, actor positions and facing, AND cancel every pending timer and animation.
2. WHEN an action is activated more than once (double click, key repeat), THE system SHALL perform it once. Events not valid in the current state SHALL be ignored.

## R6 Full-bleed layout
1. THE Room canvas SHALL cover the whole viewport.
2. On desktop THE Panel SHALL be a bottom-left card. On phones (width ≤ 760 px) THE Panel SHALL be a bottom drawer that can collapse and expand.
3. WHILE the drawer is collapsed, THE Lease SHALL still show the latest clause, the ruling note and the current actions, all usable.
4. THE camera SHALL fit the whole room into the part of the viewport not covered by the Panel or the top control bar, so that at 1280×720, 390×780 and 780×390 the key objects are visible and not under the Panel, in the door-open, ghost-appears and door-bump scenes.
5. WHEN the browser supports it, THE Fullscreen button SHALL toggle the whole game container. WHEN fullscreen is entered or left, THE camera and UI SHALL re-fit AND the game progress SHALL be kept.
6. IF the fullscreen request fails or is unsupported, THEN THE game SHALL keep the current layout and report it in the status line (or hide the button when unsupported).

## R7 Visual direction: midnight old hotel
1. THE Room SHALL show a room number plate, striped wallpaper, wood floor and wainscot, a bed, a rug and a low table with an amber lamp.
2. Light hierarchy: amber lamp warms the interior, cold blue door light is the strongest cold value, red is used for the stamp and the barrier.
3. THE Player SHALL read as a warm yellow block figure and the Ghost as a taller grey-white silhouette with two small black eyes, also at video-preview size.
4. THE canvas SHALL render at low resolution and scale with nearest-neighbour filtering. The Lease SHALL use normal-resolution HTML text.

## R8 Accessibility and safety
1. Actionable words SHALL look clickable and show a visible keyboard focus ring. Every action, the drawer toggle and Fullscreen SHALL work from the keyboard.
2. THE app SHALL provide a mute toggle and a reduced-motion toggle (default from `prefers-reduced-motion`). Reduced motion snaps animations and the camera re-fit and skips typing.
3. THE app SHALL NOT produce full-screen flashes. Light, vignette and barrier changes SHALL ramp over at least 300 ms.
4. THE app SHALL run as a static site (`npm run build`) with no backend.

## Out of scope
More rooms, saving, accounts, player camera control, mouse-look, extra puzzle actions beyond Try the door and Swap signatures.
