# Reminders

Say "remind me at 5pm to call Sam", "set a timer for 10 minutes" or "wake me at 7". Athena repeats the exact time she understood. "What are my reminders?" lists them, and "cancel the reminder about Sam" removes one. They are kept on this device only.

Said without the word timer: "I need to focus for 25 minutes", "let me take a 20 minute nap", "I'm putting a pizza in for 18 minutes" (PLAIN-WISH-1, `ui/plain-wish.mjs`).

Several timers in one sentence may have their names before their lengths: "set three timers: eggs 7 minutes, rice 18 minutes, chicken 40 minutes", "pasta for 9 minutes and sauce for 20" (TIMERS-NAMED-1, `ui/timer-words.mjs`). While a timer for the eggs runs, "add 2 minutes to the eggs" is that timer and not the shopping list.

Times and days can be said the everyday way: "at half past 3", "in an hour and a half", "on 28 December at 5pm", "the day after tomorrow", "tomorrow 3pm". A day she can't pin down ("next week at 5") is asked about, never taken as today. "Cancel my timer", "turn off my alarm" and "delete my 5pm reminder" work too; if several match, she asks which one. The rules are in `ui/reminder-times.mjs`.

**She asks for what is missing (REMIND-ASK-1, 2026-12-23).** A reminder without a time used to be refused with a line under the Ask bar. Now she asks in the chat, and the next message is the answer:

- "Remind me later to call the bank", "remind me to call my mom", "remind me in a bit to check the oven": "When should I remind you to call the bank?" Under it are three times to press that fit the ask and the hour: *In 1 hour*, *Tonight at 8*, *Tomorrow at 9*, or *In 10 minutes* and so on after "in a bit" or "soon". Typed or spoken, "3", "at half past 3", "in an hour", "tomorrow morning", "after lunch" and "every day at 8" answer her too. "Never mind" ends it. Anything else is answered as always, and nothing is set.
- "Set a reminder", "remind me at 5": "What should I remind you of at 5?"
- The thing has its own time: "make sure I leave by 4", "make sure I don't miss the call at 3", "remind me to be home by 5". She asks when, with *15 minutes before*, *30 minutes before* and *1 hour before*. "Make sure I call the bank tomorrow" is set at once. "Make sure" with no time in it stays with her model, because it may be a wish for an answer.
- "Remind me next week to call Sam": "Which day next week should I remind you to call Sam?" "Tuesday" and "Friday at 2" are the ones of next week.
- "How long should it run?" (a timer) and "For what time?" (an alarm) have times to press as well.
- **One is cancelled:** *Put it back* is under her answer, and "undo", "put it back" and "keep it" do the same. After "cancel all my reminders" they all come back, those that repeat too. One whose time has passed meanwhile stays away, and she says so.
- **Several fit** "cancel that reminder": she names them, with a button for each.
- **Is one set?** "Did I set a reminder for the bank?", "when are you reminding me about the plants?", "do I have a reminder about the dentist?" are answered from what she holds, those that repeat too. When there is none she says so, and a time said or pressed next sets it.

The questions are in `ui/remind-ask.mjs`, the buttons in `ui/reminder-steps.mjs`. A text that Aegis stops or that looks like a password is refused before she asks anything. Proofs: `tests/remind-ask.test.mjs`, `tests/remind-ask-browser.mjs` (the window of a PC, a model that is not started, German, a phone). Not seen on a real PC (PC_TEST 4.187).

Asked beside something else ("what's the weather today and remind me to take an umbrella at 5pm"), the reminder is set first and the rest is answered after it. The same goes for "remember that my…". If the reminder has no time, the rest is answered first, and then she asks when. The wording is read by `ui/two-asks.mjs`, never by the model. A sentence that could be one single reminder stays one.

**Before something else (REMIND-BEFORE-1, 2026-12-27).** "Remind me an hour before my flight tomorrow at 7am" rings at 6. Before, it rang at 7, because the hour was read as the time of the reminder. "The night before the exam on Friday" rang on Friday morning, and "my meeting is at 4, remind me 15 minutes before" went to her model, which has no reminders.

