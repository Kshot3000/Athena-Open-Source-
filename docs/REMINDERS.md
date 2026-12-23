# Reminders

Say "remind me at 5pm to call Sam", "set a timer for 10 minutes" or "wake me at 7". Athena repeats the exact time she understood. "What are my reminders?" lists them, and "cancel the reminder about Sam" removes one. They are kept on this device only.

Times and days can be said the everyday way: "at half past 3", "in an hour and a half", "on 28 December at 5pm", "the day after tomorrow", "tomorrow 3pm". A day she can't pin down ("next week at 5") is asked about, never taken as today. "Cancel my timer", "turn off my alarm" and "delete my 5pm reminder" work too; if several match, she says so and cancels none. The rules are in `ui/reminder-times.mjs`.

Asked beside something else ("what's the weather today and remind me to take an umbrella at 5pm"), the reminder is set first and the rest is answered after it. The same goes for "remember that my…". If she could not read a time, nothing is sent on, and the whole message waits in the Ask bar for you to add one. The wording is read by `ui/two-asks.mjs`, never by the model. A sentence that could be one single reminder stays one.

**The thing first, the time after (REMIND-ABOUT-1, 2026-12-23).** "Dinner is at 6, remind me at 5" sets a reminder for 5 that says "dinner is at 6". So do "pizza is in the oven, remind me in 15 minutes", "I have a dentist appointment at 2pm, remind me at 1" (it says "dentist appointment at 2pm") and "the game starts at 7:30 so remind me at 7". Before, a reminder had to begin with "remind me", so these went to her model, which has no reminders and answered with advice about dinner.

- When the thing has a clock time and the reminder a bare hour, she takes the hour before the thing: "my flight is at 7am tomorrow, remind me at 5" is 5 in the morning, tomorrow. If that hour has gone by ("lunch is at 12, remind me at 11", said at half past eleven) she says so and sets nothing. An hour after the thing, or one said with am or pm, is taken as it is said.
- With words of its own after the time, a short fact with a time in it goes along in brackets: "dinner is at 6, remind me at 5 to set the table" is "set the table (dinner is at 6)".
- It stays a message for her when the words before are a question, another errand of the app (a timer, a note, a list), or a sentence that only runs on into "remind me": "she always forgets to remind me at 5", "songs remind me of you", "my kids remind me in the morning". Without a comma or a joining word between the halves, the first must have a clock time or a word like "is" or "starts" in it.
- The rules are in `ui/remind-about.mjs`; it hands the same command to the same place as any reminder. Proofs: `tests/remind-about.test.mjs`, `tests/remind-about-browser.mjs` (the real page with its clock set). Not seen on a real PC (PC_TEST 4.168).

A line under the Ask bar that says why something could not be done ("That time has already passed. Give me a later one.") leaves when the next message goes out (REFUSED-LINE-1). It used to stay there under the answers that followed.

**Asked the everyday way (REMIND-WORDS-1, 2026-12-23).** A reminder does not have to begin with "remind me". These set one too, and each used to go to her model, which has no reminders and could only promise:

- By its name: "reminder: dentist friday 2pm", "reminder for 5pm pick up kids", "set a reminder for 5pm: pick up kids", "I need a reminder at 3 to call the bank", "remind me: call the bank at 3". With a colon and no time ("reminder: buy milk") she asks when.
- Other words for it: "notify me at 4 to leave", "ping me at 4 about the call", "nudge me in an hour to drink water", "give me a heads up at 4 about the call", and the time first: "in 20 minutes tell me to check the oven", "at 5 remind me to call mom". "Tell me" and "let me know" also begin questions, so they count only with the time first or with "to" ("tell me at 4 to leave", "tell me to go to bed at 10"); "tell me about the meeting at 5" stays a question for her.
- Only a time: "buzz me in 15 minutes" and "let me know in 20 minutes" are a timer, "ping me at 4" and "tell me when it's 4" an alarm, "tell me when 20 minutes are up" a timer. "Alarm 7am" and "get me up at 6" are the alarm for the morning.
- The thing first and "don't let me forget" after it: "I have to call the bank at 3, don't let me forget". Without a time in it she asks when. A bare "remind me" at the end with no time ("sorry, remind me") is talk and stays with her.
- "Remind me who wrote that", "remind me how to do it", "remind me when the meeting is" ask her to say something again. They used to be refused with "I could not read a time in that"; now they are hers to answer.
- "Remind me when I get home to feed the cat": she has a clock and nothing else to go by, and says so ("I cannot tell when that happens: I only go by the clock") with the words left in the Ask bar for a time to be added.
- A fact keeps its time in what she says then: "remind me that the meeting is at 3" says "the meeting is at 3", not "the meeting is".

