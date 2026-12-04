# MIDNIGHT CHECKOUT V4 + V5

> Status: V4 (sections 1–19, R1–R30) and the approved V5 additions (section 20, R31–R36) are built. Where V5 changes a V4 rule, section 20 says so. Progress per phase is in `tasks.md`.
## Complete Developer Requirements & Technical Specification

**Project codename:** Hotel Midnight  
**Version:** V4 — The Hotel Remembers  
**Genre:** Cinematic Top-Down Pixel Horror / Detective Puzzle / Survival Horror  
**Platform:** Desktop and Mobile Web  
**Rendering:** Three.js  
**Build:** Static website, `npm run build`  
**Primary design:** Top-down movement + point-and-click investigation + interactive lease editing + multiple Ghost AI.

---

# 0. PROJECT VISION

## 0.1 Core concept

Midnight Checkout is a cinematic pixel-art horror puzzle set inside a haunted hotel.

The player arrives at Hotel Midnight and becomes trapped by supernatural hotel regulations. To escape, the player must explore rooms, investigate suspicious objects, collect evidence, solve environmental puzzles, and edit supernatural lease agreements.

The hotel is not simply haunted. The hotel itself appears to enforce its own rules.

Every time the player changes a rule, the Ghost may respond by editing another clause.

The player must use logic, observation, exploration, stealth and rule manipulation to escape.

## 0.2 Core gameplay pillars

1. **Explore:** Move freely through the hotel using WASD, arrow keys or mouse-click navigation.
2. **Investigate:** Click objects, inspect documents, discover hidden clues and uncover hotel secrets.
3. **Survive:** Avoid multiple Ghosts with different behaviours, detection systems and movement patterns.
4. **Manipulate:** Edit the Lease to change the rules governing the hotel.
5. **Escape:** Complete the original Room 313 → Room 213 → Lobby progression.
6. **Discover:** Find hidden evidence that reveals the true history of Hotel Midnight.

## 0.3 Non-negotiable design principles

- The original R1–R9 story and puzzle mechanics must remain functional.
- Lease Rule Editing must remain the central gameplay mechanic.
- Exploration must provide meaningful information, not become unnecessary walking.
- Ghosts must behave differently and react to player actions.
- All critical story progression must be deterministic and testable.
- Optional investigation must never permanently block the main story.
- Horror must be atmospheric rather than dependent on excessive jump scares.
- All gameplay must work with keyboard, mouse and touch.
- Reduced Motion and Mute must be respected everywhere.

---

# 1. GAME STRUCTURE & WORLD

## 1.1 Hotel layout

The hotel consists of three primary playable floors:

| Floor | Location | Main gameplay |
|---|---|---|
| Floor 3 | Room 313 | First encounter, lease editing, door puzzle |
| Floor 2 | Room 213 | Lighting, stealth, Ghost visibility puzzle |
| Floor 1 | Lobby | Investigation, checkout and ending |

The hotel is presented as a vertically stacked building in the final cinematic view.

During normal gameplay, only the active floor is shown.

Each floor must have its own:
- Wallpaper.
- Floor texture.
- Furniture.
- Props.
- Lighting.
- Shadows.
- Ambient effects.
- Soundscape.
- Ghost spawn locations.
- Collision map.
- Interactive objects.

## 1.2 Camera and visual perspective

The game SHALL use a cinematic top-down perspective.

Requirements:

1. The game SHALL use a Three.js scene.
2. The camera SHALL provide a top-down or slightly angled top-down view.
3. The camera SHALL follow the Player smoothly within the active floor.
4. The camera SHALL never expose areas outside the intended playable map unnecessarily.
5. Camera movement SHALL have configurable easing.
6. The camera SHALL support scripted cinematic movement.
7. The camera SHALL support zoom-in and zoom-out during story events.
8. The final Lobby ending SHALL zoom out to reveal all three floors.
9. Camera shake SHALL be subtle, optional and disabled where required by Reduced Motion.
10. The game SHALL preserve the pixel-art appearance when the camera moves or zooms.

## 1.3 Visual style

The visual direction SHALL be Cinematic Pixel Horror.

The game SHALL combine:

- Low-resolution pixel-art characters.
- Detailed pixel-art environment textures.
- Three-dimensional lighting.
- Atmospheric shadows.
- Controlled light sources.
- Animated environmental objects.
- Pixel-perfect rendering.
- Nearest-neighbour texture scaling.

The game must not look like a generic flat RPG.

The desired atmosphere is a mixture of:
- Abandoned hotel.
- Vintage architecture.
- Psychological horror.
- 1980s supernatural mystery.
- Dark cinematic lighting.

Avoid excessive UI decorations, modern-looking buttons and bright colours that break the atmosphere.

---

# 2. R1–R9: ORIGINAL GAMEPLAY REQUIREMENTS

The following requirements preserve the original V3 story and mechanics. New V4 systems must extend them without changing their expected outcomes.

## R1 — Room 313: Open the Door

### R1.1 Initial state

WHEN the game begins, THE Lease SHALL display:

"After midnight, the door must remain LOCKED."

LOCKED SHALL be the only actionable word.

The initial state SHALL be:
- Room 313 active.
- Door locked.
- Player inside Room 313.
- Primary Rulekeeper Ghost outside the door.
- TENANT = Player (Guest).
- LANDLORD = Primary Ghost.
- Clause 2 does not exist yet.

### R1.2 Environmental atmosphere

WHILE the door is locked:

- Corridor light SHALL be visible underneath the door.
- Shadows of feet SHALL occasionally pass the doorway.
- The footsteps SHALL stop outside the door.
- The Player SHALL hear subtle environmental sounds.
- The door SHALL occasionally produce subtle vibration or creaking.
- The Ghost SHALL not be fully revealed yet.

### R1.3 Unlock interaction

WHEN the player activates LOCKED:

1. LOCKED SHALL receive a strike-through animation.
2. UNLOCKED SHALL be written into the Lease.
3. The door SHALL unlock.
4. The door SHALL open with a physical animation.
5. Cold corridor light SHALL spread across the floor.
6. Ambient sound SHALL change.
7. The Player SHALL be able to approach the doorway.

The interaction SHALL only execute once.

## R2 — Room 313: The Scare

### R2.1 Ghost writing

Approximately one second after the door opens:

The Lease SHALL write:

"The TENANT may not leave."

The sentence SHALL appear progressively in Ghost Ink.

### R2.2 Scare sequence

WHEN the sentence is complete:

1. A knocking sound SHALL play.
2. The Room SHALL fade to darkness within 450 ms.
3. The Ghost's eyes SHALL remain visible.
4. The Ghost SHALL appear behind the Player.
5. A pixel-art Ghost face SHALL fill the game area.
6. The Scare SHALL ramp opacity in and out over at least 300 ms.
7. Pure white full-screen imagery SHALL NOT be used.
8. The Scare SHALL appear only once per run.

### R2.3 Scare accessibility

When Reduced Motion is enabled:

- No lunge animation.
- No camera shake.
- No sudden zoom.
- A static Ghost face SHALL remain visible for at least one second.
- The transition SHALL remain gradual.
- Audio intensity SHALL respect the user's volume setting.

### R2.4 Recovery

WHEN the Scare ends:

1. The Room SHALL relight over at least 500 ms.
2. The Ghost SHALL stand one grid cell behind the Player.
3. The Lease SHALL offer:
   - Try the door.
   - Swap signatures.

The Player SHALL regain control only after the recovery sequence finishes.

## R3 — Room 313: Try the Door and Swap

### R3.1 Try the door

WHEN Try the door is activated:

- The current TENANT SHALL walk towards the doorway.
- The door SHALL block the TENANT.
- The TENANT SHALL bounce back.
- The Lease SHALL display:

"Blocked: Guest (TENANT), clause 2."

The action may repeat.

