# Score keeper

The score of the game on the table: cards, dice, darts, anything with points. Ask for it in the chat, by voice or by typing, or open **Score keeper** under **Play**. On the PC and on the phone, with no internet.

- "Keep score for Anna, Ben and me", "Keep score for four players, lowest score wins", "Open the score keeper"
- "Anna gets 12", "Take 5 from Ben", "Anna 12, Ben 7 and me 3"
- "Who's winning?", "What's Ben's score?", "Undo the last score", "Game over", "Start a new game with the same players"

## How it goes

- Two to ten players. The highest or the lowest score wins.
- On the page: press a player, the points, **Add the points**. The turn goes on to the next player. A keyboard does the same with digits, minus, Enter and the arrows.
- The leader has a crown. Under each name are the last four entries.
- **Undo** takes back the last entry, an end, and also a new game: the one before comes back.
- **Change players** adds, renames or removes somebody; the others keep their points.
- **Finish** puts everybody in order and counts the win. **Play again** starts from zero with the same players.

Points and questions in the chat count only for the names at the table and only for 12 hours after the last entry, so "What's the score?" is about the news again the next day. "Ben 10" alone is not an entry; "Ben 10 points" is. The app's other languages open the page by asking, but points are said in English there or written on the page.

A child's profile may use it.

## What is kept

The open game and the one before it, on this device only (`athena.scores.v1`), named on the Privacy page.

## How it works

`ui/scores-game.mjs` holds the sums and the store, `ui/scores-source.mjs` reads the sentences and answers them, `ui/scores-view.mjs` and `ui/scores.css` are the page.

## Proofs

- `node --test tests/scores.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/scores-browser.mjs <folder>`
- Not yet tried on a real PC or phone, nor with a real voice.
