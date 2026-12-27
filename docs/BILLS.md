# Bills

What has to be paid again and again: when it is due, what is paid, and what it all comes to in a month and a year. On the PC and on the phone, with no internet. Ask in the chat, by voice or by typing, or open **Bills** under **My day**.

These are notes. Athena pays nothing, cancels nothing, and sees no bank account.

- "My rent is 1200, due on the 1st", "Add a bill: electricity 90 dollars on the 15th", "Add Netflix, 15.49 a month, to my bills"
- "What bills are due this week?", "What bills do I have left this month?", "When is my rent due?"
- "I paid the rent", "Did I pay the rent?", "I didn't pay the rent"
- "How much are my bills a month?", "What subscriptions do I have?", "How much is Netflix a year?"
- "Netflix went up to 17.99", "I cancelled Netflix", "Delete Netflix from my bills". **Undo** on the page brings it back

The sentences are in English only. The page and her answers have all six languages.

## What counts

- When the price or the day is missing, the page opens with what was said filled in and asks for the rest. Nothing is guessed.
- "I paid the rent" marks a bill only while there is one with that name. "I paid 1200 for rent" is spending and goes to Keep track. "My rent is 1200 a month" becomes a bill only for somebody who has bills here; before that it is talk.
- A bill due on the 31st is due on the last day of a shorter month.
- One that **pays itself**, like a subscription, is done on its day and is never late. Known services are set to that; the switch changes it.
- Only the last turn can be late. Older ones that were never marked are let go.
- Bills in two moneys are added up apart. Up to 60 bills.

## A reminder

**On the day** or **The day before**, at 9 in the morning, makes an ordinary repeating reminder. It is in **Reminders** like any other, goes along when the bill gets another name or day, goes when it is deleted, and comes back with **Undo**. It also rings when the bill is paid already. For a bill on the 31st, "the day before" is the 30th.

## What is kept

The bills and the days they were paid, on this device only (`athena.bills.v1`), named on the Privacy page. Not shared between PC and phone yet. Closed in a child's profile.

## How it works

`ui/bills-logic.mjs` holds the bills, their days and the sums, `ui/bills-source.mjs` reads the sentences and answers them, `ui/bills-view.mjs` and `ui/bills.css` are the page. Her model has no part in it.

## Proofs

- `node --test tests/bills.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/bills-browser.mjs <folder>` does it all on six screen sizes.
- Not yet tried on a real PC or phone, nor with a real voice.