The movement and bounce animation SHALL be visible.

### R3.2 Swap signatures

WHEN Swap signatures is activated:

- TENANT and LANDLORD SHALL exchange actors.
- Both role badges SHALL update.
- The role change SHALL be reflected in the game state.
- The role change SHALL not duplicate or destroy actors.

### R3.3 Door rule

Only the actor holding TENANT is blocked.

The implementation MUST use:

`blocksActor(ctx, actor)`

The result MUST be determined by the current authoritative role assignment.

The rule MUST NOT hardcode the Player or Ghost as the blocked actor.

### R3.4 Ghost bounce

WHEN the Ghost holds TENANT and attempts to leave:

- The Ghost SHALL walk towards the doorway.
- The Ghost SHALL be bounced back.
- The Player SHALL begin heading towards the door.
- The event SHALL trigger the next story clause.

Repeated or out-of-order attempts SHALL be ignored.

## R4 — Room 313: The Fall

WHEN the Ghost has been bounced after the signature swap:

1. The Lease SHALL write clause 3:

"The LANDLORD shall go DOWN."

2. The writing SHALL use Ghost Ink.
3. The floor underneath the Player SHALL crack.
4. Cracks SHALL spread across the floor.
5. Dust particles SHALL appear.
6. A hole SHALL open when clause 3 is complete.
7. The Player SHALL fall through the hole.
8. The Room SHALL fade to black over at least 300 ms.

The Player and camera SHALL transition to Room 213.

The floor opening SHALL be a scripted event, not a random physics accident.

## R5 — Room 213: The Dark Room

### R5.1 Arrival

WHEN the Player lands:

- Room 213 SHALL become active.
- The Player SHALL appear at the landing location.
- The Primary Ghost SHALL guard the exit door.
- The Lease SHALL show the Room 213 page.

The Lease SHALL display:

"After midnight, the lights must stay ON."

Ghost Ink SHALL display:

"The ghost may stop any guest it can see."

The Lease SHALL offer:
- ON.
- Walk to the door.

### R5.2 Sight rule

The implementation MUST use:

`ghostSees(ctx)`

The result SHALL determine whether the Ghost can see the Guest.

The rule SHALL consider:
- Lighting state.
- Line of sight.
- Visibility blockers.
- Distance.
- Relevant room state.

The rule SHALL NOT simply hardcode that the Ghost always sees the Player.

### R5.3 Walking while lights are ON

WHEN Walk to the door is activated while lights are ON:

1. The Primary Ghost SHALL step into the Player's path.
2. The Player SHALL be pushed backwards.
3. The Lease SHALL show:

"Stopped: the ghost can see you (lights ON), clause 2."

4. The Player SHALL remain in a valid walkable position.
5. The action may repeat.

### R5.4 Lights OFF

WHEN the Player activates ON:

- ON SHALL be struck through.
- OFF SHALL replace ON.
- The Room SHALL fade into darkness over at least 300 ms.
- Only the Ghost's eyes and faint moonlight SHALL remain visible.
- The Primary Ghost SHALL wander away from the door.
- The Player SHALL sneak towards the exit.

### R5.5 Ghost counter-edit

WHEN the Player passes through the exit:

1. The Ghost SHALL rewrite OFF to ON in Ghost Ink.
2. The lights SHALL return.
3. The door SHALL slam.
4. The Player SHALL proceed to the Lobby.

The Ghost's counter-edit SHALL happen only after the Player has crossed the exit trigger.

## R6 — Lobby: Checkout and Outro

### R6.1 Lobby arrival

The Room SHALL show:

- Front desk.
- Bell.
- Guest Ledger.
- Key rack.
- Chandelier.
- Front entrance.
- Exit door.

The Lease SHALL show:

"313 · Guest · Oct 31, 1987"

The Lease SHALL offer Sign out.

### R6.2 Sign out

WHEN Sign out is activated:

1. The Guest SHALL sign the Ledger.
2. The signature SHALL appear progressively.
3. CHECKED OUT SHALL be stamped.
4. The bell SHALL ring.
5. A short silence SHALL follow.

### R6.3 Ghost record

THEN the Ledger SHALL reveal:

"313 · Ghost · tonight · never"

The line SHALL be written in Ghost Ink.

The front door SHALL open.

The Player SHALL walk out of the hotel.

### R6.4 Final cinematic

THEN:

- The camera SHALL zoom out.
- All three floors SHALL become visible.
- The Primary Ghost SHALL appear in Room 313.
- The final hotel composition SHALL be held long enough to understand the reveal.
- Replay SHALL receive keyboard focus.

## R7 — Replay and Repeated Input

WHEN Replay is activated at any time:

THE system SHALL restore:

- Floor.
- Player.
- Every Ghost.
- Every actor role.
- Every clause.
- Every Lease page.
- Every ruling note.
- Every counter.
- Every interactive object.
- Every door.
- Every light.
- Every hole.
- Every collected clue.
- Every inventory item.
- Every camera state.
- Every audio state.
- Every AI state.
- Every animation state.

All pending timers, animation callbacks, scare sequences, heartbeat loops, AI routines and delayed actions SHALL be cancelled.

Repeated or out-of-order events SHALL be ignored.

Replay SHALL start a fresh run from the initial intro or title screen according to the selected replay mode.

## R8 — Layout, Fullscreen and Look

### R8.1 Desktop

- Full-viewport game canvas.
- Lease card positioned bottom-left.
- Top bar SHALL remain clear of the playable character and important objects.
- The canvas SHALL resize without stretching the pixel art.
- Lease SHALL not obstruct essential movement areas.

### R8.2 Mobile

- The Lease SHALL become a bottom drawer.
- When collapsed, it SHALL still display:
  - Latest clause.
  - Latest ruling.
  - Available actions.
- Touch controls SHALL remain accessible.
- Critical scene objects SHALL remain visible.
- The drawer SHALL not cover the Player or active Ghost.

### R8.3 Required viewport tests

At minimum:

- 1280 × 720.
- 390 × 780.
- 780 × 390.

The Door, Player and Primary Ghost SHALL remain visible and unobstructed during:

- 313 door open.
- 313 ghost.
- 313 bump.
- 213 lit.
- 213 dark.

In the Lobby, the Player SHALL remain visible and outside the Lease overlay.

### R8.4 Fullscreen

Fullscreen SHALL toggle the game container.

Progress SHALL be preserved.

If the fullscreen request fails:

- The game SHALL continue.
- Layout SHALL remain functional.
- An unobtrusive error message SHALL be displayed.

### R8.5 Pixel rendering

- Low-resolution rendering SHALL be supported.
- Nearest-neighbour scaling SHALL be used.
- Texture filtering SHALL not blur pixel art.
- Pixel density SHALL be configurable for performance.

## R9 — Atmosphere and Accessibility

### R9.1 Audio

- Heartbeat SHALL respond to tension.
- Heartbeat SHALL stop when muted.
- Heartbeat SHALL stop in calm states.
- Heartbeat SHALL stop on Replay.
- Background music SHALL be independently controllable.
- Sound effects SHALL be independently controllable.

### R9.2 Accessibility

Every action SHALL support keyboard input.

All interactive controls SHALL have a visible focus ring.

Mute and Reduced Motion toggles SHALL remain accessible.

### R9.3 Horror safety

- No uncontrolled full-screen flashes.
- All light transitions SHALL take at least 300 ms.
- Scare transitions SHALL use gradual opacity.
- Reduced Motion SHALL disable unnecessary movement and camera effects.

### R9.4 Build

The project SHALL build successfully using:

`npm run build`

The final website SHALL be deployable as a static site.

---

# 3. R10 — PLAYER MOVEMENT & CONTROLS

## R10.1 Movement modes

The Player SHALL support two primary movement methods:

**A. Keyboard movement**
- WASD.
- Arrow keys.

