# Cook with me

Any recipe, one step at a time, in letters that can be read from the stove. It works by voice, so nobody touches the keyboard with flour on their hands.

- "Cook pancakes with me", "Walk me through making lasagna", "Let's cook chicken soup together"
- "Cook this with me", "Let's make it", after a recipe. Under a recipe, the button **Cook with me** does the same
- **Cook with me** under **My day** asks what to cook, and lists the recipes of your chats

These sentences are in English for now. The screen is in every language of the menus, and a recipe may be in any of them.

Her model sometimes writes a whole recipe without one bullet: "Ingredients" alone on a line, then "1 cup flour". That is read, doubled and cooked like any other (PLAIN-RECIPE-1). Asked for a dish by its own name, chicken alfredo or pad thai, she writes the full recipe with amounts.

## In the kitchen

First comes everything to have ready, to tick off. If a recipe never says when something goes in, that is said here, with a button to ask her when. Then one step after the other, with the amounts that step needs and a button for its timer. The stars below are the steps: gold is done, and pressing one goes there. **Enter** and the arrow keys work too. The screen stays on while the kitchen is open, and coming back to it goes on at the same step.

Press **Talk** and say:

- "Next", "Skip", "Go back", "Say that again", "Step 4", "Where am I?"
- "Show me the ingredients". In the middle of cooking the gold button then leads back to the step you were at
- "How much butter?", "How long do I cook them?", "How hot should the pan be?", "What goes in now?", "How many steps are left?", "How many does it serve?" are answered from the recipe, at once
- "Double it", "Halve it", "There are six of us", "Make it for 8": the amounts change where they stand, at whatever step. "Original amounts" brings the first ones back
- "How many tablespoons in a cup?", "What is 350 F in Celsius?", "I burned my hand": what the app knows exactly in the chat, it knows here too
- "Start the timer", "Set a timer for 12 minutes for the pasta", "Two more minutes", "How long is left?", "Stop the timer"
- "Can I use oil instead?", "How do I know it is done?" goes to her, together with the recipe and the step you are at
- "Add eggs to my shopping list" and "Remind me at 6 to call Sam" work here too
- "Read to me" and "Be quiet" turn her reading along on and off, with the microphone still open for "next". "Stop" ends what she is saying, and a timer that rings
- "Close the kitchen". "Stop listening" closes only the microphone

**Read aloud** reads each step as you reach it. It is on by itself when her voice is on. All of this can be typed too, in the field at the top.

## When it is done

After the last step comes a page of its own: a picture, "Enjoy your meal." and three things people ask then. **How long do leftovers keep?** and **How do I reheat leftovers?** are answered at once from the US food safety chart, in the language of the menus. **What goes well with it?** goes to her, with the recipe. If a timer is still running the page says "Nearly there", keeps the pot on the fire and offers only the third, and it turns by itself when the last timer is done. Typed or spoken questions work here as in every step, and a list the app knows is shown whole, because now there is time to read it (COOK-END-1).

## Timers

A timer of a minute or more is also a [reminder](REMINDERS.md), so it still rings when you leave the kitchen. In the kitchen a bell rings for up to a minute, even with **Sounds** off, but not while she takes notes, translates or writes down what you say. The screen says which timer is done. Her voice says it too when she reads along, or when you asked for that timer by voice; with reading aloud off, a timer you typed or started with a button ends with the bell alone. Shorter timers run only while Athena is open. One that rings after you closed the kitchen also stands in the chat with its name.

## How it understands

