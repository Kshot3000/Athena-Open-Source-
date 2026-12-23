# Keep track

Money, water, weight, blood pressure, blood sugar, medicine, sleep, exercise and a journal. Say it in the chat, by voice or by typing, or open **Keep track** under **My day**.

- "I spent 12 dollars on lunch", "and 5 on coffee", "Log $40 for gas yesterday"
- "I drank a glass of water", "another one", "Log my weight 180", "I weighed 181 this morning"
- "Log my blood pressure 120 over 80", "Log my blood sugar 105", "I took my pills"
- "Log 7 hours of sleep", "Log a 3 mile run", "Log 8000 steps"
- "Write in my journal that we went to the lake", "Dear diary, ..."
- "How much did I spend this week?", "What did I spend on food in November?", "And last month?"
- "How much weight have I lost this month?", "What's my average blood pressure this week?", "Did I take my pills today?", "What did I write in my journal about the lake?"
- "No, it was 15", "Undo", "Delete my last expense"

These sentences, and the amounts, are in English for now. The rest of the screen is in every language of the menus.

## How it understands

The app reads these sentences itself (`ui/track-words.mjs`), so they work at once and while no model is loaded. A model that is only told "I spent 12 dollars on lunch" can say it wrote that down, and nothing would be kept. If her model still claims so, the claim is not shown (`ui/true-done.mjs`).

- Only a whole sentence counts. "I spent $50 on a game that doesn't work" stays a conversation. So does "I slept 4 hours": say "log" for sleep.
- "I spent $300 on food this month" is a sum of many days and is not written down as something of today.
- A number without a unit takes the one used last time. At first that is dollars, and pounds or kilograms by the language of the device. Two currencies are never added up.
- A week begins on Monday. A glass or a cup counts as 240 ml and a bottle as 500 ml, but only once different measures have to be added up.
- What money went to ("Food", "Getting around") is guessed from a short list of words (`sortOf` in `ui/track.mjs`). The rest is "Other".
- She counts and compares. She does not judge a weight or a price. Only a blood pressure over 180 or over 120, or a blood sugar under 70 or from 250 mg/dL, from the last three hours, gets the steps from `ui/body-facts.mjs`.
- "Did I take my pills?" is answered from what she was told, and she says that she can't know more than that.
- With a document or a new photo beside the Ask bar, "how much did we spend?" is about that.

## On the screen

Press an entry to change it and × to take it out. **Undo** takes the last change back. The chart draws only what was written down: a day without an entry is a gap, not a zero. **Save as a table** writes a CSV file that any spreadsheet opens. A kind with nothing written down yet shows a picture and how to say it to her. Nothing is written into a log by a press on an example: what is in it is what you wrote or said.

## Where it is kept

On this device, under `athena.track.v1`, one log for each profile, up to 6,000 entries. It is not shared with a connected phone yet. **Privacy** shows and deletes it, and a backup includes it. Her model is not given the log. It can read what was said in the chat that is open, like everything there, and such a chat never comes back on the home screen or in other chats. What reads as a password or as an order to Athena is refused. It is closed in a child's profile.

## Checking it

- `node --test tests/track.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/track-browser.mjs` (chat and screen, on two PC sizes, a narrow window and a phone)