**B. Mouse-click movement**
- Clicking a walkable floor location SHALL move the Player towards that position.
- A pathfinding algorithm SHALL calculate a valid route.
- The Player SHALL navigate around collision obstacles.
- Clicking a new destination SHALL update the current destination.

Both methods SHALL work in the same game session.

## R10.2 Movement behaviour

The Player SHALL support:

- Idle.
- Walking.
- Running.
- Sneaking.
- Interaction.
- Door opening.
- Door pushing.
- Knockback.
- Falling.
- Landing.
- Exit walking.

Movement SHALL have acceleration and deceleration rather than instant position changes.

The Player SHALL stop when:
- Reaching the destination.
- Hitting an impassable boundary.
- Entering an interaction state.
- Being blocked by a scripted event.
- Losing movement control during a cinematic sequence.

## R10.3 Controls

| Input | Action |
|---|---|
| W / ↑ | Move up |
| S / ↓ | Move down |
| A / ← | Move left |
| D / → | Move right |
| Mouse click on floor | Move to location |
| E | Interact |
| Space | Interact / confirm contextual action |
| Shift | Sneak / slow movement |
| F | Flashlight toggle |
| I | Inventory |
| J | Journal |
| Tab | Toggle investigation interface |
| Esc | Pause / close active panel |
| M | Mute toggle |

Controls SHALL be remappable where practical.

Keyboard events SHALL not trigger gameplay actions when the user is typing into a text input.

## R10.4 Mobile controls

Mobile SHALL provide:

- Virtual joystick at bottom-left.
- Interaction button at bottom-right.
- Contextual investigation button.
- Inventory and Journal access.
- Accessible Lease drawer.

The virtual joystick SHALL support touch and pointer cancellation.

The player SHALL not move accidentally when interacting with the Lease.

## R10.5 Collision and pathfinding

The game SHALL have a collision system.

The following SHALL block movement:

- Walls.
- Furniture.
- Locked doors.
- Solid environmental props.
- Unavailable areas.
- Closed barriers.

The following MAY be traversable:

- Open doorways.
- Designated holes during scripted falls.
- Special Ghost-only paths.

Pathfinding SHALL use the same walkability data as manual movement.

A failed path SHALL produce a safe stop rather than infinite movement.

## R10.6 Interaction indicators

When the Player is close to an interactive object:

- The object SHALL receive a subtle highlight.
- An interaction indicator SHALL appear.
- The interaction key SHALL be displayed.
- Mouse and touch interaction SHALL be supported.

The indicator SHALL not reveal hidden clues before they are discovered.

---

# 4. R11 — POINT & CLICK INVESTIGATION

## R11.1 Interactive environment

The hotel SHALL contain clickable objects.

Each interactive object SHALL have:
- Unique ID.
- Display name.
- Description.
- Interaction range.
- Interaction type.
- Current state.
- Optional clue reference.
- Optional animation.
- Optional sound effect.
- Optional story trigger.

## R11.2 Room 313 investigation objects

Initial recommended objects:

| Object | Interaction |
|---|---|
| Door | Inspect lock and opening mechanism |
| Window | Observe a silhouette outside |
| Mirror | Reveal an abnormal reflection |
| Bed | Search underneath |
| Desk | Discover old documents |
| Clock | Discover that the clock is stopped |
| Footprints | Investigate unexplained tracks |
| Light switch | Inspect lighting |
| Wardrobe | Open and inspect |
| Telephone | Listen to a strange message |

At least five objects SHALL have meaningful interactions in the initial release.

## R11.3 Room 213 investigation objects

Recommended objects:

- Light switch.
- Broken lamp.
- Maintenance report.
- Mirror.
- Wardrobe.
- Exit door.
- Ventilation shaft.
- Old guest photograph.

## R11.4 Lobby investigation objects

Recommended objects:

- Front desk.
- Guest Ledger.
- Bell.
- Key rack.
- Telephone.
- Chandelier.
- Reception computer or old record book.
- Front door.
- Hotel notice board.

## R11.5 Investigation interface

When an object is inspected:

1. The Player SHALL stop moving.
2. The camera MAY slightly focus on the object.
3. An inspection panel SHALL appear.
4. A description SHALL be displayed.
5. Relevant actions SHALL be available.
6. The panel SHALL close using Esc, a close control or an appropriate mobile gesture.

Inspection panels SHALL not accidentally trigger multiple interactions.

## R11.6 Contextual inspection

Objects MAY have different descriptions based on game state.

Example:

First mirror inspection:
"You see your reflection."

After a Ghost event:
"Something is standing behind you."

After turning around:
"The room is empty."

The same object SHALL be able to produce different responses without duplicating the object.

---

# 5. R12 — INVENTORY, NOTEBOOK & EVIDENCE

## R12.1 Inventory

The Player SHALL have an Inventory.

Items MAY include:

- Hotel key.
- Flashlight.
- Battery.
- Old photograph.
- Maintenance key.
- Guest document.
- Torn Lease.
- Recorded message.

Every item SHALL have:
- Unique ID.
- Name.
- Description.
- Icon or sprite.
- Acquisition condition.
- Optional usage condition.
- Optional combination rules.

## R12.2 Notebook

The Notebook SHALL contain:

1. Collected evidence.
2. Discovered documents.
3. Important dates.
4. Guest identities.
5. Ghost sightings.
6. Puzzle observations.
7. Unresolved questions.

New evidence SHALL be added automatically when discovered.

The Notebook SHALL be available from keyboard, mouse and touch.

## R12.3 Evidence system

Recommended evidence:

- Guest Registration Form.
- Room 313 Lease.
- Missing Guest Report.
- Security Camera Record.
- Ghost Photograph.
- Room 213 Maintenance Report.
- Hotel Staff Diary.
- Newspaper dated October 31, 1987.

## R12.4 Clue combination

The Player MAY combine related evidence.

Example:

Evidence A:
A Guest disappeared from Room 313 on October 31, 1987.

Evidence B:
The Ledger says that the Guest checked out.

Evidence C:
The same room contains a new Ghost entry.

Combining these SHALL reveal an additional observation.

The system SHALL support:
- Evidence-to-evidence relationships.
- Hidden information.
- Password clues.
- Contradictory records.
- Optional investigation outcomes.

## R12.5 Progression safety

Optional evidence SHALL never be required to complete the original R1–R9 escape route unless explicitly designated as a critical story item.

Missing optional clues SHALL not create a softlock.

---

# 6. R13 — MULTIPLE GHOST SYSTEM

## R13.1 Ghost architecture

The game SHALL support multiple independent Ghost entities.

Each Ghost SHALL have:

- Unique ID.
- Unique type.
- Position.
- Movement system.
- AI state.
- Detection range.
- Visibility rules.
- Animation set.
- Audio profile.
- Collision behaviour.
- Spawn conditions.
- Despawn conditions.
- Story importance level.

The Primary Rulekeeper Ghost SHALL remain the canonical Ghost for R1–R6.

Additional Ghosts SHALL enhance exploration and atmosphere without changing mandatory story outcomes.

## R13.2 Ghost types

### Ghost 01 — The Watcher

Type: Tracking Ghost.

Behaviour:
- Watches the Player from a distance.
- Appears at corridor ends.
- Follows the Player when not directly observed.
- Disappears when the Player looks towards it under designated conditions.
- May trigger environmental warnings.

### Ghost 02 — The Floater

Type: Flying Ghost.

Behaviour:
- Floats above the floor.
- Ignores normal ground obstacles.
- Can move through designated walls and ceilings.
- Passes above the Player.
- May appear upside down.
- Can move between different vertical heights.
- Has a distinct floating animation.

The Floater SHALL have its own detection and movement rules.

It SHALL NOT be automatically blocked by ground collision.

### Ghost 03 — The Mimic