- The app reads the recipe itself (`ui/cook.mjs`): the ingredients, the steps, which step uses what, and every time in it. What it can't read as a recipe gets no button.
- Asked for a recipe, her small model answered in two sentences without an amount. So the app adds how to write one (`RECIPE_WAY`): amounts, heat, minutes, and one thing to do in each step. Only her model hears that. She writes it from what she knows and is not offered the internet for it, unless you ask for that.
- Her small model once wrote "1/2 cup salt" and "1/2 cup pepper" into a lasagna, in the list and in a step. The app reads every recipe before you do (`soundAmounts`): salt and pepper from a quarter cup, and dry spices from half a cup, become "to taste", on the screen while she writes, in her voice and in the kitchen. Brines, cures, pickles and salt dough keep their salt, and so does everything that is not seasoning. English only.
- "Make that for 2 people" is worked out by the app ([recipe-scale.mjs](../apps/athena-aegis/ui/recipe-scale.mjs)), in the chat and in the kitchen (`resized`, KITCHEN-SIZE-1). It always multiplies the amounts the recipe was written with, so doubling and halving again ends exactly where it began. The steps keep their words; one that names an old amount says so. If a recipe never says how many it is for, it can be doubled but not made for 8, and she says that.
- What stands in the recipe is read out of it (`fromRecipe`, KITCHEN-KNOWS-1), in its own words: "Step 5: 2 to 3 minutes." names the step when it is not the one in front of you. It says nothing it is not sure of. How long the whole dish takes, a time that no step names, or a heat inside the meat go to the chart below or to her. A list of what to take instead of butter also goes to her, because she has the recipe in front of her; first aid is shown in full.
- With a timer running, "how long?" is the timer's. Without one it is the step's.
- "How do I know the chicken is done?" is answered by the app, from the same chart of foodsafety.gov as in the chat, and never by a guess.
- With the microphone open she hears the whole kitchen. Only an order, a question about the cooking or her name counts. "Honey, did you feed the dog?" is left alone, but some family talk will still sound like a question to her.
- A recipe you paste into the chat, or attach as a PDF or Word file, works the same way.

The recipe you are cooking, the step you are at, what is ticked off and the running timers are kept on this device for twelve hours ([KEEP-WORK-1](GUI_BASE_DESIGN.md)), so a phone that closes Athena while the oven is on loses nothing. They go when the meal is done, and stand on the Privacy page. A child's profile does not have the kitchen, because it leads to a hot stove.

## The first page

With no recipe open, Cook with me shows a picture, one sentence about what it does, the field for a dish, three dishes to press (she writes the one on the button, in your language) and the four things that will happen. Recipes from your chats stand under them.

In the chat, with the kitchen closed, "next" and "go back a step" open it at that step. "How many eggs", "how long do I cook them" and "how many people is that for" are answered from the recipe in the chat, "add the ingredients to my shopping list" finds it a few sentences later, and "save this recipe" puts it into the Studio as a document (COOK-CHAT-1).

Short questions in the chat are read with what stands before them (KITCHEN-REAL-1, 2027-01-01, `ui/kitchen-real.mjs`, English, no model):

- About the recipe in the chat: "I only have 1 egg" gives the amounts for that part of it and what to take instead, "in grams please" the same list by weight, "what's step 3" and "next" its steps, "how long does it take" the times of its steps added up, "I don't have baking powder" what to use instead.
- About the stove: how hot a steak is for medium rare ("and well done", "and pork chops"), a potato in the oven or the microwave, pasta, rice and its water for any number of cups, when salmon is done, gas marks, and "at what temperature" right after the minutes for a chicken. "How long is chicken good in the fridge", then "can I freeze it". Every figure has its public source in the file; below 145 °F she adds what the US government advises.

## Checking it

- `node --test tests/kitchen-real.test.mjs tests/timer-real.test.mjs`, and in the page `NODE_PATH=$(npm root -g) node tests/timer-real-browser.mjs`

- `NODE_PATH=$(npm root -g) node tests/first-pages-browser.mjs` (the first pages of Cook with me, In your room, Maps, Lists, Keep track and Home, on a PC and a phone)

- `NODE_PATH=$(npm root -g) node tests/cook-end-browser.mjs` (the last page, on a PC, in a low window, on two phones and in German)
- `node --test tests/cook.test.mjs tests/cook-knows.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/cook-browser.mjs` (from a question to the last step, with timers and voice, on a laptop, a large screen and a phone)
- `NODE_PATH=$(npm root -g) node tests/cook-knows-browser.mjs` (what the recipe answers by itself, the amounts for more people, the way back from the ingredients, and being quiet, typed and by voice)
- `NODE_PATH=$(npm root -g) node tests/sound-amounts-browser.mjs` (the lasagna with salt by the cup, as her model wrote it on a test PC: every picture of the answer while it is written, the finished answer and the kitchen)
- [PC_TEST.md](PC_TEST.md), the rows about cooking (4.180 is about what the recipe answers by itself and the amounts for more people), on a real PC

Not yet: starting it in other languages by sentence, and a photo for each step.
- `node --test tests/next-sentence.test.mjs` and `tests/follow-on-browser.mjs` have the second sentences of a conversation.
