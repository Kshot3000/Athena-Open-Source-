# Keep track

Money, water, weight, blood pressure, blood sugar, medicine, sleep, exercise and a journal. Say it in the chat, by voice or by typing, or open **Keep track** under **My day**.

- "I spent 12 dollars on lunch", "and 5 on coffee", "Log $40 for gas yesterday"
- "I drank a glass of water", "another one", "Log my weight 180", "I weighed 181 this morning"
- "Log my blood pressure 120 over 80", "Log my blood sugar 105", "I took my pills"
- "Log 7 hours of sleep", "Log a 3 mile run", "Log 8000 steps"
- "I did 30 pushups today", "Log 20 squats", "How many pushups did I do this week?", "and squats?": push-ups, sit-ups, pull-ups, squats, crunches, lunges, burpees, jumping jacks and curls are counted, each by itself (TRACK-REPS-1; PC_TEST 4.378)
- "Write in my journal that we went to the lake", "Dear diary, ..."
- "How much did I spend this week?", "What did I spend on food in November?", "And last month?"
- "Did I buy coffee this week?", "How many times did I buy gas?", "What was my last expense?", and after an answer "average per day" or "compare this week and last week".
- "What did I do today?" reads back what was written down that day: the journal, sport, spending, sleep, water. "When did I go hiking?" finds the day in the journal. "Is my blood pressure ok?" goes by the last one you logged.
- "How much weight have I lost this month?", "What's my average blood pressure this week?", "How's my blood pressure?", "Did I take my pills today?", "What did I write in my journal about the lake?"
- "What's my biggest expense this month?", "Did I spend more than last month?", "How much do I spend a week on average?"
- "Set a grocery budget of $400 a month", "How much is left in my grocery budget?", "Am I over budget?"
- "No, it was 15", "Undo", "Delete my last expense", "Delete the coffee expense"

Once you keep something with her, fewer words do (`ui/track-talk.mjs`):

- "Groceries 85", "coffee 4.50", "lunch was 14 dollars", "yesterday's dinner was $55", "filled up the car for 45"
- "I weigh 180 pounds", "I'm down to 178 pounds", "I slept 7 hours", "slept from 11 to 6:30", "I ran 3 miles", "I walked 8000 steps"
- "What do I spend the most on?", "How much was the rent?", "When did I last buy gas?", "How is my weight doing?", "How have I been sleeping?", "How much water do I drink a day?"
- "That was wrong, it was 15", "No, that was yesterday", "Change the gas to 45 dollars", "The gas was 45, not 40"

These sentences, and the amounts, are in English for now. The rest of the screen is in every language of the menus.

## How it understands

The app reads these sentences itself (`ui/track-words.mjs`), so they work at once and while no model is loaded. A model that is only told "I spent 12 dollars on lunch" can say it wrote that down, and nothing would be kept. If her model still claims so, the claim is not shown (`ui/true-done.mjs`).

- Only a whole sentence counts. "I spent $50 on a game that doesn't work" stays a conversation. "I slept 4 hours" from somebody who has never written down any sleep is not kept by itself either: she asks whether to write it down, and in the middle of a talk she does not even ask.
- The short ways count only for what you have written down in the last 120 days: "I weigh 180 pounds" is written down when there is an earlier weight, and only when it is within a fifth of the last one. "Lunch 12" could be a time of day, so a price without cents or a currency has to be over 12, unless the answer before was about money. "Got tickets for 4" is about people.
- "How much was the rent?" is answered from the log only when the rent is in it. Otherwise her model answers.
- "Did I drink enough water?" is answered with what you drank. She does not say what is enough.
- "I spent $300 on food this month" is a sum of many days and is not written down as something of today.
- A number without a unit takes the one used last time. At first that is dollars, and pounds or kilograms by the language of the device. Two currencies are never added up.
- A week begins on Monday. A glass or a cup counts as 240 ml and a bottle as 500 ml, but only once different measures have to be added up.
- What money went to ("Food", "Getting around") is guessed from a short list of words (`sortOf` in `ui/track.mjs`). The rest is "Other".
- She counts and compares. She does not judge a weight or a price. Only a blood pressure over 180 or over 120, or a blood sugar under 70 or from 250 mg/dL, from the last three hours, gets the steps from `ui/body-facts.mjs`.
- Numbers are read the way they are said (SAID-RIGHT-1, `figuredOut` in `ui/track.mjs`): "thirty five fifty" is $35.50, "3 twenties" $60, "20 each on 3 gifts" $60, "slept from 11 to half past 6" seven and a half hours. "Log a 3 mile run in 28 minutes" keeps the miles and the minutes.
- "Did I take my pills?" is answered from what she was told, and she says that she can't know more than that.
- With a document or a new photo beside the Ask bar, "how much did we spend?" is about that.