Type: Imitation Ghost.

Behaviour:
- Can imitate the Player's appearance.
- May copy Player movement.
- May appear in mirrors or photographs.
- May create false clues.
- May impersonate a hotel Guest.

The Mimic SHALL be distinguishable through discoverable evidence.

### Ghost 04 — The Rulekeeper

Type: Story-critical Ghost.

Behaviour:
- Edits Lease clauses.
- Controls Room 313's door rule.
- Guards the Room 213 exit.
- Reacts to changes in the Lease.
- Performs the original Scare.
- Participates in the final Lobby reveal.

The Rulekeeper SHALL implement the original R2–R6 mechanics.

## R13.3 Ghost AI states

Every Ghost SHALL use an explicit state machine.

Supported states:

- IDLE.
- PATROL.
- OBSERVE.
- INVESTIGATE.
- DETECT.
- CHASE.
- ATTACK.
- SCARE.
- SEARCH.
- DISAPPEAR.
- SCRIPTED_EVENT.

State transitions SHALL be explicit.

Each Ghost SHALL have a configurable transition table.

## R13.4 Ghost detection

Ghost detection SHALL consider:

- Distance.
- Line of sight.
- Lighting.
- Visibility blockers.
- Player movement.
- Player noise.
- Hiding state.
- Ghost-specific detection capabilities.

The system SHALL not assume every Ghost has identical senses.

## R13.5 Ghost movement

Ghost movement SHALL support:

- Walking.
- Floating.
- Gliding.
- Teleporting during approved scripted events.
- Wall passing for designated types.
- Patrol routes.
- Investigation routes.
- Pursuit.
- Disappearance.

Ghosts SHALL not teleport directly into the Player's visible area unless a deliberate cinematic event requires it.

## R13.6 Ghost fairness

Ghost AI SHALL not create unavoidable deaths or permanent movement blocks.

A Ghost SHALL:
- Respect its detection rules.
- Have readable warning signs.
- Respect scripted safe zones.
- Avoid infinite pursuit loops.
- Reset correctly on Replay.

The initial V4 release SHALL prioritize a manageable number of active Ghosts rather than spawning many enemies simultaneously.

## R13.7 Story compatibility

Only the Primary Rulekeeper Ghost SHALL control the mandatory TENANT/LANDLORD and original Room 213 sight-rule progression.

Additional Ghosts SHALL not change those authoritative rules.

---

# 7. R14 — LEASE RULE EDITOR V2

## R14.1 Core principle

The Lease is the central puzzle interface.

It SHALL remain a physical-looking paper overlay.

It SHALL support:
- Multiple pages.
- Ghost Ink.
- Strike-through.
- Word replacement.
- Clause writing.
- Ruling notes.
- Role badges.
- Contextual actions.
- Animated page changes.

## R14.2 Rule editing interactions

The initial implementation SHALL support:

1. Clicking an actionable word.
2. Striking through an existing word.
3. Replacing it with a designated alternative.
4. Revealing new clauses.
5. Showing Ghost counter-edits.
6. Updating game state after an accepted edit.

Future-compatible editing features MAY include:
- Drag-and-drop word placement.
- Clause reordering.
- Hidden word discovery.
- Insertable words.
- Conditional clauses.

These advanced operations SHALL not be allowed to bypass the original story's required state transitions.

## R14.3 Ghost counter-edit

Every relevant Player edit MAY trigger a Ghost response.

The Ghost response SHALL be:
- Deterministic where required by the puzzle.
- Visually distinct from Player writing.
- Associated with a clear game event.
- Recorded in the Lease history.

The Ghost SHALL not counter-edit at arbitrary times that make a puzzle impossible.

## R14.4 Role badges

TENANT and LANDLORD badges SHALL display the current actor.

Role changes SHALL update immediately and atomically.

The UI SHALL never display a role assignment that differs from the authoritative game state.

## R14.5 Lease usability

The Lease SHALL:
- Support mouse and touch.
- Support keyboard navigation.
- Display current ruling.
- Display available actions.
- Remain readable on mobile.
- Avoid blocking critical scene objects.
- Provide clear action feedback.

---

# 8. R15 — ROOM 213 SURVIVAL & STEALTH

## R15.1 Flashlight

The Player SHALL have access to a flashlight.

Requirements:
- Toggle with F or touch control.
- Optional battery consumption.
- Visible light cone or illumination area.
- Configurable battery capacity.
- Clear battery indicator.
- Flashlight state SHALL reset on Replay.

The flashlight SHALL not override the original Room 213 rule that the Primary Ghost sees the Guest when room lights are ON.

## R15.2 Hiding

Designated locations MAY support hiding.

Examples:
- Wardrobe.
- Under the desk.
- Behind large furniture.
- Dark corners.

When hiding:
- The Player SHALL enter a hidden state.
- Movement SHALL be disabled or restricted.
- Ghost detection SHALL use hiding-specific logic.
- The Ghost MAY investigate the hiding location.
- The Player SHALL be able to leave hiding safely when permitted.

Hiding SHALL not bypass scripted mandatory story events.

## R15.3 Sneaking

Sneaking SHALL:
- Reduce movement speed.
- Reduce footstep noise.
- Use a different animation.
- Affect noise-based Ghost detection.

## R15.4 Sound attraction

The Player MAY generate noise through:
- Running.
- Opening doors.
- Dropping objects.
- Activating devices.
- Interacting with noisy furniture.

Noise events SHALL have a source position and configurable detection radius.

Ghosts capable of hearing SHALL investigate the source.

---

# 9. R16 — CINEMATIC INTRO & TITLE SCREEN

## R16.1 Intro sequence

The game SHALL begin with a cinematic introduction lasting approximately 20–30 seconds.

The intro SHALL include:

**Scene 1 — The Hotel**
- Black screen.
- Rain ambience.
- Slow reveal of the hotel exterior.
- Hotel sign appears.
- Text: "Some places never let their guests leave."

**Scene 2 — The Arrival**
- Camera approaches the hotel.
- Camera enters the lobby.
- Empty reception desk.
- Clock stops at 11:59 PM.
- Text: "Welcome to Hotel Midnight."

**Scene 3 — The Rules**
- Camera focuses on the Guest Ledger.
- A pen moves without a visible hand.
- Room 313 appears in the record.
- Text: "Please follow all hotel regulations."

**Scene 4 — The Warning**
- Camera moves towards a dark corridor.
- Knocking is heard.
- Ghost eyes briefly appear.
- Fade to title screen.

## R16.2 Title screen

The title screen SHALL display:

MIDNIGHT CHECKOUT

Subtitle:

"THE HOTEL REMEMBERS"

Available actions:
- New Game.
- Settings.
- Credits.

Replay MAY return to the title screen or restart gameplay directly.

## R16.3 Horror warning

Before gameplay begins, the game SHALL show:

"This experience contains horror elements, unsettling imagery, sudden sounds and jump scares."

"For the best experience, turn on your sound and adjust your volume to a comfortable level."

"If you are easily frightened, you may choose not to continue."

"Headphones recommended. Play at your own comfort."

The warning SHALL not force users to enable sound.

## R16.4 Start interaction

Audio SHALL begin only after explicit user interaction.

The ENTER HOTEL action SHALL:
- Unlock audio playback.
- Start the selected background music.
- Begin the game sequence.
- Transition into Room 313.

## R16.5 Skip intro

The intro SHALL be skippable.

A visible Skip Intro action SHALL be provided.

Skipping SHALL not skip mandatory gameplay instructions or required puzzle states.

---

# 10. R17 — AUDIO & DYNAMIC SOUND SYSTEM

## R17.1 Audio channels

The audio system SHALL support independent channels:

- Background Music.
- Ambient Environment.
- Sound Effects.
- Ghost Sounds.
- Heartbeat.

