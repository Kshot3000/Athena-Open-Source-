# Lists

A shopping list, a to-do list and any list of your own. Say it in the chat, by voice or by typing, or open **Lists** under **My day**.

- "Add milk and eggs to my shopping list", "We're out of coffee", "Put call the plumber on my to-do list"
- "And bread", right after an answer about a list
- "Plan dinners for the week and put what I need on my shopping list", "Give me a recipe for lasagna and add the ingredients to my shopping list", "What do I need to buy for all that? Put it on my list"
- "Add the ingredients to my shopping list", "Save that as a list", after an answer that holds one. Under a recipe, **Put on shopping list** does the same
- "Add the stuff from the receipt to my shopping list", with a photo or a PDF of it beside the Ask bar. "Put the food from this receipt on my list" leaves the batteries out and says so
- "No cod", "Make that 2 chickens", "Change milk to oat milk", right after an answer about a list
- "Remove milk from my shopping list", "Move the tent to my camping list"
- "What's on my shopping list?", "Do we need milk?", "What do I have to do today?"
- "I got the eggs", "I called the plumber", "Cross off the second one"
- "Move call Sam to the top", "Put the tent before the lamp", "Put milk last", "Add pay the rent to the top of my to-do list", "Sort my to-do list alphabetically"
- "Start a list called Camping with tent and lamp", "Rename my camping list to Lake trip", "Clear my shopping list", "Put it back"
- "Add pay the rent tomorrow at 5pm to my to-do list" also sets a [reminder](REMINDERS.md)

These sentences are in English for now. The screen is in every language of the menus.

## On the screen

Press a star to cross something off, press the words to change them, and press × to take it off. **Undo** takes the last change back, in the chat too. The shopping list is in the order of the shop: fruit and vegetables first, then bread, and so on. On the right, the same stars hang as a constellation that turns gold as things get done.

A list with nothing on it shows a picture and a few things many people need (milk, eggs, bread; call the dentist), each added with one press, in your language. They stay under the list until it holds four things. Faint stars show where the constellation will grow.

## In your own order

Drag a thing up or down, or onto the name of another list. On a phone, take it by the six dots. With the keyboard, go to the dots and press the up and down keys, or hold Alt and press them anywhere in the row. Esc puts back what you are dragging, and **Undo** puts back what you moved.

The shopping list follows the shelves of an average shop. Drag a thing to another shelf, and she keeps that for next time: once the tortillas stand beside the bread in your shop, they always do on your list. "First" and "last" on the shopping list are for this time only, and end when the thing is crossed off and written again.

## On your phone too

Say "put my shopping list on my phone", or open **Your devices** under **Memory**. Once the PC and the phone are connected, both have the same lists: write at the desk, cross off in the shop. They go straight from one to the other on your own Wi-Fi, encrypted, with no cloud, and catch up when both are open again. The order and your shelves go along. How two lists become one is in [Memory sharing](MEMORY_SHARING.md).

## How it understands

The app reads these sentences itself (`ui/lists.mjs`), so they work at once, also while no model is loaded. A model that is only asked to "add milk to my list" can say it did, and nothing would be kept.

- What is said in passing ("I called the plumber") crosses something off only when a list says exactly that. Otherwise it stays a conversation.
- "We're out of eggs" adds eggs. "We're out of time" does not: the last word has to be something a shop sells (`ui/list-aisles.mjs`).
- "Eggs" and "2 large eggs" become one line that says how many. "200 g butter" and "50 g butter" stay two lines.
- "Move the meeting after lunch" is about a list only if two things on it say exactly that. Otherwise the calendar hears it.
- When two things fit, she asks which one. "The brown one", "the first one", "both" and "never mind" answer that. "Milk" means the "4 cups milk", not the oat milk.
- "Milk eggs and bread" and "2 cups flour 3 eggs" are said without a pause and are still three things and two things. "Banana bread" is one: only plain staples and amounts are taken apart.
- A small model can write the same few lines of a list again and again. The app stops reading then, keeps the list once, and leaves out a form that nobody filled in (`stop_going_round` in `src-tauri/src/stream_gate.rs`).
- "Plan dinners for the week and put what I need on my shopping list" is two things. Her model is asked only to plan the dinners and to end with what they need. The app then takes that part out of the answer (`ui/list-from-answer.mjs`), puts it on the list and says what it did. When the answer holds no list, or was cut off, it says that nothing was added.
- From an answer to the shopping list, "Eggs: 2 large" becomes "2 large eggs", "Dairy: milk, butter" becomes two things, and water stays off.
- While she works out what the dinners need, she is not offered the internet: a 4B then searched the web for its own dinner plan. "Look up a recipe online and ..." still searches.
- "4 cups salt, 4 cups garlic, 4 cups eggs": an amount that a small model copied in front of everything is left out, and the things stay.
- Her model sees a list only when a question is about it, such as "what can I cook with my shopping list?". It can't change one.

## Where it is kept

On this device, and on any you connect, under `athena.lists.v1`, one set for each profile. Beside each thing is its place, once you have moved it, and beside the lists the words whose shelf you have shown her. `athena.lists.gone.v1` holds the numbers of what was removed, never the words. **Privacy** shows and deletes it, and a backup includes it. Up to 40 lists of 300 things. What reads as a password or as an order to Athena is refused, also when it comes from a page or a recipe she was reading.

## Checking it

- `node --test tests/lists.test.mjs tests/lists-order.test.mjs tests/list-from-answer.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/lists-browser.mjs` (chat and screen, on a laptop, a large screen and a phone)
- `NODE_PATH=$(npm root -g) node tests/lists-order-browser.mjs` drags with a mouse and a finger, and moves with the keyboard

Not yet: an order of the shelves themselves, and other languages in the chat.
