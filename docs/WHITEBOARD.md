# Whiteboard

Say "open the whiteboard" and draw together. Say "sketch the water cycle", "draw a
cat on the whiteboard" or "sketch how a car engine works", and Athena draws it by
hand, stroke by stroke. It also opens from Create. It works offline.

Then in the chat, right after it: "draw a tree", "add a house", "undo", "zoom in", "save it" (PRESS-NEXT-1, `ui/press-next.mjs`).

## Using it

- **Draw.** Pen, marker and eraser. Hold the pen still at the end of a stroke and a
  rough line, ring, box, diamond or triangle becomes a clean one. Shift draws a
  straight line.
- **Shapes and words.** Four shapes, filled or not, sticky notes and free words. A
  new shape is ready for its words at once. Press twice on words to change them.
- **Arrows hold on.** Pull an arrow from one thing to another and it goes along when
  either is moved. Its ends and its middle can be pulled.
- **One after the other.** The four plus signs around a picked thing add another one
  like it, joined by an arrow. While you type, Tab does the same.
- **Pictures.** Drop them on the board, paste them or press **Picture**. They are made
  smaller and stay on this device.
- **Pick.** Pull a frame around things, or hold Shift. Then move, size, copy, colour or
  delete them together. Lines show when edges or middles fall together.
- **Several boards.** The name at the top left opens the list: new, rename, delete. A
  board without a name is called by its largest words.
- **Ready-made boards.** Mind map, week, to-do, for and against, timeline, family tree.
- **Board style.** Night glass, blackboard or paper, for each board.

Keys: V pick, H hand (or hold space), P pen, M marker, E eraser, S shape, B box, O oval,
D diamond, A arrow, L line, T text, N note, Ctrl+Z, Ctrl+C, Ctrl+V, Ctrl+D, Ctrl+A,
Delete, arrow keys, plus and minus.

## What Athena does on it

- **Draw it.** Type a subject at the top. Her sketch goes beside your own things, and
  each part of it can be moved or erased.
- **More ideas.** Pick a thought, and she adds four that belong to it, where there is
  room.
- **What do you see?** puts a picture of the board into the chat as a photo, so you
  can ask about what you drew. The model must be able to see pictures.
  The bundled 4B, on a PC's processor, named a cat, a house with a sun and a
  tree, a bicycle, a horse and an octopus, read "2 + 3 =" in handwriting and
  answered 5, and read a plan with a sticky note. It did not name a roller
  coaster or a tiger.
- **Watch it being drawn** plays the whole board again, stroke by stroke.
- By asking: "start a new whiteboard", "make a mind map on the whiteboard", "add a
  note to the whiteboard: call the plumber", "open the whiteboard about Italy".

## What to expect

- Single things, such as a cat or a house, come straight from 321 drawings that
  people made in Google's Quick, Draw! game. They need no language model.
- For a subject, the local model writes a title, three to seven parts with a short
  fact each, and whether they are steps, a cycle or the parts of one thing. Code
  places them and picks the drawings. A part without a fitting drawing is a box.
- The facts and ideas come from the model and can be wrong. The small model also
  sometimes picks an odd picture.
- Sixty boards at most, and about 2.6 million letters of storage for all of them
  together. A full device or full boards are said, never passed over.
- In a child's profile the whiteboard works, but "What do you see?" is closed, as
  photos are.

## Saying what to draw (BOARD-TALK-1)

"Draw a big red circle", "write hello under it", "draw a square next to the circle",
"an arrow from the circle to the square", "make the square blue", "bigger", "move it
to the left", "put a dog inside the box", "turn it into a triangle", "color it in",
"another one", "delete the circle", "what's on it", "make the background white".

- `ui/draw-talk.mjs` reads it, `ui/draw-does.mjs` does it. Both come with the first
  drawing, not at the start. No model is used.
- "It" is what was drawn or changed last. Everything else is found by what it was
  called, its kind, its color or its words. What is not on the board and is no
  drawing either, such as "delete the dentist reminder", goes on to other tools.
- Each sentence is one step that "undo" takes back.
- Circles, squares, triangles, lines, arrows, hearts, stars and the like can be asked
  for in any chat. So can a single thing such as a cat, as long as the painting model
  is not on the device: then she draws it at once and says what a painted one needs.
- There are six pens. For orange, pink, brown or gray she takes the nearest and says
  so. Things can't be turned.

## How it works

| File | What it does |
| --- | --- |
| `ui/draw-ask.mjs` | reads the request, already at the start |
| `ui/draw-source.mjs` | reads the model's plan, places the parts, holds the drawings |
| `ui/draw-board.mjs` | the things on a board, their groups, arrows that hold on, every step back |
| `ui/draw-boards.mjs` | the owner's boards in `athena.boards.v1`; takes over the single board from before |
| `ui/draw-shapes.mjs` | what a rough stroke was meant to be |
| `ui/draw-starts.mjs` | ready-made boards, the question for more ideas and where they stand |
| `ui/draw-ink.mjs` | draws one thing with Rough.js or perfect-freehand, in the inks of a style |
| `ui/draw-paint.mjs` | the picture on the screen: what stands still is drawn once and kept |
| `ui/draw-panels.mjs` | tools, start page, list of boards, menu |
| `ui/draw-view.mjs` | the screen itself |
| `ui/draw-talk.mjs`, `ui/draw-does.mjs` | what is said about a drawing, and doing it |

Tests: `tests/draw.test.mjs`, `tests/view-talk.test.mjs`. Browser proofs: `tests/draw-browser.mjs <folder> [desktop|phone]`,
`tests/view-talk-browser.mjs <folder>`.
Nobody has tried it with a real pen yet.
