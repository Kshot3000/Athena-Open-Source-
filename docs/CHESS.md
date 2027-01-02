# Chess

Say "let's play chess", "give me a chess puzzle" or "look back over our game",
and Athena sets a marble and lapis board on a stone terrace under the stars. It also opens from the
Play tab. It works offline and uses no language model.

## Play

- Drag a piece, or tap it and then a lit square. Or type a move: `e4`, `knight to f3`, `castle`, in the language of the menus too.
- Drag beside the pieces to look around, use the wheel or pinch to come closer, or choose **From above**.
- Taken pieces stand beside the board in a wide window. On a phone, or where the room is about as tall as wide, they stand before and behind it, so the squares are bigger.
- **Hint** suggests a move and says what it does. **Take back** undoes your last move and hers. **Show danger** marks what can be taken.
- Five strengths, and either colour. **Two players** lets two people share the board.
- The game is kept on this device and is there when you come back.

## Puzzles

- 1,499 puzzles from real games, in 14 kinds, such as forks, pins and checkmate in two.
- The next one fits how you have done so far. Hints come in three steps: the idea, the piece, the move. **Show me** plays the answer.
- Your puzzle rating stays on this device. The Privacy page shows it and can delete it.

## Look back

- Athena reads the last game move by move and draws who was ahead. Each slip gets a sentence and an arrow to a better move.
- **Play from here** goes on from any position.

## How it works

- `ui/chess-source.mjs`: chess.js (BSD-2-Clause) keeps the rules. What Athena says is read off the position.
- `ui/chess-worker.mjs`: js-chess-engine (MIT) picks moves in the background. Above Gentle, she starts from about 60 well-known openings.
- `ui/chess-puzzles.mjs` reads `ui/vendor/chess/puzzles.txt`, made from the Lichess puzzle database (CC0) by `scripts/build-chess-puzzles.py`.
- `ui/chess-review.mjs` scores each move against the best one she finds. A suspected slip is read again one level deeper before she says so.
- `ui/chess-pieces.mjs` makes the pieces from outlines, and `ui/chess-scene.mjs` draws them with three.js.

## Talking over the board

"You go first", "I'm a beginner", "is my queen in danger", "why did you move that", "take back two moves", "flip the board", "I give up", "chess with my son" are understood as people say them (GAMES-REAL-1). How the pieces move, castling, en passant, stalemate and the like are answered from fixed text, not from her model. `ui/games-chess.mjs` reads the sentences and answers from the position, `ui/games-facts.mjs` holds the rules.

## Limits

- The strengths are names, not ratings; nobody has measured them.
- She looks only a few moves ahead. On 265 positions from the puzzles she named 221 of the 265 real mistakes, and called 1 of the 265 best moves a slip.
- "Under attack" does not notice pins, so the attacker may not be free to take.
- No clock and no online play.

Proofs of the talk: `node --test tests/games-real.test.mjs` and `NODE_PATH=$(npm root -g) node tests/games-real-browser.mjs <folder>`, for all the games.