**Moments of the day (EVERYDAY-TIMES-1, 2026-12-23).** Where a clock could stand, a moment can: before breakfast 7:00, at breakfast 8:00, after breakfast 9:00, before lunch 11:30, at lunch 12:00, after lunch 1:00 pm, before dinner 5:00, at dinner 6:00, after dinner 7:30, before work or school 7:30, after school 3:30, after work 5:30, at the end of the day 5:00, before bed 9:00, at bedtime 10:00. She says the hour back, so a wrong guess shows at once and "move it to 8" corrects it. "This weekend" is Saturday at 9, or Sunday once Saturday's hour has gone by; "next weekend" is still asked about.

- Roughly said is read as said: "at about 5", "at 5ish", "at 5 or so", "in about 20 minutes", "in an hour or so", "sometime tomorrow". "By 5" at the start is no later than five, so at five; after the thing ("remind me to be home by 5") it says when the thing is due, and she asks when to remind.
- The moment belongs to the thing when a time is already said ("remind me at 5 to take the chicken out before dinner") and after "until", "for" and "by" ("stay off my phone until after work").
- These live in `ui/reminder-times.mjs`, the one place every tool reads a time from, so moving works with them ("move it to after dinner", "push it to 6ish"), and so do reminders that come back ("remind me every day after lunch to stretch", which used to be set for 9 in the morning with "after lunch" in its words) and two asks in one sentence ("what's the weather and remind me after work to buy milk").
- Proofs: `tests/remind-words.test.mjs` (210 sentences, 55 of them talk that must stay with her), `tests/remind-words-browser.mjs` (the real page with its clock set). Not seen on a real PC (PC_TEST 4.170).

## Another time

- "Move my dentist reminder to Friday at 3", "push it back an hour", "change my alarm to 6:30", "add 5 minutes to my timer", "start the timer again", "move all my reminders to tomorrow".
- Right after she speaks of one, "make it 6 instead", "tomorrow instead", "an hour later" and "cancel that" mean that one. "Undo" puts a moved one back. Later in the chat those words are ordinary conversation.
- Her model cannot set, move or cancel anything. When an answer of its says a reminder, list, calendar entry or email is done and nothing did it, that answer is not shown. She says that nothing has changed and which reminder is really set (`ui/true-done.mjs`). This holds in all six languages she writes (`ui/true-done-words.mjs`): asked in Spanish, French, German, Italian or Portuguese, her model has to answer, because the commands themselves are read in English only, so there the guard matters most. She answers in that language and gives the English words that work.
- A new clock time keeps the day, and a new day keeps the clock time. "Move the dentist reminder to 2" is 2 in the afternoon, not at night. She always says the new time back.
- If several fit, she asks which one, and "the dentist one", "the 5pm one" or "both" answers her. "My reminder" never means a timer or an alarm. Without a time she asks for one, and nothing changes until she has it.
- A [routine](ROUTINES.md) that reminds you keeps its days: "move my pills reminder to 9".

**Snooze:** under a reminder that just rang is *Snooze 10 minutes*. "Snooze", "snooze for an hour", "remind me later" (an hour) and "not now" (10 minutes) work for three hours after it, also when Athena was restarted. Two that rang together are snoozed together by words, and one by one with the button. A timer can't be paused.

The rules are in `ui/reminder-moves.mjs`. Her model has no part in it.

## When one comes due

- **You are looking at Athena:** she says it in the chat.
- **She is in the background or closed:** Windows or Android shows a notification. On Windows it stays until you press Snooze or Dismiss.
- **The device was off:** she tells you in the chat when you next open her, and says it came due earlier.

Notifications are on until you turn off **Notify me** under Memory. The words of the reminder can be visible on a lock screen. When she sets one, she only promises a notification if this device allows them.

## How it works

`src-tauri/src/reminder_notice.rs` hands every open reminder to the system: Windows' scheduled notifications, Android's alarms. Nothing of Athena's runs while she is closed, and nothing goes online. Each change replaces the whole schedule, so a cancelled reminder never appears. Just before the time, a notice is taken back if Athena is in front. Text that looks like a password, key or card number never leaves the app.

If the system refuses, timers inside the app do the work while it runs, and her words say so.

## Limits

- Something to do without a time belongs on your [to-do list](LISTS.md).
- These are for one time. A reminder that repeats is a [routine](ROUTINES.md). Twelve open reminders.
- Windows drops a notification if the PC is off at that moment. The chat still has it.
- After a phone restarts, Android's alarms are set again when Athena is next opened.
- Only the profile in use has notifications. Another person's reminders wait in their own chat.
- Not yet seen on a real Windows PC or phone.
