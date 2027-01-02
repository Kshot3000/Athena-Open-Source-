# Routines

Say once what Athena should do and when, and she does it by herself.

- "Every weekday at 7:30 tell me the weather, my calendar and the news", or "at half past seven"
- "Catch me up every morning" (the weather, your calendar and the news)
- "Every Friday at 4 run morning check" (a task you taught her)
- "Every night at 9 show me what's in the sky tonight"
- "Every morning at 8 read my to-do list" (or your [shopping list](LISTS.md))
- "Remind me every day at 8am and 8pm to take my pills", "Wake me up every weekday at 6:30"
- "Remind me every day after lunch to stretch", "every weekday before work remind me to pack lunch": a moment of the day beside the days is its hour (after lunch 1:00 pm, before work 7:30; the list is in `docs/REMINDERS.md`), and she says that hour back. With a clock said, the moment stays in the words: "every day at 5 to take the chicken out before dinner"
- "Move my pills reminder to 9" gives one that reminds you another time of day

## The way things come back (REPEAT-1, 2026-12-23)

Of 51 everyday sentences about something that repeats, about 40 were refused or set wrongly: "every day except sunday" rang on Sundays, and "on the 1st of every month" got "Not by the hour, week or month yet". Now she takes:

- **By date:** "on the 1st of every month", "on the 1st and 15th", "every 31st" and "the last day of the month" (always the last one, also in February), "on the first monday of every month", "the last friday", "every 3 months", "every year on march 3"
- **Every so many days or weeks:** "every other thursday", "every 2 weeks on friday", "every 3 days", "every other week on mondays and thursdays"
- **Many times a day:** "every 2 hours", "every hour from 9 to 5", "every 30 minutes during work hours on weekdays", "every 20 minutes for the next 2 hours". Without hours it is 9 am to 9 pm, and she says that "from 8 to 6" changes it. Medicine and a baby, every 3 hours or more, are counted from now, day and night. "Check the oven every 10 minutes" is for the next two hours only.
- **Days:** "every day except sunday", "monday to friday", "mondays and wednesdays", "every mon, wed and fri", "every single day"
- **From and until:** "starting january 11", "every other day until january 10", "for 2 weeks"
- "Add water the plants every monday at 6" is a chore to be reminded of. "Add gym every monday at 6" stays an entry in the calendar.

**A day is missing.** "Remind me every month to pay the rent": "On which day of the month should I remind you to pay the rent?" *The 1st*, *The 15th* and *The last day* are there to press, or the answer is typed or spoken: "the 5th at 10". "Once a week", "twice a week" and "every year" ask in the same way. "Never mind" ends it. "Remind me every friday" lacks the thing instead: "What should I remind you of every Friday at 9:00 am?" Asked beside something else ("... every month to pay the rent and add milk to my shopping list"), the rest is done first and her question comes last.

**Right afterwards** a few words change it: "make it the 5th", "at 6pm", "from 8 to 6", "not on weekends", "make it every other week", "starting monday", "only till june". "Undo" puts it back as it was. "On the 15th of the month" may mean this one time, so *Just once* is there to press. "Make that every month" turns a single reminder into one that repeats from its own day, and "undo" makes it a single one again.

**When one rings**, "not on sundays", "from now on at 6" and "stop that" are about all of its times. "Never mind", "make it 6" and *Snooze* are about this one only.

**Cancelled ones come back** with *Put it back* or "undo", however they were cancelled.

In the **Reminders** window, Repeat has *Every 2 weeks*, *Every month* and *Every year* as well, and a line such as "pay the rent on the 1st of every month" fills in the fields. What no choice says, such as "drink water every 2 hours", shows *As I wrote it* with her reading of it below.

In Spanish, French, German, Italian and Portuguese the window shows these times in that language ("Jeden Monat: 1. Freitag, 18:00", `ui/routine-words.mjs`). Her answers in the chat still name them in English.

**Offered, not only ordered (REMIND-OFFER-1).** "I need to water the plants every Sunday", "I have to call the bank tomorrow at 3" and "my rent is due on the 1st of every month" are no orders, so her model answers them. Under that answer stands *Remind me*, and "yes, remind me" does the same. Nothing is set before that. There is no such button without a day or a time, for a question, for what the body does or what fills every day (work, sleep), or for a hard day such as a funeral. The rules are in `ui/remind-offer.mjs`.

The rules for what repeats are in `ui/routine-rules.mjs`. Proofs: `tests/routine-rules.test.mjs`, `tests/remind-offer.test.mjs`, `tests/repeats-browser.mjs`. Not seen on a real PC (PC_TEST 4.200 and 4.202).

### Days left out, and an end (TIMES-REAL-1, 2027-01-01)

"Every weekday except fridays", "at 8pm except on sundays" and "every morning except on weekends" leave those days out. "For the next 5 days", "every day this week" and "every morning next week" end by themselves. "Every month on the second tuesday" and "a monthly reminder for the 5th" are read as well. "Every other monday" starts on the coming Monday.

## Asking, listing, ending

She repeats the days, the time and what she will do. "What are my routines?" lists them, "run my morning routine" does one now, "cancel the routine about the news" ends one. "Remind me to take my antibiotic twice a day for 10 days" and "every day at 8 until sunday" end by themselves after the last day. Right after she took one on, "only till sunday" gives it a last day and "cancel that" drops it. They are also under **Memory**, and each is an orb in the Constellation.

