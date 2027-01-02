# Jigsaw

Your own photo, or one of nine pictures that come with her, cut into pieces that click together. Ask for it in the chat, by voice or by typing, or open **Jigsaw** under **Play**. On the PC and on the phone, with no internet.

Then in the chat, right after it: "more pieces", "only the edges", "give me a hint", "another picture" (PRESS-NEXT-1, `ui/press-next.mjs`).

- "Let's do a jigsaw puzzle", "Make a jigsaw puzzle of my photo", "Give me a 48 piece puzzle", "Jigsaw puzzle of the sea"
- With a photo in the chat: "Turn this into a puzzle"
- In the app's other languages too: "Faisons un puzzle", "Mach ein Puzzle aus meinem Foto"

## Playing

- 12, 24 or 48 pieces on a phone, up to 150 on a wide window.
- Drag a piece out of the tray to where it belongs. It clicks in when it is near enough. Two pieces that fit also join on the table, and then move as one.
- Or press a piece, and press where it goes.
- **Edges only** shows only the pieces of the rim. **See picture** shows the picture under the pieces.
- **Hint** lights up a piece and its place. Pressed again, it puts the piece there.
- The tray scrolls with a finger along it, or with the wheel. A piece dropped on the tray goes back into it.
- On a keyboard: the arrows choose a piece, Enter picks it up, the arrows move it (with Shift a little), Enter puts it down, Escape puts it back, H gives a hint.

## What is kept

The one open puzzle (`athena.jigsaw.v1`) and, when it is your own, its photo made smaller (`athena.jigsaw.photo.v1`), on this device only. The photo is deleted when the puzzle is finished or another takes its place. Both are named on the Privacy page and go with "forget everything". When there is no room for them, the page says so and the puzzle can still be played.

## How it is built

- `ui/jigsaw-logic.mjs`: the grid and the cut. An edge is worked out once and belongs to both pieces beside it. `cutPieces()` must go on cutting the same for the same seed, or a kept puzzle would change its shapes.
- `ui/jigsaw-game.mjs`: where the pieces are, joining, hints and the store, with no drawing. A place is measured from the piece's home in widths of the picture, so a puzzle fits every window.
- `ui/jigsaw-pictures.mjs`: her pictures, most of them cut from the fronts of the greeting cards, and reading a photo.
- `ui/jigsaw-source.mjs`: the sentences that ask for it.
- `ui/jigsaw-view.mjs` and `ui/jigsaw.css`: the page. One canvas, painted only when something changes.

## Talking over the puzzle

"Make it 24", "where does this piece go", "show me the box", "only the edges", "how many are left", "a picture of a cat" (she says which pictures she has) (GAMES-REAL-1, `ui/games-real.mjs`).

## Checking it

- `node --test tests/jigsaw.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/jigsaw-browser.mjs <folder>` plays it with a mouse, with real touch events and with the keys.

Not yet seen on a real PC or a real phone.
