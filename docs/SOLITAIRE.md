# Solitaire

The card game (Klondike), where every deal can be won. Ask for it in the chat, by voice or by typing, or open **Solitaire** under **Play**. On the PC and on the phone, with no internet.

Then in the chat, right after it: "undo", "give me a hint", "new game" (PRESS-NEXT-1, `ui/press-next.mjs`).

- "Play solitaire", "Let's play cards", "Solitaire, three cards at a time"
- In the app's other languages too: "Joue au solitaire avec moi", "Lass uns Solitär spielen"

## Playing

- Press a card and it goes to its best place, or drag it, alone or with the cards on it, to the place you want.
- **Turn one** and **Turn three** say how many cards of the pack are turned. Each keeps its own game.
- **Undo** goes back as far as the first move.
- **Hint** lights up a move: the card in light, where it goes in gold. Press it again and the move is played.
- When a game is stuck, **Hint** says how many moves to go back to where it can still be won, and takes them back for you.
- When every card is open, **Finish** puts the rest home.
- On a keyboard: the arrows walk over the cards, Enter plays one, H gives a hint, Ctrl and Z takes back.

A hint knows where the hidden cards lie. That is how it can tell a way that wins from one that only looks good.

## What is kept

The open game of each way of turning, as its deal and its moves, and how many games were won, on this device only (`athena.solitaire.v1`). It is named on the Privacy page and goes with "forget everything".

## How it is built

- `ui/solitaire-logic.mjs`: the rules, and a search for a way to win. It counts the tables it looked at and not the time, so it finds the same on a phone and on a PC. When it finds none it has not proved that there is none, so the page says "I see no way".
- `ui/solitaire-deals.mjs`: 500 deals. The search won each of them turning one card and turning three, looking at no more than 3,000 tables; a hint in the app may look at 12,000. Each is dealt in eight ways, with the suits exchanged.
- `ui/solitaire-game.mjs`: the game, undo, hints and the store, with no drawing. `deal()` must go on dealing the same cards for the same number, or games kept by older versions would change.
- `ui/solitaire-source.mjs`: the sentences that ask for it.
- `ui/solitaire-view.mjs` and `ui/solitaire.css`: the page. The cards are drawn by the app itself.

## Talking over the cards

"Draw three", "where can I put the 7", "any moves left", "is this game winnable", "how many cards are left in the pack", "finish it for me" (GAMES-REAL-1, `ui/games-real.mjs`). In the chat a hint names the cards, and "do it" plays it.

## Checking it

- `node --test tests/solitaire.test.mjs` plays every fourth deal to its end by rules written a second time.
- `NODE_PATH=$(npm root -g) node tests/solitaire-browser.mjs <folder>`

Not yet seen on a real PC or a real phone.