Users SHALL be able to control overall volume and mute.

## R17.2 Music direction

| State | Audio direction |
|---|---|
| Intro | Rain, low ambient drone |
| Lobby calm | Vintage piano, subtle clock |
| Room 313 calm | Wind and distant footsteps |
| Ghost nearby | Low-frequency drone |
| Ghost detected | Rising tension music |
| Scare | Knock and distorted sound |
| Room 213 lit | Electrical hum |
| Room 213 dark | Moonlit ambience and distant footsteps |
| Checkout | Bell and sudden musical silence |
| Ending | Slow atmospheric piano |

## R17.3 Dynamic heartbeat

Heartbeat rate SHALL increase with a configurable tension value.

Example:

- Calm: no heartbeat.
- Suspicious: faint heartbeat.
- Ghost nearby: faster heartbeat.
- Pursuit: rapid heartbeat.
- Safe: gradually return to silence.

Heartbeat SHALL never continue after:
- Mute.
- Replay.
- Game completion.
- A defined calm state.

## R17.4 Sound effects

Required sound effects:
- Rain.
- Wind.
- Footsteps.
- Wooden floor creaks.
- Door opening.
- Door closing.
- Knocking.
- Paper movement.
- Pen writing.
- Lease strike-through.
- Ghost whisper.
- Ghost movement.
- Flashlight.
- Bell.
- Floor cracking.
- Falling.
- Landing.
- Chandelier movement.

## R17.5 Spatial audio

Where supported, sound SHALL be positioned according to the source.

Examples:
- Ghost behind the Player.
- Footsteps from the corridor.
- Knocking from the door.
- Whispering from a nearby room.

Audio occlusion MAY reduce or filter sounds when separated by walls.

## R17.6 Audio settings

Settings SHALL include:
- Master volume.
- Music volume.
- Sound effects volume.
- Ambient volume.
- Mute.
- Optional separate heartbeat control.

All settings SHALL work immediately.

No external audio file SHALL be required to autoplay before user interaction.

---

# 11. R18 — CINEMATIC ANIMATION & ENVIRONMENTAL HORROR

## R18.1 Character animation

Player animation states:
- Idle.
- Walk.
- Run.
- Sneak.
- Inspect.
- Interact.
- Knockback.
- Fall.
- Land.
- Exit.

Ghost animation states:
- Idle.
- Float.
- Glide.
- Patrol.
- Turn.
- Observe.
- Chase.
- Attack.
- Disappear.
- Reappear.

Animation transitions SHALL be smooth and state-driven.

## R18.2 Environmental animation

The environment MAY include:
- Flickering lamps.
- Moving curtains.
- Rotating ceiling fans.
- Swinging chandeliers.
- Moving shadows.
- Dust particles.
- Rain on windows.
- Light leaking beneath doors.
- Doors moving slightly.
- Objects shifting after the Player turns away.
- Shadows moving independently of objects.

## R18.3 Mirror horror

Mirrors SHALL support special scripted events.

Examples:
- Reflection does not match the Player.
- Ghost appears in the reflection.
- Reflection moves after the Player stops.
- Reflection shows a different room state.

Mirror events SHALL be deterministic and reset correctly.

## R18.4 Environmental anomalies

The game MAY trigger:
- Portraits changing.
- Photographs showing the Player.
- Clocks moving backwards.
- Doors appearing in different positions.
- Objects disappearing.
- Ghost shadows appearing without a visible Ghost.
- Writing appearing on walls.

These events SHALL be linked to game state and not randomly interrupt critical puzzle actions.

## R18.5 Visual post-processing

Optional visual effects:
- Subtle vignette.
- Controlled film grain.
- Pixel distortion.
- Atmospheric fog.
- Screen-space lighting.
- Light bloom.
- Subtle camera shake.
- Chromatic distortion during specific scripted events.

Effects SHALL be configurable and performance-aware.

---

# 12. R19 — UI, HUD & RESPONSIVE LAYOUT

## R19.1 Main HUD

The HUD SHALL contain:

- Game title or hotel indicator.
- Current floor.
- Player interaction indicator.
- Inventory access.
- Notebook access.
- Lease access.
- Mute toggle.
- Reduced Motion toggle.
- Fullscreen toggle.
- Pause control.

The HUD SHALL not overwhelm the scene.

## R19.2 Desktop layout

Desktop:
- Full-viewport game.
- Top HUD.
- Bottom-left Lease panel.
- Contextual interaction prompts.
- Optional Inventory and Notebook panels.
- Visible keyboard focus.

## R19.3 Mobile layout

Mobile:
- Full-viewport game.
- Bottom Lease drawer.
- Virtual joystick.
- Interaction button.
- Compact HUD.
- Touch-friendly controls.
- Panels that can be opened and closed independently.

## R19.4 Lease drawer

Collapsed drawer MUST still display:
- Latest clause.
- Latest ruling.
- Available action.

Expanded drawer SHALL provide the complete Lease page.

## R19.5 Responsive scene composition

The game SHALL use responsive camera framing rather than simply shrinking all UI.

At 1280 × 720, 390 × 780 and 780 × 390:

- Player SHALL remain visible.
- Primary Ghost SHALL remain visible in required story states.
- Critical doors SHALL remain visible.
- Important interactive objects SHALL remain reachable.
- UI SHALL not obstruct mandatory gameplay.

## R19.6 Fullscreen

Fullscreen SHALL affect the game container only.

Fullscreen changes SHALL not reset:
- Player position.
- Ghost position.
- Puzzle progression.
- Lease state.
- Inventory.
- Camera story state.

Fullscreen failure SHALL be handled gracefully.

---

# 13. R20 — ACCESSIBILITY & PLAYER COMFORT

## R20.1 Reduced Motion

Reduced Motion SHALL disable or reduce:
- Camera shake.
- Sudden camera movement.
- Non-essential zoom effects.
- Intense Ghost lunges.
- Excessive screen distortion.
- Unnecessary animated particles.

The original R2 still-face scare requirement SHALL be preserved.

## R20.2 Audio accessibility

The game SHALL:
- Allow complete mute.
- Provide volume settings.
- Avoid requiring audio to solve mandatory puzzles.
- Provide visual indications for important sound-based events.

## R20.3 Visual accessibility

- Interactive text SHALL be readable.
- Important actions SHALL not rely on colour alone.
- Focus indicators SHALL be visible.
- Essential text SHALL have sufficient contrast.
- UI SHALL support keyboard navigation.

## R20.4 Motion and input

All major actions SHALL work without requiring precise mouse movement.

Touch controls SHALL be large enough for practical use.

The game SHALL pause or provide a safe state when the browser tab becomes hidden.

---

# 14. R21 — GAME STATE, EVENT SYSTEM & TECHNICAL ARCHITECTURE

## R21.1 Single authoritative state

The game SHALL use a central authoritative game state.

The UI, Lease, Player, Ghost AI, animation system and audio system SHALL read from or respond to this state.

No independent UI element SHALL directly modify critical story variables.

## R21.2 Suggested state structure

The implementation SHOULD organize state into:

- RunState.
- PlayerState.
- FloorState.
- LeaseState.
- RoleState.
- GhostState.
- DoorState.
- LightingState.
- InventoryState.
- EvidenceState.
- CameraState.
- AudioState.
- AccessibilityState.
- EventState.

## R21.3 Event-driven architecture

Important actions SHALL emit controlled game events.

Examples:
- DOOR_UNLOCKED.
- CLAUSE_2_WRITTEN.
- SCARE_STARTED.
- SCARE_COMPLETED.
- SIGNATURES_SWAPPED.
- TENANT_BOUNCED.
- CLAUSE_3_WRITTEN.
- FLOOR_OPENED.
- PLAYER_LANDED.
- LIGHTS_DISABLED.
- PLAYER_ESCAPED_ROOM.
- CHECKOUT_SIGNED.
- GHOST_RECORD_WRITTEN.
- GAME_COMPLETED.

