# Whiteboard

Say "open the whiteboard" and draw together. Say "sketch the water cycle", "draw a
cat on the whiteboard" or "sketch how a car engine works", and Athena draws it by
hand, stroke by stroke. It also opens from the menu and from its own orb. It works
offline.

## Using it

- Tools: pen, line, arrow, box, oval, diamond, words, sticky note, eraser, and a
  hand and a pointer to move the board or the things on it. Five colours.
- Scroll or pinch to zoom. Every step can be taken back.
- Type a subject at the top and press **Draw**. What she draws goes beside your
  own things, and you can move or erase each part of it.
- **What do you see?** puts a picture of the board into the chat as a photo, so you
  can ask about what you drew. The model must be able to see pictures.
  The bundled 4B, on a PC's processor, named a cat, a house with a sun and a
  tree, a bicycle, a horse and an octopus, read "2 + 3 =" in handwriting and
  answered 5, and read a plan with a sticky note. It did not name a roller
  coaster or a tiger.
- **Save picture** makes a PNG. The board itself stays on the device until you
  clear it.

## What to expect

- Single things, such as a cat or a house, come straight from 321 drawings that
  people made in Google's Quick, Draw! game. They need no language model.
- For a subject, the local model writes a title, three to seven parts with a short
  fact each, and whether they are steps, a cycle or the parts of one thing. Code
  places them and picks the drawings. A part without a fitting drawing is a box.
- The facts come from the model and can be wrong. The small model also sometimes
  picks an odd picture.
- In a child's profile the whiteboard works, but "What do you see?" is closed, as
  photos are.

## How it works

`ui/draw-source.mjs` reads the request and the model's plan and places the parts.
`ui/draw-board.mjs` holds the things on the board. `ui/draw-ink.mjs` draws them with
Rough.js and perfect-freehand. `ui/draw-view.mjs` is the screen. Browser proof:
`tests/draw-browser.mjs`. Nobody has tried it with a real pen, on a real phone or in
the Windows app yet.
