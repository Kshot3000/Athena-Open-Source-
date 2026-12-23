# Lists

A shopping list, a to-do list and any list of your own. Say it in the chat, by voice or by typing, or open **Lists** under **My day**.

- "Add milk and eggs to my shopping list", "We're out of coffee", "Put call the plumber on my to-do list"
- "And bread", right after an answer about a list
- "Add the ingredients to my shopping list", "Save that as a list", after an answer that holds one
- "What's on my shopping list?", "Do we need milk?", "What do I have to do today?"
- "I got the eggs", "I called the plumber", "Cross off the second one"
- "Start a list called Camping with tent and lamp", "Rename my camping list to Lake trip", "Clear my shopping list", "Put it back"
- "Add pay the rent tomorrow at 5pm to my to-do list" also sets a [reminder](REMINDERS.md)

These sentences are in English for now. The screen is in every language of the menus.

## On the screen

Press a star to cross something off, press the words to change them, and press × to take it off. **Undo** takes the last change back, in the chat too. The shopping list is in the order of the shop: fruit and vegetables first, then bread, and so on. On the right, the same stars hang as a constellation that turns gold as things get done.

## How it understands

The app reads these sentences itself (`ui/lists.mjs`), so they work at once, also while no model is loaded. A model that is only asked to "add milk to my list" can say it did, and nothing would be kept.

- What is said in passing ("I called the plumber") crosses something off only when a list says exactly that. Otherwise it stays a conversation.
- "We're out of eggs" adds eggs. "We're out of time" does not: the last word has to be something a shop sells (`ui/list-aisles.mjs`).
- "Eggs" and "2 large eggs" become one line that says how many. "200 g butter" and "50 g butter" stay two lines.
- When two things fit, she asks which one.
- Her model sees a list only when a question is about it, such as "what can I cook with my shopping list?". It can't change one.

## Where it is kept

On this device, under `athena.lists.v1`, one set for each profile. **Privacy** shows and deletes it, and a backup includes it. Up to 40 lists of 300 things. What reads as a password or as an order to Athena is refused, also when it comes from a page or a recipe she was reading.

## Checking it

- `node --test tests/lists.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/lists-browser.mjs` (chat and screen, on a laptop, a large screen and a phone)

Not yet: the same list on two of your own devices, changing the order by hand, and other languages in the chat.
