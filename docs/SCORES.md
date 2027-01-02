# Score keeper

The score of the game on the table: cards, dice, darts, anything with points. Ask for it in the chat, by voice or by typing, or open **Score keeper** under **Play**. On the PC and on the phone, with no internet.

- "Keep score for Anna, Ben and me", "Keep score for four players, lowest score wins", "Open the score keeper"
- "Anna gets 12", "Take 5 from Ben", "Anna 12, Ben 7 and me 3"
- "Who's winning?", "What's Ben's score?", "Undo the last score", "Game over", "Start a new game with the same players"
- Several at once: "Everyone gets 5", "Anna and Ben both got 10", "Everybody but Ben gets 3"
- Put right: "No, 15", "No, Anna had 4", "That was for Ben", "Undo that", "Set Anna's score to 30"
- Right after a word about the score, "Ben has 12" and "I have 25" set the score; "Ben has 12 cats" is talk. "Start over with the same people", "What does Ben need to win?" (SCORE-HAS-1)
- Players: "Carl is playing too", "Ben left", "Player 1 is Anna"
- How far it goes: "Keep score for Anna and Ben, first to 100", "How much does Ben need to win?", "How far behind am I?"

## How it goes

- Two to ten players. The highest or the lowest score wins.
- "Who's in last place" names the one behind, "who has the fewest points" the one with the fewest.
- On the page: press a player, the points, **Add the points**. The turn goes on to the next player. A keyboard does the same with digits, minus, Enter and the arrows.
- The leader has a crown. Under each name are the last four entries.
- **Undo** takes back the last entry, an end, a change of players (somebody taken out has their points again), and also a new game: the one before comes back.
- **Change players** adds, renames or removes somebody; the others keep their points.
- **Finish** puts everybody in order and counts the win. **Play again** starts from zero with the same players.

Points and questions in the chat count only for the names at the table and only for 12 hours after the last entry, so "What's the score?" is about the news again the next day. What could be about anything else, such as "undo that", "no, 15", "Ben 10" or "Carl joined", counts only when her last answer was about the score or its page is open. "Undo that" takes back everything said in one go; the button takes back one entry.

A name that speech wrote in its own way ("Sara", "Jon") finds the one player it sounds like. Points for somebody who is not in the game are not written: she says so, and how to add them.

With "first to 100" she says when somebody gets there. The game does not end by itself, because a round is often played out: say "game over". Where the lowest score wins, 100 is where the game stops and the lowest wins. 

The app's other languages open the page by asking, but points are said in English there or written on the page.

A child's profile may use it.

## What is kept

The open game and the one before it, on this device only (`athena.scores.v1`), named on the Privacy page.

## How it works

`ui/scores-game.mjs` holds the sums and the store, `ui/scores-source.mjs` and `ui/scores-talk.mjs` read the sentences and answer them, `ui/scores-view.mjs` and `ui/scores.css` are the page.

After "keep score" the names alone are enough: "Tom, Anna and Mia" (SCORES-WHO-1).


After "keep score" she also hears "it's me and Sarah", "Mom 24", then "Dad 31", "Sarah won that round with 15", "take 5 off mine", "what's the difference", "how many rounds have we played". Somebody who is not at the table she offers to add. "We're playing Uno with Mom and Dad" brings an offer to keep the score, nothing more (GAMES-REAL-1).

## Proofs

- `node --test tests/scores.test.mjs tests/scores-talk.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/scores-browser.mjs <folder>`, and the same with `tests/scores-talk-browser.mjs`
- Not yet tried on a real PC or phone, nor with a real voice.
