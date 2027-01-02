# Athena's screen (CALM-HOME-1)

The owner's words, 2026-12-22 and 23, after seeing the real app on his PC:
"way to much going on", tabs on the left, a large glowing orb "with clouds of
gold sparkle and white and blue waves flowing though it" in the middle, Athena
"just small on the right side", stars instead of floating orbs for shortcuts
("many more stars just not insane overkill"), and "a mix between hermes
desktop, chat gpt conversation orb" and Athena's own themes. He approved the
pictures of it. This replaces the Constellation of orbiting orbs. **Calm comes
first: before adding something to the main screen, take something away.**

## What is where

- **Left: the tabs** (`ui/groups.mjs`). New chat, Chat, Explore, then six groups
  (Files, World, Create, Learn, Play, My day), recent chats, Find and Settings.
  Her name at the top leads back to the orb. Under 820 pixels wide the tabs are
  behind the menu button.
- **Middle: the orb** (`ui/light-orb.mjs`). "A large glowing orb with
  clouds of gold sparkle and white and blue waves flowing though it", never a
  planet with a surface. This is the original of 2026-12-22: a white-gold one and
  one in Athena's colors were tried, and Kyle said "I like the original orb the
  most", with a picture of it. It looks the same on every graphics setting; a
  strong card only draws it in more points. Don't change its look without asking
  him. It moves with real sound only: hers
  while she speaks, the owner's while he does. A press talks to her or stops
  her. In a conversation it floats up above her at the top right; in a
  narrow window, where she isn't shown, it sits in the Ask bar as the Talk button.
- **Round it: stars.** Six big ones open the groups, twelve small ones open what
  people use most (`STARS`). A group lights up only while she really uses
  something of it (`groupOf`). `placeHome` in `ui/olympus.mjs` finds their
  places and leaves them out when there is no room; `tests/groups.test.mjs`
  checks at some 2,000 window sizes that nothing lies on anything.
- **Right: Athena**, a small starlight hologram (`ui/statue.mjs`). Her face is
  the owner's choice ("Blue light", see-through like her body). Show him
  pictures before changing it. Her head turns on her neck, which stands still
  and is drawn on its own (`athena-relief.webp`, made by
  `release/part_athena_neck.py`).
- **Explore**: search, one large picture, then every ability as a card. The
  large one changes each time the page opens; `FIRST` in `ui/groups.mjs` names
  them, their pictures (1600 by 520) are in `ui/assets/abilities/wide/`.
- **Behind: Olympus at night** (`ui/night.mjs`): a real landscape in layers over
  a sea of clouds, see "The mountain is real". It is dim and still behind words.
- **Below: one Ask bar** with "+" (photos, text, skills, folders). Approvals,
  Aegis and faults appear on one card right above it, and nowhere else.
- **A conversation** takes the middle. A new question goes to the top and stays
  there while she answers under it; the page never moves by itself after that.
  New words come up softly and a small light stands where she writes
  (`ui/draft-view.mjs`, which builds only the paragraph that changes). A message
  that stays the same is never built again. No style rule may hang the whole
  screen on something inside it (`html:has(…)`): the browser then styles
  everything again with each word.
- **"Show me around"** (`ui/tour.mjs`): eight stops through the real app, about a
  minute. It is offered on the first day, in the set-up window while her brain
  downloads, on Explore, and whenever someone asks for it. One light on the real
  thing, a gold ring on the way there, her words beside it; with her voice on it
  goes on by itself. A new page belongs in it only if someone would miss it.
- **Files dropped on the window** (`ui/drop.mjs`): the orb lights up while one is
  held over it and takes it in. One document or photo is asked about, songs play,
  a 3D scan opens, several files or a folder wait in Find. A view with its own
  place for files calls `preventDefault` on `dragover` and gets them itself. On
  Windows this needs `"dragDropEnabled": false` in `tauri.conf.json`.
- **Weather and prices** come as a picture in the middle (`ui/answer-scene.mjs`).

## Adding something she can do

1. An entry in `READY_TOOLS` (`ui/tool-library.mjs`) and a card
   (`<button id="nav-x" class="ability">` with one plain sentence) on the right
   page of `ui/index.html`.
