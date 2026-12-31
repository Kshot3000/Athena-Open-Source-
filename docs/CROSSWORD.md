# Crossword

Crosswords in three sizes, and one for every day that is the same on every device. Ask for it in the chat, by voice or by typing, or open **Crossword** under **Play**. On the PC and on the phone, with no internet.

Then in the chat, right after it: "give me a hint", "make it easier", "next clue", "check my letters", "a new one" (PRESS-NEXT-1, `ui/press-next.mjs`).

- "Give me a crossword", "Today's crossword", "A big crossword puzzle", "A mini crossword"
- In the app's other languages too: "Hazme un crucigrama", "Gib mir ein Kreuzworträtsel". The words and clues are in English, and the page says so.

## How it goes

- **Today's** changes at midnight. **Small** has about 8 words, **Medium** 13 and **Large** up to 20.
- Press a square and write. The same square again turns from across to down. On a phone the page has its own letters, and pressing the clue shows all of them.
- On the PC: the arrows move, Space turns, Enter and Shift + Enter go to the next clue and back, Backspace erases.
- **Check letters** marks what is not right. **Show a letter** and **Show the word** help; the end says how many letters were shown.
- Each kind keeps its own open crossword. A begun one is thrown away only on a second press of **New crossword**. Today's is replaced by the next day's.

A child's profile may play.

## What is kept

The open crossword of each kind, the words of the last ones, so they do not come again soon, and how many were solved. On this device only (`athena.crossword.v1`), named on the Privacy page.

## How it works

- `ui/crossword-words.mjs`: over 500 words, each with a clue written for Athena. Words may be added, but **a word never goes**: a kept crossword is its words and where they stand. After words are added, today's crossword differs between an old and a new version of the app.
- `ui/crossword-logic.mjs`: lays words across each other, forty tries, and keeps the best woven one. Every run of letters is a word with a clue.
- `ui/crossword-game.mjs`: letters, help and the store, with no drawing. `ui/crossword-source.mjs`: the sentences that ask for it.
- `ui/crossword-view.mjs` and `ui/crossword.css`: the page.

## Proofs

- `node --test tests/crossword.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/crossword-browser.mjs <folder>`
- Not yet tried on a real PC or phone.
