# Greeting cards

Athena makes a card with a picture on the front and words inside, to send as a picture or to print and fold. Ask for one in the chat, or open **Greeting cards** under **Create**. On the PC and on the phone, with no internet and no model.

- "Make a birthday card for my mom", "Make a card for my dad's 70th birthday from Kim"
- "I need a get well card for my friend Tom", "Design a funny birthday card for Uncle Bob"
- In the app's other languages too: "Fais une carte d'anniversaire pour ma mère", "Mach mir eine Geburtstagskarte für Oma"

"Write a card for my mom" and "What do I write in a card for my boss" still get the words alone, in the chat. When the request tells something about the person ("who loves golf"), her model writes, also in the chat.

Say the rest in the chat (PAGE-NEXT-1, `ui/page-next.mjs`): "change the message to Have a wonderful day!", "make it funny", "another message", "sign it from Kim", "make it blue", "put balloons on it", "print it", "save it".

## The page

- Eighteen occasions, eight fronts built in 3D, and an own photo on the front if wanted.
- **Warm**, **Funny** and **Short** change the words, **Other words** gives the next ones. Everything can be written by hand, and **Your own words** brings that back after looking at others. In the other languages there are two texts for each occasion and no choice of tone.
- Press the card to open and close it.
- **Save picture** gives one PNG with the front and the words beside each other.
- **PDF to print and fold** gives one page, printed on one side. Fold the top half back, then fold it like a book. The paper is Letter where that is used and A4 elsewhere.

## What is kept

The card that is being made, with its photo, on this device only ([KEEP-WORK-1](GUI_BASE_DESIGN.md)); a new card takes its place. It stands on the Privacy page. Nothing is sent. The sentence that asked for it is in the chat like any other.

## How it is built

- `ui/cards-art.mjs`: the page with the words, the sheet that folds and the picture to send, drawn on a canvas by the app itself over the eight fronts in `ui/assets/cards` (built by `release/abilities/cards.py`).
- `ui/cards-words.mjs`: the occasions and the words, together with those in `ui/card-words.mjs`, which the chat uses.
- `ui/cards-source.mjs`: the sentences that ask for a card.
- `ui/cards-view.mjs` and `ui/cards.css`: the page.

"Write love you on it" adds words inside, "write love Tom" signs it.


## Checking it

- `node --test tests/cards.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/cards-browser.mjs <folder>` makes cards on a PC and a phone, and folds the saved sheet by calculation to see that the words are inside and upright.

Not yet printed on paper, and not yet seen on a real PC or a real phone. The words in the other languages were not read by native speakers.

## Good luck, and goodbye (2027-01-01)

Two more occasions, in all six languages: "a good luck card for Anna on her driving test" and "a goodbye card for my coworker Lisa" (also farewell, going away, we'll miss you). What the luck is for stands in `aim` and gets its own line inside. "Anna's new job" alone stays a congratulation.

## Talked to as people do (MAKE-REAL-1)

"Card for my mom" is enough. Then "it's from all of us", "her name is Linda", "tell her I love her", "what does it say inside", "what envelope do I need", "go back to the one before", "print it". "He loves trains" and "he broke his leg" are offered as a line, and written only after a yes. An anniversary card for parents or a couple has words of its own, apart from those for one's own wife or husband. Who reads and who does it: see docs/POSTERS.md, MAKE-REAL-1.
