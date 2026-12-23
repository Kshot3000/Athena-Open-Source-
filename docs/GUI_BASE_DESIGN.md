# Athena's screen — the Constellation

**The Constellation is Athena's only view.** Owner's ruling, 2026-12-22:
"This should be her only viewing mode", and graphical and functional work
builds on it as the baseline. The baseline picture is
[`desktop-constellation.jpg`](../council/reviews/athena-hears-1/desktop-constellation.jpg);
the current screens are in
[`council/reviews/athena-hologram-1/`](../council/reviews/athena-hologram-1/).

How it is put together (reworked 2026-12-22, ATHENA-PRESENCE-3D-1, at the
owner's request to make it the most impressive screen there is):

- The app opens straight into it. It is the page itself, so there is no home
  to go back to and no close button. The stage is the whole window.
- Center: **Athena, a starlight hologram** (ATHENA-HOLOGRAM-1, owner
  2026-12-22: "she should be a starlight hologram complete" and "you can not
  leave her head a statue"), floating in three dimensions among the orbits with
  the living core before her. All of her is light: face, hair, crown, owl and
  gown. She looks at the tool she is using, the orb he points to or his
  pointer, she blinks, and her lips move only with the voice that is really
  playing. Her face is the owner's choice of 2026-12-22,
  "Blue light": her own painting, every line of it kept, in one blue light
  with gold in the seams. The same day he asked for her head to be
  "holographic like her body", so it is clear where the painting is dark, with
  lines of light and stars in it. The finer picture of her head is
  `athena-face.webp` (`release/derive_athena_face.py`). Whatever her state,
  she stays blue: a state colours the light around her, never her skin. Two
  redrawn, smoother faces were rejected, so show him pictures before changing
  it. Her gown moves, a
  veil of light hangs behind her, and her hands open as she speaks or reach to the tool she is
  using (`gestureOf`). Light rises from below her and rays from her crown swell with
  sound. No Greek-key rings. `ui/statue.mjs` gathers her stars from her own
  painting and a relief sculpted from it (`release/derive_athena_relief.py`);
  the painting itself is unchanged and stands in when WebGL 2 is missing.
- **Phones have their own home screen** (PHONE-ORB-1, owner 2026-12-23: "just
  the orb in the center ... planet Earth all glowing blue ... something simple
  that doesn't take a lot of hardware to run"). On Android `ui/olympus.mjs`
  sets `data-simple` and draws only `ui/earth-orb.mjs` over a still picture of
  Olympus: no figure, galaxy, orbits or orbs, no flights and no
  `backdrop-filter`. A touch on the planet talks to her; everything else is in
  Find, in the menu or asked for. Do not add moving things to it. Both pictures
  come from `release/derive_phone_home.py`. It is checked at the two shapes of
  a Galaxy Z Fold7 by `tests/olympus-browser.mjs`. What follows is the PC.
- **The sky is a living galaxy** (`ui/cosmos.mjs`) with her at its heart, lying
  in the plane of the orbits, so turning the stage turns all of it. Her real
  voice rolls outward through its stars.
- **Every orb is a little living world** (`ui/worlds.mjs`) with its icon in the
  middle and its name beside it. What a world is made of follows what it opens
  (`BY_MARK`; add a line for a new app), its air keeps the colour of its type,
  and it is lit by the core. Without WebGL 2 the glass orbs stand in.
- **Orbits are streams of light** (`drawOrbit` in `ui/olympus-sky.mjs`). Every
  orb leaves a glowing wake along its own ring.
- **Smooth, and light on graphics memory** (SMOOTH-1). She takes roughly 60 MB
  of graphics memory on a full HD PC screen (estimated from what is allocated,
  not measured on a card). An open 3D view adds roughly 30 to 220 MB. Twenty
  seconds after a view closes it gives that back (`restWhenClosed` in
  `ui/rest.mjs`; every new 3D view must call it, `tests/rest.test.mjs` checks). Its loop asks
  `createViewPace` in `ui/pace.mjs` before it draws, so fast screens skip
  frames, slow PCs get fewer pixels, and it gives way while she answers.
  `tests/views-browser.mjs` opens them all and prints how much each one draws.
  Under a full-screen view she is not drawn; behind an open panel she is drawn
  30 times a second, and also after two minutes with nobody there.
- **One frame for every full-screen view** (VIEW-FRAME-1, `ui/view-frame.mjs`,
  `ui/view-frame.css`). From 1100 pixels wide a view opens beside the tabs,
  which stay usable; below that it covers the window. One view is open at a
  time. "Back to chat" stands top left and goes to the chat; Escape goes back
  to the page the view was opened from. A view still calls `showModal()` and
  listens for `cancel` and `close`. Sizes in a view are written as
  `calc(N*var(--a-px))`, where N is the size on a laptop, so it keeps its
  proportions on a large screen; colours and type come from `design.css`. The
  pictures on the cards are captures of the views themselves
  (`ui/assets/abilities`).
- **Phones** (`ui/light.mjs`, `ui/light.css`). On Android the page carries
  `data-light="on"`, whatever the width, because a folding phone changes it.
  A view then draws at most 1.25 dots per page pixel and 30 pictures a second,
  without glow, blur or idle drifting: nothing changes, nothing is drawn. While
  she answers it is held to one picture a second, and half a second after it is
  closed its memory is freed. Real places, In your room and hand control are too
  heavy for that, so a phone does not offer them and she says so when asked.
  A new view takes `pixelsFor(phone, …)` and draws only when something changed;
  `SIZES=fold-closed,fold-open node tests/views-browser.mjs` checks it.
- **A new layer never waits for the driver** (SMOOTH-2). Hand its shaders over
  with `kindle`, wait for them with `burning`, and give it back after a lost
  graphics chip with `rekindle` (all in `ui/kindle.mjs`). When a model takes all
  of the chip's memory her painting stands in, and she returns by herself.
- When the app opens, the stars of the sky stream together and form her. With
  motion off she is simply there.
- Her stars move with real sound: her voice travels out from her heart, the
  owner's travels in. Silence sends nothing.
- While a tool runs, some of her own stars fly to its orb and back.
- **Answers are scenes** (ANSWER-SCENES-1). Ask for the weather or a price and
  she steps aside: the answer floats beside her, her own stars draw its line,
  and a forecast changes the sky. `ui/answer-scene.mjs` turns a finished lookup
  into a plain scene; add a kind to `sceneOf` and it appears the same way.
  Only one of the conversation and a scene is open at a time. Every number has
  its source and time, and a lookup that still needs permission asks first.
- **One universe** (`ui/flight.mjs`). A full-screen view is a place in her sky:
  opening it flies into its orb and closing it flies back out. Any dialog with
  the class `pulse` gets this by itself when its id matches its `nav-` button.
- **Soft sounds** (`ui/tones.mjs`): she forms, she reaches for a tool, an
  answer reaches her, something is remembered, a flight. Only real events make
  a tone, a failed step is silent, and nothing plays while she speaks or
  listens. "Mute sounds" is in the menu.
- While she works, light runs from the core to every orb the running tool call
  really touches (`ui/light-trails.mjs`) and comes back with the answer. A
  failed step sends nothing back. A new memory gets one pulse of light.
- Top left: her name, her true state and her greeting. Top right: **Find** and
  the menu. Nothing else is on screen until it is needed.
- **Find** opens everything as a list with search, filters and view controls.
- Foot: one Ask bar with a "+" menu (photos, text, skills, folders) and Talk.
  Once there is a conversation it stands beside her, and she and the orbits
  glide over to make room. On a phone it is a sheet.
- Approvals, refusals, faults and opened items appear on a card at the right.
- The menu button holds conversations, settings and system screens. Every
  screen opens over the Constellation and closes back to it.
- `ui/pace.mjs` keeps it smooth: a slow PC gets fewer pixels and
  goes without the glow, never less motion, and draws less often while she answers. Phones get a lighter mesh, fewer stars and paced frames.

**New features open from here.** Add an entry to `READY_TOOLS` in
`ui/tool-library.mjs` and it becomes an orb; give it a mark in
`ui/assets/olympus/app-<name>.svg` and a line in `MARKS` in
`ui/olympus-entities.mjs`. Do not add a second home.

**Athena can open a view herself** (SHOW-VIEW-1). The local model has one tool
for it, `show_view`, so a question that names no view still brings up the right
one. To let her open a new view, add it to `VIEWS` and `openView` in
`ui/view-tool.mjs`, and to `VIEW_NAMES` and the `show_view` description in
`src-tauri/src/agent_tools.rs`. A subject the view does not hold must fail
before anything opens, and one that leaves the device must ask first.

Words stay truthful: no invented entities, model states or telemetry.
Listening shows only while the microphone is capturing, and the Aegis shield
only on a real Aegis event. Owner's design rules for motion and accessibility
are in [CONSTELLATION_LAYOUT.md](CONSTELLATION_LAYOUT.md).

**Everything that opens over it** (PANELS-1) shares one look, kept in
`ui/panels.css`: panes of glass lit from their edges, gold Cinzel titles, round
close buttons, and her galaxy (`assets/olympus/galaxy-still.webp`, a still of
`cosmos.mjs`) drifting slowly behind the full-screen views. A new view gets it
from the classes `pulse` and `pulse-panel`; add its own class to the lists in
`panels.css` for the galaxy. Her portrait there is
`assets/goddess/athena-hologram-face.webp`, a still of `statue.mjs`: draw both
again when she or the galaxy changes. Nothing drifts with motion off, and high
contrast removes the galaxy.

Proof: `node tests/olympus-browser.mjs <folder>` in `apps/athena-aegis`
drives the page in Chromium and files captures.

---

# History: the 2026-12-07 base GUI (retired 2026-12-22)

Everything below describes the earlier home screen and is kept as a record.

## THE BASE GUI — Kyle's canonical design (2026-12-07)

**The single source of truth for the application's graphical user
interface is the reference image
[`docs/design/go-to-gui-reference.png`](design/go-to-gui-reference.png)**
(Kyle's own file, named by him `THE_GO_TO_GUI.png`).

Kyle's ruling (2026-12-07 15:08 CST, stated repeatedly and
emphatically): **"THIS IS THE GO TO BASE GUI. TAKE YOUR TIME AND
MAKE IT EXACTLY LIKE THIS."** Every future UI change — layout,
composition, proportions, stage geometry — is judged against this
image. A change that drifts the app away from this design is a
defect, however green the test suite is. Prior stills
(windows-blocked-v3 and the other approved previews) are superseded
by this image wherever they differ.

The reference shows the **blocked state**. The **idle state** is the
identical skeleton with three subtractions: the Aegis card is absent
from the Inspector (Aegis appears only on a security event — the
no-tab rule), the halo carries no red outer ring, and the denied
strip under the stage is absent. Everything else sits in the same
slots at the same proportions in both states.

## The label ruling (Kyle, 2026-12-07 15:09 CST)

The design is exact; **the words stay truthful**. Four label
strings in the reference are prototype fiction and are NOT copied:

1. **Model block (top bar, right):** the real shipping model and
   the real load state — Qwen3.5-4B, with its true state word
   (e.g. "Default · Not loaded" only when the default model is in
   fact not loaded). Never "Qwen4-35B-A3B".
2. **Footer strip:** the real systems line ("ATHENA AEGIS SYSTEMS ·
   LOCAL INTELLIGENCE") and the real editions ("Windows ·
   Android"). Never "DESIGN PROTOTYPE", never "Developer Edition"
   (the dev edition was abolished 2026-12-07).
3. **Stage caption chip (bottom-left of the stage):** a truthful
   statement of the real object/sensor state in the same slot —
   never "Example objects · No live sensor or model".
4. **Composer subline:** a truthful statement of the real
   connection state in the same slot — never "Scripted design
   preview…".

These four strings live behind **one clearly-marked constants
block** in `apps/athena-aegis/ui/app.js` (`GUI_LABELS`), so any of
them can be corrected in a one-line edit. Same positions, same
typography — honest words.

## The design-seat rule (Kyle, 2026-12-07 15:10 CST)

**Once the app is restored to this canonical GUI, ALL
graphic/image-related design jobs belong to Sol's seat.** Muse
implements, wires, and maintains parity with this canonical
reference — new graphic/image design work (new artwork, new visual
treatments, restyles) routes to Sol, not Muse. Implementation work
that holds the app to this reference (layout, proportions, state
wiring, parity tests) remains Muse's.

## Measured proportions (from the reference, 1440×807)

Measured from the reference pixels, not eyeballed. Fractions are of
the full window unless stated.

| Element | Measurement |
| --- | --- |
| Top bar | height ≈ 8.4% of window height; medallion + ATHENA / LOCAL INTELLIGENCE left, edition chip beside it; right side = two-line model block (model name over state line, right-aligned) + Pause at the right edge |
| Left rail | width ≈ 12.9% of window width; YOUR WORKSPACE items in order: All objects (solid gold selected), Conversations, Files, Folders, Models, Skills, Tools; item height ≈ 5.5% of window height; scope note at the rail foot |
| Stage | the full center column between the rails, top bar to denied strip/composer — **full-bleed, no inset panel, no margins, no rounded frame** |
| Columns | two marble columns INSIDE the stage at its left/right edges (≈10% of stage width each), capitals at the top |
| Stage chip | "THE DIGITAL ACROPOLIS" pill at the stage's top-left, over the water |
| Goddess | centered on the stage center; crown ≈ 5% below the stage top; figure (crown→feet) ≈ 88% of stage height; feet on the small Ionic plinth; plinth width ≈ 16% of stage width, its base ≈ 95% of stage height |
| Halo | ornate engraved gold ring behind her crown; diameter ≈ 34% of stage width; center ≈ 36% of stage height; blocked state adds the red outer ring |
| Rings | broad luminous multi-track ellipses across the water: outer track ≈ 79% of stage width, ellipse height ≈ 38% of stage height, center ≈ 76% of stage height; orbs ride the tracks as glowing light-points |
| Caption chip | small dark pill at the stage's bottom-left (truthful caption, see label ruling) |
| Denied strip (blocked only) | full width of the center column, directly under the stage: red diamond-in-circle icon, "Aegis · Access denied", one subline |
| Composer row | one row in the center column: text input (flex), Voice in, Look, gold Ask; subline under the row (truthful connection state) |
| Right rail (Inspector) | width ≈ 19.8% of window width; cards in order: Aegis · Blocked (blocked only — red border, flaming medallion at the card's right, withheld text, Dismiss), AEGIS / Reviewable actions (explanation + two buttons), LOCAL RUNTIME |
| Footer strip | height ≈ 3% of window height; systems line left, editions right |

Motion stays alive in both states (rings, light-points, halo,
water, her breath), pauses when the app loses focus, and renders a
designed still under reduced-motion. The stage carries all 23
Obelisk objects with Pull/dock behaviour and the head guard, as
before.

## Restoration record

APP-UI-GOTO-1 (Muse, 2026-12-07) restored the app to this design.
Remaining deltas, if any, are listed in that task's board result —
a delta not listed there does not exist by definition of this
document: the work is not done until the captures match.

APP-UI-GOTO-2 (Muse, 2026-12-07) closed the painted-richness
gap Kyle named when he judged the GOTO-1 side-by-side ("the left
is best"): the stage backdrop is now a painted stage derived from
the approved sanctuary art (`ui/assets/goddess/sanctuary-stage.webp`,
derived by `apps/athena-aegis/release/derive_sanctuary_stage.py`) —
luminous water, broad glowing ring bands with sparkle at this
document's measured geometry — with the living layers riding on
top and the stage's legacy darkening overlays lifted to the
still's exposure. Residual deltas are listed in that task's board
result.
