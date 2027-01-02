# Whole days (DAY-TALK-1)
A day is not one tool. A parent looks at the calendar, leaves for the dentist, packs for the beach and writes down a code. A handyman has a customer at 2, measures a floor, adds waste and tax and writes the estimate. 35 such days were talked through with every tool in turn, and the 40 places where a sentence was lost were mended.

- `ui/day-talk.mjs` (`dayTalk(content, on, now)`) is read after `moment-talk.mjs`. `on` is what stands in front of the owner: the last answers, the lists, the calendar, the bills. It gives back another wording of the same order (`{as}`), several orders (`{parts}`), an answer (`{say}`) or nothing.
- **When to leave** is worked out from the time of the entry and how long the owner says the way is. She does not guess the way.
- **A floor** goes on from its figure: square yards, price, waste, tax, estimate. Each step takes the figure that stands in her last answer, never one she would have to remember.
- **Work miles** told in passing are offered to the journal, and only what is in it is added up.
- **"Bill him 450"** asks for the name. She does not take one from the calendar.
- **An open list** takes things and small chores. An order to another tool, a note, money spent or "the plumber comes on Tuesday" goes where it belongs (`NOT_AN_ITEM` in `ui/list-real.mjs`).
- **The chat keeps the owner's own words.** What the tools read instead is not shown (`keepsSaid` in `app.js`).

## Small orders that lean on a line before (ERRAND-TALK-1, BUDGET-TALK-1, NO-COMMAS-1)
18 more talks, such as a birthday party, a trip, an oil change and a month's budget, lost about 25 sentences.

- **A month's money, line by line** (`ui/budget-talk.mjs`): "I make 3200 a month", "rent is 1100", "what's left", "put 400 a month in savings, how long till 5000". The owner's own lines of the chat are read again each time, so no count is lost. It starts only after "help me with my budget" or a word about the pay, and "$45 for gas" later is money spent today and goes to Keep track. A name that is no known payment counts only with a dollar sign.
- **What leans on a line before** (`ui/errand-talk.mjs`): "how far is it" and "what's the weather there" on a trip, "remind me in 3 months" after an oil change, "write him a letter" after "my landlord won't fix the heater", "make an invitation" after the party was told, "make flash cards with those" after translated phrases.
- **Told in passing is offered.** Where the car is parked and when the oil was changed are kept after a yes. "When did I last change the oil" is never guessed.
- **Nobody says a comma** (`ui/no-commas.mjs`, `apart` in `ui/list-aisles.mjs`): "jake emma tyler and ava" are four guests, "paper towels dish soap" two things. Only known words stand apart, so "banana bread" and "Mary Ann" stay one.

## What an answer leads to (CARRY-ON-1)
12 more talks lost about 20 sentences, and two orders were carried out wrongly: "remind me to run Monday Wednesday and Friday" was kept for Friday only, and of "call mom Monday and dad Tuesday" only dad was shown. `ui/carry-on.mjs`:

- **Days.** Two days or more in one reminder are all kept, every week. Two people on two days are two reminders, in one answer. An alarm just set can ring "only on weekdays".
- **Gas for the way** just asked about: miles a gallon and the price are asked for, then there and back, then split by three. A way from the map is a range, so the cost is one too.
- **One more fraction** to practice, an easier one, and the answer looked at with the next step and not with the solution.
- "Remind me then" after when the next dose is allowed, "and the toast for 3" beside the eggs timer, "for 30 minutes" under the rain sounds, "what pace is that" after a run, "will it fit".

Checks: `tests/carry-on.test.mjs`, `tests/carry-on-browser.mjs`, `tests/errand-talk.test.mjs`, `tests/errand-talk-browser.mjs`, `tests/day-talk.test.mjs`, `tests/day-talk-browser.mjs` (PC and phone), and every sentence in the test folder read in 19 situations for false catches.

## Small words that lean on the answer before (LITTLE-ON-1)
26 more talks. Two answers were wrong, 12 sentences were lost. `ui/little-on.mjs`, read last:

- **The way to an appointment.** "Dentist Tuesday at 2", "remind me to leave at 1:30" was set for today. It is set for Tuesday now.
- **A day told in passing.** "We're moving on the 1st", "remind me a week before": the day is worked out and said. A day that is past is said too.
- **Somebody's pills.** "My mom takes 3 in the morning and 2 at night", "set that up for her" makes two routines, and only when asked.
- **Figures.** "In words", "and weeks", "what about Easter", the difference between the two cities just asked about, "if it's 3 here, what is it there". "Add 10 percent" to a plain sum no longer turns it into dollars.
- **Cards and lists.** "Just 5 questions" is no answer to a card. "Add it" and "what was on there again" mean the list just spoken of.
- **"How old is yours?"** was her own question about a dog's years, and "he's 7" was lost. A cat beside it and a big dog are understood too.
- **A bill split, and only a salad.** Her own part with the tip, and what the others share.
- **Paint for a room.** Walls of 9 feet, one coat, what it costs, onto the shopping list.
- **A holiday just looked up** goes on the calendar with "put it on my calendar", and "bbq at 4" goes on the same day. "It's our 10th anniversary" over a card for a wife makes it that card.
- **"Saturday at 10", on a Saturday at eleven,** is next Saturday morning. It was ten at night.
- **The day just asked about.** "What's my schedule tomorrow", "add gym at 7" went on today. It goes on tomorrow now, and "and lunch with Amy at 12" too.
- **A part of a debt.** "I owe Mike 30 dollars", "I paid him back 10": 20 are left. It said 30 before, or nothing at all when he was named (`ui/told-deals.mjs`).
- **"Add the rest to my list"** put the words "the rest" on it. Now it takes the list in the chat, without what the owner has.
- **"In an hour", "make it two"** is two hours, and not two o'clock. "My trash goes out Tuesday night", "remind me" rings every Tuesday at 7 pm, and she says so.

Checks: `tests/little-on.test.mjs`, `tests/little-on-browser.mjs`.

## Short sentences over an open page (PAGE-ON-1)
17 talks over open pages lost about 20 sentences. `ui/page-on.mjs`, read last:

- **Water.** The page says: Say "I drank a glass of water". "I drank 2 glasses" was lost all the same, and so were "one more" and "how many is that today".
- **The wheel.** "Pizza tacos sushi" makes the wheel, "again" spins it, "take off pizza" takes it off when it is on it. Without commas only dishes, outings and names count, so that "air quality today" is no wheel.
- **Score, family, molecules.** "Score 10 for me" asks who is playing. "What's on my family tree" opens it, and "add my mom Ana" goes on it. "What is the angle" is answered with the measured one.
- **A timer.** "Make that 2 minutes less", "tell me when there's 1 minute left", "how long now".
- **A rent going up** 8 percent from 1450: how much that is, per year, and whether it is more than 30% of what comes in.
- "Where is it saved" over a password: nowhere. "Summarize my last meeting" and "watch this page" say what is missing.

Checks: `tests/page-on.test.mjs`, `tests/page-on-browser.mjs`.
