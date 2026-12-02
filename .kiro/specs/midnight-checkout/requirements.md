# Requirements: Midnight Checkout V3

A pixel horror puzzle in Hotel Midnight. The player escapes from Room 313 down to the front desk by editing leases. Each floor teaches one rule. The ghost answers each edit with an edit of its own.

## Glossary
- **Lease**: the paper overlay. It shows one page per floor: Room 313 lease, Room 213 lease, Guest Ledger.
- **Room**: the full-viewport Three.js scene. Floors are stacked; one is shown at a time.
- **TENANT / LANDLORD**: roles in Room 313, each held by exactly one actor (Player "Guest" or Ghost).
- **Door rule**: once 313 clause 2 exists, the door blocks whoever holds TENANT.
- **Sight rule**: in Room 213, the ghost stops any guest it can see; it can see while the lights are ON.
- **Scare**: the full-screen pixel ghost face shown once per run.

## R1 Room 313: open the door
1. WHEN the page loads, THE Lease SHALL show "After midnight, the door must remain LOCKED." with LOCKED as the only action.
2. WHILE the door is locked, THE Room SHALL show corridor light under the door with the shadow of feet passing and stopping outside.
3. WHEN the player activates LOCKED, THE Lease SHALL strike it and write UNLOCKED, AND THE Room SHALL open the door and spread cold light across the floor.

## R2 Room 313: the scare
1. WHEN the door has been open for about one second, THE Lease SHALL write "The TENANT may not leave." in ghost ink.
2. WHEN that text is complete, THE Audio SHALL knock, THE Room SHALL go dark within 450 ms leaving the Ghost's eyes behind the Player, AND THE Scare SHALL fill the whole game area with a pixel ghost face.
3. THE Scare SHALL ramp opacity in and out over at least 300 ms, SHALL NOT use white, and SHALL appear once per run.
4. WHEN the Scare ends, THE Room SHALL relight over at least 500 ms with the Ghost one cell behind the Player, AND THE Lease SHALL offer Try the door and Swap signatures.
5. WHILE reduced motion is on, THE Scare SHALL show a still face for at least 1 s without lunge or shake.

## R3 Room 313: try the door and swap (as V2)
1. Try the door walks the current TENANT to the doorway; the door bounces it back; THE Lease SHALL show "Blocked: Guest (TENANT), clause 2." Try may repeat.
2. Swap signatures exchanges TENANT and LANDLORD and updates both role badges.
3. **Only the actor holding TENANT is blocked.** `blocksActor(ctx, actor)` decides.
4. WHEN the Ghost (TENANT) is bounced, THE Player SHALL head for the door.

## R4 Room 313: the fall
1. WHEN the Ghost has been bounced after the swap, THE Lease SHALL write clause 3 "The LANDLORD shall go DOWN." in ghost ink.
2. WHILE clause 3 is written, THE floor under the Player SHALL crack.
3. WHEN clause 3 is complete, THE floor SHALL open into a hole AND THE Player SHALL fall through it; THE Room SHALL fade to black over at least 300 ms.

## R5 Room 213: the dark room
1. WHEN the Player lands, THE Room SHALL show Room 213 with the Ghost guarding the exit door, AND THE Lease SHALL show the Room 213 page: "After midnight, the lights must stay ON." and, in ghost ink, "The ghost may stop any guest it can see."
2. THE Lease SHALL then offer the word ON and the optional Walk to the door.
3. WHEN the player activates Walk to the door WHILE the lights are ON, THE Ghost SHALL step into the Player's path and THE Player SHALL be pushed back, AND THE Lease SHALL show "Stopped: the ghost can see you (lights ON), clause 2." Walk may repeat.
4. WHEN the player activates ON, THE Lease SHALL strike ON and write OFF, THE Room SHALL go dark over at least 300 ms leaving only the Ghost's eyes and faint moonlight, THE Ghost SHALL wander away from the door AND THE Player SHALL sneak out through it.
5. WHEN the Player is through the door, THE Ghost SHALL rewrite OFF to ON in ghost ink, THE lights SHALL return AND the door SHALL slam.
6. Whether the Ghost stops the Player SHALL be decided by `ghostSees(ctx)`.

## R6 Lobby: checkout and outro
1. WHEN the Player arrives, THE Room SHALL show the Lobby (front desk, bell, ledger, key rack, chandelier) AND THE Lease SHALL show the Guest Ledger with "313 · Guest · Oct 31, 1987" and a Sign out action.
2. WHEN the player activates Sign out, THE Lease SHALL write the signature and stamp CHECKED OUT, AND THE bell SHALL ring.
3. THEN THE Ledger SHALL reveal a new line in ghost ink "313 · Ghost · tonight · never", THE front door SHALL open AND THE Player SHALL walk out.
4. THEN THE camera SHALL zoom out to show all three floors with the Ghost in Room 313, and Replay SHALL be focused for keyboard users.

## R7 Replay and repeated input
1. WHEN Replay is activated at any time, THE system SHALL restore floor 313, every clause, page, ruling note, counter, light, door, hole, actor and camera, AND cancel every pending timer, animation, scare and heartbeat.
2. Repeated or out-of-order events SHALL be ignored.

## R8 Layout, fullscreen, look (as V2)
1. Full-viewport canvas; bottom-left card on desktop; bottom drawer on phones that, when collapsed, still shows the latest clause, ruling and actions.
2. At 1280×720, 390×780 and 780×390 the door, the Player and the Ghost SHALL be on screen and outside the lease and top bar in: 313 door open, 313 ghost, 313 bump, 213 lit, 213 dark. In the Lobby the Player SHALL be on screen and outside the lease.
3. Fullscreen toggles the game container and keeps progress; a failed request keeps the layout and is reported.
4. Each floor has its own wallpaper, floor and props; low-res canvas with nearest-neighbour scaling.

## R9 Atmosphere and accessibility
1. THE Audio SHALL play a heartbeat whose rate rises with tension, and SHALL stop on mute, Replay and in calm states.
2. Every action works from the keyboard with a visible focus ring. Mute and reduced motion toggles remain.
3. No full-screen flashes: fades, light changes and the scare ramp over at least 300 ms.
4. Static site via `npm run build`.

## Out of scope
More floors, saving, player camera control, voice audio, branching endings.
