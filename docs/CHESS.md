# Chess

Say "let's play chess", or "play chess as black on hard", and Athena sets a
marble and obsidian board. It also opens from the menu and from its own orb. It
works offline and uses no language model.

## Playing

- Tap a piece, then a lit square. Or type a move: `e4`, `knight to f3`, `castle`.
- Drag to look around, pinch or use the wheel to zoom, or choose **From above**.
- **Hint** suggests a move and says what it does. **Take back** undoes your last move and hers.
- Five strengths. Changing your colour starts a new game.
- The game is kept on this device and is there when you come back.

## How it works

- `ui/chess-source.mjs`: chess.js (BSD-2-Clause) keeps the rules. What Athena
  says is read off the position. "Under attack" means a piece really can be
  taken by something cheaper, or has nobody guarding it.
- `ui/chess-worker.mjs`: js-chess-engine (MIT) picks her moves in the background.
  Above Gentle, she starts from about 60 well-known openings.
- `ui/chess-pieces.mjs` makes the pieces from outlines; no models are downloaded.
  `ui/chess-scene.mjs` draws them with three.js.

## Limits

- The strengths are names, not ratings; nobody has measured them.
- "Under attack" does not notice pins, so the attacker may not be free to take.
- No clock and no online play.