"What was my best run?" names the longest one, "What was the last thing I wrote in my journal?" the last entry, and "What's the biggest expense this month?" the largest sum.

## As it is in real life (TRACK-REAL-1, 2027-01-01)

`ui/track-real.mjs` is asked first. It turns what people really say into what the log knows, or answers by itself. Where the older readers have a sentence right already, it leaves it to them.

- Spending: "I spent like 30 bucks at Target I think", "I got gas, 38 bucks", "lunch was 14.50 plus a 3 dollar tip", "blew 60 on games last night", "shoes for 89.99 and socks for 12", "lunch 12, gas 40, coffee 6".
- What came back: "I returned the shirt and got 25 back" and "take 5 off dinner" lower that expense. After "I paid 120 for groceries, split with my roommate" she names your share, and "only my share" writes that instead. "Sarah paid me back 40" is asked about first.
- She sees no bank account, moves no money and does not count what comes in, and says so.
- Questions: "what did I buy on Friday", "what did I spend it on", "compare that to November", "how much on gas", "any big purchases last month". After a budget: "raise it to 450", "bump it up by 50", "what's left of it".
- Weight: "I weighed myself this morning, 181.4", "I lost 2 pounds" (she asks), "how far am I from my goal", with the goal from this chat or a note ("my goal weight is 170"). The goal is no page of its own.
- One night is slept once: "slept 8 hours" after "7 hours" puts that night right. A nap is added.
- "I ran 3 miles in 28 minutes" keeps both, tells the pace, and counts as one run. "I did yoga" is asked back how long.
- Blood pressure: "took it again, 122/79". A reading from 160 or from 100 is written down and explained.
- Journal: "add that we celebrated", "read my last journal entry", "change the last entry to say ...", "how many days in a row have I journaled".
- Calories, cigarettes, pages, headaches, a mood out of ten and a period have no page. They go in the journal when you say so, and "how many calories today", "when was my last headache", "how has my mood been" and "when is my next period" are counted from there. So is who owes you: "I lent Mike 50 bucks", "Mike paid me back 20".
- Right after "Weight is open", "185" is a weight.
- The line on the page itself reads the same: "lunch 14.50 plus 3 tip", "3 shirts at 15 each", "11 to 6:30", "30 min nap", "3 miles in 28 min", "145 after lunch".

## What it adds up (COUNT-UP-1, 2027-01-01)

`ui/log-figures.mjs` reads the questions that need more than one total: two things together ("how much did I spend on gas and coffee last month"), all but one ("without rent"), this against that ("did I run more in November or December"), a part ("what percent of my spending was food"), the highest, the lowest, the average, days and nights that fit ("how many nights did I sleep less than 7 hours"), what is still to go ("how much more do I have to lose to get to 175"). It knows stretches of time such as "since Christmas", "from the 10th to the 20th", "the first half of December", "the weekend before last".

- A short question goes on from the last one: "and since Christmas?", "and groceries?"
- Medicine is counted to the hour, and what was written down is named: after "I took ibuprofen", "did I take my pills today" says ibuprofen and no plain yes. A name nobody wrote down is not answered from the log.
- Without anything of that kind in the log there is no answer here, so a question about the world goes its usual way.

## Budgets

A budget is for a week or a month, for one thing or for everything: "Set a grocery budget of $400 a month", "I want to spend less than $100 a week on eating out", "Change my gas budget to 80", "Remove my grocery budget" (`ui/spend-words.mjs`).

