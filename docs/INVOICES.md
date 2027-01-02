# Invoice maker

Invoices and estimates for anyone who mows lawns, tutors, paints or repairs. Ask in the chat, by voice or by typing, or open **Invoice maker** under **Create**. On the PC and on the phone, with no internet and no account.

- "Change the price to 180", "it's for John Smith", "add a note thank you for your business", "his address is 12 Main Street", "change the invoice number to 105", "change it to an estimate".
- "Invoice Sarah for 3 hours of gardening at $40 and 2 bags of soil at $8.25"
- "Make an estimate for Mrs. Lee for 2 days of painting at $300", "Bill Tom $250 for painting the fence", "Make an invoice"
- Once there is an invoice: "Who owes me money?", "Show my invoices", "Sarah paid her invoice", "Mark invoice 3 as paid"
- About one that is there: "Bob paid me", "Has Bob paid?", "How much does Bob owe me?", "Open Bob's invoice", "Delete invoice 3", "Mark invoice 3 as unpaid", "Turn the estimate into an invoice", "Save it as a PDF"
- What stands on it: "Add $30 for supplies to Bob's invoice", "Take the soil off", "Add 8% tax", "Take 10% off", "Make it 4 hours", "Make it due in 30 days", "It's for Tom, not Bob"
- "How much have I invoiced this year?", "How much has Bob paid me?", "Which invoices are late?"
- "Invoice for Ann, 3 hours at $50, with 8 percent tax, due in 14 days" (LOOSE-ENDS-1): tax and day go in their own fields. An invoice is due at once or within any number of days up to a year.
- "New invoice for Ann", then "3 hours at 50 dollars", "and 20 dollars for gas"
- "Email my invoice to Ann" opens the one meant and says what she can't do: save it as a PDF and send that.
- "Undo that" takes back the last thing she did
- "Find the invoice from Acme" still looks for a file on the PC

## How it goes

- What was said is on the page already. The finished paper is drawn again with every letter: beside the fields on the PC, under **See the page** on the phone.
- Press the page, or **Closer** (the magnifying glass on a phone), to read it up close where you pressed; two fingers, or the wheel with Ctrl, set any size. Press again, or go back once, for the whole page (PAGE-CLOSER-1, `ui/page-closer.mjs`, shared with the resume).
- Your name, address, way to be paid, currency and tax go on to the next invoice by themselves. An older invoice stays as it was. Somebody you billed before keeps their address.
- Numbers go up by one, written your way: after "2026-014" comes "2026-015". Estimates have their own (E-001). Pressing **Invoice** on an estimate makes it the next invoice.
- **All** shows each one as unpaid, late or paid, and what is still to come. A paid invoice says so on the paper, so it can be a receipt. With more than eight invoices, what is still to come stands first and the paid ones below it.
- **Save as PDF** makes a file with real text. Taking out a line or a whole invoice can be undone.

Sums are worked out in whole coins, not with rounding numbers, and tax is taken of the subtotal. Prices are read the way the app's language writes them ("1.250,50" in German).

## Saying it

- A name counts only when an invoice is made out to it. "It", "he" and a bare "add 8% tax" count only right after she spoke of an invoice, or while its page is open.
- A question never marks anything. When two invoices could be meant, she asks which, and deletes nothing.
- Several jobs in one sentence are several lines: "mowing the lawn 45 dollars, trimming the hedges 30 and hauling away the old fence 120.50" comes to $195.50 (INVOICE-EACH-1).
- "Bob paid me $50" on an invoice of $120 is kept as a part of it (WORK-REAL-1): the page and the PDF say "Paid so far" and "Left to pay", and every sum of what is owed or earned counts it. The page has a field for it too. Invoices from an older version have no such part and stay as they were.
- An invoice that is marked as paid is not changed by a sentence. Mark it as unpaid first.
- A discount is a line of its own with the sum taken off. It is not worked out again when another line comes later.
- "Undo that" reaches back one step and until Athena closes, and leaves alone what was changed on the page since.

Asked in any chat: "When did Maria last pay me?", "Who is my best customer?", "What's my income for December?", "What was my first invoice?", "What's my oldest unpaid invoice?", "When did I last invoice John?", "What's the total of my unpaid invoices?".

