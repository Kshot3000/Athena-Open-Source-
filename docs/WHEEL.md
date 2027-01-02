# Spinning wheel

Names or choices on a wheel that decides: what to eat, who goes first, whose turn it is, a prize. On the PC and on the phone, with no internet. Ask in the chat, by voice or by typing, or open **Spinning wheel** under **Play**.

- "Spin the wheel: pizza, tacos or sushi", "Make a wheel with Anna, Ben and me"
- "Spin the wheel to see who goes first: Anna, Ben, Cara"
- "Yes or no wheel", "Spin a wheel for dinner", "Make a wheel with the numbers 1 to 30"
- "Spin the wheel" uses the one that is already there
- In the app's other languages too: "Gira la ruleta: pizza o tacos", "Dreh das Glücksrad: Kino oder Zoo"

Asked like this, it spins at once, and the chat then says where it stopped. While the page is open, say "spin it again", "add Cara", "take out Ben" or "put everybody back". These words don't go into the chat. In the chat, "what's on the wheel", "how many names are on the wheel" and "take pizza off the wheel" are answered from what is on it.

In the chat, right after the wheel: "again", "take out tacos", "add sushi", "put everybody back".

## On the page

- With nothing on it yet, the wheel shows example names faintly, and three ready wheels stand beside it.
- One entry to a line, 2 to 60 of them, up to 60 letters each. One line with commas works too. An entry written twice has two slices, so twice the chance.
- **Take off whoever was picked**: nobody comes twice, and the order is written down. For turns, prizes, or a whole class.
- **The wheel before** brings back the last one, also after **Clear**.
- With less motion chosen, the wheel doesn't turn and shows its pick at once.

## Fair

The pick is drawn before the wheel turns, from the device's secure random numbers, each entry with the same chance. The turn is then worked out to end there. Her model has no part in it.

## What is kept

The wheel, who was picked and the wheel before, on this device only (`athena.wheel.v1`), named on the Privacy page. A child's profile may use it.

After a spin: "what did it land on", "take out the one that won", "is it fair" (GAMES-REAL-1). After a pick in the chat: "not Ben", "another one", "make two teams", "who got picked".

## How it works

`ui/wheel-logic.mjs` holds the entries, the draw and the turn, `ui/wheel-source.mjs` reads the sentences, `ui/wheel-view.mjs` and `ui/wheel.css` are the page.

## Proofs

- `node --test tests/wheel.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/wheel-browser.mjs <folder>` reads the slice under the pointer from the picture and compares it with the words.
- Not yet tried on a real PC or phone, nor with a real voice.
