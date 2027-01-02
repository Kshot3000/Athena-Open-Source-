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
- "Running low on dish soap", "Don't forget the butter", "Never mind the ham", "We have butter already", "I got everything", "What's left to buy?"
- "They were out of milk", "I haven't called the plumber yet", "That's not done", "Uncheck everything", when something was crossed off too early
- "Which list is the tent on?", "What did I already buy?", "What have I crossed off?", "Did I call the plumber?"
- "Move everything from Costco to my shopping list", "Copy my camping list to my Costco list", "Merge my Costco list into my shopping list", "Rename eggs to brown eggs"
- "Move call Sam to the top", "Put the tent before the lamp", "Put milk last", "Add pay the rent to the top of my to-do list", "Sort my to-do list alphabetically"
- "Start a packing list for our trip to Florida", then only the things, and "And flip flops". "Make me a packing list" is hers to write
- "And mow the lawn", "How many things is that?", "Copy it to my shopping list", "Rename it to Beach trip", "Delete the list", right after an answer about a list
- "Email Ann my shopping list", "Email me my to-do list" (LOOSE-ENDS-1): with an email account connected the list opens as a letter to look over and send yourself; without one she shows it, ready to copy. "Read my shopping list out loud"
- "Make a gift list", "Make a guest list for the party", "Start a list for Costco": empty and ready. "Clear everything on my shopping list"
- "Start a list called Camping with tent and lamp", "Rename my camping list to Lake trip", "Clear my shopping list", "Put it back"
- "Add pay the rent tomorrow at 5pm to my to-do list" also sets a [reminder](REMINDERS.md)

## A talk about a list

After an answer about a list, the next sentence can be short.

- After the shopping list the thing alone is enough: "cheese", "eggs, bread and ham", "apples too".
- "It" and "that" are what she just named: "Is the milk on there?", then "Take it off". "Make that 3", "I meant oat milk", "Cross it off", "Move it to my to-do list".
- "Is butter on my list?" gets "No, butter is not on your shopping list. Shall I put it there?" Say yes, or press **Put it there**.
- More and less are counted (SAID-RIGHT-1, `countChange` in `ui/list-talk.mjs`): "add 3 more apples" beside 6 apples makes 9, "take 2 off the eggs", "double the pears", "one more box of crackers", "only half a dozen". A thing without a number, such as "bananas", gets none made up for it.
- When two things fit ("Remove milk", with oat milk and almond milk), each of them is a button under her question.
- Right under a packing list she wrote, "add sunscreen" or "you forgot sunscreen" keeps the whole list with that on it, and nothing lands on the shopping list (LIST-PACK-1). "Make it a list" keeps what she wrote as it is.
- "Make a list" asks for its name. Then say the things one after another, and "that's all" at the end.
- "What should I do first?" after your to-do list names the first thing on it.
- "What did I put on my shopping list yesterday?" and "What's the oldest thing on my to-do list?" are answered from the day each thing came on it.
- A list answers to part of its name: "my gift list" is "Christmas gifts", "what books are on my reading list" is "Books to read".
- A list emptied by mistake comes back with **Put it back**.

These sentences are in English for now. The screen is in every language of the menus.

"How many eggs do I need", "am I done packing", "how many things do I have left to buy" and "what percent of my packing list is done" are counted from the list (COUNT-UP-2, `ui/kept-figures.mjs`). "Make a packing list with socks, passport and charger" makes the list with those three on it.

## On the screen

Press a star to cross something off, press the words to change them, and press × to take it off. **Undo** takes the last change back, in the chat too. The shopping list is in the order of the shop: fruit and vegetables first, then bread, and so on. On the right, the same stars hang as a constellation that turns gold as things get done.

A list with nothing on it shows a picture and a few things many people need (milk, eggs, bread; call the dentist), each added with one press, in your language. They stay under the list until it holds four things. Faint stars show where the constellation will grow.

When the last thing is done, the list shows its own constellation, lit, over the temple, with **Clear the list** under it. The stars come one by one only at that moment; a list that was finished before shows them at once, and so does a device that asks for less motion. On a phone and in a narrow window, where the stars at the side have no room, a line under the name grows with what is done (LISTS-DONE-1).

## In your own order

Drag a thing up or down, or onto the name of another list. On a phone, take it by the six dots. With the keyboard, go to the dots and press the up and down keys, or hold Alt and press them anywhere in the row. Esc puts back what you are dragging, and **Undo** puts back what you moved.

The shopping list follows the shelves of an average shop. On a phone each shelf stands as a small heading over its things. Drag a thing to another shelf, and she keeps that for next time: once the tortillas stand beside the bread in your shop, they always do on your list. "First" and "last" on the shopping list are for this time only, and end when the thing is crossed off and written again.

## On your phone too

Say "put my shopping list on my phone", or open **Your devices** under **Memory**. Once the PC and the phone are connected, both have the same lists: write at the desk, cross off in the shop. They go straight from one to the other on your own Wi-Fi, encrypted, with no cloud, and catch up when both are open again. The order and your shelves go along. How two lists become one is in [Memory sharing](MEMORY_SHARING.md).

## How it understands

The app reads these sentences itself (`ui/lists.mjs`), so they work at once, also while no model is loaded. A model that is only asked to "add milk to my list" can say it did, and nothing would be kept.

