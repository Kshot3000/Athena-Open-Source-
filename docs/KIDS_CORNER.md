# Kids' corner

A page where children learn letters, numbers, shapes, colors, writing and drawing. She says everything aloud, because the children it is for cannot read yet; the same words stand on the page. Open **Kids' corner** under **Learn**, or ask. On the PC and on the phone, with no internet. A child's profile has it too.

- "Teach my son the alphabet", "Shapes for kids", "Open the kids' corner"
- "How do you write the letter g", "Trace the number 7", "Help my daughter learn to write her name"
- "How do I draw a cat" opens the cat, step by step

"Teach me about volcanoes" still goes to [Lessons](LESSONS.md).

## What is in it

- **Letters**: big and small, each with a word and a picture in the language of the app (A is for apple, avión, ape). German has Ä, Ö and Ü, Spanish has Ñ.
- **Numbers** 0 to 20, with things to press and count. **Count with me** lights them up one by one.
- **Shapes**: ten, with what is special about each.
- **Colors**: ten, and which two paints make orange, green, purple and pink.
- **Draw**: twelve pictures in two to five steps, and an empty sheet. The finished picture can be saved, except in a child's profile, which writes no files.
- **Write my name**: any name in Latin letters, accents included, letter by letter.
- **Play: find it**: five questions with four answers. A wrong one fades and she says what it was. Letters are found by their small form and numbers by counting, so matching the sign is not enough.

## Tracing

A white dot with the number of the stroke shows where to begin, and dots show the way. The color follows a finger or the mouse, only along the letter and only in the right order. A finger may shake, lift and come back; it cannot jump ahead. **Show me how** writes it once. With the keyboard the space bar goes along the line. What was finished gets a star.

## What is kept

The stars and the last name that was written, on this device only (`athena.kids.v1`). It is named on the Privacy page and goes with "forget everything".

## Talking to it (LEARN-REAL-1)

"Show her the letter M", "now the small one", "what starts with S", "skip to S", "can she hear it again", "how do you write it", "what comes after ten", "his name is Max", "play a game" and "I'm done" work while the page is open. In the game the tile is pressed, not said: she only repeats what to look for. Said anywhere: "what does a fox say", "red and yellow make what color", "what makes green", "how many sides does a stop sign have", "my 3 year old wants to learn colors". In English only, in `ui/learn-kids.mjs`.

## How it works

- `ui/kids-strokes.mjs`: the strokes of every sign and the finger that follows them. No drawing.
- `ui/kids-drawings.mjs`: the pictures in steps, and more of our own. The rest are doodles of the [whiteboard](WHITEBOARD.md).
- `ui/kids-words.mjs`: every word in six languages. They are not in `ui/lang`, because each language has letter words of its own.
- `ui/kids-source.mjs`: the sentences that ask for it, and the store. `ui/kids-pad.mjs`: the sheet. `ui/kids-view.mjs`, `ui/kids.css`: the page.

## Proofs

- `node --test tests/kids.test.mjs` traces every sign with a shaking finger, and once beside it.
- `NODE_PATH=$(npm root -g) node tests/kids-browser.mjs <folder>`
- Not yet tried: a real PC or phone, a real child, and her real voice saying the letters. There is no German voice yet, so German is on the screen only. The translations were not read by native speakers.