- The hour is the one that was said, else the one on the [calendar](CALENDAR.md). With a meeting at 10 on the calendar, "before the meeting tomorrow at 3" is about the one at 3. A reminder for something on the calendar moves along with it.
- When neither is there she asks "What time is your meeting tomorrow?", and "at 3" sets it.
- What is to be done can stand on either side: "remind me to pack 2 hours before my flight on Friday at 9am", "an hour before the dentist to brush my teeth".
- Days and weeks before ring at 9, "the night before" at 7 in the evening. Without an amount ("before my 4pm appointment") it is an hour, or less when that has gone by.
- "Every Monday an hour before my 6pm class" is Monday at 5. "A day before and an hour before my flight" sets two. "Add the dentist tomorrow at 3 and remind me an hour before" fills the calendar and sets the reminder; before, the calendar stayed empty.
- She can't work out "before I leave" or "before it rains", and says so. A routine for a thing without an hour ("every Monday an hour before my class") is still set for 9, which she says. English only.
- The rules are in `ui/before-thing.mjs`. Proofs: `tests/before-thing.test.mjs`, `tests/before-thing-browser.mjs` (the window of a PC and a phone). Not seen on a real PC or phone (PC_TEST 4.305).

**Several times at once (SEVERAL-TIMES-1, 2026-12-27).** "Remind me at 9 and at 5 to take my pills" sets both and says each back. Before, she asked "When should I remind you of that?", and "set alarms for 6, 6:15 and 6:30" went to her model, which has no alarms.

- Days, clocks, moments and spans: "Monday and Thursday at 6", "tomorrow morning and night", "after lunch and before bed", "in 10 and 20 minutes", "at 9 and 5 tomorrow". Up to five.
- Two things at two times: "remind me to call Mom at 3 and Dad at 4" is one call at 3 and one at 4. It used to be a single reminder at 4.
- "At 9 and at 5" is the morning and the afternoon, "at 2 and 4 pm" both the afternoon. "At 11 and 1" said in the evening is the night ahead.
- Each is a reminder of its own, so "cancel that" right after takes back the last one only. "Every day at 9 and 5" is a [routine](ROUTINES.md). English only.
- The rules are in `ui/times-apart.mjs`. Proofs: `tests/times-apart.test.mjs`, `tests/times-apart-browser.mjs` (the window of a PC and a phone). Not seen on a real PC or phone (PC_TEST 4.301).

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
- "Remind me when I get home to feed the cat": she has a clock and nothing else to go by, and says so ("I can't tell when that happens: I only go by the clock"), and asks when to remind you.
- A fact keeps its time in what she says then: "remind me that the meeting is at 3" says "the meeting is at 3", not "the meeting is".

**Moments of the day (EVERYDAY-TIMES-1, 2026-12-23).** Where a clock could stand, a moment can: before breakfast 7:00, at breakfast 8:00, after breakfast 9:00, before lunch 11:30, at lunch 12:00, after lunch 1:00 pm, before dinner 5:00, at dinner 6:00, after dinner 7:30, before work or school 7:30, after school 3:30, after work 5:30, at the end of the day 5:00, before bed 9:00, at bedtime 10:00. She says the hour back, so a wrong guess shows at once and "move it to 8" corrects it. "This weekend" is Saturday at 9, or Sunday once Saturday's hour has gone by; "next weekend" is still asked about.

- Roughly said is read as said: "at about 5", "at 5ish", "at 5 or so", "in about 20 minutes", "in an hour or so", "sometime tomorrow". "By 5" at the start is no later than five, so at five; after the thing ("remind me to be home by 5") it says when the thing is due, and she asks when to remind.
- The moment belongs to the thing when a time is already said ("remind me at 5 to take the chicken out before dinner") and after "until", "for" and "by" ("stay off my phone until after work").
- These live in `ui/reminder-times.mjs`, the one place every tool reads a time from, so moving works with them ("move it to after dinner", "push it to 6ish"), and so do reminders that come back ("remind me every day after lunch to stretch", which used to be set for 9 in the morning with "after lunch" in its words) and two asks in one sentence ("what's the weather and remind me after work to buy milk").
- Proofs: `tests/remind-words.test.mjs` (210 sentences, 55 of them talk that must stay with her), `tests/remind-words-browser.mjs` (the real page with its clock set). Not seen on a real PC (PC_TEST 4.171).

## In Spanish, French, German, Italian and Portuguese

**REMIND-TONGUES-1, 2026-12-23.** One-time reminders, timers and alarms can be asked for in these languages too. Before, "recuérdame mañana a las 9 llamar al banco" went to her model, which can set nothing.

