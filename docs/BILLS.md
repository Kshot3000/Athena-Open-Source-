# Bills

What has to be paid again and again: when it is due, what is paid, and what it all comes to in a month and a year. On the PC and on the phone, with no internet. Ask in the chat, by voice or by typing, or open **Bills** under **My day**.

These are notes. Athena pays nothing, cancels nothing, and sees no bank account.

- "Change it to 16", "move it to the 9th", "make it yearly", "call it movies", right after a bill, or with its name: "Netflix is yearly now".
- "My rent is 1200, due on the 1st", "Add a bill: electricity 90 dollars on the 15th", "Add Netflix, 15.49 a month, to my bills"
- "What bills are due this week?", "What bills do I have left this month?", "When is my rent due?"
- "I paid the rent", "Did I pay the rent?", "I didn't pay the rent"
- "How much are my bills a month?", "What subscriptions do I have?", "How much is Netflix a year?"
- "Netflix went up to 17.99", "I cancelled Netflix", "Delete Netflix from my bills". **Undo** on the page brings it back

- "What do I owe this month?", "Am I behind on any bills?", "What bills are due by the 15th?", "What bills do I have in March?", "Which bills have I paid?"
- "Paid rent", "I paid the rent yesterday", "I paid the phone and the internet", "I paid all my bills"
- "Rent is 1200 on the 1st" is enough for a bill, every month. Asked about the rent when it is not there, she says so.
- "What's my biggest bill?", "Which bill is the most expensive?", "How much would I save if I cancelled Netflix?", "I make 4000 a month, what's left after my bills?"
- "Rent went up by 50", "Move the phone bill to the 15th", "Rename phone to Verizon", "Put rent on autopay"
- "Add Hulu 7.99 a month", then "on the 5th" when she asks for the day
- "Remind me when the rent is due", "Remind me the day before my bills are due", "Stop reminding me about the rent"
- After her answer: "I paid it", "I paid them all", "Undo that"

The sentences are in English only. The page and her answers have all six languages.

## What counts

- When the price or the day is missing, the page opens with what was said filled in and asks for the rest. Nothing is guessed.
- "I paid the rent" marks a bill only while there is one with that name. "I paid 1200 for rent" is spending and goes to Keep track. "My rent is 1200 a month" becomes a bill only for somebody who has bills here; before that it is talk.
- "I paid all my bills" marks what is late and what is due until the end of this month, and names each one. "Undo that" takes all of it back, as long as nothing was changed since.
- "I paid it", "I paid them all", "the loan" and "the 5th" are about her last answer, and only when that was about bills.
- A bill moved to another day keeps its place: a month that is paid stays paid.
- "Pay my electric bill" and "Cancel Netflix" are answered plainly: she can do neither.
- What is left of the pay is counted by the year: every two weeks is 26 times, a week is 52 times.
- A bill due on the 31st is due on the last day of a shorter month.
- One that **pays itself**, like a subscription, is done on its day and is never late. Known services are set to that; the switch changes it.
- Only the last turn can be late. Older ones that were never marked are let go.
- Bills in two moneys are added up apart. Up to 60 bills.
- "What bills do I have" and "what bills are due this month" name every one: up to four in the sentence, more as a list. Property, school, car and estimated taxes are bills; a refund or the pay is not (FULL-TOOLS-1).

"How much are my bills without the rent", "how much is Netflix plus my phone", "what percent of my bills is rent", "how much should I set aside a month for my car insurance" and "do I have enough for my bills with 500 dollars" are added up in `ui/kept-figures.mjs` (COUNT-UP-2), from the bills alone. A weekly bill is also said by the month and the year.

## A reminder

**On the day** or **The day before**, at 9 in the morning, makes an ordinary repeating reminder. It is in **Reminders** like any other, goes along when the bill gets another name or day, goes when it is deleted, and comes back with **Undo**. It also rings when the bill is paid already. For a bill on the 31st, "the day before" is the 30th.

## What is kept

The bills and the days they were paid, on this device only (`athena.bills.v1`), named on the Privacy page. Not shared between PC and phone yet. Closed in a child's profile.

## How it works

`ui/bills-logic.mjs` holds the bills, their days and the sums, `ui/bills-source.mjs` reads the sentences and answers them, `ui/bills-talk.mjs` reads everything said more loosely and what follows an answer, `ui/bills-view.mjs` and `ui/bills.css` are the page. Her model has no part in it.

Right after a bill, "and internet 60 on the 15th" is the next one, and "actually the internet is 65" puts its price right (NEXT-SENTENCE-1).

What a household pays needs no verb: "car insurance 600 every 6 months", and after that "add rent 1200 on the 1st" (BILLS-HOUSE-1). "My rent is 1200 a month", told in passing, is not written down. When everything for the month is paid, the page says what comes next and when.


## Proofs

- `node --test tests/bills.test.mjs tests/bills-talk.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/bills-talk-browser.mjs <folder>` has a chat about bills on a PC and a phone.
- `NODE_PATH=$(npm root -g) node tests/bills-browser.mjs <folder>` does it all on six screen sizes.
- Not yet tried on a real PC or phone, nor with a real voice.
- `node --test tests/next-sentence.test.mjs` and `tests/follow-on-browser.mjs` have the second sentences of a conversation.