Each mandatory event SHALL have:
- Preconditions.
- State changes.
- Trigger action.
- Completion condition.
- Duplicate-event protection.

## R21.4 Timer management

All delayed actions SHALL use a managed timer or scheduler system.

The system SHALL support:
- Scheduling.
- Cancellation.
- Run identifiers.
- State validation before execution.
- Cleanup on Replay.

No unmanaged delayed callback SHALL be allowed to modify a new run.

## R21.5 Animation lifecycle

Animations SHALL be associated with their owner and state.

Replay SHALL cancel all active animations.

Animations SHALL not continue after their relevant entity is removed or its floor is deactivated.

## R21.6 State validation

Illegal transitions SHALL be rejected.

Examples:
- Cannot sign out before reaching the Lobby.
- Cannot trigger the Room 213 light puzzle in Room 313.
- Cannot open the floor hole before clause 3 is complete.
- Cannot activate a completed scare again.
- Cannot trigger checkout twice.

## R21.7 Suggested implementation structure

The project SHOULD use modular architecture.

Suggested modules:

```text
src/
  app/
    Game.ts
    GameState.ts
    GameEvents.ts
    GameConfig.ts

  core/
    EventBus.ts
    StateMachine.ts
    TimerManager.ts
    AnimationManager.ts
    InputManager.ts

  world/
    WorldManager.ts
    FloorManager.ts
    CollisionSystem.ts
    Pathfinding.ts
    CameraController.ts

  entities/
    Player.ts
    Ghost.ts
    GhostManager.ts
    InteractiveObject.ts

  ai/
    GhostAI.ts
    DetectionSystem.ts
    NoiseSystem.ts
    PatrolSystem.ts

  systems/
    LeaseSystem.ts
    PuzzleSystem.ts
    InventorySystem.ts
    EvidenceSystem.ts
    AudioManager.ts
    LightingSystem.ts
    HorrorDirector.ts

  scenes/
    IntroScene.ts
    Room313.ts
    Room213.ts
    Lobby.ts

  ui/
    HUD.ts
    LeasePanel.ts
    InventoryPanel.ts
    NotebookPanel.ts
    SettingsPanel.ts
    PauseMenu.ts
    MobileControls.ts

  assets/
    sprites/
    textures/
    audio/
    fonts/
    animations/

  styles/
```

This is a suggested structure, not a requirement to create empty files. Modules SHALL only be added when they have actual functionality.

---

# 15. R22 — REPLAY, RESET & DETERMINISTIC BEHAVIOUR

Replay SHALL restore the complete initial state.

The reset system SHALL include:

**Player**
- Position.
- Direction.
- Animation.
- Movement lock.
- Inventory.
- Hiding state.

**Ghosts**
- Position.
- Type.
- AI state.
- Detection state.
- Patrol progress.
- Active animations.
- Story triggers.

**Environment**
- Lights.
- Doors.
- Floor damage.
- Holes.
- Props.
- Interactive objects.

**Lease**
- All pages.
- All clauses.
- Role assignments.
- Ghost Ink.
- Ruling notes.
- Action availability.

**Systems**
- Timers.
- Audio.
- Heartbeat.
- Camera.
- Particle effects.
- Horror events.
- Evidence.
- Puzzle state.

Replay SHALL increment a run identifier.

Every pending event SHALL verify that it belongs to the active run before execution.

No event from a previous run may modify the current run.

---

# 16. R23 — PERFORMANCE & STATIC BUILD

## R23.1 Performance

The game SHALL:
- Avoid unnecessary per-frame allocations.
- Reuse animation and particle resources where practical.
- Dispose of inactive floor resources appropriately.
- Avoid duplicate animation loops.
- Avoid duplicate audio playback.
- Limit active Ghost AI updates.
- Use efficient collision and pathfinding.
- Support configurable rendering resolution.

## R23.2 Rendering

The game SHALL maintain consistent pixel-art rendering.

Nearest-neighbour filtering SHALL be used where appropriate.

The rendering resolution MAY be lower than the display resolution.

The game SHALL avoid unnecessary expensive post-processing.

## R23.3 Asset management

All game assets SHALL be locally available or included in the project.

Critical gameplay SHALL not depend on third-party APIs.

Audio and image assets SHALL have appropriate loading and fallback handling.

## R23.4 Build requirements

The project MUST:
- Install using the documented package manager.
- Build with `npm run build`.
- Produce a static deployable output.
- Have no missing imports.
- Have no missing required assets.
- Have no fatal runtime errors.
- Support direct deployment to a static hosting provider.

## R23.5 Loading screen

The game SHALL display:
- Hotel Midnight branding.
- Loading progress where available.
- Subtle animated atmospheric background.
- Asset loading status.

The game SHALL not start until critical gameplay assets are ready.

Optional decorative assets MAY load progressively.

---

# 17. R24 — ACCEPTANCE TESTS

All tests SHALL be executable manually or through automated tests where practical.

## A. Original story tests

| Test | Expected result |
|---|---|
| Load game | Room 313 and LOCKED Lease appear |
| Click LOCKED | Door opens and UNLOCKED appears |
| Wait approximately 1 second | Ghost clause appears |
| Complete Ghost writing | Scare triggers |
| Complete scare | Ghost behind Player; two actions appear |
| Try door | Guest is blocked |
| Swap signatures | Roles exchange |
| Try with Ghost as TENANT | Ghost is blocked; Player moves towards door |
| Complete clause 3 | Floor opens and Player falls |
| Land in Room 213 | Correct page and Ghost appear |
| Walk while ON | Ghost blocks Player |
| Activate ON | Lights go OFF; Ghost leaves exit |
| Escape through exit | Ghost rewrites OFF to ON |
| Arrive Lobby | Ledger and Sign out appear |
| Sign out | Signature, stamp and bell appear |
| Complete checkout | Ghost record appears; front door opens |
| End sequence | All floors visible; Replay focused |

## B. Movement tests

| Test | Expected result |
|---|---|
| WASD movement | Player moves correctly |
| Arrow movement | Player moves correctly |
| Click floor | Player follows a valid path |
| Click behind furniture | Pathfinding avoids obstacle |
| Click wall | Player does not cross wall |
| Move to door | Correct door interaction |
| Hold movement during scare | Player remains locked |
| Mobile joystick | Player moves correctly |
| Replay during movement | Movement and pathfinding reset |

## C. Investigation tests

| Test | Expected result |
|---|---|
| Approach object | Interaction indicator appears |
| Press E | Object inspection opens |
| Click object | Correct interaction opens |
| Inspect mirror twice | Contextual response changes where scripted |
| Collect clue | Notebook updates |
| Open Notebook | Discovered evidence appears |
| Combine valid clues | Correct result appears |
| Combine invalid clues | No broken state |
| Replay | All evidence resets |

## D. Ghost AI tests

| Test | Expected result |
|---|---|
| Watcher patrol | Follows designated patrol route |
| Watcher detects Player | Enters detection behaviour |
| Player hides | Detection changes according to rules |
| Player makes noise | Hearing Ghost investigates source |
| Floater moves | Can pass designated ground obstacles |
| Mimic appears | Imitation behaviour activates |
| Rulekeeper encounters Lease | Correct counter-edit occurs |
| Ghost loses target | Enters search or return state |
| Replay | All Ghosts return to initial states |

## E. Audio tests

| Test | Expected result |
|---|---|
| Start game | Audio starts after user interaction |
| Mute | All audio becomes silent |
| Unmute | Audio resumes appropriately |
| Ghost nearby | Tension audio changes |
| Calm state | Heartbeat stops |
| Replay | Old audio loops stop |
| Background music | Correct track for active scene |
| Reduced volume | All channels respect volume settings |

