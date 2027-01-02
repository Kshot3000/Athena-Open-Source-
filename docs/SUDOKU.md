# Sudoku

Sudoku with four levels and hints that explain themselves. Ask for it in the chat, by voice or by typing, or open **Sudoku** under **Play**. On the PC and on the phone, with no internet.

- "Play sudoku", "Give me a hard sudoku", "An easy sudoku for kids"
- In the app's other languages too: "Vamos a jugar al sudoku", "Lass uns Sudoku spielen"

Then in the chat, right after it: "give me a hint", "make it harder", "undo that", "a new one" (VIEW-NEXT-1, `ui/view-next.mjs`).

## How it goes

- Every puzzle has exactly one solution and never needs a guess.
- **Easy** starts with 38 or more numbers and **Medium** with 28 or more; both need only one thought at a time. **Hard** needs numbers ruled out first, such as two squares that can only be 3 or 8. **Expert** needs three numbers shared by three squares, or a number caught in two rows and two columns.
- **Hint** first lights up where to look. Pressed again, it writes the number and says why. If a number on the board is wrong, the hint finds that first.
- **Notes** switches to small notes. A note goes by itself when its number is written in the same row, column or box. **Undo** takes back up to 200 steps.
- The same number twice in a row, column or box turns red and is underlined.
- A row, column or box that is full sends a light along it. It says that it is full with no number twice, not that every number is right. The bar over the keys fills with the board, and Olympus lights up behind it when the puzzle is solved.
- On the PC: the arrows move, 1 to 9 write, N switches the notes, Backspace erases, Ctrl+Z takes back.
- Each level keeps its own open game. A begun game is thrown away only on a second press of **New puzzle**.

A child's profile may play.

## What is kept

The open game of each level and how many puzzles were solved, on this device only (`athena.sudoku.v1`). It is named on the Privacy page and goes with "forget everything".

## How it works

- `ui/sudoku-logic.mjs`: the steps of thinking. The same steps make the puzzles, grade them and explain the hints, so a hint never says "because it is so". A hint keeps only the steps its number rests on.
- `ui/sudoku-seeds.mjs`: 100 patterns for **Expert**. Only one try in about two hundred gives such a puzzle, too long a wait on a phone, so these were found beforehand with the app's own generator. Each game reshapes one: other numbers, rows and columns in another order.
- `ui/sudoku-game.mjs`: the board, notes, undo and the store, with no drawing.
- `ui/sudoku-words.mjs`: the hints in words. `ui/sudoku-source.mjs`: the sentences that ask for it.
- `ui/sudoku-view.mjs` and `ui/sudoku.css`: the page.

## Talking over the puzzle

"Put a 5 in the top left corner", "what's in row 2 column 3", "where do the 5s go", "fix my mistakes", "notes on", "fill in the rest", "too hard, give me an easier one" (GAMES-REAL-1, `ui/games-real.mjs`). A puzzle she filled in does not count as solved.

## Proofs

- `node --test tests/sudoku.test.mjs` checks the solutions with a second solver that shares none of the app's thinking.
- `NODE_PATH=$(npm root -g) node tests/sudoku-browser.mjs <folder>`
- Not yet tried on a real PC or phone.