- "Recuérdame mañana a las 9 llamar al banco", "rappelle-moi dans 1h30 de sortir le gâteau", "erinnere mich um halb sechs an den Termin", "ricordami alle 7 meno un quarto di uscire", "me lembre quinze para as cinco de sair". The time may stand first, last or in the middle, and accents may be missing.
- Timers and alarms: "pon un temporizador de 10 minutos para la pasta", "stell den Wecker auf halb sieben", "réveille-moi à 7 h demain".
- What is set, how long is left, and cancelling: "¿qué recordatorios tengo?", "wie lange läuft der Timer noch?", "annule tous mes rappels", and "cancélalo" right after one was set.
- She asks for a missing time or thing in that language, and "a las 5", "in einer Stunde" or "olvídalo" answers her. "Next week at 5" is asked about, never taken as today.
- Her answer is in the language of the menus, with the day and the time, and a notice names a timer in it. The sentence itself may be in any of the five, whatever the menus are in.
- Reminders that repeat ("todos los lunes a las 9", "jeden Tag um 20 Uhr") are read too, and so is another time right after one was set ("lieber um 18 Uhr"), see [LANGUAGES.md](LANGUAGES.md). Not yet: snoozing by words, and two asks in one sentence. Those stay with her model, which is held to saying that nothing was set. The words were chosen by an AI and not checked by native speakers.
- `ui/reminder-tongues.mjs` turns only the time into English, for the one place that reads times (`ui/reminder-times.mjs`); the thing stays as the owner wrote it. Proofs: `tests/reminder-tongues.test.mjs`, `tests/reminder-tongues-browser.mjs`. Not seen on a real PC (PC_TEST 4.202).

She holds up to 60 reminders at a time. With more open than that she says so and asks you to cancel one.

## What is due, and what is done

**REMIND-DONE-1, 2026-12-24.** "What's due tomorrow", "mark pay the rent as done" and "I called mom" went to her model, which holds no reminders: it could only say that it was done, and the reminder rang all the same.

- **Due on a day:** "what's due today", "anything due tomorrow", "what do I have to do on Friday", "what's my plan for tomorrow". One answer with the reminders, those that repeat, the calendar, the bills still to pay (not those that pay themselves, and not for a child), and what is on the to-do list. "What do I have to do tomorrow" used to answer with today. "What reminders do I have tomorrow" names those of that day only.
- **When one thing is:** "when do I call the dentist", "when is trash day" are answered from the reminder that says it, unless the calendar knows (REMIND-WHEN-1; PC_TEST 4.378). With no such reminder the question goes on to her.
- **One more that repeats:** right after "remind me every Tuesday at 7pm to take out the trash", "and the recycling every other Tuesday" and "and on Thursdays too" are enough. An hour that is not said is the one before (FOLLOW-ROUTINE-1).
- **Missed:** "what's overdue" and "did I miss any reminders" name what she told you in the last 24 hours, read from the chats on this device. Nothing stays overdue: what came due while Athena was closed is told when she opens.
- **Done before it rings:** "mark pay the rent as done", "check off call mom", "tick off the rent". If two fit, she asks which one. *Put it back* is under her answer. "I paid the rent", said in passing, counts only when a reminder for today or tomorrow says exactly that, so a talk takes none away. One that repeats stays for next time, and she says so.
- **A list and its reminder are one errand:** "add pay the rent tomorrow at 5pm to my to-do list" makes both. Crossed off the list, by words, with a press or on a connected device, the reminder no longer rings. Undo brings both back.
- "Check off the tent", when nothing says tent, is answered with that, never with "done".
- These sentences are in English for now. The rules are in `ui/reminder-day.mjs`. Proofs: `tests/reminder-day.test.mjs`, `tests/reminder-day-browser.mjs` (the window of a PC and a phone). Not seen on a real PC or phone (PC_TEST 4.213).

## Another time