## F. Layout tests

Test at:

- 1280 × 720.
- 390 × 780.
- 780 × 390.

Verify:
- Player visibility.
- Ghost visibility.
- Door visibility.
- Lease placement.
- HUD placement.
- Touch controls.
- No essential interaction covered by UI.
- No horizontal overflow.
- No unreadable text.
- Fullscreen progress preservation.

## G. Accessibility tests

Verify:
- All main actions work by keyboard.
- Focus rings are visible.
- Reduced Motion works.
- Mute works.
- Intro can be skipped.
- Scare is safe under Reduced Motion.
- Audio is not mandatory for puzzle completion.
- Mobile interaction does not require a keyboard.

## H. Replay and stability tests

Test Replay during:
- Intro.
- Door opening.
- Ghost writing.
- Scare.
- Player movement.
- Ghost chase.
- Floor collapse.
- Room 213 darkness.
- Checkout animation.
- Final cinematic.

Expected result:

Every test SHALL restore the initial state without delayed events, duplicate Ghosts, stuck animations, broken audio or invalid game progression.

---

# 18. R25 — PRIORITY & IMPLEMENTATION PHASES

The developer SHALL implement the game in controlled phases.

Do not attempt to build every feature simultaneously.

## Phase 1 — Core Game Foundation

Priority: Critical.

- Three.js setup.
- Fullscreen canvas.
- Pixel-art rendering.
- Top-down camera.
- Three floor scenes.
- Player movement.
- Keyboard controls.
- Mouse-click pathfinding.
- Collision.
- Basic interactive objects.
- Original R1–R9 progression.
- Central game state.
- Replay/reset system.

**Exit condition:** The original story can be completed from beginning to end without softlocks.

## Phase 2 — Lease & Detective Systems

Priority: Critical.

- Complete Lease UI.
- Rule editing.
- Ghost Ink.
- Role badges.
- Interactive object inspection.
- Inventory.
- Notebook.
- Evidence collection.
- Clue relationships.
- Mobile interaction.

**Exit condition:** The player can explore, investigate and complete the original Lease puzzles.

## Phase 3 — Ghost AI & Survival

Priority: High.

- Primary Rulekeeper AI.
- Watcher.
- Floater.
- Mimic.
- Patrol.
- Detection.
- Line of sight.
- Noise detection.
- Chase and search.
- Hiding.
- Sneaking.

**Exit condition:** Different Ghosts behave independently and do not break story progression.

## Phase 4 — Cinematic Horror

Priority: High.

- Intro cinematic.
- Title screen.
- Horror warning.
- Dynamic music.
- Ambient audio.
- Heartbeat.
- Ghost audio.
- Lighting effects.
- Mirror events.
- Environmental anomalies.
- Floor collapse cinematic.
- Checkout cinematic.

**Exit condition:** The game delivers a consistent cinematic horror experience.

## Phase 5 — Polish & Release

Priority: Critical before release.

- Responsive layout.
- Fullscreen.
- Mobile controls.
- Accessibility.
- Reduced Motion.
- Audio settings.
- Performance.
- Loading screen.
- Browser compatibility.
- Replay stress tests.
- Static production build.

**Exit condition:** The project builds and runs successfully on supported desktop and mobile browsers.

---

# 18A. R26–R30 — HALLOWEEN NIGHT (added to V4)

# R26 — HALLOWEEN THEME & SEASONAL ATMOSPHERE

1. THE entire game SHALL follow a Halloween Night theme.
2. THE story date SHALL remain October 31, 1987.
3. THE visual palette SHALL use midnight blue, dark purple, pumpkin orange, muted blood red and candle gold.
4. Every floor SHALL contain unique Halloween decorations.
5. The hotel exterior SHALL feature a full moon, bats, twisted trees, fog and jack-o'-lanterns.
6. Halloween decorations SHALL be interactive where appropriate.
7. Environmental Halloween animations SHALL include flying bats, flickering pumpkins and moving shadows.
8. Halloween decorations SHALL not obstruct collision, navigation or mandatory interactions.

# R27 — HALLOWEEN INTERACTIVE EVENTS

1. The game SHALL support Halloween-specific events.
2. Interactive pumpkins MAY contain hidden clues.
3. Candy baskets MAY reveal special items.
4. A Black Cat NPC SHALL be available for investigation.
5. The Black Cat MAY guide the Player towards hidden evidence.
6. Halloween events SHALL be linked to game state.
7. Optional Halloween events SHALL not block main progression.
8. All Halloween events SHALL reset on Replay.

# R28 — HALLOWEEN CINEMATIC INTRO

1. The introduction SHALL begin with a glowing Halloween full moon.
2. Bats SHALL fly across the moon.
3. The camera SHALL reveal Hotel Midnight.
4. Fog SHALL surround the hotel exterior.
5. A vehicle SHALL arrive outside the hotel.
6. The Player SHALL enter the hotel.
7. The hotel entrance SHALL close behind the Player.
8. The reception bell SHALL ring without interaction.
9. The Guest Ledger SHALL automatically reveal Room 313.
10. The title sequence SHALL display:

    HOTEL MIDNIGHT

    OCTOBER 31, 1987

11. The intro SHALL be skippable.
12. All transitions SHALL respect Reduced Motion.

# R29 — HALLOWEEN AUDIO

1. Background music SHALL use an original Halloween-inspired atmospheric soundtrack.
2. Audio SHALL include wind, bats, distant owls, clock chimes and Halloween ambience.
3. The Lobby SHALL have unique Halloween music.
4. Special Halloween events SHALL trigger unique audio.
5. All audio SHALL respect Mute and volume settings.
6. Audio SHALL not autoplay before user interaction.

# R30 — HALLOWEEN ENVIRONMENTAL STORYTELLING

1. Hotel decorations SHALL reveal clues about the hotel's history.
2. Halloween photographs MAY contain hidden Guests.
3. Decorations MAY change after Ghost encounters.
4. Portraits MAY react to Player movement.
5. The hotel SHALL feel increasingly supernatural as the Player progresses.
6. The final cinematic SHALL reinforce the October 31, 1987 mystery.

---

# 19. OUT OF SCOPE FOR V4

Unless specifically approved, do not implement:

- Additional playable floors beyond the three original floors.
- Online multiplayer.
- Cloud saving.
- Account registration.
- Voice chat.
- User-generated content.
- Real-time generative AI conversations.
- Procedural story generation.
- Player-controlled free camera.
- Unrestricted open-world exploration.
- Multiple branching main-story campaigns.

Additional Ghost behaviour and optional investigation content are in scope, but must remain manageable within the original three-floor structure.

---

# 20. DEFINITION OF DONE

Midnight Checkout V4 is complete when:

1. The complete original Room 313 → Room 213 → Lobby story works.
2. The Player can move using WASD and mouse-click navigation.
3. Collision and pathfinding work correctly.
4. The Player can investigate interactive environmental objects.
5. Inventory and Notebook work.
6. Evidence can be collected and reviewed.
7. Multiple Ghost types have distinct behaviours.
8. The Primary Rulekeeper retains the original puzzle logic.
9. The Lease remains the central rule-editing mechanic.
10. The cinematic introduction works.
11. Background music and dynamic horror audio work.
12. Environmental animations and lighting work.
13. Desktop and mobile layouts work.
14. Reduced Motion and Mute work throughout the game.
15. Replay completely resets all game systems.
16. The game passes the required viewport and progression tests.
17. `npm run build` succeeds.
18. The final output is deployable as a static website.

**Final quality requirement:**

The finished game must feel like a complete interactive horror experience, not a static story with a few clickable buttons.

Players must be able to explore, investigate, move, hide, observe Ghost behaviour, discover evidence and manipulate the hotel's supernatural rules.

The Lease remains the heart of the experience.

