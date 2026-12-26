# Flash cards

Cards with a question on one side and the answer on the other, a few a day, each back on the day it is about to be forgotten. Ask for them in the chat, by voice or by typing, or open **Flash cards** under **Learn**. On the PC and on the phone, with no internet.

- "Make flash cards about the planets", "20 flash cards on the French Revolution"
- "Turn this into flash cards" uses the document that is open, or her last answer
- "Spanish flash cards", "Times tables flash cards", "Flash cards of the state capitals" open a set that is ready
- "Study my flash cards", "What flash cards are due today?"

## How it goes

- **Her model writes** twelve cards, or as many as you asked for up to 30. She can be wrong, so the cards are shown to read, change or remove before you learn them. **Add 10 more** writes others.
- **Ready sets** need no model: 72 phrases in each of twelve languages (the ones of Lessons), the times tables from 2 to 12, and the 50 US state capitals. With a voice for the language on the device, a small speaker says the phrase.
- **Paste a list**: one card on each line, with a comma, a tab, a semicolon, a dash, a colon, = or | between the sides. What Quizlet, Anki ("Notes in plain text") and spreadsheets copy is read too. Or write your own.
- **Learning**: look at the card, turn it over, and say **Not yet**, **It was hard** or **I knew it**. Under each stands when the card would come back. A card you did not know returns after a few others. Keys: Space turns it, 1, 2 and 3 answer.
- Ten new cards of each set begin in a day; **Learn 10 new ones now** goes beyond that.

## Limits

- 40 sets, 300 cards in one, 4,000 in all. Words only, no pictures.
- She does not remind you by herself. "Remind me every day at 6 to study my flash cards" is an ordinary reminder.
- Open in a child's profile.
- The older add-on of the same kind is called "Quick flash cards" now. Who has it keeps it and its cards; it knows nothing of this page's sets.

## What is kept

The sets and how well you know each card, on this device only (`athena.flash.v1`), named on the Privacy page.

## How it works

The days come from [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) 6.0.1 (MIT), with its FSRS-7 method as its makers set it, except that no card waits longer than a year and a card is due either within three hours or on another day. It is loaded when somebody first learns. `ui/flash-store.mjs` keeps the sets and asks it, `ui/flash-ready.mjs` holds the ready sets, `ui/flash-source.mjs` reads sentences, lists and her answers, `ui/flash-view.mjs` and `ui/flash.css` are the page.

## Proofs

- `node --test tests/flash.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/flash-browser.mjs <folder>`
