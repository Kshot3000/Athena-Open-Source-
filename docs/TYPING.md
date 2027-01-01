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

These corrections work in English only. Tests: `tests/put-right.test.mjs`, `tests/typing.test.mjs`.