Hours, dozens and weeks are counted out (SAID-RIGHT-1, `countedOut` in `ui/invoice-source.mjs`): "90 minutes at 80 an hour" is $120, "4 dozen tamales at 18 a dozen" $72, "5 hours a day for 3 days at 20 an hour" $300. Two kinds of hours at one price get a line each. "Half up front" is no part of the sum, and she says how to put it on the paper. A number that found no place on the invoice is named, so that you look before you save it. Right after an invoice, "take 20 off" and "add 2 candles at 7.50 each" need no dollar sign.

"Who owes me the most", "how many open invoices do I have", "how much has Bob been billed" and "how much have I been paid this month" are counted in `ui/kept-figures.mjs` (COUNT-UP-2). Different currencies are never added together.

## Limits

- She does not send it and takes no payments. Save the PDF and send that.
- One tax for the whole invoice, added on top. What an invoice must say differs by country; the page does not check that.
- Prices in a sentence, and what is said about an invoice, are read in English. The other languages of the app open the page, with the name; her answers are in all of them.
- The PDF uses the letters of western Europe. With others, such as ł or ж, the page names them and saves nothing. Currency signs outside them are written as letters (INR).
- 300 invoices, 40 lines each, no logo. Closed in a child's profile.

## What is kept

The invoices, with the names and addresses on them, on this device only (`athena.invoices.v1`), named on the Privacy page.

## How it works

`ui/invoice-source.mjs` reads the sentences by fixed rules, without her model, and `ui/invoice-talk.mjs` what is said about invoices that are there. `ui/invoice-sums.mjs` does the sums, `ui/invoice-store.mjs` keeps them, `ui/invoice-layout.mjs` plans the paper, and `ui/paper-draw.mjs`, shared with the resume, draws that plan as the preview and as the PDF. `ui/invoice-view.mjs` and `ui/invoice.css` are the page.

Right after an invoice, "add 25 for gas" is a line with that price, "what's the total" tells the sum, and "send it to him" says that she cannot send it and how to go on (NEXT-SENTENCE-1).

"It's from Baker Lawn Care" and "my business is called Baker Gardens" fill in whose invoice it is. "My name is Tom Baker" goes under a business that stands there already (INVOICE-FROM-1).


## Filled in the way people talk (WORK-REAL-1)

"I need to make a bill for a lady I clean for", "her name is Joan", "I was there 4 hours", "25 an hour", "and 2 more hours on Saturday", "she gave me 60 so far", "what's left", "send her a reminder". `ui/invoice-real.mjs` reads such lines over the invoice spoken of last, `ui/invoice-does.mjs` does it.

- What is missing is asked for, one thing at a time: what, how much, for whom.
- "I was there 2 days" over a line that counts hours is no "2": she asks how many hours they were.
- "He's paying half now" offers a note for the bottom of the page. "He paid" marks it as paid, "he paid 60" keeps a part.
- "How late is Mike" finds his invoice by the name.
- What is told about one's own day ("I weigh 182 pounds", "I have a meeting at 3") stays off it, and so does a card number.

## Proofs

- `node --test tests/work-real.test.mjs` and `tests/work-real-browser.mjs` (PC and phone)

- `node --test tests/invoice.test.mjs tests/invoice-talk.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/invoice-browser.mjs <folder>`, and the same with `tests/invoice-talk-browser.mjs`
- Not yet tried on a real PC or phone.
- `node --test tests/next-sentence.test.mjs` and `tests/follow-on-browser.mjs` have the second sentences of a conversation.

## The page in its folder (DESK-3D-1)

- The finished page lies in a leather folder, and four gold corners hold it
  (`folder` and `corners` in `release/abilities/pieces.py`, `.iv-see::before`
  and `::after`). The folder ends where the page ends. The Resume maker uses
  the same two pictures.
- Each row under **All** shows the top of its own page (`smallPage` in
  `ui/paper-draw.mjs`, drawn from the same plan as the PDF, eight rows at a
  time) and a small thing for how it stands: an envelope for unpaid, an alarm
  clock for late, a seal for paid, a pencil and a ruler for an estimate
  (`bill_*` in `release/abilities/scenes.py`). The word stands beside it.
- A paid invoice also has the seal on its folder. The seal is not part of the
  page: in the PDF stands "Paid on" and the day, as before.
- In the Resume maker the three looks are small pages of this very resume. They
  follow 0.3 seconds after the last letter.
