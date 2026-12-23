# Cook with me

Any recipe, one step at a time, in letters that can be read from the stove. It works by voice, so nobody touches the keyboard with flour on their hands.

- "Cook pancakes with me", "Walk me through making lasagna", "Let's cook chicken soup together"
- "Cook this with me", "Let's make it", after a recipe. Under a recipe, the button **Cook with me** does the same
- **Cook with me** under **My day** asks what to cook, and lists the recipes of your chats

These sentences are in English for now. The screen is in every language of the menus, and a recipe may be in any of them.

## In the kitchen

First comes everything to have ready, to tick off. If a recipe never says when something goes in, that is said here, with a button to ask her when. Then one step after the other, with the amounts that step needs and a button for its timer. The stars below are the steps: gold is done, and pressing one goes there. **Enter** and the arrow keys work too. The screen stays on while the kitchen is open, and coming back to it goes on at the same step.

Press **Talk** and say:

- "Next", "Go back", "Say that again", "Step 4", "Show me the ingredients"
- "How much butter?" is answered from the recipe, at once
- "Start the timer", "Set a timer for 12 minutes for the pasta", "Two more minutes", "How long is left?", "Stop the timer"
- "Can I use oil instead?", "How do I know it is done?" goes to her, together with the recipe and the step you are at
- "Add eggs to my shopping list" and "Remind me at 6 to call Sam" work here too
- "Close the kitchen"

**Read aloud** reads each step as you reach it. It is on by itself when her voice is on.

## Timers

A timer of a minute or more is also a [reminder](REMINDERS.md), so it still rings when you leave the kitchen. In the kitchen a bell rings for up to a minute, even with **Sounds** off, but not while she takes notes, translates or writes down what you say. The screen says which timer is done. Her voice says it too when she reads along, or when you asked for that timer by voice; with reading aloud off, a timer you typed or started with a button ends with the bell alone. Shorter timers run only while Athena is open. One that rings after you closed the kitchen also stands in the chat with its name.

## How it understands

- The app reads the recipe itself (`ui/cook.mjs`): the ingredients, the steps, which step uses what, and every time in it. What it can't read as a recipe gets no button.
- Asked for a recipe, her small model answered in two sentences without an amount. So the app adds how to write one (`RECIPE_WAY`): amounts, heat, minutes, and one thing to do in each step. Only her model hears that. She writes it from what she knows and is not offered the internet for it, unless you ask for that.
- Her small model once wrote "1/2 cup salt" and "1/2 cup pepper" into a lasagna, in the list and in a step. The app reads every recipe before you do (`soundAmounts`): salt and pepper from a quarter cup, and dry spices from half a cup, become "to taste", on the screen while she writes, in her voice and in the kitchen. Brines, cures, pickles and salt dough keep their salt, and so does everything that is not seasoning. English only.
- "Make that for 2 people" is worked out by the app ([recipe-scale.mjs](../apps/athena-aegis/ui/recipe-scale.mjs)). The kitchen then shows those amounts and says that the steps were written for more.
- "How do I know the chicken is done?" is answered by the app, from the same chart of foodsafety.gov as in the chat, and never by a guess.
- With the microphone open she hears the whole kitchen. Only an order, a question about the cooking or her name counts. "Honey, did you feed the dog?" is left alone, but some family talk will still sound like a question to her.
- A recipe you paste into the chat, or attach as a PDF or Word file, works the same way.

Nothing new is kept: the recipe is the one in your chat, and the step you are at is forgotten when Athena closes. A child's profile does not have the kitchen, because it leads to a hot stove.

## The first page

With no recipe open, Cook with me shows a picture, one sentence about what it does, the field for a dish, three dishes to press (she writes the one on the button, in your language) and the four things that will happen. Recipes from your chats stand under them.

## Checking it

- `NODE_PATH=$(npm root -g) node tests/first-pages-browser.mjs` (the first pages of Cook with me, In your room, Maps, Lists, Keep track and Home, on a PC and a phone)

- `node --test tests/cook.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/cook-browser.mjs` (from a question to the last step, with timers and voice, on a laptop, a large screen and a phone)
- `NODE_PATH=$(npm root -g) node tests/sound-amounts-browser.mjs` (the lasagna with salt by the cup, as her model wrote it on a test PC: every picture of the answer while it is written, the finished answer and the kitchen)
- [PC_TEST.md](PC_TEST.md), the row about cooking, on a real PC

Not yet: starting it in other languages by sentence, and a photo for each step.