- She counts it from what is written down, and from nothing else. She has no look into a bank.
- When an expense belongs to a budget, she says what it leaves: "That leaves $313.80 of your $400 for groceries this month."
- "Groceries" are what a shop sells to eat or drink, by the names in `ui/list-aisles.mjs`. "Eating out" is lunch, pizza, a coffee, a restaurant. Both are "Food".
- One currency each. What was paid in another one is not counted.
- A week begins on Monday and a month on the 1st. Nothing left over is carried on.
- "Set a budget of $400 for groceries" means a month. For a trip or a wedding she asks for a week or a month, because a budget for one event can't be kept yet. "My budget is $800" without a week or a month stays a conversation: it is often about something to buy.
- "Did I spend more than last month?" compares with the same day of last month, and gives the whole month too.

"How much can I spend a day on groceries", "am I on track with my budget", "by how much" and "what budgets do I have" are answered in `ui/log-figures.mjs`: what is left, divided by the days to go with today, and how much an even pace would have used by now. A budget for something that comes once, such as Christmas or a wedding, is not made into one by the month.

## On the screen

**Set a budget** is below the chart of Spending. Each budget shows what is left. Press one to change it and × to take it out.


The day stands beside what was written down that day, with the sum below it when there is more than one. A single reading of weight, blood pressure or blood sugar is shown as a number, without a chart. Press an entry to change it and × to take it out. **Undo** takes the last change back. The chart draws only what was written down: a day without an entry is a gap, not a zero. **Save as a table** writes a CSV file that any spreadsheet opens. A kind with nothing written down yet shows a picture and how to say it to her. Nothing is written into a log by a press on an example: what is in it is what you wrote or said.

## In the chat (BODY-CHAT-1, 2027-01-01)

An answer that is one figure (a night's sleep, a weight, water, miles, a reading) is a card: the thing it belongs to, the figure large, and the rest of her sentence under it. "What did I do yesterday" is one card with a line for each kind, and what was read out of the journal has its day above it. Her words are the same as before, letter for letter, so **Copy** and **Listen** give the same text. No figure is worked out for the card, and none is called good or bad. An answer that does not fit stays a sentence (`ui/track-answer.mjs`). Money has its own card (`ui/money-answer.mjs`).

## Where it is kept

On this device, under `athena.track.v1`, one log for each profile, up to 12,000 entries and 30 budgets. Once it is full, the glasses of water of each day longer ago than a month become one entry with the same sum (NEVER-FULL-1); nothing else is put together or let go. It is not shared with a connected phone yet. **Privacy** shows and deletes it, and a backup includes it. Her model is not given the log. It can read what was said in the chat that is open, like everything there, and such a chat never comes back on the home screen or in other chats. What reads as a password or as an order to Athena is refused. It is closed in a child's profile.

Right after a weight or a night, "and 180 yesterday" writes down another day. "Delete the gas one" takes out one expense by its name (NEXT-SENTENCE-1).

"The groceries were 54 actually" corrects an expense.


## Checking it

- `node --test tests/track-answer.test.mjs` and `NODE_PATH=$(npm root -g) node tests/track-answer-browser.mjs`: how these answers look in the chat.
- `node --test tests/track.test.mjs tests/track-talk.test.mjs tests/track-real.test.mjs`, and `NODE_PATH=$(npm root -g) node tests/track-real-browser.mjs` for the same in the page
- `node --test tests/count-up.test.mjs` and `NODE_PATH=$(npm root -g) node tests/count-up-browser.mjs`: a month of kept things (`tests/kept-month.mjs`) and some 150 questions about it, each against a figure worked out beforehand.
- `NODE_PATH=$(npm root -g) node tests/track-browser.mjs` (chat and screen, on two PC sizes, a narrow window and a phone)
- `NODE_PATH=$(npm root -g) node tests/track-talk-browser.mjs` (the short ways, typed into the page on a PC and a phone)
- `node --test tests/next-sentence.test.mjs` and `tests/follow-on-browser.mjs` have the second sentences of a conversation.