- "Move my dentist reminder to Friday at 3", "push it back an hour", "change my alarm to 6:30", "add 5 minutes to my timer", "start the timer again", "move all my reminders to tomorrow".
- Right after she speaks of one, "make it 6 instead", "tomorrow instead", "an hour later" and "cancel that" mean that one. "Undo" puts a moved one back. Later in the chat those words are ordinary conversation.
- Her model cannot set, move or cancel anything. When an answer of its says a reminder, list, calendar entry or email is done and nothing did it, that answer is not shown. She says that nothing has changed and which reminder is really set (`ui/true-done.mjs`). This holds in all six languages she writes (`ui/true-done-words.mjs`): asked in Spanish, French, German, Italian or Portuguese, her model has to answer, because most commands are read in English only (one-time reminders, timers and alarms are not), so there the guard matters most. She answers in that language and gives the words that work.
- A new clock time keeps the day, and a new day keeps the clock time. "Move the dentist reminder to 2" is 2 in the afternoon, not at night. She always says the new time back.
- If several fit, she asks which one, and "the dentist one", "the 5pm one" or "both" answers her. "My reminder" never means a timer or an alarm. Without a time she asks for one, and nothing changes until she has it.
- One more, measured from the last: "also remind me to preheat the oven an hour later", "remind me 30 minutes before that to get ready", "remind me the day before too". "Cancel both", "cancel the first one" and "what day is that" are about what she just set or read out. Told to cancel both of three, she names the three and cancels none.
- With a timer running, "and 5 minutes for the sauce" starts the next one, and a timer is known by what it is for: "how long on the rice", "pause the rice", "add 2 minutes to the sauce". The rules are in `ui/follow-on.mjs`.
- A [routine](ROUTINES.md) that reminds you keeps its days: "move my pills reminder to 9".
- An open reminder can be named by what it says: "move mow the lawn to tomorrow".

**Snooze:** under a reminder that just rang is *Snooze 10 minutes*. "Snooze", "snooze for an hour", "remind me later" (an hour) and "not now" (10 minutes) work for three hours after it, also when Athena was restarted. Two that rang together are snoozed together by words, and one by one with the button. A timer can't be paused.

The rules are in `ui/reminder-moves.mjs`. Her model has no part in it.

## Other words, a day off, a pause (REMIND-MEND-1, 2026-12-27)

"Change my dentist reminder to say call Dr Lee" was answered with "I could not read a time in that", and "don't remind me to take my pills tomorrow" with "I hold no reminder like that".

- **Its words:** "rename my dentist reminder to call Dr Lee", "add bring the x-rays to my dentist reminder", "rename my laundry timer to towels". The time stays, unless a new one is said along: "change it to call Dr Lee tomorrow at 3". Right after she spoke of one, "make it say call dad" and "dad, not mom" mean that one. "Undo" brings the old words back. A habit's reminder keeps the habit's name.
- **A day off, for one that repeats:** "skip my pill reminder tomorrow", "don't remind me to take my pills today", "turn off my alarm for tomorrow", "no water reminders this weekend". She says when it comes next. One that comes a single time, on that very day, is cancelled instead, with *Put it back*.
- **A pause:** "pause my water reminder until Monday", "pause my reminders for a week". It comes back by itself. Without an end she asks until when. "Turn my water reminder back on" ends it early. "My reminders" leaves the alarms ringing and names the single ones still set for those days.
- The Reminders window and "what are my reminders" say which ones rest and until when.

English only. The rules are in `ui/reminder-mend.mjs`, the days off are kept with the [routine](ROUTINES.md) as `off`. Proofs: `tests/reminder-mend.test.mjs`, `tests/reminder-mend-browser.mjs` (PC and phone size). Not seen on a real PC or phone (PC_TEST 4.309).

## The way people really say a time (TIMES-REAL-1, 2027-01-01)

`ui/times-real.mjs` rewrites a sentence into words the older readers know, before it is taken apart. What she answers always names the day and the hour she understood.

- **Days**: "this friday", "next month on the 10th", "the first week of february" (its first Monday), "the last week of march", "mid february" (the 15th), "in june" (the 1st), "the monday after next", "the last day of february", "at the end of the week" (Friday), "on easter", "the day before thanksgiving".
- **Hours**: "later tonight" is 9 pm, "on my lunch break" is noon, "in a little while" is half an hour, "before 9" is half an hour earlier, "when its 6" is the next six o'clock.
- **More than one**: "on the 15th and the 30th", "on jan 20, and again on jan 22", "tomorrow and friday" and "10 minutes before and at 1" are two reminders each.
- **Said the other way round**: "trash day is every thursday, remind me the night before", "i need to take my pill every morning at 8, can you remind me", "dont let me forget to ...".

A gift "for valentine's day" sets no day, because it only says what the gift is for. The examples are in `tests/times-real.test.mjs`.

## Timers and the stopwatch

What counts stands above the Ask bar, on the main screen and in every chat: each timer with the time it has left, and the stopwatch. Two signs beside it pause it and stop it. The row is only there while something counts.