The hotel, Ghosts, sound, lighting and environment exist to make every rule feel dangerous.

---

# 21. DEVELOPER / AI CODING AGENT EXECUTION INSTRUCTIONS

When implementing this specification:

1. Inspect the existing project before changing files.
2. Identify the existing framework, Three.js setup, dependencies and assets.
3. Preserve working R1–R9 functionality.
4. Do not replace existing mechanics with mock interactions.
5. Do not implement visual placeholders as if they were completed gameplay.
6. Implement one phase at a time.
7. Keep the project runnable after each phase.
8. Use reusable systems instead of duplicating Ghost, interaction or animation logic.
9. Use explicit game states and event validation.
10. Ensure all delayed actions can be cancelled on Replay.
11. Do not introduce unnecessary dependencies.
12. Do not require external APIs for core gameplay.
13. Do not leave TODOs for mandatory features.
14. Test desktop and mobile interactions.
15. Run `npm run build` after implementation.

After each phase, report:

- Features completed.
- Files created or modified.
- Known limitations.
- Tests performed.
- Build result.
- Remaining tasks.

Do not claim a feature is complete until its actual interaction and acceptance test work.

**Most important:** Do not sacrifice the original puzzle logic for visual effects. A beautiful horror scene that cannot be completed is not an acceptable implementation.

**END OF MIDNIGHT CHECKOUT V4 REQUIREMENTS**

---

# 20. V5 — "THE HOTEL WANTS YOU TO STAY" (approved additions)

The owner approved V5 on 2026-12-03 after play feedback: the game was too easy, the atmosphere could be scarier, the view could move around the rooms, and the hotel could have more floors and puzzles. The items below lift these V4 limits: section 19 "additional playable floors" and "player-controlled free camera" (only the stepped rotation in R32), R13.6 "a touch never hurts" (Hunt mode only), and "completable from the lease alone" (Story mode only, see R34.4).

## R31 — Danger: candles, checkpoints, the checkout clock (V5.1)
1. A new game SHALL offer two difficulties on the title screen: **Hunt** (default) and **Story**. The choice is kept between visits and by Replay.
2. In Hunt mode the Guest SHALL have three candles (lives), shown with the hotel clock in the top bar.
3. A Ghost that reaches the Guest SHALL put out one candle, with a grace period of at least 2 s before the next can go out. Nothing SHALL put out a candle during a scripted beat.
4. When the last candle goes out the Guest SHALL be sent back to the arrival on the current floor (a checkpoint saved when the floor is entered), with three candles. Evidence, items, insights and the clock SHALL be kept. Floor 313 has no checkpoint: being caught there starts the floor again.
5. Hunt mode SHALL have a checkout clock: hotel time runs from 12:02 AM to 1:00 AM over 12 real minutes, only during play (not before play, not after signing out, not while paused or caught). The clock turns red in the last two real minutes and a warning is shown once.
6. At 1:00 AM the night SHALL end ("The front desk is closed. Room 313 is yours now, for good."), with Replay.
7. Story mode SHALL have no candles, no clock and no extra Ghosts; nothing can hurt the Guest.
8. All of this SHALL reset on Replay and be covered by tests.

## R32 — Turning the room (V5.2)
1. The Player MAY turn the view between three fixed angles around the room (left 20°, centre 45°, right 70°) with Q / R (E is already Inspect) or two on-screen buttons. This is not a free camera. (Full 90° turns were considered and rejected for now: each room is a diorama with two walls, and the open sides would show through; it would need every wall-mounted prop rebuilt.)
2. The turn SHALL ease over about 0.6 s (a cut with reduced motion). The door, the Player and any Ghost stay in view from every angle. Movement keys stay screen-relative to the current angle.
3. No mandatory interaction SHALL depend on the angle.
4. Story beats MAY move the camera on their own (a slow orbit at the fall and at checkout). Reduced motion SHALL use cuts instead.

## R33 — Atmosphere (V5.2)
1. Lights MAY fail for a few seconds (ramped, never a flash), leaving only the flashlight and candles.
2. Dust in the light, low fog, controlled film grain, and figures at the edge of the screen that are gone when you look.
3. Sounds from outside the view (knocks, footsteps, whispers) using the spatial audio of R17.5.
4. Still one full-screen scare per run; smaller scares MAY happen elsewhere but never fill the screen.

## R34 — A puzzle on every floor (V5.3)
1. Each floor SHALL have one puzzle that gates its exit in Hunt mode: 313 a four-digit lock on the nightstand drawer that holds the pen you need to swap signatures (the clock: 12:02), 213 a fuse box the lamp is wired to (the maintenance tag names circuit C; a wrong switch flares the lamp, the ghost sees you and a candle goes out), lobby the 1987 signature to trace on a 3 x 3 grid (pressed into the ledger page, seen on a second look).
2. Every puzzle SHALL be solvable from clues on its own floor, be fair to keyboard, mouse and touch, and give a hint after repeated failure.
3. Puzzle state lives in the machine ctx, changes through validated events, and resets on Replay.
4. Story mode SHALL keep the original lease-only path through R1–R9.

## R35 — More floors (V5.4)
1. Hotel Midnight SHALL grow to six floors: Roof, 4F Ballroom, 3F Room 313, 2F Room 213, 1F Lobby, B1 Archive.
2. Roof: the full moon, crows, the water tank; the night starts here and the first fall leads down.
3. 4F Ballroom: the 1987 Halloween ball frozen in time; costumed figures that move only when you look away; a dance-floor light puzzle. It opens the night: New Game and Replay start here (built in V5.4a, see tasks). The Roof is folded into the ballroom windows for now; a separate roof floor is not planned.
4. B1 Archive (boiler room and records): the truth about the 1987 disappearance; reachable only with the key evidence; it unlocks the true ending.
5. Each new floor SHALL follow the same rules: a checkpoint, a lease page or ledger, decorations, a black cat, at least one Ghost, Replay safety.

## R36 — Endings (V5.4)
1. Endings: checked out (the original), closing time (R31.6), and the true ending in B1 when the case is solved. Built: the key is in the night porter's diary (the case's password clue); burning the 1987 lease in the boiler frees the ghost.

## R37 — Website, game and guide; installable app (V5.7)
1. The site SHALL have three entry points from one static build: the website at `/` (what the game is, the floors, the ghosts, links), the game at `/play/`, and the player's guide at `/guide/`. All paths SHALL be relative, so the build works on a custom domain and under `<user>.github.io/<repo>/`.
2. The game SHALL be installable (PWA): a web app manifest that opens `/play/` fullscreen and in landscape, icons drawn in code (`scripts/make-icons.mjs`), iOS home-screen tags.
3. Safari on iPhone and iPad cannot go fullscreen from a page: the warning screen SHALL show how to add the game to the Home Screen (until dismissed, or once installed), and SHALL NOT claim that ENTER HOTEL goes fullscreen there. Browsers with an install prompt SHALL get an Install app button on the title screen.
4. A service worker MAY cache the game for offline play. It SHALL be network-first (a new version is always used when online) and only cache same-origin requests.

## R38 — Phones on their side (V5.7)
1. On a touch screen in landscape the joystick SHALL sit bottom-left (left thumb) and the lease card and Inspect bottom-right (right thumb); they SHALL NOT overlap each other, the status bar or the top bar.
2. The top bar SHALL keep only pause and the view buttons there (sound and motion stay in the pause menu); the camera SHALL fit the room into the space beside the lease card.
3. Every overlay SHALL stay inside the safe area (notches, rounded corners, the home indicator).

## R39 — The player's guide (V5.7)
1. A guide (VitePress, English and Chinese) SHALL explain how to play, the controls, each floor, the ghosts, the case file and the endings, with hints that go from gentle to the answer only when opened.
2. Answers in the guide SHALL match the game data (puzzle answers, evidence locations, insight combinations).

