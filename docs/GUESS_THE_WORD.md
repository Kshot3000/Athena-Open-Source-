# Guess the word

A word game. Athena hides an English word, you have six tries, and each try shows which letters are right. Ask for it in the chat, by voice or by typing, or open **Guess the word** under **Play**. On the PC and on the phone, with no internet.

Then in the chat, right after it: "is it crane", "give me a hint", "I give up", "again", "harder" (PRESS-NEXT-1, `ui/press-next.mjs`).

- "Play a word game", "Let's play Wordle", "Guess the word"
- "Today's word puzzle"
- "Give me a six letter word puzzle"
- "Play hangman": she says that she does not have it, and opens this

## How it goes

- **Today's word** has five letters and is the same on every device, because it follows from the date. All 408 words come up before one comes again.
- **4, 5 and 6 letters** are as many words as you like. A game that is not finished waits until you come back.
- A gold orb is a letter in its place, a blue ring is a letter that belongs elsewhere, a dark one is not in the word. The marks differ in shape and not only in color, and each is read out.
- A try has to be a word in the dictionary. One that is not costs nothing.
- **Give me a letter** shows one letter in its place, once a game.
- At the end she tells what the word means. **Look it up** opens the [dictionary](DICTIONARY.md) at it. **Copy my result** copies the colors without the word.

The words are English in every language of the app. A child's profile may play; the way into the dictionary is closed there, as the dictionary itself is.

## What is kept

The open games, how many words were found and how many days in a row, on this device only (`athena.guess.v1`). It is named on the Privacy page and goes with "forget everything".

## How it works

- `ui/guess-words.mjs`: the hidden words, picked by hand for this app: well known, no names, nothing a child should not find.
- `ui/guess-game.mjs`: the rules and the store, with no drawing.
- `ui/guess-source.mjs`: the sentences that ask for it.
- `ui/guess-view.mjs` and `ui/guess.css`: the page.
- Tries are looked up in Open English WordNet, which the app already has for its dictionary.

## Talking over the word

A word said in the chat is a try, and she answers with what it shows: "CRANE: A and N are in their places." "Is there an e", "what letters are left", "what do the colors mean", "just tell me the word" are understood too (GAMES-REAL-1, `ui/games-real.mjs`). A letter that was never tried she does not give away.

## Proofs

- `node --test tests/guess.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/guess-browser.mjs <folder>`
- Not yet tried on a real PC or phone.