- **Asking for one:** short is enough. "Timer 10" is ten minutes, "timer 90s", "timer 1h 20m" and "half hour timer" are read, and "timer 1:30" is a minute and a half, as on a kitchen timer. "Egg timer 6 min", "pasta timer 9 minutes" and "set a timer for the pasta for 10 minutes" give it a name. "Countdown 5 minutes", "put 10 minutes on the clock", "time me for 5 minutes" and "beep in 5 minutes" are timers too. "Timer until 5:30" and "timer for 5pm" end at that clock. A *pomodoro* is 25 minutes unless you say otherwise; the break is a timer of its own.
- **Several at once:** "set two timers, 5 and 10 minutes", "timers for 10 minutes for the rice and 6 for the eggs", "set a timer for 5 minutes and another for 10". If the number of timers and of times differ, nothing is set by rule. She says every time back, so a misreading shows at once (`ui/timer-words.mjs`, English only).
- **As they are in real life (TIMER-REAL-1, 2027-01-01, `ui/timer-real.mjs`, English):** "I put a pizza in the oven, tell me in 12 minutes" is a pizza timer. "Set a 20 min timer and a 45 min timer" are two, and "then another one for 3 minutes after that" ends three minutes after the first. "Which one goes off first", "cancel the shorter one", "what's left on the other one", "how long has the pizza been in" and "did my tea timer go off" are answered from what runs and what rang in this chat. "Set a timer for that" takes the minutes of her last answer, or of a step in the recipe ("a timer for the rest"), and asks when there were several. With a timer for the chicken, "remind me to baste it every 10 minutes" ends when the chicken is done. A timer rings one time; for rounds of 30 seconds she says so.
- **Alarms:** "set a loud alarm for 5am, I have a flight" is an alarm for 5, not a sum about the airport. "Am" or "pm" puts the one she just set right. "Set my alarm an hour earlier tomorrow" skips the weekday alarm for that day and sets a single one. "What time should I set my alarm to get 8 hours of sleep if I go to bed at 11" is counted, and "yes" sets it. "Don't wake me up tomorrow" also ends an alarm that was set for that day alone.
- **On a phone** three or more stand two in a row, without the dial, so they don't hide the answer above them.
- **Pause:** press the sign, or say "pause the pasta timer", "pause it" and "pause all timers". "Resume", "continue the pasta timer" or the same sign lets it go on with what was left. "How much time is left", "start it again", "add 5 minutes" and "cancel the timer" mean a paused one too.
- **Its time is up:** a bell rings every few seconds until you touch a key or the screen, press *OK*, or say "stop": a minute for a timer, three for an alarm. While her window is out of sight it is 15 seconds, because the system shows its own notice then. The bell also rings with Sounds off, waits while she speaks, and is silent during a meeting, the translator and dictation. Reading aloud starts after its first stroke. Any other reminder gives one soft tone when she doesn't read aloud. "Stop the timer" as it rings is about that one, never about another that still runs.
- **Stopwatch:** "start a stopwatch", "time me", "how long has it been", "lap", "stop the stopwatch", "resume", "reset the stopwatch". "Open the stopwatch" still opens a program of that name on this PC.
- **When Athena closes:** a running timer is a reminder and keeps its time. A paused timer and the stopwatch are gone, because neither has a moment at which she could call.
- A timer started in the [kitchen](COOK.md) rings in the kitchen while that is open.

"When is my next reminder" and "what's my next alarm" name the one that comes first, also when it is one that [repeats](ROUTINES.md).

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

## The Reminders window

**REMIND-LOOK-1, 2026-12-24.** My day, then Reminders. The next reminders stand under their day, the time first, and the soonest says how far off it is ("In 40 minutes") when that is within twelve hours. What repeats stands below them.

- An empty window has three things to press. They fill in the form and set nothing; *Add* sets it.
- The cross at the end of a line cancels it, and *Put it back* stands above the list until something else is done. A reminder whose time has passed meanwhile stays away, and the window says so.
- **REMIND-PHONE-1, 2026-12-27.** In a narrow window the day, the time and the repeat stand as one line beside *Add*. It follows what you type ("Tomorrow, 8:00 AM, Every day"), and a press opens the three fields. The time stands over the words there, so a long reminder has the whole width.
- On a touch screen the keyboard comes when you touch the line, not when the window opens.
- A new reminder, and one put back, lights up for a moment in the list. With reduced motion it does not.
- From ten in the evening until six in the morning the form offers nine in the morning first, not the next hour.
- Proofs: `tests/reminders-view.test.mjs`, `tests/reminders-look-browser.mjs` (the window of a PC and a phone, German). Not seen on a real PC or phone (PC_TEST 4.238, 4.302).