- What is said in passing ("I called the plumber") crosses something off when a list says exactly that, or when one thing begins with the same verb and only adds what it is and where: "I fixed the faucet" is "Fix the dripping faucet in the upstairs bathroom" (LISTS-DID-1). "I emailed Sam" is not "Email Sam about the trip". Otherwise it stays a conversation.
- A list's name does not reach over "to my": in "add fix the faucet in the upstairs bathroom to my to-do list" the bathroom is where the faucet is (LISTS-WHERE-1). "A list called Camping trip with the cousins" keeps the cousins in its name, "called Camping with tent and lamp" puts two things on it.
- "We're out of eggs" adds eggs. "We're out of time" does not: the last word has to be something a shop sells (`ui/list-aisles.mjs`).
- "Eggs" and "2 large eggs" become one line that says how many. "200 g butter" and "50 g butter" stay two lines.
- What people say in many ways, and the short sentences after an answer, are in `ui/list-talk.mjs`. It is asked last, so nothing the other rules understand can change. Without a list in the last answer only what is surely about one counts: "I need coffee", "make that shorter" and "we're done with the movie" go to her model.
- What puts a list right is in `ui/list-mend.mjs`. "They were out of milk" opens the milk again when it is crossed off, and says that it is still there when it is not. With no milk on the list it stays a conversation. "I forgot the eggs" and "the rice isn't done" are said over a pan too, so those count only right after an answer about the shopping list.
- A list whose things all move to another one stays, empty. "Undo" brings them back.
- An answer about a list carries what it named (`named`) and what it asked (`asking`), so the next sentence can mean it. Another message in between ends that.
- "Change the eggs to 3" keeps the eggs: "3 eggs". "Which one?" is asked when nothing, or more than one thing, was named.
- "Got the milk and eggs", with no eggs on the list, crosses off the milk and says that the eggs were not on it.
- In the [kitchen](COOK.md) the recipe comes first: "how much milk do I need" is about the pan, also right after something was put on a list.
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

On this device, and on any you connect, under `athena.lists.v1`, one set for each profile. Beside each thing is its place, once you have moved it, and beside the lists the words whose shelf you have shown her. `athena.lists.gone.v1` holds the numbers of what was removed, never the words. **Privacy** shows and deletes it, and a backup includes it. Up to 40 lists of 300 things. What reads as a password or as an order to Athena is refused, also when it comes from a page or a recipe she was reading. A list holds 300 things. Once it is full, the twenty crossed off longest ago make room for new ones (NEVER-FULL-1); what is still open never does, and "undo" brings them back.

A list said whole is written down as it was said: "make a to do list: call the bank, mow the lawn" (LIST-GIVEN-1). With a packing list, "I packed the towels" ticks them off and "what do I still need to pack" reads the rest (LIST-PACKED-1). Several things on one line of a packing list become one line each.


## As people live with them (LIST-REAL-1, 2027-01-01)

`ui/list-real.mjs` is asked before the older readers. It answers to what stands on a list, or to a sentence that says "list" itself.

- **Two things are two things**: "add call the bank and mow the lawn to my to do list". "Wash and fold the laundry" and "pick up mom and take her home" stay one. "Put milk and call mom on my list" goes to both lists.
- **Done and not**: "i paid the water bill yesterday", "the passport thing is done", "actually its not done yet", "i dont need to fix the fence anymore", "i got everything except the milk", "i found the ham but couldnt find the chips", "keep only the milk", "take off the first two", "delete everything thats done".
- **First things first**: "make booking flights the top priority", "add buy stamps, its urgent", "whats the most important thing on my to do list". "Move book flights to tomorrow" sets a reminder, as a list has no days.
- **In the shop**: "i'm at the store, what do i need", "what do i need from the hardware store", "anything from the dairy section".
- **Only told**: "the kids want cookies", "my wife says we need eggs", "the milk went bad" and "i need to buy new running shoes" get "Shall I put ... on your shopping list?". Nothing is written down without a yes.
- **Filled line by line**: after "make a list called bucket list", each line is a thing for it, also "see the northern lights" and "call the vet". "Done" ends it.
- **Gifts, guests and films**: "whats Mia getting", "Bob cant come", "how many people are coming", "pick one for me".
- "Add stuff for a salad" asks her model what it needs, and the app puts that on the list.
- She knows no prices, so "what will my groceries cost" says that.

Tests: `tests/list-real.test.mjs`, and `tests/list-real-browser.mjs` for the page on a PC and a phone.

## Checking it

- `node --test tests/lists.test.mjs tests/lists-order.test.mjs tests/list-from-answer.test.mjs tests/list-talk.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/list-talk-browser.mjs` (a whole talk about lists, and the buttons under her questions)
- `NODE_PATH=$(npm root -g) node tests/lists-browser.mjs` (chat and screen, on a laptop, a large screen and a phone)
- `NODE_PATH=$(npm root -g) node tests/lists-order-browser.mjs` drags with a mouse and a finger, and moves with the keyboard

Not yet: an order of the shelves themselves, and other languages in the chat.

**One thing instead of another (MOMENT-TALK-1, 2027-01-02).** "Put cheese instead", right after the eggs, and "add cheese instead of eggs to my list" change the eggs to cheese. When there are no eggs on the list, the cheese is added. Before, the list held a thing called "Cheese instead of eggs".
