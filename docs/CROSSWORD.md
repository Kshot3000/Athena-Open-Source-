# Crossword

Crosswords in three sizes, and one for every day that is the same on every device. Ask for it in the chat, by voice or by typing, or open **Crossword** under **Play**. On the PC and on the phone, with no internet.

Then in the chat, right after it: "give me a hint", "make it easier", "next clue", "check my letters", "a new one" (PRESS-NEXT-1, `ui/press-next.mjs`).

- "Give me a crossword", "Today's crossword", "A big crossword puzzle", "A mini crossword"
- About a subject: "Make a crossword about dogs", "A crossword for my class about the solar system", "A Christmas crossword"
- From your own words: "Make a crossword with these words: apple, river, train", "Make a crossword: Rex - our dog, Lisbon - where we met, Pizza - our first meal"
- On paper, on the PC: "Print it", "Print a crossword about birds"
- In the app's other languages too: "Hazme un crucigrama", "Gib mir ein Kreuzworträtsel". The words and clues are in English, and the page says so.

## Your own (CROSS-OWN-1)

**Your own** on the page, or asking for it, makes a crossword about a subject or from words somebody brings: spelling words, names of the family, a birthday.

- **A subject**: her model names the words first and then writes a clue for each, from the Wikipedia article when there is one and Web access is allowed. The page says whether she had an article to read. A clue that says its word, a word that comes twice and the subject itself are left out. The clues can still be wrong, so **Change the words** shows all of them to be put right. It needs her model and takes under a minute on most PCs; **Stop** ends it.
- **Your words**: one on each line, or with commas, at most 30, up to 13 letters each. A clue goes after a dash, a colon or an equals sign. A word without a clue gets one of the app's own, or what the dictionary on this device says, or its letters mixed up. Names are never looked up: a dictionary knows Anna as a coin. This works without her model and without the internet.
- "Ice cream" is one word on the board, and its clue ends in (3, 5). "José" is JOSE. In German "Müller" is MUELLER.
- Words that share no letter with the others find no place, and the page names them.
- Then in the chat: "add poodle and beagle", "take out cat", "make one about cats", "another one", "change the clues".
- **Print** puts the board and the clues on one page and the solution on a page of its own. On the PC only.
- A child's profile may make them too. There the dictionary and Wikipedia are not asked.

There is one crossword of your own at a time. A new one takes its place, and "undo" in the chat brings the one before back with its letters, until Athena closes.

## How it goes

- **Today's** changes at midnight. **Small** has about 8 words, **Medium** 13 and **Large** up to 20.
- Press a square and write. The same square again turns from across to down. On a phone the page has its own letters, and pressing the clue shows all of them.
- On the PC: the arrows move, Space turns, Enter and Shift + Enter go to the next clue and back, Backspace erases.
- **Check letters** marks what is not right. **Show a letter** and **Show the word** help; the end says how many letters were shown.
- Each kind keeps its own open crossword. A begun one is thrown away only on a second press of **New crossword**. Today's is replaced by the next day's.

A child's profile may play.

## What is kept

The open crossword of each kind, for your own also its words and clues, the words of the last ones, so they do not come again soon, and how many were solved. On this device only (`athena.crossword.v1`), named on the Privacy page.

## How it works

- `ui/crossword-words.mjs`: over 500 words, each with a clue written for Athena. Words may be added, but **a word never goes**: a kept crossword is its words and where they stand. After words are added, today's crossword differs between an old and a new version of the app.
- `ui/crossword-logic.mjs`: lays words across each other, forty tries, and keeps the best woven one. Every run of letters is a word with a clue.
- `ui/crossword-game.mjs`: letters, help and the store, with no drawing. `ui/crossword-source.mjs`: the sentences that ask for it.
- `ui/crossword-own.mjs`: what her model is asked, what of her answer is used, and clues for words that came without one. `weaveOwn` in `ui/crossword-logic.mjs` lays exactly these words, on the smallest board that holds them all. `ui/crossword-paper.mjs` draws the page to print.
- Words and clues in one question went round in circles on the real Qwen3.5 4B ("pasta, olive, pizza" three times over) and the clues were thin. In two questions they were right for dogs, baseball, gardening, Christmas and the solar system. About Lisbon several were wrong without an article, and nearly all were right with one (2027-01-01).
- `ui/crossword-view.mjs` and `ui/crossword.css`: the page.

## Talking over the puzzle

"I'm stuck on 3 down", "what's 5 across", "I think 1 across is tiger", "another clue", "the first letter of 1 across", "check my answers", "solve it" (GAMES-REAL-1, `ui/games-real.mjs`). While she is still writing one she says so.

## Proofs

- `node --test tests/crossword.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/crossword-browser.mjs <folder>`
- `NODE_PATH=$(npm root -g) node tests/crossword-own-browser.mjs <folder>`: a subject, own words, changing them, printing, on a PC, two phones and in German, with a stand-in model.
- Not yet tried on a real PC or phone, and not on a real printer.
