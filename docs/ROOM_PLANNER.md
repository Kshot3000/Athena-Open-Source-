# Room planner

A room to scale, with its furniture, before anything heavy is carried. On the PC and on the phone, with no internet. Ask in the chat, by voice or by typing, or open **Room planner** under **Create**.

- "Plan my living room, 12 by 14 feet", "Lay out my bedroom", "Design a 10x12 bedroom with a queen bed and a desk"
- Said with its size, a room is enough: "Draw a 12 by 15 foot bedroom", "I need a layout for a 12 by 20 living room", "My bedroom is 12 by 15, help me arrange it" (ROOM-SIZE-1)
- Right after that, with the page open or closed: "Add a couch", "And a coffee table", "Another one", "Will a queen bed fit?", "Rotate the couch", "Take out the coffee table", "Make the room 14 by 15", "What's in it?", "Undo that", "Save it". A change opens the page, a question is answered in the chat. English only
- "Will a queen bed fit in a 10 by 10 room?", "Is there room for a piano in a 10 by 12 living room?"
- In the app's other languages too: "Plane mein Wohnzimmer, 3 mal 4 Meter", "Planifica mi dormitorio de 3 por 4 metros"
- While the page is open and she listens: "add a sofa", "take the plant away", "turn it", "make it 12 by 16", "show it in 3D", "stand inside", "back to the plan", "undo"

Ideas for a room ("give me ideas for my living room") are still an ordinary question for her.

## On the page

- Eight kinds of room come furnished to their size, with a door, a window and nothing in the way. A small room gets fewer things.
- A thing is dragged, or picked and moved with the arrow keys (two inches a press, Shift for more). Near a wall it goes to the wall. **Turn**, **Turn a little**, **One more** and **Take away** are beside it, and its real width and depth can be typed: "7 ft 2 in", "84 in", "2.1 m".
- Dashed lines say how far the picked thing is from what is next to it. Two things in one place, a thing in the door's way and a tall thing before the window are said in words.
- The door and the window are dragged along the walls and around the corners.
- **See it in 3D** shows the room from above or from inside, by day or in the evening with its lamps on. It stands on marble over the clouds. The paint on the walls, the curtains and one framed picture are only dressing: they follow the kind of room and take no place on the plan.
- **Save picture** saves the plan on white, with every measure, or the look in 3D.

Whether a thing fits is worked out from usual sizes, never guessed, and the answer names the size it used. It does not know about doorways, stairs, radiators or sloping ceilings, and a room has four straight walls.

## What is kept

Up to twelve rooms with their furniture, on this device only (`athena.roomplan.v1`), named on the Privacy page. A room opened by a question about fitting is kept once something in it is changed. Nothing is sent. It is open in a child's profile.

## How it works

`ui/roomplan-source.mjs` reads the sentences, `ui/roomplan-logic.mjs` holds the sizes, places and checks, `ui/roomplan-draw.mjs` draws the plan for the screen and the file, `ui/roomplan-scene.mjs` builds the room in 3D and loads only when that is asked for, `ui/roomplan-view.mjs` and `ui/roomplan.css` are the page. All furniture is built from simple shapes in code; there are no outside models.

A place can be said with the thing: "add a desk by the window", "a lamp in the corner", "move the dresser next to the bed" (ROOM-NEAR-1). She says that it stands there only when it does; without a free place it stays where it was.

"Make it 12 by 14 feet" or "my room is 12 by 14 feet" starts an empty room of that size when there is none yet.

The furniture that comes with a new room is a sample. The bed, sofa, table or other single piece asked for takes its place, and "add a dresser" where the sample has one says so instead of setting down a second (ROOM-SAMPLE-1). What you put in yourself always stays.

## Said as people say it (ROOM-REAL-1)

Right after she spoke of the plan, or with the page open. In the chat she answers in words, by voice with the page open she does it. English only.

- **Sizes:** "make the bed a king", "the couch is 90 inches long", "the desk is 60 by 30", "make the table longer", "the room is actually 11 by 13", "make the room 2 feet wider"
- **Places:** "put the bed on the left wall", "move the sofa away from the window", "slide it a foot to the left", "put the desk between the bed and the window", "the TV goes across from the sofa", "swap the bed and the desk", "turn the couch to face the window"
- **Doors and windows:** "the window is on the left wall", "add a second window", "the door is 3 feet wide", "take the window out"
- **More at once:** "put 8 chairs around the table", "a nightstand on each side of the bed", "take everything out", "I have a 12x14 bedroom with a king bed and two dressers, help me arrange it"
- **Questions:** "will two twin beds fit in a 10 by 10 room", "what about a king", "how much space is between the bed and the wall", "how big is the bed", "what's in the way"
- **Things that are not among the buttons,** such as a treadmill, a pool table, a fish tank or a Christmas tree, go in as a plain box with their name and a usual size. She says which size she used, so the real one can be given.

Furniture in the way goes to the nearest free place and she says what made way. Nightstands go with their bed and chairs with their table. What has no free place stays where it was, and she says what is in the way.

`ui/roomplan-real.mjs` reads the sentences, `ui/roomplan-does.mjs` does them on a copy of the room and loads with the page.

## Proofs

- `tests/roomplan.test.mjs`: the words in six languages, lengths, every kind of room at nine sizes, the warnings and what is kept
- `NODE_PATH=$(npm root -g) node tests/roomplan-browser.mjs`: the page in Chromium at five sizes and in German, with dragging, keys, 3D, saving and a reload
- `tests/roomplan-real.test.mjs` and `NODE_PATH=$(npm root -g) node tests/roomplan-talk-browser.mjs`: whole conversations about a room, in the chat on PC and phone size, and through the page's own ear. No real microphone

Not proven: a real PC, a real phone, a real voice. Row 4.286 in [PC_TEST.md](PC_TEST.md).

## The first page (ROOM-FACES-1)
Each kind of room shows the very room she will make of it, drawn by the page's own scene with
`release/room_pictures.mjs` into `ui/assets/rooms/`. Run it again when a kind of room, its furniture or the scene
changes; a new kind without a picture fails in `tests/play-pieces.test.mjs`. In the view from above the camera
stands far and high enough that the corner where the far walls meet is never cut off.
