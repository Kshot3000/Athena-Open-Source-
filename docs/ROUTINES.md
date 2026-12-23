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

She repeats the days, the time and what she will do. "What are my routines?" lists them, "run my morning routine" does one now, "cancel the routine about the news" ends one. "Remind me to take my antibiotic twice a day for 10 days" and "every day at 8 until sunday" end by themselves after the last day. Right after she took one on, "only till sunday" gives it a last day and "cancel that" drops it. They are also under **Memory**, and each is an orb in the Constellation.

## When the time comes

- **A look-up** needs Athena running: open, minimized or [by the clock](STAY_READY.md). She goes through the parts one after the other in a chat called "Your routines", and speaks if her voice is on. Views she opens for one part are put away before the next.
- **She waits for you.** Nothing starts while you type, talk to her, take meeting notes or have a screen open. A view that only shows something, such as the globe, is put away once nobody has touched it for ten minutes. If you ask something in between, or press Stop, the rest is left.
- **She was closed or you were busy:** she does it later the same day and says when it was due. A look-up missed on an earlier day is passed over.
- **A reminder that repeats** is told like any other [reminder](REMINDERS.md), also as a notification when Athena is closed. For a look-up the notification says to open her. The next seven times of each routine are handed to the system, up to 32 notices in all with one-time reminders and calendar events.

## What a routine can't do

A routine holds questions, not actions. Each one is sent the way the owner's own words are, so Aegis, the permissions and every approval card apply each time. Sending, buying, deleting, and changing notes or reminders are refused when the routine is made. The model can neither make nor change a routine.

## How it works

`ui/routines.mjs` reads the words and the times by fixed rules, with no model and no network. `ui/routine-runner.mjs` runs them. The store is `athena.routines.v1` on this device, one per profile, checked again on every load, and shown on the Privacy page.

## Limits

- Days of the week only. Every hour, every second week or every month is refused with an explanation.
- Twelve routines, five parts each, four times a day.
- With no clock named, morning is 8 am, afternoon 2 pm, evening 7 pm, night 9 pm, and a day alone 9 am.
- Not yet seen on a real Windows PC or phone.

## Checking it

- `node --test tests/routines.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/routines-browser.mjs`