"Skip my pill reminder tomorrow" and "pause my water reminder until Monday" leave days out: [a day off, a pause](REMINDERS.md#other-words-a-day-off-a-pause-remind-mend-1-2026-12-27).

## Talking about your briefing (BRIEFING-TALK-1, 2026-12-30)

"Set up a morning briefing", "schedule a daily briefing for 7am" and "I'd like a briefing every weekday at 6:30 with the weather and my calendar" start one. Without a time it comes at 8 in the morning, and she says so. From then on it is changed by saying it:

- **Time and days:** "move my briefing to 7:30", "make it half an hour earlier", "push my briefing back an hour", "only brief me on weekdays", "no briefing on Fridays"
- **What is in it:** "add sports to my morning briefing", "leave out the news", "replace the news with sports in my briefing", "put the news first in my briefing", "make my briefing just the weather". What she has no name for, such as the traffic, is asked for as if you had typed it.
- **A day off, a pause:** "skip my briefing tomorrow", "pause my briefing for a week", "turn my briefing back on"
- **Asking:** "what's in my morning briefing", "when is my briefing", "why didn't you give me my briefing"
- **Now, or never again:** "give me my morning briefing" runs yours, "stop my morning briefing" ends it, and *Put it back* or "undo" returns it.

Right after she spoke of it, "it" is enough. With two of them, "my evening briefing" names one, or she asks which. Two orders in one breath, "move my briefing to 8 and add the scores to it", are done one after the other. If you have none, she says that instead of promising. "Routine" works as well, but only about parts she knows: "add stretching to my morning routine" is about your life, and goes to her model.

These sentences are read in English only, by `ui/briefing-talk.mjs`. A part she adds follows the same rules as a new routine.

## In plain words, one sentence after the other (ROUTINE-REAL-1, 2027-01-02)

"Set up a morning routine" is enough to begin. She asks what to tell and at what time, and nothing is kept before both are known. An order for another tool in between, such as "add milk to my shopping list", goes to that tool.

- **The one just spoken of:** "half an hour later", "also at 8 pm", "on weekends at 9" (it becomes two, and "undo" makes them one again), "make it 8 but only on weekdays", "what times is that", "what does it do", "run it now"
- **One of several:** "stop the one on Sunday", "cancel the trash one", "what runs on Fridays", "pause them until Monday", "turn them all back on"
- **Did it come?** Each routine notes when it last came. "Did it run today" and "why didn't you brief me this morning" are answered from that note, and without one she says that she finds no sign of it.
- **With Athena closed:** "will it run if the app is closed" is answered for that one, because a reminder rings and a look-up has to wait for her.
- **What she can't do by herself:** for "every night at 9 back up my photos", "when I get home remind me …" or "let me know when the package arrives" she says so, and offers a reminder by the clock where that helps. Nothing is kept until you say yes.

Once another tool has answered, "turn it off" and "make it 5 pm" are for that tool. `ui/routine-real.mjs` reads these sentences, in English only, and `ui/routine-does.mjs` does them. Her model is not asked.

## When the time comes

- **A look-up** needs Athena running: open, minimized or [by the clock](STAY_READY.md). She goes through the parts one after the other in a chat called "Your routines", and speaks if her voice is on. Views she opens for one part are put away before the next.
- **She waits for you.** Nothing starts while you type, talk to her, take meeting notes or have a screen open. A view that only shows something, such as the globe, is put away once nobody has touched it for ten minutes. If you ask something in between, or press Stop, the rest is left.
- **She was closed or you were busy:** she does it later the same day and says when it was due. A look-up missed on an earlier day is passed over.
- **A reminder that repeats** is told like any other [reminder](REMINDERS.md), also as a notification when Athena is closed. For a look-up the notification says to open her. The next seven times of each routine (up to 14 for one that comes every hour) are handed to the system, up to 32 notices in all with one-time reminders and calendar events.

## What a routine can't do

A routine holds questions, not actions. Each one is sent the way the owner's own words are, so Aegis, the permissions and every approval card apply each time. Sending, buying, deleting, and changing notes or reminders are refused when the routine is made. The model can neither make nor change a routine.

## How it works

`ui/routines.mjs` reads the words and the times by fixed rules, with no model and no network. `ui/routine-runner.mjs` runs them. The store is `athena.routines.v1` on this device, one per profile, checked again on every load, and shown on the Privacy page.

## Limits

- Every 5 minutes is the most often, and 48 times a day the most.
- Forty routines, five parts each. Up to four times a day at hours of their own, such as "8am, noon and 9pm".
- One that comes every hour, with Athena closed, rings 14 times at most until she is opened again.
- With no clock named, morning is 8 am, afternoon 2 pm, evening 7 pm, night 9 pm, and a day alone 9 am.
- Not yet seen on a real Windows PC or phone.

## Checking it

- `node --test tests/routines.test.mjs tests/routine-rules.test.mjs`
- `node --test tests/briefing-talk.test.mjs tests/routine-real.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/routines-browser.mjs`, `tests/repeats-browser.mjs`, `tests/briefing-talk-browser.mjs` and `tests/routine-real-browser.mjs`