2. Its id in `GROUPS` and its everyday words in `WORDS` (`ui/groups.mjs`); words
   to try in `TRY`. A picture, 640 by 400 and under 30 KB, in
   `ui/assets/abilities/x.webp`: the real screen when it is one worth looking
   at, otherwise a scene added to `release/abilities/scenes.py` (see "The
   pictures of her tools").
3. A line in `MARKS` (`ui/olympus-entities.mjs`), and every new text in the five
   `ui/lang/*.mjs`.

`tests/groups.test.mjs` fails when a tool has no card, or a card no group, no
words or no picture. Do not add a star or a tab without asking the owner.

## Looks and sizes

- `ui/design.css` holds every colour, size and round, all named `--a-`. Text and
  spacing grow with the window through `--a-u`. No text under 12 pixels.
- `ui/dialogs.css` is the look of all small windows and Settings,
  `ui/view-frame.css` of full-screen views, `ui/panels.css` of panes in them.
- A small window sets no width and no text size of its own: sizes in pixels stay behind on a
  large screen. `tests/small-windows-browser.mjs` opens all of them at three sizes and says which
  words are too small and which field stands in the margin.
- Design for the owner's real window first (1396 by 889), then 2560 by 1440.
- No Greek-key rings. Nothing moves behind words.

## Graphics

- **Graphics** in Settings: Automatic, Ultra, Light (`ui/pace.mjs`). Automatic
  picks Ultra on a strong card (`strongCard`): the orb and Olympus in more
  points, at 60 pictures a second. It steps down by itself when
  frames come late, and gives way while she answers.
- With motion off, everything stands still. Without WebGL 2 pictures stand in.
- Full-screen 3D views call `restWhenClosed` (`ui/rest.mjs`) and
  `createViewPace` (`ui/pace.mjs`).
- A 3D view waits for `finishing(...).ready()` before its first picture. The
  graphics driver then builds the programs aside, and the page never stands
  still for them. It also draws every material once, a few in each picture of
  the page, so the first full picture has nothing left to load. Big pictures come from `ui/planet-maps.mjs` (`lateMap`,
  `decoded`): unpacked away from the page and handed over one at a time.
- **A new layer never waits for the driver** (SMOOTH-2). Hand its shaders over
  with `kindle`, wait for them with `burning`, and give it back after a lost
  graphics chip with `rekindle` (all in `ui/kindle.mjs`). When a model takes all
  of the chip's memory her painting stands in, and she returns by herself.
- **One frame for every full-screen view** (VIEW-FRAME-1, `ui/view-frame.mjs`,
  `ui/view-frame.css`). From 1100 pixels wide a view opens beside the tabs,
  which stay usable; below that it covers the window. One view is open at a
  time. "Back to chat" stands top left and goes to the chat; Escape goes back
  to the page the view was opened from. A view still calls `showModal()` and
  listens for `cancel` and `close`. Sizes in a view are written as
  `calc(N*var(--a-px))`, where N is the size on a laptop, so it keeps its
  proportions on a large screen; colours and type come from `design.css`.
  **One gold button for each state of a view, its main action** (GOLD-1): the
  button beside the field on a first page, and the state's own once something
  is open (a lesson's next step, a piece's Save, a calendar entry's Add it,
  Right now's Brief me, the Translator's Start listening), when the one beside
  the field goes plain. A view's own file cannot make a button gold: the
  frame's rule for every button outweighs it, so the button is named in the
  gold list of `view-frame.css`, and `tests/gold-browser.mjs` reads the
  colours from the real page.
  **A first page says what the tool makes** (START-1, FIRST-PAGES-2 to -4,
  `start-page.css`): a picture, one sentence, the field, a few things to press
  and what will happen. Studio shows a picture card for each thing it makes
  (`.start-kind`), Lessons six subjects, Last 30 days six topics under the empty
  month, Photos one gold button in place of the system's grey file field
  (PHOTO-VIEW-1). Voice recorder, Flash cards, Score keeper and Family tree have
  one too, and the temple stays off behind it. While nothing has been made there is no empty list beside the page.
  Every line in `TRY` (`groups.mjs`) is sent to the app itself, not to the
  model; `tests/groups.test.mjs` checks each.
  **Full view** (FULL-VIEW-1): the nine views that are a picture with panels
  beside it (`PICTURES` in `view-frame.mjs`) have a button at the right end of
  the bar. One press clears the panels and the picture takes their place; what
  is seen keeps its name, top right. A second press or Escape brings the
  panels back. A view asks for a panel's width with `beside(root, panel)`,
  which is none in the full view. Not on a window under 760 pixels, where the
  panels are laid out another way. Proof: `tests/full-view-browser.mjs`. The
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
- **Her words in a picture view on a phone** (SAID-1). They never lie over the
  picture. While she talks they take the place of the card, whose top each view
  sets once as `--card-top`; in Human body they stand inside the card, above its
  buttons. Proof: `tests/said-browser.mjs`.
- **Picture views on a phone** (VIEW-ROOM-1). The card under a picture ends where
  the buttons begin. `view-frame.mjs` measures that and sets `--foot-room`, since
  the rows depend on the language and the size of the type: a view sets the `top`
  of its card and never its `bottom`. A list opened with Browse or Examples has
  the whole height. A name she does not have opens that list with her answer above
  it. Proof: `tests/view-room-browser.mjs`.
- **The phone's home screen** is only the orb over a still Olympus, on Android
  (`data-simple`). Do not add moving things to it.

**Athena can open a view herself** (SHOW-VIEW-1). The local model has one tool
for it, `show_view`, so a question that names no view still brings up the right
one. To let her open a new view, add it to `VIEWS` and `openView` in
`ui/view-tool.mjs`, and to `VIEW_NAMES` and the `show_view` description in
`src-tauri/src/agent_tools.rs`. A subject the view does not hold must fail
before anything opens, and one that leaves the device must ask first.

Words stay truthful: no invented entities, model states or telemetry.
Listening shows only while the microphone is capturing, and the Aegis shield
only on a real Aegis event.

Very wide windows (WIDE-1, 2027-01-01): a page with a board and a column of
buttons beside it keeps both in the middle, not the buttons at the far edge. Its
name goes in the list at WIDE-1 in `view-frame.css`. The bar with the way back
always begins in the same corner, also where the page below it is centered.

Laptop windows (EDGE-1, 2027-01-01): beside the tabs a page has 850 to 1,050 px
in a window of 1,100 to 1,300, less than in one of 1,099. So a bar that needs more
breaks into two lines in both ranges, `(max-width:1060px),(min-width:1100px) and
(max-width:1270px)`, and a width on a page is counted from `--view-w`, never from
`vw`. `tests/edge-browser.mjs` opens every page at seven widths and
says what stands past an edge without a way to scroll there.

Proof: in `apps/athena-aegis`, `node tests/olympus-browser.mjs <folder>` drives
the screen (`ONLY=desktop` for one part), `tests/access-browser.mjs` opens all
screens four ways. That one sees pages only as they open. With
`AXE=<axe.min.js> AXE_OUT=<file>` every proof built on `tests/view-harness.mjs`
also looks at each page it takes a picture of, in use, and writes what a screen
reader or weak eyes would miss. With `LOOK_OUT=<file>` it writes which buttons
lie under something, which words run out of their button or are cut off, and
which letters are under 11 px. What scrolls under a bar at the bottom is listed
too, so look at the picture before changing anything. With
`LOOK_CONTRAST=<file>` it turns high contrast on for a moment, keeps a second
picture (`<name>-contrast.png`) and writes which words are under 4.5 to 1
against what is really behind them. `tests/open-ability.mjs` opens a card the way a person does.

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

### Parts the 3D views share

`ui/stage-kit.mjs` (STAGE-1) makes a 3D view look finished. Take from it rather than
building the same again:

- `finishing` draws the last steps: smooth edges, glow and screen colours. A view with
  its own `EffectComposer` has stepped edges unless its two targets have `samples`.
- `hall` is what polished things mirror. Metal looks like metal only with lamps to mirror.
- `mirror` and `mirrored` make a floor that mirrors what stands on it.
- `carve` turns a material into marble, gold or lapis, with veins that run through.
- `starfield` is a sky of stars of many sizes.

`ui/planet-maps.mjs` gives any planet or moon: a small picture at once, and on a PC one
four times as wide when it has loaded.

To see a view as a strong graphics card draws it, run a browser proof with
`ATHENA_SHARP=1`. Without a graphics chip the views otherwise lower their own sharpness.

### How an answer looks (ANSWER-STARS-1)

`olympus.css`, "An answer reads like a good page". A point in a list is a small
star like the ones on the home screen, steps stand on discs joined by one line
of light, a quote has a light beside it, a rule has a star on it, a table is
glass. All of it is drawn with `::before` and `::after`, so what is marked,
copied or read aloud is the words alone, and nothing moves. Blue light only:
gold stays for what can be pressed or ticked.

- A heading is set in her capitals up to 34 letters; a longer one (`md-long`)
  is set like the text, because a whole sentence in capitals shouts.
- "Morning:" or "What you need:" on a line of its own looks like a heading too
  (`isLabel`): her 4B model writes those where a larger one writes `##`.
- A column of amounts ("18 €", "45%", "12 kg") stands at the right, digit under
  digit (`md-number`, `NUMBER` in `markdown.mjs`). The first column never does,
  and a side the answer itself asks for is kept.
- On a phone the temple fades behind a chat: its bright columns stood under the
  newest lines.

### What the app worked out itself (EXACT-CARD-1)

A coin, dice, a sum, an amount in another unit, a time or a date stands on the
same card as a night's sleep: the question small, the result large, a thing
beside it (`ui/exact-answer.mjs`, `figure-card` in `olympus.css`).

- Her words stay letter for letter; the parts are read from her own sentence.
  What fits no form stays a sentence, and so does anything about an emergency
  or a medicine.
- The thing says what she says: the coin lies on its side, each die shows its
  number, the clock has its hands and the leaf its date. Dice with other than
  six sides are named in the sentence and shown as the wheel, never as a die.
- The pictures are made by `release/abilities/exact.py`. A new one needs a use
  in `exact-answer.mjs` or `olympus.css` and stays under 12 KB.
- In other languages only one coin and one die have a card so far.

### Worlds, teams and scores in an answer (SKY-CARD-1)

- What she says of the Sun, the Moon or a planet has that world beside it
  (`ui/sky-answer.mjs`, `sky-` in `olympus.css`): a figure on a `figure-card`,
  a longer story with the world at its side, the eight planets in a row.
- Two worlds she compares are drawn as wide as they really are to each other.
  The larger one may run out of the picture; it is never made smaller.
- The Moon shows as much light as her sentence says, and stands upside down
  for an owner south of the equator.
- An answer without a source gets a world only when `planetOf` finds that the
  app wrote it itself. What her model writes stays as it is.
- The pictures are made by `release/abilities/worlds.py` from the maps in
  `ui/vendor/planets`, so no answer loads a whole map.
- Teams, an order by chance and the score are cards too (`ui/game-answer.mjs`,
  `game-`). Who has as many points shares the place.

### Emergencies, warnings and amounts of medicine in an answer (HELP-CARD-1)

`ui/help-answer.mjs` reads the parts out of her own sentence, as above; the
look is `help-` and `dose-` in `olympus.css`.

- The sentence that says who to call now stands large on a dark red card. It is
  found by the kind of trouble (`care.mjs`) and the emergency number, so it
  works in every language and country of the app.
- Somebody who talks of dying, or was hurt by a person, never gets the red
  card. The line that listens stands on a quiet blue one.
- A paragraph that begins with "Call 911 if", "Emergency room" or "See a doctor"
  is set apart: red to call or go at once, blue for a doctor. Only its frame
  changes, so this also holds for what her model writes.
- An amount of medicine gets a card only when the sentence is one that
  `medicine-dose.mjs` writes (`allAmounts`). A figure of her model gets none.
- A telephone number never breaks over two lines. Nothing blinks or moves.

### A briefing and other routines (BRIEF-CARD-1)

What she does by herself every morning stands on a card (`ui/brief-answer.mjs`): the clock face beside when it comes, under both one tile with a 3D picture for each part (`stepThing`), and the next time at the bottom. A paused one has the moon, the greeting that opens a briefing has the sun or the moon. Her words stay letter for letter. A routine that only reminds of something keeps its words in one line. New wording in `routines.mjs`, `briefing-talk.mjs` or `reminder-mend.mjs` needs a form there, and a new part of a briefing needs a line in `KNOWN` (test brief-answer.test.mjs).

### Homework math (MATH-CARD-1)

What she works out for school is set like in a book (`ui/math-answer.mjs`): an equation with its steps one below the other and every "=" under the last one, fractions with a line, roots with a roof, and the check at the bottom beside the green seal. Areas, volumes and the slope come with the shape drawn in its true proportions as SVG, its measures written on it. Grades stand as tiles. Her words stay letter for letter for copying and for being read aloud; signs such as "sqrt(" or "/" are hidden where the drawing shows them. The letters are KaTeX's own (`ui/vendor/katex/fonts`). New wording in the school math files needs a form there (test math-answer.test.mjs), or it stays a plain line.

### While she works and no word has come yet (GHOST-LINES-1)

Her model can take half a minute before the first word. Until then the place where it will stand is not empty: lines of light write themselves on the Workshop's screen, a quill writes on the Studio's paper and in Lessons, a table fills, a slide's title forms, a crossword lays itself, flash cards are dealt, and Law and Meeting notes show a few lines. All of it is `ghostLines(document, look)` in `ui/ghost-lines.mjs`, styled in dialogs.css. It holds no words and no numbers, a screen reader does not meet it, only `transform`, `scale` and `opacity` move, and with less motion it stands still. A new tool in which her model writes uses one of these looks. Live pages do the same while their sources answer: soft rows in Right now and Email, games in Sports, and a calm swell in the Markets chart that can't be taken for a price.

A 3D page shows a light that runs on its orbit until the engine starts (FIRST-LIGHT-1, dialogs.css). It is only a mask on the canvas that has no width yet, so no page has to take it away.

### No internet, timers that run, two clocks and the way between cities (OFFLINE-CARD-1, SET-CARD-2, WAY-CARD-1, LIVE-MARK-1)

When something needs the internet and there is none, her answer shows a plug out of its socket (`ui/offline-answer.mjs`), in the calm blue of every card, because nothing is broken. "Your pasta timer has 20 minutes left" and the alarm that is set use the cards of `ui/set-answer.mjs`. A time difference shows both places with a clock each, the distance between two cities an arc of light, and a loan a bar with the share that is interest in gold (`ui/way-answer.mjs`); a drive, a house that fits the pay, sleep and water have their picture and figure. Her words stay letter for letter in all of them. While she thinks or writes, a blue and gold light runs round the small orb beside her name; with reduced motion it stands still.

### A reading on its scale (SCALE-CARD-1)

Blood pressure, pulse, oxygen, fever, blood sugar and the BMI stand on a scale (`ui/scale-answer.mjs`): green is where it should be, a marker shows where the reading is, and the borders are the ones `body-numbers.mjs` explains. It is drawn only when the zone and her words say the same. What needs help now keeps the red card of HELP-CARD-1 and gets no scale. The BMI has one color with the healthy range in it, so the picture judges nobody. The numbers on the scale come from attributes: copying and reading aloud give her sentence and nothing else. Whoever changes a border or a sentence in `body-numbers.mjs` changes it here too (test scale-answer.test.mjs asks for every blood pressure).

### One figure of money in the chat (SUM-CARD-1)

An answer about money that is one sentence shows its figure large, with a picture of what it is for (`ui/sum-answer.mjs`): bills added, paid, changed and added up, invoices, spending, a budget and what was counted in the owner's file. What was done has the small golden tick, and a budget a bar that fills with what is gone, orange when it is over. The same card stands above a list of bills or sums. `FORMS` holds the sentences of each tool as five groups (about, joint, figure, joint, rest); new wording in the bills, invoices, track or table files needs a line there, or it stays a plain sentence. Questions back and refusals stay plain.

In Find, whatever goes to her (`Just ask`, `Ask Athena`) has her orb, and where nothing was found a lens stands above the words (FIND-LOOK-2).

### The home and the spinning wheel in the chat (HOUSE-CARD-1)

What she did in the home, and how a thing stands, has a card with the thing's own picture from `ui/assets/house` as it is now (`ui/house-answer.mjs`): a lamp that is on shines, an unlocked door has an open lock, a blind hangs as far down as it was let. Gold words for what is on, silver ones for what is off, a dim picture for what does not answer. The picture comes from the thing's name and what she says of it, so it is there in a kept chat too. Where the wheel stopped has a small wheel, and a picture when it chose a dish. Questions back, refusals and trouble stay plain. New wording in `home.mjs` needs a form there (test house-answer.test.mjs asks for every one).

### The courses of Lessons (COURSE-3D-1)

Each course has its own thing in 3D (`ui/course-things.mjs`): on its card, in the ring at the top of its page, and where she offers to go on with it. 52 were made for this (`release/abilities/courses.py`, 3 seconds a picture, packed with `pieces.py --pack`), the rest are pieces the app has already; no two courses show the same one. A course she planned for the owner keeps its subject's sign. Languages show a thing of a country where they are spoken, never a flag. The picture for religions is a plain candle.

### What she has set: timers, reminders, days (SET-CARD-1)

`ui/set-answer.mjs` reads the parts out of her own sentence, as above; the look
is `set-` in `olympus.css`.

- The time is the largest thing, what it is for stands below it with its own
  picture (`thingFor`). Without a picture a reminder shows a clock whose hands
  stand at its time.
- A timer lies in a dial whose rim is gold for as much of an hour as it runs. It
  stands still: the timer itself runs above the writing line, can be paused
  there, and a second moving one could say something else.
- What happens when the app is closed is small, last, under a fine line.
- A new wording in `athena-reminders.mjs`, `routines.mjs`, `clocks.mjs` or the
  calendar needs a form in `FORMS`, or it stays a plain sentence.

### Chords, and what happens in the sky (CHORD-CARD-1, METEOR-CARD-1)

- A chord stands on the neck of a guitar with a golden dot for each finger, and
  on the keys of a piano with the right ones in gold (`ui/chord-answer.mjs`).
  Both are read from the notes and frets in her own sentence. A shape the app
  does not know itself is not drawn.
- The chords of a key show the four necks that most songs use, in their order.
- A meteor shower and an eclipse have the day large and the sight itself beside
  it: a red Moon, a covered Sun, shooting stars from one point of the sky. The
  pictures are drawn by `release/abilities/worlds.py`, no photo is used.
- After a power cut the fridge, a full freezer and a half-full one stand side by
  side, each with its hours; on a phone below each other.

### Done, and tables (DONE-CARD-1, TABLE-CARD-1)

- What was put on a list, kept as a note or added to the family tree is said on
  a small card with the picture of each thing (`ui/done-answer.mjs`). A golden
  tick stands there only when something was added. This comes many times a day,
  so it is calmer than a card with a figure: no royal blue, no golden rim.
- A table in an answer is a card like the others. Its heads are gold and may
  break over two lines on a phone, a figure never leaves its unit, and four
  short columns fit without sliding.

### A row of tools (TOOL-STRIP-1)

In Spreadsheets and Writer the tools stand on one strip of slate, as signs of
gold, in groups with a fine line between them. Only the chosen one has a rim. In
Spreadsheets each has its name below its sign. On a common PC every tool is in
sight without scrolling; the browser proof of Writer measures it.

### Food: still good, how long, how hot (KITCHEN-CARD-1)

`ui/kitchen-answer.mjs` reads the parts out of her own sentence, as above; the
look is `kitchen-` in `olympus.css`.

- What to do with it is the largest thing on the card: "Throw it away", "It
  should still be fine". A cross or a tick lies on the food's own picture, so
  the color is never the only sign. What the verdict depends on ("if it was in
  the fridge the whole time") stands right below it, never further down.
- Raw and cooked stand side by side, each with its own picture, days and sign.
- How long it keeps or cooks is a figure. Where that is from is small, last.
- A card needs a sentence that names its source, a temperature or how long it
  keeps (`KITCHEN`), and a beginning that is known (`VERDICTS`, `BEFORE`). A new
  wording in `food-keeps.mjs`, `cooking-times.mjs` or `kitchen-real.mjs` needs
  its form there, or it stays a plain paragraph.

### What she says about words (WORD-CARD-1)

`ui/word-answer.mjs` reads the parts out of her own sentence, as above; the
look is `term-` in `olympus.css`.

- What a word means stands on a leaf of paper, as on the Dictionary page: the
  word, its kind, numbered meanings, and the example under each one.
- Rhymes, other words and lists of phrases are a card of words without commas
  (`term-field`). One word as the answer is a `figure-card`.
- A spelling is laid in letter tiles, and only when they are the letters of the
  word. In a sounded word the strong part is gold.
- The commas, colons and "For example:" are still in the text for copying and
  for a screen reader (`money-mark`).
- An English dictionary stays English in every language of the app. A new
  sentence in `words-ask.mjs`, `words-more.mjs`, `say-in.mjs` or
  `tongue-real.mjs` needs a form here, or it stays a plain sentence.
- Proof: `tests/word-answer-browser.mjs`.

### What can be done with an answer

Under each answer stand **Listen**, **Copy**, **Save or send** and, under the newest one,
**Try again** (`ui/answer-keep.mjs`, ANSWER-KEEP-1). Under older answers they come up when
one is pointed at or reached with the keyboard.

- **Copy** puts the answer on the clipboard twice: as clean words without `**` or `|`, and
  as formatted text, so Word and an email get real headings and tables.
- **Save or send** opens one small list with only the ways that work for this answer on this
  device: Word document, Excel sheet (when there is a table), Print or save as PDF (on a PC)
  and Email (not in a child's profile). None of them writes, prints or sends by itself. The
  Studio, the print window and the letter each ask in their own place.
- An answer of a few words, and the app's own "I set your timer", have no such button.

### The Talk screen

While somebody talks with her the orb has the middle and the words stand under it. She shows
what she heard ("How do birds find their way home?") while she thinks and answers, so a word
she got wrong is seen at once. Then her own words stand there, one passage at a time, and each
lights up as she says it (`ui/talk-words.mjs`, TALK-WORDS-1). Kokoro gives no times for words.
They are worked out from the recording that plays: letters give the length, and the pauses in
the sound belong to the commas and full stops. Against eight recordings of her voice and a
speech recognizer that writes down times, less its own steady delay of a quarter second, half
the words were within 0.05 seconds and nine in ten within 0.15.

A touch on the orb does what fits: it ends her answer while she speaks, sends what was said so
far while the owner speaks (no need to wait for the pause), and ends the talk while nobody does.
The text keeps its height, so nothing under the orb moves from one state to the next. Captions
stay away there, because the words are already on the screen. In high contrast the words she has
said are underlined.

While they talk the world goes quiet (TALK-SCENE-1). Within a second the sky, the mountains and
the clouds sink into the dark, and what is left is her orb, the fires of the temple and Athena.
It is darkest while she thinks. When she speaks the light of the orb reaches further, over a
phrase and never with a syllable, and the world comes back when the talk ends. In `ui/night.mjs`
this is `quiet`, 0 to 1, from `stillness(view, state)`; the phone fades its still picture by the
same states in `ui/olympus.css`. The words stand on a soft patch of night, because at sunset her
words had a contrast of 2 on a PC and 2.9 on a phone. Now none has less than 4.5, which
`tests/talk-words-browser.mjs` checks in front of the sunset (`ONLY=evening,evening-phone`).

### When her brain stops

The program that holds her model can end by itself, for example after the computer slept.
She starts it again without being asked (`ui/self-wake.mjs`, WAKE-SELF-1), says so in one
line, and a question that lost its answer goes out once more. Nothing is asked again when a
tool already did something for it, or when the owner changed the words. After two times in ten
minutes she stops trying, and the reason stands on the screen with **Wake her up**, which takes
a question she never answered along. A question asked while she sleeps wakes her too. Just after
the program ended it can still look as if it were loading; the question is kept until that is clear.

### Small things that keep it calm

- **Checklists** (TICK-1). A box in her answer can be ticked. The tick changes that one mark in
  what is kept of the answer (`tickTask` in `ui/markdown.mjs`), so it is still there after a
  restart, in a copy and on paper, and she reads it when she is asked what is left. **Save or
  send** offers **My lists** for an answer with a list in it: what is still open goes on a list
  with the name of the answer, food under "Ingredients" on the shopping list, with an undo.
- **A chat's name** (`ui/chat-title.mjs`, CHAT-TITLE-1) is made by rules from what the
  owner asked, at once and without the model: "can you please help me plan a trip to
  denver" becomes "Trip to Denver". A name the owner or the app gave stays. A chat that
  began with "hi" takes the name of the first question that says more.
- **Scroll bars** (`ui/scroll-cues.mjs`, CALM-SCROLL-1) are a faint line at rest and come
  up while their page moves. One rule in `design.css` draws them all: never write
  `scrollbar-width: thin` or `scrollbar-color` anywhere else, or Windows shows its wide bar
  with arrow buttons.
- **A page that goes on** under the Ask bar fades out there and has a small arrow. At its
  end both are gone, and the last row stands free.
- **What she asks to do** is one short question anyone understands, with everything that
  would be sent below it.

Proof: `tests/calm-browser.mjs`.

## The list of chats (CHAT-ROW-1)

The chat used last stands first, after those the owner keeps at the top
(`inOrder` in `ui/chat-paper.mjs`; `pinned` is stored with the chat). Each row
has one "…", drawn when it is pointed at and always on a phone: rename, keep at
the top, save as Word, print, delete. The right mouse button, F2 and Delete do
the same. A whole chat on paper has each question as a heading over its answer.
A name being typed stays in its field while she answers.

## Another answer (ANOTHER-WAY-1)

"Try again" under the newest answer asks what should be different: ask again,
think longer, shorter, more detail, simpler words (`waysAgain` in
`ui/answer-takes.mjs`; only what makes sense for that answer). For the last
three her model gets its own answer back with one sentence about what to change,
without tools and without thinking first, so it starts at once.

No answer is lost. They stay on the message (`takes`), up to six, and the arrows
"‹ 2 of 3 ›" turn to them; so does "go back to the first answer". The one on the
screen is the one she goes on from, that is copied, printed and searched.

Proof: `tests/answer-takes-browser.mjs`.

## Boxes that were asked for (BOXES-1)

"With tick boxes", "a checklist for the move": her model is told how to write
one, and `ui/list-repair.mjs` opens up what still comes as one lump, also while
she writes. It changes where lines begin, never a word.

## Words marked in an answer (ASK-PART-1)

Marked words in one of her answers get a small bar (`ui/ask-part.mjs`): Explain
asks at once, Ask about this takes them to the Ask bar, where they stand in
quotes until the question is sent. What is said of them follows the rules of
text selected in another program (`ui/selected.mjs`): a question, a change that
gives the changed words only, or one of her own abilities ("add this to my
shopping list"). Above the words with a mouse, below them on a phone.

Proof: `tests/ask-part-browser.mjs`.

## A press is answered in the next picture (SEEN-AT-ONCE-1, PIECES-1)

- What is sent from the Ask box stands in the chat in the very next picture
  (`seenAtOnce` in app.js, class `sent-soon`), and only then do her fifty
  readers look at it, 0.3 to 1.4 seconds on a slow phone. The real message
  takes its place. "Stop" and everything said while she talks go out at once.
- Work longer than a few hundredths of a second goes through `ui/pieces.mjs`:
  write it as a `function*` that yields where it may rest, run it with
  `inSteps`, and with `atOnce` where nobody waits. What is likely to be asked
  for next can be made ahead that way, like the next hard Sudoku.
- A canvas never draws itself onto itself many times: each time copies the
  whole of it. Draw from one copy, as the lake on the wall calendar does.
- Measure with the browser's processor slowed four times; a press that holds
  the page for more than about 0.3 seconds there is worth mending.
- A new reader that looks at every question also belongs in the `warmUp` list
  in app.js. Otherwise the first message of the day pays for its patterns.

## The smallest phones (TINY-1)

On a screen of 340 points or less the unit `--a-u` is 15 instead of 16, so
everything but what is pressed is a sixteenth smaller. A page that still has a
word too long gets its own few lines at the end of its stylesheet, marked
TINY-1. Check: `LOCALE=de SIZE=320x568 KIND=phone node
tests/press-through-browser.mjs <folder> nav-<page>`. All pages were pressed
through this way in six languages.

Small phones in use (SMALL-IN-USE-1): 360 by 640 is a common size, and a page that opens well
can still break with real things in it. `LOOK_SIZE=360x640 LOOK_OUT=<file> LOOK_TEXT=<file>`
with the proof of a page looks at each of its pictures in that size and writes down what is
covered, cut off or torn. What is mended stands in `@media (max-width:376px)`. A thing that was
placed for the larger window before the look, such as a picture that was moved, may be reported
without being a fault. The sign of a running meeting lies over the chat, so the chat begins
below it (`data-noting` on the root).

A hint fits its field (HINT-FITS-1). "Can my landlord ke…" helps nobody, so a hint is about 22 letters
long at most, in every language, and says one or two things, not all of them; the label for screen readers may
be longer. In other languages the button beside a field is narrower and the hint a little smaller (`view-frame.css`).
Between 761 and 900 points, an upright tablet, the way back is an arrow as on a phone. `tests/in-sight-browser.mjs`
fails when a hint is cut off, for any `SIZE` and `CODE`. `LOOK_ONLY=phone LOOK_SIZE=800x1280` with the proof of a
page shows it in use on a tablet.

Nothing breaks, whatever is pressed (ANY-PRESS-1). `tests/any-press-browser.mjs` presses, types and uses keys at
random on every page and names the last four steps before an error; a new page is tried with a few seeds
(`ONLY=nav-… SEED=1 STEPS=200`). A page is handed by app.js what it calls as `host.…`; `tests/host-given.test.mjs`
fails when a name was forgotten, because such a button does nothing (HOST-GIVEN-1). With `STORE=<json>` it has years
of things in her, with `CODE=de` another language, and `SLOW=300` names the presses that stand still for longer.

A long list keeps its rows (KEPT-ROWS-1). A press that changes one thing draws one row, not all of them, and rows
out of sight are not laid out (`content-visibility`). `ui/memory-view.mjs` shows how: a row is kept under its id.

## One search for everything (FIND-1)

- Find reads names, lines, the other words people use (`WORDS` in
  `ui/groups.mjs`) and every chat from its first word to its last. The rules
  are in `ui/find-things.mjs`: a name beats a word beside it, a word beats what
  was said in a chat, and technical tools come last. One slip in a word is
  forgiven when nothing else fits.
- FIND-MEANT-1: a word with one everyday meaning leads there, whatever else has
  it in its name: "word" is Writer, not "Guess the word". Such words stand in
  `MEANT`; the whole name of a thing still beats them. Check new pages with the
  words of somebody who does not know the name.
- FIND-PART-1: when nothing has all the words ("translate photo"), the things
  that have at least half of them as whole words are shown, never a chat. What
  she only answers, with no page of its own ("no sound", "gift ideas"), stands
  in `SAYINGS`, and a test makes sure that the app itself answers each of them.
- FIND-WORDS-2: about 400 everyday words were typed in, and what she can do was
  given the words that missed it. Only what she really has gets a word: no
  entry for the tides or for a radio. Three letters in the middle of a word are
  no match ("iss" in "permissions"), and a short word without its s must be a
  word of its own ("mars" is no "mar").
- PICTURES-AFTER-1: a page whose buttons carry pictures drawn in the browser
  opens first and draws them after it (`drawSoon` in `ui/workout-figure.mjs`:
  after the next frame, a few at a time, and each picture once, kept for the
  next look). Workouts had drawn 28 of them before it opened.
- UPRIGHT-1: a tablet, an open folding phone and half a PC window are sizes of
  their own. Look at a new page at 800x1280 (touch) and 960x1040 too:
  `SIZE=tablet` and `SIZE=half` with `tests/in-sight-browser.mjs`. On an upright
  tablet (`UPRIGHT` in `ui/view-frame.mjs`) a picture with cards on both sides
  puts them side by side under it; `beneath()` tells the scene how much they
  take. Android draws no figure of her, so there is no column for it
  (`data-simple`). Proof: `tests/upright-browser.mjs`.
- PLAIN-FIRST-1: what a phone leaves off a surface (its clear coat) is left off
  before the first picture, where the surface is made or right after the scene
  is laid out. Done in `draw()`, every surface was built twice, the second time
  while the screen stood still. `tests/light.test.mjs` names a scene that does.
- FIELD-WORDS-1: `translate=no` on a field, a list or a group keeps what people
  write in it or read in it. Its own example, name and title are the app's
  words and are translated all the same. `tests/language-browser.mjs` lists the
  examples and names of fields that still look English.
- EXPLORE-FIND-1: the field on the Explore page finds its cards by the same
  rules (`rateCards`), the best page and card first, and Enter opens the best
  one. Without a search everything stands in its usual place. When no page
  fits, one press looks in Find, where her answers and the chats are.
- FIND-OWN-1: the everyday words of the five other languages stand in
  `ui/findwords/<language>.mjs`, read after the start and only in that language,
  for Find and for Explore. `WORDS` are other words for a thing, `MEANT` a word
  that means one thing first, `SMALL` the words that say nothing. A new page
  gets a few words there too.
- A line out of view is not styled or laid out (`content-visibility`), so
  opening Find costs what the screen shows, not what the list holds.
- The first line is the best match, stands on a lighter ground, and Enter opens
  it. A chat opens at the place that was found, which glows once.
- Nothing is a dead end: "Ask Athena" at the end of the list sends what was
  typed to her. A whole question has that line first. A draft in the Ask bar
  stays where it is.
- Settings are found too. A page opens; a switch is only shown, never turned
  over by a search.
- "Just ask her" lists what she does without a screen of its own (`SAYINGS`):
  choosing one puts the words in the Ask bar, to change or to send. A new one
  needs words that the app itself answers; `tests/find-things.test.mjs` asks
  them all. They show in English only, the language those answers understand.
- Without a search there are no numbers, and only the five chats used last.
  "Choose files" and "Choose photos" stand with Files and Photos.
- Proof: `node tests/find-browser.mjs <folder>`.

## Unfinished work stays (KEEP-WORK-1)

- A phone closes an app it has put away whenever it needs the room. A page where
  somebody makes something must bring it back: the words of it in the person's
  storage, photos as the files they came from in the window's database
  `athena-work` (`ui/kept-work.mjs`, `unfinished(tool, key)` in app.js). Posters,
  greeting cards, collages, scanned pages (until they are saved), the kitchen (for
  twelve hours), a workout under way (two hours, it comes back paused) and the photo
  that is being changed (twelve hours, until it is saved or Photos is closed) use it.
  Cutting out and hiding faces in a photo start over.
- The page calls `host.work.changed(() => what to keep, or null)` from the same
  place that draws, `read()` once when it is made, `photo(id, file)` for each
  photo taken in, `save()` when it closes. Null means there is nothing worth
  keeping, such as an empty design.
- What is read back is checked like a stranger's file. A photo that is gone
  leaves its place empty.
- The key stands in `KEPT` in `ui/privacy.mjs`, and `forgetKept` in app.js throws
  the photos away too. Proofs: `tests/kept-work-browser.mjs`,
  `kept-scan-browser.mjs`, `kept-cook-browser.mjs`.

## Questions about her own app (OWN-HOWTO-1)

- Her model has never seen her screens and made buttons up. "How do I print an
  answer", "where are my reminders", "why can't you hear me" are answered by
  the app, from one table in `ui/own-howto.mjs`, with the words that stand on
  the real buttons. `tests/own-howto.test.mjs` fails when a button named there
  is renamed.
- "Show me" under such an answer lights up the place: a card of Explore or
  Settings, a button of the main screen, or a line of the + list. A switch is
  shown and never turned over. Where the place is not on screen, the button is
  left out.
- What depends on the device is looked up first: no "Ask about a photo" with a
  brain that can't see, and the real reason when she can't hear or speak.
- A question that could be about Windows ("how do I change the language") has
  to name her to count; without that the answers about Windows keep it. Words
  that only sound like a question about the app ("can I talk to you") stay with
  her. Both lists are in the test.
- "Start voice mode" and "stop listening" do what the Talk button does.
- What a search or "Show me" leads to glows once (`glowOnce` in `ui/app.js`).
  Where nothing may move, it wears a still ring for as long.

## When the graphics chip lets go (BASE-BACK-1)

- Windows can take a drawing away from the app at any moment: a big brain needs
  the card's memory, the PC wakes from sleep, a driver restarts. The orb, the
  sky and Athena each had a way back, but until then the orb and Olympus were
  simply gone and she was an empty place.
- Each of the three now shows its still form at once: the orb a picture of
  itself (`assets/olympus/orb-still.webp`, one frame of the real orb, also used
  where WebGL 2 is missing), the sky the painted Olympus, Athena her painting.
  When the chip is back they are drawn again and the still forms go.
- A new layer of the main screen needs the same two things: `rekindle(canvas,
  again)` and something to show meanwhile. Proof: `tests/graphics-back-browser.mjs`.
- The orb-still picture is a frame of `light-orb.mjs`. If the owner ever asks
  for another orb, make the picture again from the new one.

## The orb stays calm (ORB-CALM-1)

Three faults measured in pictures of the owner's PC on 2026-12-23:

- **Its light flickered with her voice.** The brightness followed every
  syllable (140 to 163 within a fifth of a second). The orb now has two
  measures of a voice. `sound` is quick and reaches only the place of the waves
  inside (`stir` in `light-orb.mjs`). `hum` is the same sound eased twice
  (`SWELL`, `EBB` in `olympus.mjs`) and is all that light gets: the orb is
  brighter while she speaks and swells over a phrase. The small light that each
  arriving word gave (`pulse`) is eased the same way.
- **It flew into a chat in jerks.** A PC that ran late for a moment while an
  answer began was held to 8 pictures a second for every later answer. That
  rule is for PCs that draw without a graphics chip, where drawing takes the
  processor from her brain. A PC with a chip now only goes down to 30
  (`EASED_FPS`, `meetCard` in `pace.mjs`). And the orb's way has its own clock:
  between two pictures `float` and `place` still move it, which costs next to
  nothing, so its flight is smooth however few pictures the rest gets.
- **Asleep looked the same as awake.** With her brain switched off only the
  small word "Asleep" said so. Now the orb and Athena rest: dimmer, paler,
  slower, without the gold, her eyes closed (`ASLEEP` in `olympus-state.mjs`).
  It is not the grey of a fault, and "Waking up" has her light back.

Proof: `tests/orb-calm-browser.mjs` measures all three in the real screen and
fails on each without its fix; `tests/orb-calm.test.mjs` holds the rules.

Seen on the owner's PC the same day (build 27b66f0): the light moves by 0.5
between two pictures where it was 22, the flight has steps of 27 px where it
had 117, and asleep the orb is a quarter dimmer. That second look showed three
smaller things:

- **On its way up the orb lay behind the first words of the answer.** For half
  a second they were hard to read. The orb goes pale while it is over the
  words (`overWords`, `PALE` in `olympus.mjs`) and has its light back when it
  is beside her. It is still seen all the way, which the owner asked for.
  Since ORB-SEAT-1 the same holds on a phone and in a narrow window, where the
  orb flies down into the Ask bar, across the whole answer (`aboveSeat`). Proof:
  `tests/orb-seat-browser.mjs`.
- **Asleep, the line over the Ask bar was the app's inner sentence** ("Qwen is
  not running. A verified bundled model and native runtime are required.").
  That sentence is given for every brain that is not running and is no news
  (`NOT_RUNNING` in `olympus-state.mjs`). The line now says what helps: "Ask
  something and she wakes up." A reason of its own is still shown.
- **Every start said "Asleep" for half a second** before "Waking up". From the
  first picture until it is known whether she starts by herself, the screen
  says that she is waking up (OPEN-CALM-1, `openingUp` in `app.js`).

## Athena in lines of light (HOLO-LINES-1)

Owner, 2026-12-23: "Maybe with fable you can design the athena hologram better
give it a try". She stands small on the right now (356 px tall in a window of
1396 x 889), and there the earlier look failed: a pale see-through figure over
the bright temple, 37,000 star points that read as snow, a face that was a
blur. The owner chose the new look from pictures of the real app beside the
old one.

- **A body of deep clear blue with lines of light.** Where her painting is
  brighter than its own blur is a line (`crest`): the folds of her gown, the
  threads, her fingers. Where the blurred painting ends is her outline
  (`brink`). Her face is still her own painting in one blue light.
- **The gold stays gold.** Crown, brooch, belt and bracelets never go dull
  (`metal`), because they are what makes her Athena at a glance. Her owl is
  blue light like her, with gold lines. Gold is told from the painting: more
  red than blue. Her belt is the exception (`BELT`): there the painting holds a
  pale gold on a pale ground, which blended into silver at the 356 dots of
  height a PC shows her (seen on the owner's PC, round 7). Within the belt
  everything warmer than her gown is gold.
- **Squares are written out** (`sq`). `pow(x, 2.)` is not defined for a number
  below zero, and a graphics chip may answer with nothing: half a ring, or her
  light gone on one side.
- **She is projected.** A plate of light lies under her (`plate`, fitted to
  her column by `reach`), fine lines three screen dots apart travel through her
  (`dots`), and the night is deeper right behind her (`veil`), so the temple
  does not shine through her. The veil ends before the sides of her place.
  This light is drawn with light graphics too: without the plate she would end
  in nothing.
- **Fewer and finer stars.** About half as many, the loose ones and those in
  her hair thinned out, and one in twenty is a real spark.
- **Close up, or whole.** On 2026-12-23 the owner chose her whole figure. On
  2026-12-26 he chose the close-up with the marble face (PR 765), from the
  crown to the belt, which is how the app opens. The round button under her
  shows the whole figure, and the app keeps that choice. `goddessFrame` in
  `statue.mjs` holds both. The painting that stands in for her when the
  graphics chip is away fades at the same place (a mask on
  `.oly-portrait img`), `groundOf(fade)` says where the plate lies, and the
  orb's place above her in a chat is measured from the same numbers. In a tall
  window the orb stays near her and does not hang in the middle of a long
  empty sky.

The orb is not changed. Tests: `tests/holo-lines.test.mjs`. Not yet seen on a
real PC.

## The window's own frame (FRAME-1)

Owner, 2026-12-23: "The main focus should be improving visuals, improving Gui,
improving the tools, improving User experience and interface."

- **The title bar is hers.** By default Windows draws a grey or a white bar
  over her night blue. On Windows 11 the bar takes the menu column's colour
  (`--a-rail`), her name in it the pale blue of small print, and the window a
  thin blue border (`src-tauri/src/window_frame.rs`, three colours of the
  desktop window manager). The frame itself stays the system's: moving,
  snapping and resizing are untouched, which a self-drawn bar would have to
  rebuild. Windows 10 knows no such colours; there the bar is dark grey.
- **Dark whatever Windows is set to.** The window's theme is "Dark" in
  `tauri.conf.json`, so the three buttons are light on a light Windows too.
  Her page is dark in any case (`color-scheme` in `index.html`).
- **The orb leaves a page briskly.** Into a chat it floats up slowly, as the
  owner asked. Over a page of cards or switches the same slow way had it hang
  over what is being read, so there it goes at the pace it comes home
  (`RETURN` in `olympus.mjs`).
- **One cross in Find.** The search field has its own cross for emptying it.
  The second cross beside it, for closing, read as the same thing; on a PC it
  is the key's name, "Esc". Where there is no keyboard the cross stays.
- **A link says its site once.** The site beside a link shows where it really
  leads. When the link's words already are that address, it is not repeated
  (`wordsNameSite` in `markdown.mjs`); any other words keep it.
- Not seen on a real PC yet: the bar's colours. They compile for Windows and
  the colour order is tested, but only a Windows 11 screen shows them.

## Her window is an app, not a web page (OWN-WINDOW-1)

She is drawn with a browser's parts, and three of its habits showed through.
Owner, 2026-12-22: "top tier professional grade"; 2026-12-23: "improving User
experience and interface".

- **The right mouse button is hers.** Anywhere on her screen it opened the
  browser's list: Back, Refresh, Save as, Print. Now it opens her own short
  list where there is something to do, in the look of the other small lists:
  on an answer "Copy answer", on your own words "Copy message", on marked
  words "Copy", on a link "Open link" and "Copy link". Everywhere else (the
  sky, the orb, a star, a card of Settings) nothing opens, as in any app.
  `ui/own-window.mjs`: `waysAt` decides, `createOwnWindow` shows.
- **Three places keep the system's list.** A field for typing (paste needs
  the system: a page may not read the clipboard without asking), a picture in
  a chat ("Save picture as"), and a phone, where a finger held on words marks
  them and brings the phone's own bar. A part that shows a list of its own (a
  chat in the column, a 3D view) is left alone.
- **The browser's keys do nothing.** F5 and Ctrl+R loaded her page again, and
  with it went a chat that is not kept. Also gone: Ctrl+S (save the page as a
  file), Ctrl+O (open a file in her place), Ctrl+U (the page's source), F7 (a
  browser's question about "caret browsing"). They are looked at last, on the
  window, so a view that uses one of these keys itself keeps it. `browsersKey`
  is the list; a key with a use in her app does not belong on it.
- **Ctrl+P prints the open chat.** The browser's own printing showed the print
  sheet, which is empty until something is printed.
- **Buttons are not text.** Dragging the mouse over Settings marked its labels
  in bright blue, like text on a web page. The words on buttons, in the menu
  column, on the home screen and in page headings cannot be marked now (one
  rule in `olympus.css`). What she says, what a small window explains and what
  is typed can be marked as before.
- A side effect to know: because buttons cannot be marked, three clicks on the
  last paragraph of an answer end the marking far down the page. `markedIn`
  (`ask-part.mjs`) therefore looks at what is really marked beyond the answer
  (`reachesBeyond`), not at the raw text in between.
- Proof: `tests/own-window-browser.mjs`. Not seen on a real PC yet: that
  WebView2 honours all seven keys (Chromium does, and F5 is the common one).

## She opens where she was left (WINDOW-KEEP-1)

Her window opened at 1380 x 850 every time. An owner who works with her
maximised, or on a second screen, set that up again at every start. Owner,
2026-12-23: "improving User experience and interface".

- **Size, place and "maximised" are kept** for her main window, in one small
  file of five numbers beside her other settings (`window-place.txt`, next to
  `stay.json`). `src-tauri/src/window_place.rs`.
- **Nothing jumps at the start.** The kept place goes into the window's
  description before the window exists (`open`, called where the start already
  prepares the windows), so she is drawn where she belongs from the first
  picture, also at a quiet start with Windows.
- **Maximised keeps the place to go back to.** While she is maximised the
  smaller place underneath stays as it was, so leaving "maximised" returns to
  it. A minimised or full-screen window is not a place.
- **A screen that is gone.** A place on no screen falls back to where Windows
  puts a new window (the framework does that), and if less than a hand's width
  of the top edge can be reached she is moved to the middle (`settle`,
  `in_reach`).
- **Written rarely.** Every move is remembered, and written when she is left
  for another window, hidden or closed: not at every step of a drag.
- A broken file, a size below the smallest she may have, or the place where
  Windows parks a minimised window (-32000) is no place: she opens as before.
- Not seen on a real PC yet. The rules are tested (`rustc --test` on the file
  alone, `tests/window-frame.test.mjs` for the wiring) and it compiles for
  Windows.

## An answer that is ready while you are elsewhere (ANSWER-READY-1)

Her brain runs on this PC, and a long answer takes its time. The owner goes on
with something else and had to keep looking back to see whether she had
finished. Owner, 2026-12-23: "improving User experience and interface".

- **Her button on the taskbar glows** when an answer is ready while her window
  is not the one in front, until the owner comes back. It is the gentle kind:
  the window does not jump to the front and nothing sounds.
- **Only an answer she was writing counts.** `ui/answer-ready.mjs` watches the
  list of messages: what she is writing gives way to an answer. A chat that is
  merely drawn again (opened, restored at the start), or an answer the app
  gives at once, calls nobody.
- Native side: the command `window_attention` in `lib.rs`. A child's profile
  may use it too. A phone has no such button and the command does nothing
  there.
- Hidden by the clock she has no button on the taskbar, so nothing shows.
  That case is left as it is: her reminders already use system notices.

## The up arrow brings back what was asked (ASK-AGAIN-1, 2026-12-23)

- In the empty Ask bar, the up arrow puts the last question of the chat in
  sight back into it, with the cursor at its end: to ask it again, or to put a
  word right first. Up again goes further back and stays at the oldest; down
  comes forward and ends at the empty bar.
- Words of one's own are never replaced: the key does this only while the bar
  is empty or still holds exactly what it brought back. In several lines the
  arrows move the cursor first, and only the top line leads further back.
  Not while an earlier message is being edited.
- The same in the bar over other programs, for what was asked from that bar
  (`docs/ANYWHERE.md`). The rule is `ui/ask-again.mjs`, pure logic for both.
  The Keyboard list (F1) names the key.
- Proofs: `tests/ask-again.test.mjs`, `tests/ask-again-browser.mjs`,
  `tests/quick-ask-browser.mjs`. Not seen on a real PC (PC_TEST 4.174).

## The menu names its keys (KEYS-SHOWN-1)

- "New chat" shows "Ctrl N" and "Find" shows "Ctrl K" at the right of their
  rows, in small print, while the mouse or the keyboard is in the menu
  column. With the mouse elsewhere the column is as calm as before.
- Only on a PC (a mouse, and wider than 820 px). German keyboards say "Strg".
- The same style as the "Esc" of Find: a key is named by its cap, not drawn
  as a button.

The tabs have keys too (TAB-KEYS-1, `ui/tab-keys.mjs`): Ctrl+1 to Ctrl+8 in
their order, Ctrl+comma for Settings. The place of the key counts, so they work
on a French keyboard as well. A tab shows its key only while it is pointed at,
or the menu would be full of numbers. A new tab gets the next number, in
`index.html`, in the list of keys under Accessibility and in all languages.

## The pictures of her tools (TOOLS-3D-1)

A card shows either the real screen (World, Chess, Physics, Night sky and eleven more) or a
small real scene. The scenes were flat blue drawings next to those screens, and a new person
met them first on every tab. Now each is built from things: gold, white marble, blue glass,
light. All stand on one dark polished floor under the same light as the temple, so 68
pictures look like one set.

- `release/abilities/kit.py` has the materials, the things to build with (plates, rods, coins,
  cut sheets, things turned on a wheel, letters) and the stage. `scenes.py` has one short
  function for each card. The prints in them (cards, posters, calendar pages, a collage) are
  drawn by the tools' own code, `prints.mjs`.
- With `--clear` the same scene comes without floor and night, cut to its edges. Those stand on
  the first page of a tool (`ui/assets/start`), so the card and the page behind it show the
  same thing.
- A card cuts off a tenth at the top and the bottom: keep the thing between z = 0 and 2. No
  words, because the picture is the same in every language. Letters as toys are fine.
- Made with Blender (`pip install bpy`), about ten seconds each. It is a build tool and is not
  shipped. For a quick look: `--size 480 --spp 16`.

    node release/abilities/prints.mjs prints
    python release/abilities/scenes.py cards --prints prints --spp 20
    python release/abilities/pack.py cards ui/assets/abilities
    python release/abilities/scenes.py alone addons cook law ... --clear --size 1100 --spp 18 --prints prints
    python release/abilities/pack.py alone ui/assets/start

Find shows the same pictures, small, in front of each tool (FIND-3D-1, `assets/abilities/small`,
written by `pack.py` whenever the cards are packed). Chats, settings and things to say have their
sign on a small enamel plate of the same size, so all the words stand in one column. On a phone the
kind is not written out as well: the words get that room.

## What the games are played with (PLAY-3D-1)

The games and Kids' corner look like the pictures that lead to them. Their pieces are real 3D
things seen straight from the front (`release/abilities/pieces.py`, packed into
`ui/assets/play`, all of them together under 560 KB):

- Marbles lie in the dishes of an enamel board: gold in its place, blue with a white ring
  elsewhere in the word, night when it is not in the word. The ring and the brightness tell them
  apart without color. Under a letter there is no glint: it stands near the edge.
- The wheel has a gold rim that stays still while the slices of blue glass, marble and night turn
  under it, so the light does not turn with them. Gold is kept for the one that is picked.
- The court has a crown, a diadem with rays and a laurel wreath, all gold. The back of a card is
  blue enamel with gold laid in.
- In Crossword and Sudoku a square to fill is a well. What stands there is a raised tile: a
  letter you wrote, a number that was given. Your own numbers lie in the well, so the two never
  look the same. A solved board turns to gold, tile by tile.
- Letters and numbers in Kids' corner are toy blocks. There is one block without color
  (`block.webp`); the page lays the card's own color under it. Shapes and colors stay on dark
  cards, because there the color is what is learned.
- The strings of the Tuner run over a fingerboard, with gold frets for a guitar and its family
  and without for a violin's. Each has a marble: gold once it is in tune.
- The Metronome has a body of marble and gold. Only the rod and its weight are drawn live, in
  front of it; the rod turns at the middle of the picture, .86 of the way down (`BODY` in
  `ui/metronome-view.mjs`). Draw the body again and that place must stay.
- The books in the Library are bound in cloth (BOOKS-3D-1). `book` and `bound` (with a gold
  frame, for the covers drawn by `ui/library-covers.mjs`) hold no color: only shade, light,
  paper and gold, see-through elsewhere, so they lie over any cover without blending. The
  front is a true 2 x 3; what lies behind it goes up and to the right (`BACK`). Each book
  stands on a `ledge` of its own. The light page is an open book on a PC.
- Sheet music is paper on a music stand (PAPER-3D-1): `desk` is stretched by `border-image`,
  which keeps its edges, and `lip` lies in front of the sheet. Ink is dark there, so a note
  that sounds turns red with lamp light round it, never gold.
- The Beat maker has rubber pads in a metal case (PADS-3D-1). A `pad` holds only shade and
  light, as a book does; the color under it is the lamp in it. `pad` and `deck` keep their
  corners through `border-image`, so a pad may have any shape.
- The Score keeper gives medals (`first`, `second`, `third`) by place, the same one for the
  same points, and a `cup` at the end.
- A flash card is paper in front and blue with a gold frame behind, drawn in CSS, and lies on
  the cards that are left (`data-pile`). On the last page `data-went` colors a card in the hand, in
  the counts and in the list alike (FLASH-END-1); in high contrast no card stays on light paper.
- The Jigsaw lies on `desk` too (JIGSAW-3D-1). `well()` lets the felt and the tray into the
  wood and `side()` makes a piece thick; the sides of all that hang together are drawn before
  their pictures, or an edge would show between two joined pieces.
- The Family tree has enamel cards and marbles on the page only (TREE-3D-1): a saved picture
  cannot reach those gradients, so `NIGHT` in `ui/family-chart.mjs` keeps plain colors.
- The Dictionary's web is marbles on rods (WORDS-3D-1): blue for a like word, gold for the
  opposite. A word above the middle stands over its marble, or the rod would run through it.
- Habits ticks a day with a glass marble. Cooking writes what to get ready and each step on a
  recipe card in a `desk` frame (COOK-CARD-1); ink on paper needs its own colors, so the card
  sets `--a-ink` and the others itself.
- In Law, what is written (a law, an opinion, a contract, a letter) is ink on paper (`law-sheet`),
  and what she says herself is on blue enamel with her orb (`law-hers`), so the two are never
  taken for each other (LAW-LOOK-1). A field cannot mark words, so the same letter lies under it
  (`law-under`) with the missing facts in gold: both need the same font, line height and padding.
- Keep track has a thing for each of its nine kinds (TRACK-3D-1): `track_*` in
  `release/abilities/scenes.py`, drawn with `--clear`, packed by `pack.py` into
  `ui/assets/track`. A new kind needs its thing there. Bars in Keep track and Bills are round
  glass, by a gradient across them; gold is only for the month that is open.
- The figure in Workouts and the Rep counter (WORKOUT-3D-1) is a solid body of lit blue glass: the
  light comes from the upper left, the muscles at work are gold, and the limbs far away are darker.
  It stands on one marble podium (`podium` in `release/abilities/scenes.py`, `drawPodium` in
  `workout-figure.mjs`) with the time run so far as a ring in the stone. The words have an enamel
  plate of their own, and the podium's lower edge never reaches it, also on the smallest phone.
- A shopping list shows a thing for each shelf of the shop (SHELVES-3D-1, `shelf_*` in
  `scenes.py`, packed into `ui/assets/shelves`, twelve in all), beside the name of the shelf. A new
  shelf in `list-aisles.mjs` needs a scene, a name in `THINGS` (`lists-view.mjs`) and a line in
  `lists.css`. What is ticked becomes a glass marble with a gold star, the same star as in the sky
  beside the list. Reminders has a bell while nothing is set, and a thing for each of its ideas.
  What Athena remembers is kept by her owl (`memory_owl`): large while there is no note, small
  beside the first line after that.
- The lock beside a new password grows with it (LOCK-3D-1, `lock_*`): open iron, bronze, blue enamel
  with gold, gold. Its strength is also four marbles and a word, never the color alone. Privacy has a
  shield, with a lock on it while she is offline.
- Every row of Settings, every tool and every kind of work has a small thing of its own (SIGNS-3D-1, packed to
  `ui/assets/signs`, 128 x 128, all equally heavy to the eye). New ones are `set_*` scenes: one or two thick
  forms in blue and gold, because they are seen as large as a fingertip. Tools without one show the thing of
  their card. A page takes one with `dressSign(element, name)` from `ui/signs.mjs` and sets only its size
  (34 to 60 px). The tabs on the left, buttons and signs inside sentences stay thin lines (`.oly-glyph`).

- In Coding blocks the path is marble slabs with blue enamel in them, seen from above, the stars are gold, and
  the end is a small temple front that lights up (PATH-3D-1, `slab`, `gate`, `spark`). What the blocks steer is
  Athena's own orb; a gold pointer on the floor shows which way it looks.
- Every button of the Room planner shows its thing (ROOM-3D-1, `release/abilities/furniture.py`, `ui/assets/furniture`),
  made from the same parts as the room in 3D: change `partsIn` and draw it again. Inside the room by day the sun
  comes through the widest window and lies on the floor, hills and sky stand outside, and corners are softer.
- A finished page lies in a leather folder and four gold corners hold it (DESK-3D-1, `folder`, `corners`): Invoice
  maker and Resume maker. A page to pick from is always the real one, small (`smallPage` in `ui/paper-draw.mjs`).
- Her helpers on a long job each have a medal (MUSES-3D-1, `ui/assets/muses`): Clio a scroll, Urania a planet, Thalia
  a laughing mask, Erato a lyre, Euterpe two flutes, Calliope a quill, Polymnia a wreath, Terpsichore a ribbon, Themis
  a balance on gold. `medalOf(document, name)` in `ui/job-stage.mjs` makes one; a page sets only its size.
- What is made for a wall hangs (WALL-3D-1): a calendar on a wire binding (`wire`, `hook`) whose pages turn, a poster
  on a rail with clips (`rail`, `clip`). What holds a sheet covers only its edge and is never saved with it.
- Notes of a meeting lie on a clipboard (NOTES-3D-1): walnut (`desk`), a cream sheet, a gold clip (`jaw`) at its
  upper edge. A stamp, a tick, a question mark and a pin (`meet_*`) stand before decisions, things to do, open
  questions and key points. An open microphone is a microphone with a green light. What was said hangs on a gold
  thread, a gold bead where it was marked.
- An article of Wikipedia is a page of a bound encyclopedia (PAGE-3D-1): a cover of blue leather (`folder`), a silk
  ribbon (`ribbon`), and the first letter of a longer opening on a plate of gold and enamel (`capital`), which also
  stands before each result. A picture stands in an article only where it shows that very thing: the eight topics.
- What she builds in the Workshop runs on a device (SHOP-3D-1): one rendered frame (`device`, an open middle, cut at its
  corners) is a phone, a tablet, or a screen on its `foot`. The code she writes stands on a screen too, and what a
  script printed comes out of a printer (`slot`) on paper.
- The Voice recorder is a tape machine (TAPE-3D-1): one enamel front (`console`, cut at its corners) holds two reels
  (`reel` over its `coil`), the waveform between them and the keys. `wind()` in recorder-view.mjs turns the reels by the
  moment that is heard, so they also turn when the sound is moved by hand, and the tape goes from one to the other.
  While it records, a needle on a `dial` shows how loud it is; the real `<meter>` lies invisible over it for screen
  readers. A recording in the list is a `cassette`, and each of the seven tools is a thing (`tape_*`).
- Smart home shows each thing the way it stands (HOUSE-3D-1): `house_*` in pieces.py, packed to `ui/assets/house`. A lamp
  shines as bright as it is set, also while its slider moves; a blind and a garage door come down as far as they are
  (`--part` in home.css); a fan turns while it is on; locks, doors and windows are open or shut. `picturesOf` in
  home-view.mjs says which pictures a thing has, the second lying over the first, both drawn from one place.
- Practice a song is a record player (DISC-3D-1): the `vinyl` turns with the song, so it turns slower when the song is
  slower and back when the song is moved back, and the `arm` goes from its edge to its label as the song goes on. What
  turns has no light from one side in its picture (`_spun`); the light lies still over it and is drawn in CSS.
- In Send files the phones and computers stand round the orb as things (PARCEL-3D-1, `near_*` in pieces.py, packed to
  `ui/assets/near`), every file has the thing of its kind, and what is sent goes along the line as a parcel (`--done`
  in near.css). It arrives with a green seal, or stays with a red one.
- An open email is a sheet of paper with a stamp, and a new one lies on the leather writing pad (MAIL-3D-1, `mail_*` in
  pieces.py, packed to `ui/assets/mail`). Who wrote is a wax seal with their first letter; one address keeps one color,
  in the list and on the letter. What Athena says of a letter never stands on the paper: it is on her own blue plate
  with her orb, above it. The paper sets its own ink, and turns dark with white words in high contrast.
- A step of a lesson is written on a board (BOARD-3D-1, `learn_*` in pieces.py, packed to `ui/assets/learn`): slate in a
  walnut frame with gold corners (border-image), an example in a chalk line. Only the lesson itself stands there; what
  she answers or explains again comes under it on her plate. A, B and C are glass balls, gold for the right answer and
  red for a wrong one. A finished lesson gives a diploma, where the window is high enough for it.
- What Studio makes is shown as what it is (STAGE-3D-1, `make_*` in pieces.py, packed to `ui/assets/make`): a picture in
  a carved frame, a film between two curtains that draw back once when it is new, a slide on a screen, a document on
  leather. The curtains stay behind the film and never cover it. Presenting a slide fills the window, without a frame.
- In Edit videos the clips are pictures on one film between two reels (REEL-3D-1, `make_film`, `make_reel`). The reels turn
  only while the video is made, as far as it is. The finished video gets the Studio's curtains.
- A file in the chat, in a plan to tidy and in Your PC stands as the thing it is, with its letters on it (FILES-3D-1,
  work-tools.css). The things are those of Send files and Studio; a new kind of file goes into `near_*`.
- The weather is ten things (WEATHER-3D-1, `sky_*` in pieces.py, packed to `ui/assets/weather`): sun, moon, clouds, fog, rain,
  sleet, snow, storm. They stand in the days and large beside the temperature. The words always say the same.
- Everything else in Right now has its thing too (NOW-3D-1, `now_*`, `nowThing` in now-draw.mjs): a ball for each sport, a coin,
  an arrow up or down beside a price, one for each news subject. A new league or subject needs a line there.
- Music shows what it plays (MUSIC-3D-1, songs.py): a cover for each mood, a thing on enamel for each piece (`.music-cover[data-thing]`), a record for a song without a cover.
  The moving visuals are royal blue and gold (MUSIC.md).
- A bill shows what it is for (PAID-3D-1): `paidThing(name)` in planned-things.mjs, five `plan_*` pieces more (router, card, flame, tap, pad) and a car. The same
  thing stands beside what costs the most, on the ideas, and in the field while the name is written. A name that says nothing is an envelope.
- A note in her memory shows what it is about (TOLD-3D-1, `toldThing` in planned-things.mjs). Sad notes, faith and what no line knows are a plain sheet of paper.
- A brain is a crystal cluster in a gold setting (BRAIN-3D-1, `brainThing` in packs.mjs): the bigger it is, the more crystals, and an uncensored one is red. Every download has its thing (`packThing`); on the first start the things wait in the dark and light up as they arrive.
- An answer about the owner's own day (calendar, reminders, lists, bills, her memory) shows its list on one enamel card, each line with its thing (ANSWER-THINGS-1, `dressAnswer` in planned-things.mjs). Where no line of a list is known, it stays a plain list.
- Letters in an answer are one enamel card with the seal of who wrote, and a letter she shows is a sheet of paper (MAIL-CHAT-1, `dressLetters` in mail-answer.mjs).
  The text in the page stays word for word what she said. A subject made to look like the end of her line never passes for her summary.
- In the Calendar's week nothing stands over an entry: what is earlier or later is told in the column of the hours, and a long entry keeps its name in sight while the day is scrolled.
- A connection is her orb and the other program on one cord (WIRE-3D-1, `link_*` to assets/link, `.link-wire` in jobs.css): the plug is out until they
  are joined, slides in once, and light runs along the cord only while she works. What a tool does is one picture (`handOf` in connections.mjs).
- Kids' corner is a toy box (TOYS-3D-1, release/abilities/toys.py to assets/toys, `toyOf` in kids-view.mjs): one toy for every letter word of the six
  languages, for what is counted, for each shape and a puddle for each paint. A new word in kids-words.mjs needs its toy. Only the Draw page keeps lines, because the child draws them.
- The whiteboard hangs in a frame and has real tools (DRAW-3D-1, `draw_*` to assets/draw): gold round Night glass, walnut round the Blackboard,
  maple round Paper, no wider than the space that was round the controls, and it takes no press. The ten tools are the things themselves on an enamel
  tray; the one in hand is lifted. Inks are drops. `thing` in draw-panels.mjs: a new tool needs its own `draw_*` picture (test in draw.test.mjs).
- A won game is a moment (WIN-3D-1, `win_*` to assets/win, win.mjs, win.css): in Solitaire all 52 cards whirl through the night and come down as a wreath with
  the cup in it; Sudoku and Crossword give a laurel wreath (`.win-prize`, first in the end section). `winRain(root, from)` bursts leaves, stars and ribbons from
  the prize once, also in Jigsaw, Guess the word and Score keeper, and is gone within five seconds. With reduced motion everything lies where it ends and nothing rains.
- A timer above the Ask bar is a pocket watch (CLOCK-3D-1, `clock_*`): the dial is a picture, the blue left on it and the hand are drawn by clocks-view.mjs; the
  stopwatch has two knobs, and a timer that is done is a bell that swings three times. In QR codes each kind is a thing (CODE-3D-1, `code_*`), the code a lit screen.
- A photo that is only looked at hangs on a blue wall (GALLERY-3D-1, photos.css): the carved frame of Studio as the canvas's own border, `make_lamp` above it by CSS anchors,
  the others as small framed pictures, its name on an enamel plate. Cropping, hiding, cutting out and reading take the frame away, because places on the photo are counted from its edge.
- A kind of place in Maps has its thing (MAP-3D-1, `placeThing(kind)` in map-source.mjs, `map_*` in pieces.py to assets/map): on the tiles, in the list, and large on the card. The city itself is
  a deep blue night with golden roads, houses of night glass, slate or warm stone by their height (always the same one), lit windows, whole lit floors and glass towers (MAP-GLOW-2, `mapStyle`, `litWindows`); a name of a place is never translated.
- What goes into a dish or a basket is shown as itself (FOOD-3D-1, food-things.mjs, `release/abilities/food.py` to assets/food, 91 pieces): `foodThing(words)` knows it in six languages, the longest words win
  ("chicken broth" is a pot), what has no piece is shown by its shelf. In recipes in the chat while she writes them (`dressFood`), in Cooking and on the shopping list. What money went to in Keep track (`spentThing`, `sortThing`)
  and what is left on a to-do list (`todoThing`) have theirs too (SPENT-3D-1). What stands in app.js from the start
  asks for them through `withThings` (things-later.mjs): they are read behind the home screen, because the start has a budget (later.test.mjs).
- An entry of the Calendar and a reminder have the thing they are about beside them (PLANNED-3D-1, planned-things.mjs, `plan_*` to assets/plan): `thingFor(words)` reads the words in
  six languages, the first line that fits wins. A funeral, an illness and matters of faith get none, nor does what no line knows: no picture is better than a wrong one. In the week
  a name comes before its picture: where both do not fit, the picture goes.

## The first minute (WELCOME-1)

On a new PC or phone the set-up window is not a window. Only the sleeping orb,
the world in half-light and Athena are on the screen, and the words stand right
under the orb: one sentence, one gold button, what was found out about this PC
in a quiet line. The tabs, the stars, the greeting and the Ask bar come when the
window goes (`data-welcome` on the page).

- What arrives is a constellation of its own: a star for each part, gold while
  it arrives, lit when it is here. On a phone they stand in a list.
- The orb and the world get their light as her brain arrives, and the whole
  world wakes with her, at full speed: this is the one window over the home
  screen that does not slow the pictures down.
- `ui/first-scene.mjs` only says where the words go; `ui/first-run.mjs` is the
  window and knows nothing of it. Opened from Settings, over a chat, with more
  contrast, or with less than 290 pixels under the orb, it is the plain window.
- Least contrast of its words: 9 on a PC and two phones.

## The orb lights the stars (FIRST-LIGHT-1)

When she opens, the orb comes up first and then lights the stars, the upper pair
first: a light with a tail of sparks runs out to each big star, it flares, and
its thread draws itself to its two small ones (`ui/first-light.mjs` sets
`data-dawn` on `.olympus`, `ui/olympus.css` draws it). It takes two and a half
seconds, once for each start, and never waits longer than 0.7 seconds for the
orb. Every star can be pressed from the first moment; leaving the home screen
ends it. With less motion and on a phone it is not shown. Coming home later, the
stars follow each other softly from the top down.

## The orb wakes the world (WORLD-WAKES-1)

Under the stars the whole world wakes the same way: it lies in the dark, then the
light of the orb runs out over it, over the clouds, the mountains, the temple.
Each hearth is lit when that light has passed it, and flares up first. `waking`
in `ui/olympus.mjs` counts how far it has come, `wake` in `ui/night.mjs` draws it, and after five seconds it costs nothing any more. It
comes once for each start, on the home screen, on a PC; not with less motion or
light graphics. Whoever leaves the home screen meanwhile finds it awake.

On a new PC the edges of the world stay in the dark until her brain is there
(`runOut` in `ui/night.mjs`): the light comes nearer with the download, and when
she wakes, the rest of the world wakes with her.

## Flying into a star (FLIGHT-1)

On a PC a full-screen view does not just appear: the star that was pressed comes
nearer until its light fills the middle of the screen, and the view stands there
(`ui/flight.mjs`, half a second). Closing the view falls back into the same star,
which flares. A card on a page works the same way; a view she was asked for in
words comes from her orb. When a tab or another view takes over, there is no way
back in between.

The view is open and takes the mouse from the first moment. It is never scaled
itself, because views measure themselves while they open, and it is seen only
once the dark covers the home screen (`data-flight`). Only `transform` and
`opacity` move, so it stays smooth while a 3D view is being built. With less
motion, light graphics, a narrow window or on a phone there is no flight. A new
view gets all of this from `frameViews` and has nothing to do for it.

A card has a picture, so there the picture itself is the way in (CARD-FLIGHT-1):
it grows out of its card until it fills the screen, thins over the page, and falls
back into its place on the card when the page is closed. That is one picture and
no light, so a phone and a narrow window have it too; on an upright screen it
stays a wide band with soft edges instead of a blurred corner. Less motion turns
it off.

## A page of cards arrives (PAGE-ARRIVE-1)

The cards of a page come one after the other in the order they are read, all
within 0.8 seconds, and can be pressed from the start. On its way up to its
place above her the orb passes behind the page, as it does behind the words of a
chat: nothing lies over what is being read. In Explore, where typing sorts the
cards, they stand still.

## The orb beside her words (CHAT-ORB-1)

In a chat, on a PC and on a phone, the small picture beside Athena's name is her
orb, never her face. It stands still. The owner's own words have no picture.
Proof: `tests/chat-orb-browser.mjs`.

The same holds everywhere she speaks (SAID-ORB-1): in the picture views, World, Chess, Right now,
Markets, Sports, Email, Law, Lessons, Connections and diagrams the small round picture beside her words
is `assets/orb-small.webp`. It has its own rim of light, so it gets no gold ring, and it glows as
loud as she speaks. Her face stands only large: at home and behind a single answer in Right now.
`panels.test.mjs` fails when a small face comes back.

## The orb answers a hand (ORB-TOUCH-1)

A mouse or finger near the glass draws the gold and the water toward it and turns them round it, and a press
sends one wave out from there. It fades in and out within half a second. With no hand near, every picture of the
orb is exactly what it was. Who asks for less motion gets none of it. It is light only: a press on the orb still
starts Talk, and nothing else moves. `hand` and `poke` in `ui/olympus.mjs`, the water in `ui/light-orb.mjs`.

## Her owl (OWL-ALIVE-1)

The owl on her shoulder holds still, then turns its head in one go to something else. It looks where the mouse
points, blinks, leans its head while she listens, looks at her now and then while she speaks, and closes its eyes
when she sleeps. Its eyes are lit in her blue. It is her own painting, turned in the shader (`owled` in
`ui/statue.mjs`); `owlPose` says where it looks. The head turns no further than the painting carries.

## Her gown in the breeze (SILK-1)

Her close-up shows her from the crown to the belt, and only her skirt used to sway, so there her gown hung as
still as stone. Now a breeze that comes and goes moves the piece that hangs from her brooch, the sleeve over her
arm and the folds across her, and light runs down those folds from the brooch. `silk` in `ui/statue.mjs` says how
much each place of the painting moves: her skin, her owl, the brooch and the belt stay. It is a movement, never a
blinking, and it stands still with less motion.

Her gold catches the light the same way (GLINT-1): every seventeen seconds one gleam walks round the points of her
crown and then along her belt.

## What things are made of (GILT-1, RAIL-3D-1)

`ui/design.css` holds five materials, and no page writes its own: `--a-gilt` (gold metal, the one main action),
`--a-glass` (blue glass, everything else that is pressed), `--a-lit` (lit glass, what is chosen), `--a-slate`
(cards and windows) and `--a-well` (what is written into). Each ends in the plain color it stands for. Words
keep 4.5 to 1 on the lightest place of each; `view-frame.test.mjs` measures it. High contrast stays flat and black.

The menu and the list behind + show the same small 3D pieces as the tools (`assets/signs`), her name is gold, and
the Ask bar has an edge of gold and light that turns blue while it is written into.

## The halls (HALLS-3D-1)

Behind the page of a tool stands a hall of Olympus, one for each tab: an archive of scrolls (Files), a terrace over
the sea (World), a workshop (Create), a library (Learn), a hall of games (Play), a terrace in the first light
(My day) and a great clockwork (Settings, HALL-7). They are made by `release/abilities/halls.py` and stand still. The night lies over them in blue, most of
all in the middle, so words keep their contrast. `hallOf` in `ui/view-frame.mjs` gives a page the hall of the tab its
card is in; `--hall-back` in `view-frame.css` is the finished ground. Views that are a picture themselves (chess,
sky, human body and others) and high contrast have none. When a game is won its hall lights up. The tab itself stands in the same hall (`.oly-hall` in `olympus.css`),
so opening a tool goes deeper into one place; the hall ends where she and the orb stand.

## What is moved, ticked, filled or chosen (HANDLES-1, CHOSEN-1)

A slider is a golden ball (`--a-ball`) in a groove (`--a-groove`), with light behind it as far as it has gone; a tick
and a radio dot are gold (`--a-gilt`); a progress bar fills with gold. They are written once, at the end of
`view-frame.css`. A page says only how wide, and never `accent-color` or a ball of its own. How far a slider is comes
from `--full` where the page sets it, otherwise from the place of the ball itself. What is chosen in a row of buttons or
a list is lit glass (`--a-lit`) with a light edge, everywhere; gold stays for the one thing to press. Lines and fills
in tools are the blue of `--a-line`, not the old teal.

A switch (SWITCH-3D-1) is the same ball in a short groove: silver at the start when it is off, gold at the end with
light behind it (`--a-lane`) when it is on. Where the switch is one element, `--a-off` and `--a-on` paint it whole.

## Her work in the chat, and what a file is (STEP-3D-1, CLAY-3D-1)

- Each step of her work has the 3D piece of what it uses, in a round blue setting: a magnifier for a search, the globe of wires for a page she reads, clouds for the weather. `stepSign(label)` in `ui/signs.mjs` reads it from the step's own words, so a saved chat has it too and nothing new is stored. A new tool needs a line there.
- While a step runs, one gold light goes round its setting. It stands still with motion off. A step that waits for a yes has a gold rim, a step that did not work a pale piece; the word beside it always says it as well.
- In Find a file is shown by its kind (`fileThing` in `ui/pc-work.mjs`), not by a picture of a chat.
- What is approved, and a file that is read, stands in a well (`--a-well`), like anything in a field.
- Every page and every window has its 3D thing before its name (TITLE-3D-1). `signTitle` in `ui/view-frame.mjs` sets it by the id of the dialog (`titleSign` in `ui/signs.mjs`), `view-frame.css` shows it. A page whose id is the name of its sign needs nothing; any other needs a line in `WINDOWS`. `view-frame.test.mjs` fails for a page without one.
- Each topic of the law has a thing from another page (`THINGS` in `ui/law-view.mjs`, LAW-3D-1): a door for renting, a gavel for small claims.
- Coding blocks are thick pieces with a light on their upper edge. One SVG filter does it (`#cd-clay` in `index.html`), whatever shape and color Blockly draws.

## It is a chat (words)

On screen a talk with her in writing is a "chat", never a "conversation" or a
"session". The one exception is the translator view, where two people do have a
conversation. `"New conversation"` in the code is the mark of a chat without a
name, not a text for the screen.

## One word for one thing (SAME-WORDS-1)

What does the same is called the same in every tool: **Save picture**, **Save as
PDF**, **Save as Word**, **Save as Excel**, **Start over** (what is there goes,
Undo brings it back), **Undo**, **Done**, **Cancel**, **Delete**. Only PDF pages
say **Save PDF**, because a PDF is what was opened. A sentence that names a button
uses the button's own word, in every language. `tests/button-words.test.mjs`
knows the names that are no longer used.

WAY-BACK-1: one press never loses what somebody made. Either the page offers
**Undo** (small things: a line, a card, a drawing, a talk in the Translator, also
when a changed language empties it), or the button asks once more (what cannot
come back: a file, a course, all chats). Every page was read through for this on
January 2, 2027.

## The Chats window, by day (CHATS-BY-DAY-1)

- The window behind the magnifier beside "Recent chats" (Ctrl+F) has the calm
  look of Find: plain rows that light up under the mouse, no outlined pills.
- Without a search the kept chats stand under "Kept at the top", "Today",
  "Yesterday", "Past 7 days", "Past 30 days" and "Earlier". A heading is only
  there when a chat stands under it, and the heading of the day in view stays
  at the top of the list.
- A row says the chat's name, when it was used last (the time for today and
  yesterday, the weekday within a week, then the date, with the year once it is
  another year) and its newest words on one line, without signs of formatting.
  The count of messages is gone: it told nobody which chat was which.
- An empty chat is the home screen and gets no row.
- With a search the word that was looked for is lit in gold, in names and in
  the found lines, as in Find.
- The head, the search field and the line below it stay where they are; only
  the list scrolls. It fades at its lower edge while more is below.
- "Delete all chats" is rare, so it stands small at the end of the line that
  says where chats are kept, turns red only when it asks back, and is gone
  while something is looked for: beside "3 matches" it would seem to delete
  those.
- On a phone a name has the whole line, and a second one when it needs it; the
  time leads the newest words below (CHAT-NAMES-1). Beside the time names were
  cut, often in the very word that was looked for. What was found there gets
  two lines too.
- A day's name has a ground of its own only while it stands over the rows
  (`@container scroll-state(stuck: top)`).
- With a mouse the cross that deletes a chat takes the place of the time while
  the row is pointed at or reached by keyboard. A finger cannot point, so on a
  phone the cross always stands beside its row.
- The list at the left fades at the edge where more chats lie beyond it. Five
  names used to read as all there is.
- The greeting names the chat that was used last. It used to name the first of
  the list, which is the one kept at the top, however old.
- Code: `ui/chat-days.mjs` (no clock of its own), drawn by `renderSearch` in
  `ui/app.js`, looks in `ui/olympus.css`. Tests: `tests/chat-days.test.mjs`,
  `tests/chat-days-browser.mjs`.

## The way out of a small window (WAY-OUT-1)

- The round cross that closes a small window is styled by its place: the last
  button of the window's head. Never find a thing in a style sheet by the
  English words of its label. The label is translated, so the old rule on the
  word "Close" matched nothing in Spanish, French, German, Italian and
  Portuguese, and the cross lost its shape and its place in all twenty small
  windows.
- In a new small window the way out is the last thing in the head.
  `tests/way-out.test.mjs` fails otherwise.

## The menu in a low window (MENU-FITS-1)

- Find, Settings and "Built by" never leave the screen. The menu column needs
  about 810 px of height with everything in it; a laptop with 768 lines, or her
  window snapped to a quarter of the screen, has less. Before, Settings was
  cut off there and the rest could only be reached by scrolling a column that
  shows no scroll bar.
- The column gives up room in steps, and takes each only when the one before
  is not enough: first the rows of the menu stand closer (32 px, only where a
  mouse points), as soon as fewer than four recent chats would be in sight
  (FOUR-CHATS-1: a common laptop showed one and a half); then the list of
  recent chats shrinks to one row; then the list goes and its heading with the
  magnifier stays (it opens every chat); and last the heading goes too. At
  850 x 610, the smallest window the app allows, a recent chat is still
  there; the last two steps are for larger text in such a window.
- A list is whole rows or it is not there, never a sliver.
- "Built by" with the owner's two accounts is never among the things given up.
- `ui/menu-fits.mjs` measures the column and sets `data-room` on it ("close",
  "low", "lowest"); `ui/olympus.css` does the rest. It measures again when
  the window or any part of the column changes size, so a new part in the
  column needs no rule of its own.
- In a narrow window without small stars, her words under the orb stay between
  the two lower stars (`--under` in `ui/olympus.mjs`), as they already did in a
  wide one.
- Tests: `tests/menu-fits.test.mjs`, `tests/menu-fits-browser.mjs`.

## What a button does, in her own box (HINTS-1)

A thing with a `title` used to bring up the grey box of Windows: another
program's look on her screen, and never for the keyboard. The words now come
in a small box in her colours.

- `ui/hints.mjs` does this for the whole app. Write a `title` as before
  (`node.title = ...` or in the page); nothing else is needed.
- While the pointer is on a thing, its `title` attribute is empty, so the
  system has no words to show. `node.title` still reads and writes the real
  words in that time, and the attribute is back when the pointer leaves. A
  proof that reads the attribute must not have its mouse on the thing.
- A small button that is only a sign ("+", "×", an arrow) shows its
  `aria-label`. A button that already says what it does shows nothing, and a
  hint never repeats words that can be read where they stand, unless they are
  cut off there.
- It shows after 0.45 seconds, the next one at once. A press, a key, the wheel
  or a scroll takes it away. A button reached with Tab or the arrow keys shows
  its hint too. A finger gets none.
- It stands under its thing, above it at the bottom of the window, by the
  pointer over a large area, and never leaves the window.

## The mountain is real (OLYMPUS-3D-1)

Behind the home screen stood a small cut-out of her painting, four times
enlarged. Now it is a landscape built for it in three dimensions: the crag with
the temple, its waterfall and lower halls, a second rock with a round temple,
snow mountains and a sea of clouds.

- `release/olympus/` builds it from nothing but code (Blender as a Python
  package, about half an hour): `mountain.py`, `clouds.py`, `pack.py`. How to
  run them stands at the top of `mountain.py`. No picture of anyone else is in it.
- Every layer is worked out once for each light: Moon, fire, orb, water. So
  `ui/night.mjs` can flicker each hearth, let the water fall, lay the orb's own
  light and the colours of the hour on the stone, and move near and far apart
  as the pointer moves, from the real distance of each dot.
- The clouds are real vapour, worked out once. Two readings of them take turns,
  so they drift without end and never jump.
- `release/olympus/still.mjs` draws the still pictures with the same code:
  `olympus-still.webp` for the PC's first moment and a PC without WebGL 2,
  `olympus-night.webp` upright and faint behind many pages, `phone-*.webp` for the phone. Run
  it again after any change to the look of the night, and
  `node tests/skies-browser.mjs <folder> pictures` for the small pictures of the skies.
- In a window too small for her column the mountain steps aside, so the greeting
  never lies on the bright pillars. Names of stars and the greeting have a soft
  breath of night behind them. Measure contrast again after any change
  (`tests/faintest.mjs`): 4.5 or more at every hour and sky.

## Something lives up there (FLOCK-1)

Every ninety seconds nine cranes cross the sky in a V, high over the clouds and behind the temple. Before a bright
sky they are dark, in the night the stars and the Moon make them pale. They beat their wings a few times, one after
the other, and glide. Her owl watches them go. `cranesAt` in `ui/night.mjs` says where each one is, the shader draws
them, and the box round the flock keeps it free of cost everywhere else. None fly in rain, snow, fog or thunder,
during a talk, with less motion, or on a phone, whose home screen stays a still picture.

## A card answers the pointer (CARD-LIGHT-1)

On a PC the card under the pointer is lit from where the pointer is, its edge
shines there, and its picture moves a little against it, as if it stood behind
glass (`ui/card-light.mjs`, looks in `ui/olympus.css`). It happens only while
the pointer moves over a card, so a page at rest costs nothing.

## The sky follows the owner's day (SKY-HOUR-1)

Olympus stays a night scene, but its sky is the owner's real one. The first
light and the sunset glow behind the temple while they happen outside, dusk is
violet, the day is a clear dark blue with fewer stars, and deep night looks as
it always did. Tonight's Moon stands in the free sky above Athena.

- `ui/sky-hour.mjs` says how the sky looks at one moment, from the height of
  the Sun and the place of the Moon (`sky-math.mjs`, the same numbers as Night
  sky). `ui/night.mjs` draws it. It is read once a minute, and every change
  comes over a few seconds.
- The place is the one chosen in Night sky, or else the city of the PC's time
  zone. Nothing is asked of the internet and nothing new is kept.
- What is true about the Moon: whether it is up, how high, its phase, the side
  its light comes from, and how its face is turned. Where it stands on the
  screen is drawn, so that it is always in the free sky: it rises on one side
  of her, is highest over her head and sets on the other side. By day it is
  pale. It is not drawn where the orb is, nor in a window without her column.
- The Moon can be pressed (`.oly-moon`): Night sky opens with the Moon close
  up. Its hint says the phase.
- Every word on the home screen keeps a contrast of 4.5 or more at every hour.
  `tests/sky-hour-browser.mjs` measures it on the screen. Measure again after
  any change to the colours in `LOW` and `BLUSH`.
- With light graphics or without motion the sky is one still picture that is
  drawn again each minute.
- A phone keeps a still picture, for its battery, but it is the picture of the
  hour: night, dawn, day, sunset or dusk, or the sky picked in Settings
  (PHONE-SKY-1, `ui/phone-sky.mjs`). Seven pictures of about 60 KB each,
  `assets/olympus/phone-*.webp`, drawn by `release/olympus/still.mjs`. She opens
  with the night, and the hour comes up over it.

## A page is read when it is opened (FAST-START-1)

Athena once read 798 files (14.5 MB) before anyone could type. A page that is
not on the home screen is now read when it is first needed.

- In `ui/app.js` a new page is made with `pageLater(() => import("./x-view.mjs"),
  ({ createX }) => createX(...))`, never with an `import` at the top. Its
  button can call `open()` at once. A page that fails to load is told and tried
  again at the next press. Add it to the list of `readSoon` near the end of the
  file too: its code is then read while the button is still being pressed.
- Until it is read, a sleeping page answers `isOpen`, `running` and the like
  with false (`ui/later.mjs`). Code that needs a real answer from it at once
  calls `if (!await awake(view, thread)) return;` first.
- Words and sizes that others need from a page belong in a small file of their
  own (`pulse-plan.mjs`, `paper-size.mjs`), or the whole page is read again.
- Large tables of numbers go apart from the names that a question may use:
  `molecule-data.mjs` (names) and `molecule-shapes.mjs`, `sky-data.mjs` (names,
  cities) and `star-data.mjs`. Only the page reads the second one.
- Her instant answers (`quick-answers.mjs`) are read right after the home
  screen stands there. A question sent before that waits for them: none may go
  past the safety answers.
- `ui/opening.js` puts the still orb where it stood last time before anything
  else is read; `ui/opening-place.mjs` keeps that place on the device.
- The looks of a page wait too (DRESS-LATER-1). Its stylesheet stands in
  `index.html` in its usual place, with `data-page disabled`, and
  `ui/dress.mjs` puts all of them on after the first picture. Leave those two
  words away only when the home screen or an answer in the chat needs the file.
- Work no one has asked for yet does not belong at the top of a module: a table
  of words, sixty patterns or a large library is made when first asked for
  (`list-aisles.mjs`, `true-done-words.mjs`, `readMath` in `graph-source.mjs`).
- `tests/later.test.mjs` holds the number of files and their size at the start.
  `tests/later-browser.mjs` opens every such page twice, on a PC and a phone.

## Between two pictures the screen rests (REST-1)

With nobody touching her, the home screen draws 30 pictures a second and not
60. It used to ask the screen for 60 all the same and throw half of them away,
which kept a phone's processor awake. It now sleeps between two pictures
(`rest` in `ui/olympus.mjs`), and looks only about twice a second whether a
full page still covers her. She moves again at once when such a page closes.

An endless CSS animation undoes that rest: the browser puts the whole screen
together again at every refresh, 144 times a second on a fast screen
(STARS-REST-1). So what moves without end goes in steps, the stars 30 times a
second and the sky behind the pages 15 times, all at the same moments. The soft
beginning and end of each movement stand in its keyframes. After two minutes
with nobody there (`data-alone`) the stars hold still and only she goes on. On
a real PC with a 144 Hz screen the home screen at rest took 66 % of one
processor core before, 44 % with the steps, and 19 % once nobody is there.

An open sound card costs too, also in silence (SOUND-REST-1): 1.5 to 2 % of a
core for as long as the app ran, from the first soft sound on. Her voice and
the soft sounds let it go after 20 quiet seconds and take the same one back
with the next word. A new page closes or suspends its `AudioContext` when it
closes. A page that builds something slowly looks again, when that is ready,
whether it is still open: World went on drawing its Earth behind the home screen
when it had been closed while loading.

While somebody works in another window the home screen and the moving pages hold
still, because `data-motion` is then `paused`. A page with a clock of its own
has to ask `document.hasFocus()` too (OUT-OF-SIGHT-1): the planets and World
went on for their clocks, with 103 and 81 % of a core in the test browser, which
draws without a graphics chip. Now it is 2 and 4 %. World takes one new picture
each minute there, and a replay waits.

On a real PC with the internet on, World still took 84 % (WORLD-REST-1): the
space stations asked for a picture at every refresh of the screen, although their
clock moves once a second. What moves now asks for a picture only when it has
moved, and behind another window World looks once a second whether there is
anything to draw, without the map engine's own loop. Measure a page with the data
it has in real life. And draw the engine through `widget.render()`: with
`scene.render()` it lost its clock and then the globe.

The other 3D pages did nothing behind another window either, and yet asked for
the next picture sixty times a second (OUT-OF-SIGHT-2). Their loops now go
through `pace.next(loop)` and `pace.stop()` from `pace.mjs`, never
`requestAnimationFrame`: behind another window they look three times a second, and
the focus, a press, the wheel or a key wakes them at once. Under a page that
covers it the home screen's stars stand still (`data-covered`). A page that draws
by itself remembers what it drew last, and leaves the same picture standing.

A page that only stands open costs next to nothing (REST-2, 2027-01-01). Right now,
Sports, Markets and Betting odds asked for a picture sixty times a second to glow
with her voice, also while she was silent: `createGlow(root, {motion, voice, paint})`
in `pace.mjs` asks five times a second until she speaks or `paint` has something to
move. Music draws only while its stage is open. `pace.next` rests until shortly
before the next picture is due, and after two minutes without a mouse, finger or key
the 3D pages draw 30 pictures a second, as the home screen does. What people look at
from across the room (workout, metronome, tuner, rep counter, Living water) says
`createViewPace(undefined, { watched: true })` and never draws seldom. On a phone the
orb waits while a window hides it whole. Work in a second on the phone window in the
container, before and after: Right now 45 and 5 milliseconds, Markets 65 and 5 to 26,
Sports 24 and 2, Music 21 and 2, What Athena remembers over the home screen 336 and 2.

Questions about her own app are answered by the app (FIRST-STEPS-1, 2027-01-01), because
her model has never seen her screens: 57 of 89 questions a new owner asks went to it. The
answers stand in `own-howto.mjs`. Whoever moves, renames or removes something on a screen
changes them too. An answer that names a key, a mouse or the left side needs its own words
in `PHONE` there. Words that mean her only at the start of a chat ("is it free") stand in
`FRESH`, or carry `FIRST` in the list. Every page is found by its name through
`parseToolAsk`, from the names on the screen: a new page needs nothing, except a line in
`MEANS` when its name does not say what it is, or in `WORLDLY` when the word means
something else first ("where is the universe").

NEWCOMER-1: what people ask before they trust a new app ("do you collect data", "do I need a graphics card", "is there
a Mac version", "can you control my computer") stands there too, and never goes to her model, which has not seen the app.
The numbers are those of README.md, and `tests/own-howto.test.mjs` compares them: whoever changes what she needs, or what
the first set-up downloads, changes both. What she can't do is said with what comes closest.

NOT-WORKING-1: so does what people say when something goes wrong ("the download is stuck", "my reminder didn't go off",
"my chat disappeared", "it froze"). The answer begins with the first thing to try, names a button as it stands on the
page, and is checked against the pages by `tests/own-howto.test.mjs`. Words that could mean another program or the world
("it's too bright") count only at the start of a chat (`FRESH`). Whoever changes a button these answers name changes them.

KILLED-ASK-1: a question is kept as the chat's draft until its answer is there. When the app is closed or Android ends it
in between, the question waits in the Ask box. With **Keep my chats** off nothing of it is stored
(`tests/killed-browser.mjs`).

Years of someone's data, and long answers (CONTRAST-APART-1, FIND-RESTS-1, LISTS-QUICK-1,
HINT-OLD-1). Try a change with hundreds of notes, lists and events in her, not with an empty
app. What every question looks through stands ready (an index, a memory for words), it is
not searched anew each time. Find's list is only built when Find opens. Its first 90 rows stand
there at once and the others follow while nobody waits (FIND-FIRST-1); what a thing is looked for by is put together
once, not at every letter (FIND-CARD-1). No stylesheet may
look at the `style` of an ancestor, and nothing that changes with a question (`data-state`,
`data-motion`) may end in a plain `li`, `p`, `span` or `b`: the whole chat is styled again
each time. Give the element a class, or pass a variable down. The rules for high contrast
name every kind of text, so they stand in `contrast.css`, which `access.mjs` puts on only
when it is wanted; new rules of that kind go there. A line under the Ask bar about one
moment leaves by itself (`MOMENT` in app.js), any other leaves with the next answer.

A page asked for again while it is open is closed and opened in one go, and the
browser tells about the closing afterwards (LATE-CLOSE-1). A metronome that had
just said "Here is your beat" was stopped by it. `frameViews` keeps that late word
from every page that is open again, so a page's own "close" listener may trust
that it is closed.

Her readers practise once after the start (`warm-up.mjs`), and a reader that needs
a second for its first sentence on a slow phone is felt by somebody who begins to
type (SMOOTH-CHAT-2). A long reader hands out its parts, and each practises alone.
A reader full of patterns for something rare first looks for a word that none of
them does without (CUE-FIRST-1), so most days its patterns are never built.
`tests/cue-first.test.mjs` makes thousands of sentences from the patterns and fails
when the first look loses one. Safety readers have no such look written by hand.

NEEDED-WORDS-1 does the same by itself for every long pattern that is put together:
`pattern-words.mjs` works out the words a pattern can't do without, and it is only
built for a text that has them. A file that makes patterns with `new RegExp(...)`
begins with `import { RegExp } from "./kept-pattern.mjs"`, and nothing else changes.
A literal `/.../` is not covered, so a pattern of more than a few hundred letters is
better put together. `tests/needed-words.test.mjs` makes sentences from every such
pattern and fails when one is lost, and names a file that forgot the line.

A pattern put together inside a function, `new RegExp(...)`, is forgotten by the
browser after a minute or two of other work and then built again: the first
question after a rest stood still for a second on a slow phone. In a reader of
questions it is written `kept(...)`, from `kept-pattern.mjs` (REST-KEEPS-1), and a
long one `keptFor(cue, ...)`, which builds it only when the cue is heard. With a g
it is `keptAll(...)`, for replace, match and matchAll only. `kept-pattern.test.mjs`
counts what a second question builds. Kept
patterns cost memory, a long one up to half a megabyte, so the cue matters.

A page is on screen before it works something out (LATE-WORK-1). What nobody sees
yet is made when it is looked at, and long work over many things goes in pieces of
9 milliseconds with a breath between them (`inPieces` in `library-catalog.mjs`).
A large picture is unpacked beside the page: `createImageBitmap` of the fetched
file, with the size it is wanted in, not an `<img>` drawn on a canvas. What the
graphics card has to learn is asked for with `compileAsync` before the first
picture (three.js), or comes one effect after the other (Cesium in World).

### When something goes wrong (TROUBLE-PLAIN-1)

Whoever shows an error writes `plainTrouble(error)` from `ui/trouble.mjs`, never `error.message`. It turns what the
program, the system or the network says into what it means for the person and what to do next: "Runtime lock unavailable"
is "Something in Athena got stuck. Close her and open her again." What is plain already stays as it is. The state
(`state.model.description`, `state.turnError`) keeps the exact words, because other code looks at them and System
readiness shows them. A new message in the Rust code is either plain from the start or gets a line in that table, and the
table's sentences stand in the five languages. `tests/trouble.test.mjs` reads the Rust files for messages with words such
as runtime, artifact or lock; `tests/trouble-browser.mjs` opens every page while nothing on the device works.

Said once is enough (TROUBLE-NEXT-1): behind a sentence that says already that it
did not work, use `troubleNext` instead of `plainTrouble`: "I couldn't get that.
Check your internet connection and try again." And what she thinks with is her
brain, never "the model": she is waking up, awake or not awake. "Model" stays for
the page Models, for a file of somebody's own and where the app says who wrote a text.

## A low, wide window (LOW-1)

A phone held sideways (about 780 by 360) and a PC with its text at 150 to 200 %
(920 by 510, 690 by 405) leave no room for a bar, a picture, a card and buttons
one over the other. There, `@media (min-width:600px) and (max-height:520px)`,
they stand side by side: the picture or the board on the left, the card or the
keys on the right, and the way back is an arrow without words. The shared part
is at the end of `view-frame.css`, what one page needs at the end of its own
stylesheet under the same name. A new page with a board or a picture is looked
at in these three sizes too: `tests/low-window-browser.mjs` opens the pages that
had faults and fails when a button is under something or outside the window. It
looks along the whole length of a field, and at the home screen: the greeting
above the Ask field has to be free.

Most phones held sideways are 844 by 390 or 915 by 412, which is wider than the
820 px where many pages change to their narrow layout. So that layout has to say
`(max-width:820px) and (min-height:521px)`, and the low window gets a block of
its own. What helped most often there:

- The tools of a page share the line with its name.
- The sheet, photo, slide or map has the whole height at the left, and what can
  be done with it is a column at the right.
- Something that runs or was just said (a timer, a result) stands beside the
  buttons, not in a row of its own.
- `align-self:safe center` for a card that can be taller than the window. Plain
  `center` lets it grow upwards, under the name of the page.

Pages are right when they are in use, not only when they open:
`LOOK_SIZE=844x390 LOOK_OUT=<file>` with any proof on `tests/view-harness.mjs`
turns the page to that size for every picture, saves `<name>-844x390.png` beside
the usual one, and lists words that lie over each other as well.

When a window is made narrower than 1,100 px while a page stands beside the
tabs, the page covers them (SNAP-1, `data-beside` in `view-frame.css`), and when
it is made wider, an open page goes beside them (`view-frame.mjs`). Proof:
`ONLY=snap tests/low-window-browser.mjs`.

### The smallest usual phone (SMALL-PHONE-1)

Most Android phones are 360 points wide, not 390, and German, French and Portuguese words are longer than English ones.
What fits at 390 in English may lie over its neighbour there: the Calendar's Add line covered **Today** and the arrows,
and World's **Layers** lay on its Ask field. So:

- A bar above something that stands at a fixed height is a grid with one line for the name and the buttons and one for
  the field. Long words go onto a second line inside their button (`calendar.css`, `world.css`).
- A page's name wraps beside its sign (`view-frame.css`).
- Names in small cards take `hyphens:auto`. Three or more timers show the name above the time (`clocks.css`).

`tests/small-phone-browser.mjs` opens every page at 360 x 740 (`LANGS=de,fr`), and fails when a button lies under
something or a page is too wide.

### A common laptop (LAPTOP-1)

A laptop with 1366 x 768 lines, or a larger one with text at 150 %, leaves about 1280 x 680 points for the window, and the
menu takes 248 of them. 680 pictures of the tools in use were looked at in that size. Posters and Collage had their row of
buttons under the menu, Studio's page lay over the list beside it, and the gold button of some forms was below the edge. So:

- A page is looked at there while it is used, not only as it opens: `LOOK_SIZE=1280x680` with its own proof.
- What a page is for has the room. Of a name, a hint and a picture beside it, those step back first.
- A row of buttons under a board is never wider than the board: signs with their names under them, as on a phone.
- The button that finishes a form stays in sight; where the form is higher than its card, it sticks to the lower edge.
- The name of a file and its buttons stand beside the name of the page (Writer, Spreadsheets), so the paper starts higher.
- Rules for it are in each page's own stylesheet under LAPTOP-1, with `(max-height:760px)` or `(max-width:1500px)` and
  `(min-height:521px)`, because a lower window has its own look (LOW-1).

Proofs: `tests/laptop-browser.mjs` for pages in use, `SIZE=laptop tests/small-phone-browser.mjs` for every page as it opens.

### The chat and the tabs of a phone held sideways (SIDEWAYS-1)

The tabs took a third of such a screen and the chat was a slit 200 px high. Now
they are a drawer there, as on a phone held upright: `DRAWER` in
`view-frame.mjs`, and the same words in `design.css`, `app.css` and
`olympus.css`. It asks for `(pointer:coarse)`, so a PC with a low window keeps
its tabs. Nothing but the words and the Ask field takes a row of its own: the
buttons for the tabs and for Find float in the corners and the words keep 68 px
free beside them, the line for hints has height only while it says something,
and a tab shows four cards side by side with their names. With the keyboard open
(under 280 px) the greeting leaves. Proof: `ONLY=held
tests/low-window-browser.mjs`.

What she says in Universe, Night sky, Graphs and Molecules stands at the right
of the picture in every low, wide window, where the card is, and the picture
moves over for it (`wordsAside` in `view-frame.mjs`; a view hands it to its
`setPanels`). In Human body it stands in the card, above Next. Proof:
`ONLY=sideways tests/said-browser.mjs`.

## A phone with its keyboard open (TYPING-1)

The keyboard takes nearly half of a phone (390 by 480 is left, 360 by 410 on a
small one), and split screen takes as much without one. Five rules:

- The end of the chat stays in sight when the keyboard opens or the Ask box
  grows, if it was in sight before; who reads further up keeps that line
  (`chatRoom` in app.js).
- A question of more than one line gets the whole width of the Ask box and the
  buttons go below it (`data-tall` on the composer, olympus.css, up to 760 px).
- On a full-screen page the buttons along the bottom step aside while the
  page's own field is written in, and only then: in split screen they stay.
  `@media (max-width:599px) and (max-height:560px)` at the end of
  `view-frame.css`, one page's own part at the end of its stylesheet.
- A page with buttons stuck to its bottom edge gives its scroller a
  `scroll-padding-bottom` as high as they are (Wall calendar).
- The field that is written in comes into sight above the keyboard, when it opens
  and when its "Next" leads on, also from behind a bar of buttons (FIELD-SEEN-1,
  `keepField` in view-frame.mjs). A page does nothing for it.

Proofs: `tests/typing-browser.mjs` (the chat) and `ONLY=typing
tests/low-window-browser.mjs` (seven pages and every field of seven long forms).

## One step back (BACK-STEP-1)

On a phone the back gesture, Escape and the arrow at the top lead one step up,
and out of a tool only from its first page: from a lesson to its course, its
subject, all subjects, and then to the chat.

- The button in the bar that leads out of something open inside a page carries
  the class `view-up` and its words in a `<span>`. On a phone it is the arrow.
- A button elsewhere that does the same ("All songs", "Cancel" in a form)
  carries `data-up`.
- Lessons counts its steps: what was asked for in the chat leads straight back to
  the chat (`trail` in `lessons-view.mjs`).
- A button that opens a list over the page and closes it again carries
  `data-up="on"` and says with `aria-pressed` or `aria-expanded` whether the
  list is there. The list closes first.

`wayOut` in `phone-back.mjs` finds the button. A page that puts away a smaller
part itself does that in its own `cancel` listener, which is asked first. Proof:
`tests/back-step-browser.mjs`.

## The keyboard keeps its place (FOCUS-STAYS-1)

A button that goes dark or disappears when it is pressed takes the keyboard with
it: Enter and the arrows then reach nothing, and a screen reader starts again at
the top. `keepPlace` in `view-frame.mjs` looks after every dialog. The button that
stands there now gets the keyboard back; is there none, the group it was in holds
the place, so that pressing Enter once more does nothing by mistake. A tool that
moves the keyboard itself is left alone. Proof: `tests/keep-place-browser.mjs`.

## Typing and turning pages anywhere (TYPE-AT-ONCE-1, PAGE-KEYS-1)

- Letters typed while no field has the keyboard go to the Ask bar
  (`ui/type-at-once.mjs`), and so does Ctrl+V: right after the start, after "Back
  to chat", on a tab. Only on the main screen with nothing open over it. The
  space bar and Enter stay with the button that is marked.
- PageDown, PageUp, Home, End and the arrows move the largest part in sight that
  is longer than the window (`ui/page-keys.mjs`) when nothing around the keyboard
  can move: a page opens with the keyboard on its title, which stands beside the
  scrolling part. In the Ask bar the two page keys move the chat.
- A page that uses such a key itself says `event.preventDefault()`, or the page
  scrolls as well.
- Proofs: `tests/type-at-once-browser.mjs`, `tests/page-keys-browser.mjs`.

## The first five minutes (SHORT-PAGES-1, SHORT-HELP-1)

- The first download is several files and one bar (ONE-BAR-1): its total is the
  number on the button, and its time left is for all of them. The row that is
  loading tells its own share. The card on the main screen counts only her brain
  and says so, because that is what she answers with.
- What is typed in the first minutes means her (FIRST-WORDS-2, `FRESH` in
  `own-howto.mjs`): "what is this", "is this a virus", "what are you
  downloading". It holds in an empty chat and as long as her brain is missing.
  "How do I start" opens the set-up window while no download runs.
- While her brain is downloaded she can be spoken to (WHILE-ARRIVING-1). A hello,
  "who are you" and "how long" get an answer at once (`whileArriving` in
  `first-run.mjs`). What needs her brain is kept and answered where it was asked as
  soon as she is awake, and the promise makes room for the answer. The set-up
  window only comes back when nothing is being downloaded.
- Held still (reduced motion), the orb is drawn again when her light changes:
  while her brain arrives, and when she wakes.
- On a phone the cards of a group stand two in a row, with their picture, name
  and one line. The words to try stand on each tool's own first page. One below
  the other, *Explore* was forty screens long and is now about fifteen.
- "What can you do?" names seven things from different corners, never the whole
  list. "What else can you do?" goes on with what this chat has not heard, and
  "tell me everything you can do" is still all of it. A new line in
  `ui/what-can-you-do.mjs` needs nothing else.
- A window that opens by itself puts the keyboard on its title or its first
  field, never on the cross that closes it.
- The light of "Show me around" follows what it lights until that rests, and
  the view it opens is read ahead.

## Large text on a phone (LARGE-TEXT-1)

Android enlarges every word and leaves each box as it is, up to twice the size.
`em`, `px` and boxes do not grow with it, line heights and `ch` do. `ui/access.mjs`
measures it: `--words` is 1.3 at 130 percent, and the page carries `data-words=large`
from 1.2 on, `huge` from 1.45 on.

- A button in a row of fixed width divides its text by `--grown`, or the row wraps.
  Two narrow columns become one.
- Pages that are worked with stop growing at 1.4 (`view-frame.css`), dialogs at 1.6
  (`dialogs.css`); pages that are read, the chat and Settings grow all the way.
- German, French, Spanish, Italian and Portuguese words are longer: check with `CODE=de`
  and the others too. `ONLY=nav-draw,nav-world SHOTS=<folder>` keeps a picture of each page.
- The hint in the Ask bar ("Demandez à Athena") is always shown whole; its size per
  language stands in `olympus.css`.
- Large words, such as the greeting, grow less, so the Ask bar keeps its room.
- Check a new page with `SIZE=phone TEXT=130 node tests/in-sight-browser.mjs` and
  `TEXT=200`: no word may be torn, leave its button or lie over another.
- `TEXT=130` and `LOOK_TEXT=<file>` work with every proof on `tests/view-harness.mjs`:
  the proof uses the page at large text, and the file names what is torn or over an
  edge in each picture. Look at the pictures too; proofs made for normal text may fail.
- Twice the normal size (TEXT=200) was tried with things in the tools on 2027-01-02. The
  same file also names words cut off by three dots or an edge, and two lines on top of each
  other. What mended them: a word in large letters gets its size from its longest word
  (`--long`, in `cqi` of its box), a big heading or number takes a third or less of the
  growth, and a row of a name and a sum lets the sum wrap, never the name.
- A script that needs the unit reads `getPropertyValue("--a-u")`, never a font size:
  read back on a phone, a font size is already enlarged and would count twice.
- The words of a page's title and of the buttons in its bar grow little, so the bar
  stays one row.

## What was just done is in sight (IN-SIGHT-1)

- What is added to a list that scrolls comes into view and lights up once
  (`putOn` in `lists-view.mjs`, `remind-new` in Reminders). The field keeps the
  cursor, so the next thing can be typed at once.
- What she says about a field stands right under that field or in a place kept
  for it, never over other words, and what was typed stays when it failed.
- `tests/in-sight-browser.mjs` opens every page, puts something useless in its
  first field and looks for words that lie over other words. It takes `SIZE`,
  `CODE` (a language) and `PART`.

## A long chat stays quick (LONG-CHAT-SMOOTH-1, SMOOTH-CHAT-1)

- Messages far outside the view are neither styled nor laid out
  (`content-visibility` in `olympus.css`). The newest six always are, because a
  new answer that begins at a guessed height would jump. Read a message with
  `textContent`: `innerText` is empty where nothing is laid out.
- What changes with a question (`data-motion`, `data-state`, a hidden button that
  some `:has()` looks at) must not reach a rule whose last part is `*`, `:not(.x)`
  or `:nth-child()` (SMOOTH-CHAT-3). The browser then styles every element below
  again, even when the rule is for another page. `data-still` on the page says
  that nothing may move. Nor does a rule count messages from the end: app.js
  marks the older ones with `data-older`. `tests/smooth-chat.test.mjs` looks.
- A rule with `:has()` that reaches something inside ends in a class, an id or an
  attribute, never in a plain tag such as `span` or `small` (PLAIN-HAS-1). The
  browser keeps one list for all `:has()` rules of the app, so one plain `span`
  in Spreadsheets' sheet made each letter in Writer style 22,000 elements again.
  A heading may end it: a page has one.
- The list of chats keeps the row of a chat that says the same (CHATS-STAY-1,
  `threadRow` in `app.js`); a change to a row's DOM from outside has to take it
  out of `threadRows`. What writes a date is made once for each language
  (`find-things.mjs`): with 200 kept chats that alone was a sixth of a second at
  every new chat and every question on a slow phone.
- What is asked for with each word she writes sets an attribute only when it
  changes (`mark` in `olympus.mjs`), and measures before it writes.
- The readers of a question practise while nobody is waiting
  (`ui/warm-up.mjs`): two questions, a wish and something that is only told,
  each twice, because a browser builds a pattern for speed at its second use.
  Every new reader in `sendMessage` goes on that list, the costly ones first.

## High contrast leaves no word unreadable (HIGH-CONTRAST-1)

High contrast (Settings, Accessibility) paints every word white through one rule
in `ui/access.css`. So a page with a light surface needs one of two things:

- Paper that stands for the real thing (a document, sheet music, a playing card,
  a cell in the color somebody chose) keeps its dark ink: put it in the
  `:not(:where(...))` list of that rule. Keep the `:where()`: without it the rule
  outweighs the one for pressed buttons, and they were white on gold.
- Paper that is only a look (a cooking step, a letter, notes) turns dark there:
  `:root[data-contrast=more]` with a dark `background` and white `--a-ink`.

Dark words on a gold piece say so with their own rule and `!important`. The main
button of a page gets a yellow edge there: a class that ends in `-gold`, or its
name in that rule. A button that shows a color keeps it.

## Instruments and styles (SOUND-3D-1)

- Each instrument in the Tuner stands over its name, and each style of the Beat maker has a thing that stands for it:
  a tape, a boombox, pads, a record player, a mirror ball and so on.
- They are made by `release/abilities/sounds.py` into `ui/assets/sounds/<id>.webp`. The name is the id in
  `tuner-source.mjs` or `beats-logic.mjs`, so a new instrument or style needs a picture there (a test checks it).

## Halls on a phone, numbers in beads (HALLS-TALL-1, BEAD-1)

- A window taller than it is wide (`max-aspect-ratio: 4/5`) gets a hall made for it: `ui/assets/halls/<tab>-tall.webp`, from
  `release/abilities/halls.py <folder> --tall`. It is narrow, high and open above. The wide picture, cut to a phone, put
  a grey beam right behind the headline. A page sets no `background-size` of its own on `--hall-back`.
- A number that counts steps stands in an enamel bead (`--a-bead`) with a golden rim: the steps of a first page, a
  numbered list in an answer, the points in Law. The last step of a first page is a golden ball.

## Nothing came (NONE-3D-1, HELLO-1)

- A page that has nothing to show is never one grey line. It has a picture and the reason under it, in the middle.
- `start/quiet.webp`, the cloud with three dots: a source did not answer. `start/offline.webp`, the cloud with the tick:
  no internet, and below it things that work without it. "No games" stands under the ground of its league (`groundOf`).
- No internet is one page in every tool that lives from it: `reachPage` and `frameReach` in `ui/reach-page.mjs` (OFFLINE-3).
  "Check again" is then the only golden button. What a press led to is told where it was pressed, never out of sight.
- On the Language page each language says hello in its own words.

## Everyone at the table (PLAYER-3D-1)

- In the Score keeper each player has an animal of their own from `ui/assets/toys` (`FACES` in `scores-view.mjs`). Ten
  players, ten animals. The medal hangs on the animal, and whose turn it is stands a little taller.
- `facesOf(players)` in `scores-game.mjs` says who has which. An animal stays with its player when somebody else leaves.

## Moves as pictures (MOVE-3D-1)

In Workouts and the Rep counter every button for a move shows the person of light in it. `movePicture(document, move, size)`
in workout-figure.mjs draws it from the same poses the large figure uses, so a new move has its picture at once.

## Beside a board (SIDE-CARD-1)

Beside a board or a machine (Sudoku, Solitaire, Crossword, Tuner, Metronome, Spinning wheel, Wall calendar) everything to press and read
stands on one slate card; the rule is in `view-frame.css`, a new page adds its side there. Under the board, on a narrow or low window, there is
no card. A page is looked at on 1280, 1920 and 2560 wide: a short song in Sheet music is drawn larger as far as all of it stays in sight
(`large` in `songbook-view.mjs`), coding blocks grow with their room (`roomy` in `coding-view.mjs`), and cards that do not fill a large
window stand in its middle.

A long side that scrolls (Posters, Room planner, Beat maker) has a card for each part. `--a-royal` with a golden rim is the one open thing on a
page, or something finished: an open list, the short answer of a report, "You won".

A report in Long jobs is a row of cards (REPORT-CARD-1), one for each question, with the picture of the helper who answered it before her words.
In Lists the stars of a list hang in a night over Olympus beside it (LISTS-NIGHT-1, windows over 1400 px).

## Parts of a form (FORM-3D-1)

A heading inside a form carries `data-head-sign` and its picture in `--thing`; view-frame.css sets the piece before the words.
Every field a tool has is `--a-well` with a shadow at its upper edge, so it reads as carved into the page. Switches in Wall
calendar and Spinning wheel, and the choices in Language, use the same silver and gold ball as everywhere else.

## The finished dish (DISH-3D-1)

- A recipe shows what it makes: beside its name in the chat, on its sheet in Cooking, before its name in the bar, and large on the last page. `dishThing(title)` in `ui/dish-things.mjs` picks it from the words, in six languages; what a dish is stands before what is in it, so chicken soup is a soup.
- A dish no line knows has none. It never gets a picture of something else.
- The pictures are made by `release/abilities/dishes.py` and packed to `ui/assets/dishes`.

## A thing for every song (SONG-3D-1)

- In Sheet music each song has its own small thing before its name and before the title of its sheet: `tuneThing(song)` in `ui/tune-things.mjs`, pieces from `release/abilities/tunes.py` in `ui/assets/tunes`, and pieces the app has already. The songs everyone knows share their picture with no other.
- Solitaire lays its cards further apart when the table is much taller than wide (a phone), up to 1.7 times.
- Meeting notes: nothing to ask with before there is a meeting. On an upright phone its title gives up its picture once there are earlier notes, so the way to them stands beside it.

## Pages in use on a phone (NIGHT-LEAF-1, BLOCKS-2, FIX-CARD-1)

- Long reading never stands on the picture of a hall. The dark page of a book is a leaf of night-blue paper (`--leaf` in `ui/books.css`), on a PC inside the same boards as the light page.
- In Kids' corner a shape or a color lies on a light toy block, the same for all; white paint lies on a blue one. What is to be drawn stands on a slate.
- On an upright phone the tools for changing a photo are one card under it.
- A title whose row also holds wide buttons gives up its picture on a phone (Family tree, Photos with a photo open, Meeting notes), so the name stays in one line.
- Living water (BUBBLE-1): what breathes with you is a bubble lit from above, a fine gold line around it shows a full breath; all of it is background, because phones have no shadows.

### Words that are longer than their card (SMALL-PHONE-2)

Her words in Right now, Markets, Sports and over the picture views stand in a card of a fixed height and scroll there. A card that just ends looks like a sentence she broke off, so the last line fades while there is more: a `mask` on the paragraph, driven by `animation-timeline:scroll(self)` (`now-more` in now.css, `said-more` in view-frame.css). A card of this kind scrolls in the paragraph, never in its frame.

What the app says under an answer ("I put 2L milk on your shopping list") is a message of its own. `showSecond` in app.js brings it into sight once, as far as the first line of her answer stays there (SECOND-WORD-1).

While someone talks with her on a phone, the orb leaves the room that her words and "Show the chat" need (`need` in `arrange`, olympus.mjs).

## Sharp Olympus, large skies (FINE-SKY-1, SKIES-2, PRIVACY-CARD-1)

On a strong graphics card Olympus is drawn in the real pixels of a screen that Windows enlarges (125 or 150 %), up to
what a plain 2560 x 1440 window has always cost (`skyPixels` in `ui/pace.mjs`). A star in the sky keeps its size on the
screen, and a few are larger than the rest. Home sky shows its six pictures three beside each other, each large enough
to choose by looking. In Privacy what she keeps and what went online stand on one card each: no line of words lies on
the picture of a hall. A hint that is longer than its field ends in three dots, everywhere (`design.css`).

A jigsaw that is whole comes to the middle of the table and grows until it fills it (WHOLE-1).

## A style the browser understands (VALID-STYLES-1, TUNE-1)

A value with a color behind its picture (`--a-royal`, `--a-glass` and the others) can only be a whole `background`. Where a
picture lies over it in `background-image`, use the sheet alone (`--a-royal-sheet`): with the color in it the browser
drops both without a word, and the covers in Music were dark. `tests/styles-valid-browser.mjs` fills every value in
and asks the browser about each style; run it after a change of the values in `design.css`.
The sound of a film (Edit videos) is heard from a record with a golden key and a groove, not from the browser's gray bar.

## A figure on a scale (AIR-SCALE-1)

Air quality and pollen in Right now stand on a scale of their own steps, in the
colors air reports use everywhere: every step is as wide as the next, the step
she names is lit, and the golden ball stands where the figure is. Each day has a
bar in the color of its step. The word always stands beside the color, so
nobody needs to tell the colors apart. No old hologram stands behind the cards.

The user agreement (AGREE-LOOK-1) is the first window anybody sees. Its four short
lines stand on cards beside the thing they are about, the whole text lies on a dark
well in a width that reads well, and the button stands beside its question. On a
phone the cards give up their frames, so the lines get the room.

## What she makes looks like Olympus too (SLIDES-3D-1)

The first and the closing slide show the place itself, with the left half calm for
the words; every other slide stands in the same place far out of focus. What is
read has a card, letters are as large as the words allow, and ink, soft words and
accent keep at least 4.5 to 1 on both the ground and the cards (studio.test.mjs).
A look is chosen by its picture. While a talk runs it has the whole window.

Invoices (INVOICE-LOOK-1), Word documents and Excel sheets (PAPER-LOOK-1) share one
quiet look: deep blue #12305F with a line of gold, white words on the head of a
table, pale lines instead of black frames, every second row tinted. An invoice has
the first letter of its name as a mark and its sum in a box.

**What is pressed gives way (PRESS-1, `ui/press.mjs`).** Every button, link, tab and ticked line sinks by about five pixels whatever its size while it is held, and springs back. It is done once for the whole app; a page must not add its own `:active` look. A finger that starts to scroll presses nothing. What is dragged or played (`touch-action: none`) and an element with its own `scale` are left alone, and nothing moves for someone who wants less motion. It sinks around the pressed point, so a press at its very edge still counts, and where a button's `::after` takes the presses of a whole line the line sinks (PRESS-KEPT-1). The system's blue tap box is off everywhere (`design.css`). Proof: `tests/press-browser.mjs`.

**Lists of choices and what stands under "More" (PICK-1, UNFOLD-1, both in `ui/dialogs.css`).** Every `<select>` opens as a slate card with a fine gold rim and a golden tick at the chosen line, drawn by the browser itself (`appearance: base-select`), so keys, typing and screen readers work as before. Where a browser cannot do that the system's list stays. A page only says how wide its select is; it draws no arrow and no colors for options. Its width follows the chosen words, so give it a width where that would move its neighbours. A `<details>` in the flow of a page unfolds: add its class to the list there; not for lists that float over a page. The golden signs of a day and a time and the cross of a search stand there too (FIELD-SIGNS-1). A field that offers names (`list=`) has the same inner part as a date, and gets a chevron. Proof: `tests/pick-browser.mjs`.

**Small windows leave (LEAVE-1, `ui/dialogs.css`).** A small window or a page of Settings fades away in .15 s when it closes; it takes no presses in that time. Pages with a picture of their own do not, because what draws them stops at once.

**A question before something that can't be taken back (ASK-CARD-1, `ui/ask-card.mjs`).** `askCard(text, { more, yes, no, thing, lit })` shows one card in the middle: the 3D thing it is about, the question, two buttons, and answers true or false. The careful button has the keyboard; Escape and a press beside the card mean no. `lit` makes the other button gold (an update), without it its words are red (deleting). Never `confirm()`, `alert()` or `prompt()`: a test looks for them. Proof: `tests/ask-card-browser.mjs`.

**Films (FILM-BAR-1, `ui/film-bar.mjs`).** A `<video>` never gets `controls`: `filmBar(video, { words, sound })` lays her own bar (play, place, time, sound, full screen) over the lower edge of the picture wherever the page puts it, so the page needs no other layout, only a parent with a position. It goes while the film runs and nobody moves. Full screen still has the browser's bar, because only the picture itself can stand there. Sound alone plays from the record (TUNE-1). Proofs: `tests/movie-browser.mjs`, `tests/video-browser.mjs`.

**WEATHER-3D-1.** While she shows a weather answer on a window from 1121 px, Olympus itself has that weather: `weatherOver(icon)` in `ui/night.mjs` gives cloud, rain, snow, fog and far thunder, each 0 to 1, for what the source reported; `drift` lets it come and go over a few seconds. Clouds close over stars and Moon, rain and snow catch the light of the orb, snow lies on the temple, fog takes the mountains first. Thunder is a slow brightening, never a flash. A clear sky or a few clouds, a phone, a narrow window and the light setting keep the flat sky of `weatherSky`. With reduced motion it is one still picture. Words over it are measured with `tests/faintest.mjs` and stay at 4.5 or more.

**CURVE-1 (`lineChart` in `ui/now-draw.mjs`).** A large line is light: three strokes over each other (no filter), and its colour runs out toward the ground. `tone(value)` colours it along its way by what the value means (`warmth` for a temperature, the steps of the air for air quality), `data-way` makes a price green or warm, `peaks` names its highest and lowest point, and `soft` joins the points of a temperature with a curve that goes through each of them and never beyond its neighbours. In her answer it is drawn once, from its first value on; nothing moves with reduced motion. Small lines in lists stay plain.

**TRACK-CHART-1.** Keep track's chart is drawn as wide as its card really is (and again when that changes), so its letters keep 13 units of `--a-px`; the highest and the lowest day, or the largest sum, say their own value.

**WEATHER-SOFT-1 (`weatherSky` in `ui/now-draw.mjs`).** The flat sky on phones, in narrow windows and on Right now: each flake, drop and cloud is painted once, soft, and then only laid down, many far and small, a few near and large. Sleet is rain and snow together.

**STARS-SHARP-1 (`ui/night.mjs`).** A card that is not strong draws the world behind the home screen with fewer dots (0.66 of the window). That picture now goes on a sheet of its own first, whose fourth channel says how much of the stars is still seen behind clouds, mountains and weather. `FINISH` lays the sheet on the whole window, a little crisper, and puts in the stars in all of the window's dots. So stars are fine points and not blurred squares. Strong cards draw in one step, as before.

**STAGE-3D-1 (`ui/instrument-scene.mjs`).** What one plays stands on a stage, not in an empty sky: the picture `concert` from `halls.py` is drawn by the sky's own shader, darker at the top and the bottom where words stand, and much darker than it was rendered, so that notes of light stay the brightest thing.

**ROOM-STAGE-1 (`ui/roomplan-scene.mjs`).** A model seen from above stands on something: two marble steps with a golden line, clouds under them. In the evening everything can still be made out.

**TERRACE-1 (`ui/chess-scene.mjs`).** The board stands on a terrace: dark slabs with thin gold, a round of marble, a flame at each corner and on a PC eight columns. The floor's pattern is worked out in its shader, plain and quickly, because it covers the whole window. A column or flame that would stand between the eye and the board is not drawn. The board stays the brightest thing.

**STAND-1 (`FLOOR_F` in `ui/body-scene.mjs`).** The human body stands on a round of marble with two lines of gold in blue light; the dark behind it is midnight blue like the rest of the app, no longer green.

**CARD-TABLE-1 (`ui/solitaire.css`).** Cards lie on a table: `assets/play/cloth.webp` is its marble rim with a gold band (border-image, thin on phones), the blue cloth under it is drawn in CSS. Each home shows its suit in gold, only an open card casts a shadow, and a wreath is printed on the cloth.

**POOL-1 (`ui/near.css`).** In Send files the orb hangs over a round of night water (`assets/near/pool.webp`). The devices stand on its marble rim, whose middle is at .88 of the picture, so the picture is laid out at 84.1% where the devices' line is at 74%.

**BOARD-RIM-1 (`ui/crossword.css`, `ui/sudoku.css`, `ui/guess.css`).** Crossword, Sudoku and Guess the word lie on one kind of board: the marble rim of the card table (`--rim`, 22 wide on a PC, 9 on phones and in low windows) round dark blue enamel. The size of a square is worked out from what the rim leaves.

**BELT-1 (`ui/solar-scene.mjs`).** Between Mars and Jupiter, and past Neptune, small bodies go round. Where the belts lie, their width, their tilt, the gaps and each stone's speed are real; the single stones stand for the million there are and are not named ones. They fade where the camera is close and in True sizes.

**KIDS-ROOM-1 (`ui/kids.css`, `kids` in `release/abilities/halls.py`).** Kids' corner has a playroom of its own instead of the hall of the Learn tab, wide and upright. It is dark above, where the tabs stand, and bright where the toys are. In a lesson it goes dim, the sheet is opaque, and on a wide window the words have a card.

**AETHER-1 (`ui/coding.css`, `release/abilities/aether.py`).** The path of Coding blocks hangs over a sea of clouds by night, open in the middle where the slabs lie. The clouds are a block of real depth, lit by a low warm lamp and the cool Moon and looked through from above; it needs no Blender. What the light draws lies on plain night, so thin lines stay clear.

**SEA-2 (`release/olympus/clouds.py`, `clouds` in `ui/night.mjs`).** The clouds under Olympus have heaps and knobs in three sizes with hard edges and a low Moon, where they were soft and blurred before. Two readings of a sharp picture must not lie over each other for long, or every heap stands there twice: one is seen alone for most of the time and they change over in the middle. After a change here the still pictures are drawn again with `release/olympus/still.mjs`.

**RANGE-2 (`release/olympus/range.py`).** The snow mountains behind the temple are carved, not drawn: the land rises, rain runs down it cell by cell and cuts where much of it comes together, and no slope is steeper than stone can stand. Snow lies where it is not too steep and in the gullies. One minute to build. In `ui/night.mjs` the air in front of the peaks is thinner than before and the Moon lights the snow more; every word on the home screen keeps its contrast (`tests/skies-browser.mjs`).

**MONTHS-3D-1 (`release/abilities/months.py`).** The Wall calendar's twelve pictures are one 3D valley, built once and seen through the year: mountains carved by rain, woods, a lake that mirrors them, a cottage, a boat and the same old tree, bare under snow, in blossom, green, gold and red. What changes is a row of a table: where the Sun or Moon stands, the sky, the snow line, what the tree carries, what grows on the near bank and what drifts through the air. `grade` at the end brings the whites up and lets lamps bloom. The page holds a picture only while it is open, fetches the months beside the one that is shown, and lets the month's own colors stand in until its picture is there; a file that is saved waits for its picture.

**CARDS-3D-1 (`release/abilities/cards.py`).** The eight fronts of the greeting cards are small stages built in 3D: an iced cake with burning candles, balloons over clouds, a bed of paper flowers, fireworks over a town by the water, a heart made of hearts, a lit cottage in the snow, a boat on the evening sea, a full moon among hanging stars. The upper third of each stays calm, because the words stand there; what a paper has no room for is left out at the bottom. Jigsaw cuts seven of its pictures out of them (`cut` keeps the old proportions, so a game that was kept still fits). Until a picture is there the front shows its two colors.

**POSTER-3D-1 (`ui/poster-light.mjs`, `release/abilities/signs.mjs`).** The signs on a poster are solid. One gray picture for each sign holds only its light (middle gray leaves a color as it is, lighter and darker make it swell) and is laid over the sign's own colors with `hard-light`, cut by its outline. So ten small files serve every color the owner picks. The sheet and its bands are lit from above, a sale has rays, a party confetti along the edges, a concert stage light; large words stand off the paper. The colors called "White, saves ink" keep their white paper and flat bands. The same way works for any drawn sign that must take any color.

**PAPER-1 (`ui/collage-logic.mjs`).** A collage lies on paper: light from the upper left, a fine grain, and with room round them the photos are prints with a shadow and a lit upper edge. Without room they stay edge to edge.

**SOUND-SEA-1 (`look` in `ui/beats-view.mjs`).** While a beat plays, the real sound runs away over dark water: the newest wave in front, seventeen earlier ones behind it, smaller and dimmer. With reduced motion nothing is drawn.

**OLIVE-1 (`ui/family-boughs.mjs`).** In the family tree the lines between parents and children are boughs of an olive tree: gold wood with bent corners and narrow leaves, always exactly where the lines run. Five paths for the whole tree. A saved picture has the lit cards, a night sky and a thin gold line round it (`PICTURE` in `ui/family-chart.mjs`); the PDF stays on white paper with brown wood.

**DIAGRAM-3D-1 (`ui/diagram-light.mjs`).** Every box of a diagram is a tile: under Mermaid's own shape lies its dark side, over it light from above, so it works for every kind and goes into the saved picture too. Steps are blue enamel, decisions gold, a pie is a low dome in a golden ring. A box with rows keeps square corners. Proof: `tests/diagram-look-browser.mjs`.

**BARS-3D-1 (`drawChart` in `ui/graph-scene.mjs`).** The bars of the owner's own numbers are solid columns: a lit front, a top that catches the light, a side in the shade. Thin bars stay flat. The front stands exactly as high as the number.

**PAPERCUT-1 (`ui/library-covers.mjs`, `ui/books.css`).** The covers of the free books look like layers of paper in a lit box: every layer throws a soft shadow on the one behind and catches light along its upper edge, and the moon glows. The shadow is two wide strokes, no filter, so a whole shelf stays quick.

**CLAY-1 (`ROLL` in `ui/kids-pad.mjs`, `ui/kids.css`).** In Kids' corner every written or drawn line is a roll of clay: a shady side, the color, two lights along its upper edge. The way to follow is pressed into a slate in a blue and gold frame, and the saved picture looks the same.

**CARD-INSIDE-1 (`foil`, `paintSeal` in `ui/cards-art.mjs`).** The page with the words of a greeting card has a frame of pressed gold foil and, over the words, a round piece of the front's picture in a ring of foil (`seal` in `DESIGNS` says which piece). Printed and saved cards are the same drawing.

**FOIL-1 (`play/foil.webp`, `foil` in `release/abilities/pieces.py`).** A frame of gold foil with an olive sprig in each corner, for the one card a page is about. Laid on a `::before` with `border-image: url(...) 102/<corner>`, so the corners keep their shape. In use on Flash cards (question, answer and the top of each deck; a seal shows what the set is about) and on the month's sum in Bills (MONTH-CARD-1), where a coin lies in a groove that fills with gold as bills are paid. SEAT-1: in Score keeper every card is lit in the color of its animal (`TONES` in `ui/scores-view.mjs`), and whoever leads has the foil. Not for lists, buttons or several cards side by side, except decks.


**TOPIC-3D-1 (`release/abilities/topics.py`).** The eight pictures on Wikipedia's first page are real scenes, 640x400 and about 20 KB each. The black hole is not built but counted out: every dot is a ray of light followed past the hole, so the far side of its disk is seen over and under it, and the side that comes toward us is brighter. Northern lights are the sky over the wall calendar's December. A picture at a card's head keeps its subject in the upper two thirds, because the name stands at the foot.

**TAPE-SHELF-1 (`ui/recorder.css`).** A kept recording is a cassette on a shelf, its length written in ink on the label, its name and day under it. On a phone it stays a row. The microphone stands beside the words once there are recordings, so the page never loses its picture; only a short phone leaves it out.
**ATHLETE-1 (`ui/athlete.mjs`, `release/athlete.py`).** Who shows the moves in Workouts, and who follows the camera in Rep counter, is a real body in 3D: white marble with veins, blue shorts with a gold hem, short curls under a golden band. The muscles at work are gold leaf, so the look says what a move is for. Shape and bones are MakeHuman's (CC0), 215 KB. `drawAthlete(c, joints, view, {uses})` bends him to the flat joints of `jointsOf` and lays him into any plain canvas; it answers false where there is no WebGL, and the flat figure is drawn. `restAthlete()` when the page closes. For pictures: `athlete(move, seconds, uses, at, scale, turn)` in `release/abilities/scenes.py`.

**HAND-3D-1 (`release/abilities/hands.py`).** The four ways to steer her with the hands are hands of marble with a golden cuff: light is what you point at, gold is where fingers touch and which way to go. A new pose is a few degrees in `OPEN` or `pinch()`.

**MIRROR-1 (`ui/reps-view.mjs`).** While Rep counter counts, the camera's picture is a mirror in gold foil with dark edges, and who stands in it is the marble athlete on a ring of light. While nobody is seen, a faint statue stands where somebody should. The bar at the side is a groove in gold that fills blue and turns gold where the move is deep enough.

**DARKROOM-1, TASTE-1 (`ui/photo-fix-view.mjs`, `ui/photos.css`).** While a photo is changed, what can be done stands on one card. Improve, Black and white and Old photo each show this very photo in that look (`tastes()` paints them small, with the same filter as the large one), and the four sliders say by their colors what they do.

**MAT-1 (`ui/pdf.css`).** A PDF page that is written on lies on a mat of blue leather with a gold line; `--mat` is its breadth, and `showPage` leaves that much room. One to three pages are shown large and in the middle.

**SOURCE-SEAL-1, STEP-PATH-1 (`ui/web-sources.mjs`, `ui/app.css`).** A page she read has a round seal with the first letter of its site. It is drawn here: no small picture is asked of the site, so the site learns nothing from it. What she did for an answer hangs on one line, step under step, a gold tick where it is done and an amber mark where it failed.

**KEEP-CARD-1 (`ui/app.css`).** "Keep this in memory?" is a small card with her owl, and the owl gets a gold tick once it is kept. A line from an earlier chat has its day in gold.

**DOC-PAGE-1 (`ui/document-passages.mjs`).** What she read of a document lies under her answer as sheets of paper. A page her answer names comes first and has a gold ribbon. Paper sets its own inks and has its own high contrast rule.

**LIVE-CARD-1 (`ui/live-answer.mjs`, `live-` in `ui/olympus.css`).** What she looked up just now is a card in the chat: the weather with its sky, large degrees and a line for each day, a price with the way it went, markets as a small table, games as scoreboards with the winner in gold, headlines as a numbered list with the paper under each. The words are hers, letter for letter; a sentence that fits no form keeps its picture and has its figures in gold, and an answer that names no source stays plain. A new wording in `now-feeds.mjs`, `weather-words.mjs` or `game-words.mjs` is tried in `tests/live-answer.test.mjs`. Is it night there, a clear sky has the moon.

**ODDS-CARD-1 (`ui/live-answer.mjs`).** What Sports and Markets answer in the chat: a chance is a gold bar as long as it is likely, the game stands on its board, and the signs of a chart are green and red beads beside the sentence that counts them.

**SMALL-CARD-1 (`ui/small-answer.mjs`).** The small answers of a day: what the owner once told her ("On level 3") stands large with the day it was said under it, the next birthday has its cake, a joke has its last line in gold, a fact has the thing it is about, and running timers are rows. A joke or fact is known by its text in `jokes.mjs`; the same words from her model stay hers.

**LAW-CHAT-1 (`ui/law-answer.mjs`, `court-` in `ui/olympus.css`).** What Law answers in the chat: a case is a volume with its year on the cover, and a red mark says at once when it is no longer law; an amendment is ink on paper; the laws and cases an answer leans on are rows with what each is about, and the number behind a sentence leads to its row's page. A new way to say that a ruling changed needs a form in `STANDS`.

**LAW-LOST-1 (`lost` in `ui/law-view.mjs`).** A case, a law or a list of cases that does not come leaves no empty hall: why, *Try again*, and three parts of Law that need no connection. The source is offered only while the internet is there.

**SIGN-LINE-1 (`SIGN_OF` in `ui/planned-things.mjs`).** A short answer of a tool that has no card of its own carries that tool's sign, without a frame. Her own talk never has one, so the chat stays calm.

**WIDE-SKY-1 (`ui/phone-sky.mjs`, `assets/olympus/wide-*.webp`).** A tablet on its side and a phone held sideways show the whole mountain: peaks at the left, the temple at the right, clouds below. It is the same seven skies, drawn by `release/olympus/still.mjs <folder> wide`. An upright tablet and an open folding phone keep the phone's picture, and their orb is smaller (`placeHome`), so the words stand over the roof and not on it. The choice goes by the shape of the screen, not of the window, because the keyboard changes that one.

**START-SIDE-1 (end of `ui/start-page.css`).** On a phone held sideways a tool's first page has its picture at the left and the words at the right, with what one can press under both. A page that is not a `.start` (Practice, Meeting notes) does the same in its own stylesheet.

**TABLET-1.** From 600 to 820 wide and over 520 high a page keeps the narrow layout but uses the room: four books in a row, three pictures, two fields side by side, the whiteboard's ideas with their drawings.

**OWN-CARD-1 and TUNED-1.** What she says of the owner's own day is a card (`ui/own-answer.mjs`): a timer that is over has its rim full of gold, a reminder that came due shows what it is about, a habit has one lit star for each day in a row (at most ten), several habits stand under each other, and a password's verdict has a lock and four lights, never the password. In the score each player has the animal of the Score keeper page (`toyOf` in `ui/scores-game.mjs`). When every string is in tune the Tuner says so in gold, the gold of its gate runs out to both ends of the arc, and one hand goes over all the strings; with less motion it is simply gold.

**CARD-ARRIVE-1 (`ui/arrive.mjs`).** An answer of her tools that has just come does not simply stand there: its cards come up, what is pictured settles, rows follow in turn, bars and dials fill to where they are, stars light one by one. In a second everything stands still. It plays once, when the answer is new; never when a chat is opened again, never with less motion, and never for an emergency, where who to call stands there at once. A new card with rows adds its row's class to `ROW` there; anything that fills says so with `--part`.

**CAN-CARD-1 (`ui/can-answer.mjs`).** "What can you do?" is what most people ask first. Each thing she names is a card with the sign of its tool, and pressing the card says its example. The words stay hers, so Listen and Copy give the same as before. A new line in `LINES` (`ui/what-can-you-do.mjs`) needs a sign of its tool in `ui/assets/signs`; the seven lines of the other languages have theirs in `ABROAD`.

**ALLOW-LOOK-1 (`allowLook` in `ui/pc-work.mjs`).** Where she asks for leave, the card shows what she would do: the words she would search, the page's address, the place of a forecast, the sheet of a new file. Every word of the old text stays, in its order. A new tool that asks needs a `kind` in `approvalPreview` (`ui/agent-tools.mjs`), or it stays plain text.

**SHOP-THINGS-1, NAME-TAG-1 and PROGRAM-3D-1.** In the lists of the Workshop, Websites and Long jobs a finished thing is the thing itself (an app, a script, a report, a site), and its file button carries the sign of its kind. Names she offers to choose from hang as tags with a ring; a list with reasons, or one nobody asked names for, stays a list. Creative programs show over each program what it is for (`ui/assets/programs`, scenes `program_…` in `release/abilities/scenes.py`); none of them is the program's own logo.

**TABLE-THINGS-1 (`ui/table-things.mjs`).** In a table of an answer the rows have the picture of what they are about, when the app knows most of them, and amounts of one kind have a bar, all from the same start at nothing. Years, places in an order, degrees and columns of mixed units get no bar. What she wrote is never changed. In the Workshop, what went wrong stands on a card with a wrench.

**TWO-SIDES-1 (`ui/two-sides.mjs`).** A list under "Pros", "What to avoid" or "Warning signs" (six languages) is a card with the mark of its side: plus, minus, tick, cross or a warning. Pros and cons, and dos and don'ts, stand beside each other when there is room. Only her own answers, never the ones about danger; the words and their order stay.

**FACT-ROWS-1 (`dressRows` in `ui/time-line.mjs`).** Three or more lines that each begin with a bold name and a colon are rows of one card, the names in one column. When the names are days, hours or years they get the line of light instead. Questions in bold with an answer under each are no poem.

**PICKS-1 (`dressPicks` in `ui/time-line.mjs`).** Three or more things that each have a bold name and a sentence are one card, each name over its sentence. A numbered list only when the line before it speaks of places, ideas, reasons and the like; steps keep their path.

**PAIR-CARDS-1, KEY-LINE-1 (`ui/two-sides.mjs`).** An answer that sets exactly two named things beside each other (a bold name over its words, or two short headings) has them on two cards, blue and gold. A line that begins "In short:", "Tip:" or "Important:" (six languages) stands on a strip of light: gold for what it comes down to, blue for a tip, coral for a caution.

**TIME-LINE-1 (`ui/time-line.mjs`).** A list of hers whose every point begins with a time (years, dates, days of a trip, hours of a day, six languages) stands on one line of light, with the time in gold in front. Three points at least; a list with one point that names no time stays a list. The colon after the time is only out of sight.

## Turning the phone (KEEP-SIGHT-1)

When the width of the window changes, `keepInSight` in `ui/scroll-cues.mjs` brings the line that stood in the middle of a
scrolled page, or the field somebody writes in, back into sight. It works for every page and needs nothing from it. A page
that makes its rows anew on a resize breaks it: change what is there instead. Check: `tests/turn-browser.mjs`.

**FULL-ROWS-1 (`ui/full-rows.mjs`).** A shelf of cards ends in a full row: where cards are missing, as many cards stand over two columns (`ability-wide`), the first on the left, the next a row lower on the right. It counts the cards and columns itself, also while somebody types in Explore.

**OWN-THING-1 (`release/abilities/scenes.py`).** Each tool has a thing nobody takes for another: Files a drawer, Writer a typewriter, Wikipedia old volumes with a globe, Resume a leather clipboard, PDF pages a signed stack in a clip. A new tool does not get a stack of blue paper.

**ORB-SHOWS-1 (`ui/tour.mjs`).** The tour's first stop shows what it says: the orb takes the look of listening, thinking and speaking, one after the other (`expect` in `ui/olympus.mjs` takes a state), and the word for it is lit. First questions have a small thing in front of them (`askButton` in `ui/signs.mjs`).

**WRITTEN-1 (`ui/written.mjs`).** What she writes for somebody looks written: a letter (six languages, from its greeting to its name) lies on paper with "[your name]" marked as a blank, a poem has a page of its own, a quote with its author stands large. Only in her own words, never in a tool's answer. Every word stays.

**PALE-1, what is not written yet stands pale on the page.** A resume or an invoice that has only its first words shows where the rest will stand, in the words of the fields, at 58 percent ink (`withHints` in resume-layout.mjs, `hints` in invoice-layout.mjs, `pale` in paper-draw.mjs). Only the screen asks for it: the saved PDF and Word file never have a pale word. In a resume it ends with the first job, school or sentence about the person, in an invoice part by part.

**CROSS-LIVE-1, one's own words on the board while they are written.** Crossword, Your own: beside the list (on a phone above it) the words lie across each other as tiles on the marble board (crossword-trial.mjs); the example of the empty field lies there pale. The puzzle is laid from the same seed, so "Make it" gives what was seen. What she lays while she chooses words is the same board.

**NEXT-LEAF-1 and MEDAL-1.** An empty week or day in Calendar is a slate card, and what comes next has its day on a leaf (`.cal-leaf`). In Habits the ring closes to a ball of gold with a tick when nothing is left for today.

**HABIT-THING-1 (`habitThing` in `ui/planned-things.mjs`).** Every habit has a picture of what it is about, in the list, on its own page, in the field and in the ideas for a new one; a star where the name says nothing known. On a phone the week's lights stand on the line under the name.

**BORN-DAY-1.** A birthday or anniversary she was told ("when is Mom's birthday", "how many days until") is a card with its day on a leaf (`readBorn` in small-answer.mjs). The title of a page takes the focus without a box, in every page (view-frame.css).
