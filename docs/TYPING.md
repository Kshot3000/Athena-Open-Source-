# Typing mistakes, and "no, I meant Tuesday"

People type on a phone with one thumb. Athena's own tools read what was meant; the
chat and her model keep the words as they were typed.

## Slips (TYPED-1, TYPED-2)

`ui/typing.mjs` puts a word right when it is one slip away from a word her tools
listen for: two letters swapped ("cion"), one dropped or doubled ("timmer"), or the
key beside the right one ("timwr"). It knows about 800 such words. Words that ran
together ("remindme", "shoppinglist") and a clock with no "at" ("set alarm 630 am")
are read too.

What stays as it is:

- Real words that stand one slip away from hers. They were found by comparing her words
  with English word lists, and with German, Spanish, French, Italian and Portuguese ones
  for a sentence that is not plainly English. **To add a word to `MORE`, check which real
  words stand beside it and add those to `REAL`.**
- A word with a capital letter inside a sentence, for it is a name.
- Texts in quotes, addresses, file names, code, and long texts.
- A Wi-Fi password and the name of a network: they are taken letter by letter.

`wellSpelled` is the same without touching short ways of writing ("u", "thx"). Pages
that print the words, such as cards and flyers, use that.

## Corrections (MEANT-1, MEANT-2)

Right after an answer, the next sentence may put one thing right (`ui/quick-next.mjs`):

- **Something worked out** is asked again with the new thing in it: "no, I meant 50",
  "sorry, 18%", "pints, not cups", "no, in French", "I meant Dallas" (`rightedAsk`, `turnedTo`).
- **Something kept or made** is changed: "at 8, not 7", "emma, not anna", "I said
  Wednesday", "dinner, not lunch", "sunday, not saturday". `steadOf` says it in the words
  that the tool of the last answer already follows: reminders, calendar, lists, spending,
  invoices, cards and flyers.

"No thanks", "no, it's fine" and "why are you not talking" change nothing.

## Fields, and days in figures (BY-HAND-1)

What people write in a field is read for what it is, without a word to her:

- **A day in figures**: "dentist 1/15 at 2:30", "gas 40 on 12/28", "what day is 7/4". `datesSpelled` in
  `ui/reminder-times.mjs` writes the day out. In the chat (`datesHeard`) that happens only after "on", "due", "by"
  and the like, or in a question about a day, so "what is 7/4" stays a sum and "1/2 a pill" a half. Month or
  day first goes by the language of the system; above 12 it is clear.
- **"In 3 months"**, "in a year", a clock with no "at" in what repeats ("take meds 8pm daily").
- **A time she can't read** in the Reminders window ("meds at 8am and 8pm") is asked for. Before, the day and
  time the form offers by itself were taken.
- **Prices** under Spending: "2 coffees 9.50" is $9.50, "180 lbs" goes under Weight, "netflix 15.49, spotify
  10.99" is two.
- **Amounts** on invoices and bills: "2 1/2", "1.5 hours", "40/hr". "30 minutes" stays no number: 30 is not the
  hours meant.
- **A pasted list** is one thing to a line in Lists, on the wheel and among players; "Q: … A: …" makes flash cards.
- **Ctrl+Z** presses the page's own Undo when no words are being written (`ui/view-frame.mjs`).

Tests: `tests/by-hand.test.mjs`, `tests/by-hand-browser.mjs`.

The corrections above work in English only. Tests: `tests/put-right.test.mjs`, `tests/typing.test.mjs`.
