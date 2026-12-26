# Invoice maker

Invoices and estimates for anyone who mows lawns, tutors, paints or repairs. Ask in the chat, by voice or by typing, or open **Invoice maker** under **Create**. On the PC and on the phone, with no internet and no account.

- "Invoice Sarah for 3 hours of gardening at $40 and 2 bags of soil at $8.25"
- "Make an estimate for Mrs. Lee for 2 days of painting at $300", "Bill Tom $250 for painting the fence", "Make an invoice"
- Once there is an invoice: "Who owes me money?", "Show my invoices", "Sarah paid her invoice", "Mark invoice 3 as paid"
- "Find the invoice from Acme" still looks for a file on the PC

## How it goes

- What was said is on the page already. The finished paper is drawn again with every letter: beside the fields on the PC, under **See the page** on the phone.
- Your name, address, way to be paid, currency and tax go on to the next invoice by themselves. An older invoice stays as it was. Somebody you billed before keeps their address.
- Numbers go up by one, written your way: after "2026-014" comes "2026-015". Estimates have their own (E-001). Pressing **Invoice** on an estimate makes it the next invoice.
- **All** shows each one as unpaid, late or paid, and what is still to come. A paid invoice says so on the paper, so it can be a receipt.
- **Save as PDF** makes a file with real text. Taking out a line or a whole invoice can be undone.

Sums are worked out in whole coins, not with rounding numbers, and tax is taken of the subtotal. Prices are read the way the app's language writes them ("1.250,50" in German).

## Limits

- She does not send it and takes no payments. Save the PDF and send that.
- One tax for the whole invoice, added on top. What an invoice must say differs by country; the page does not check that.
- Prices in a sentence are read in English. The other languages of the app open the page, with the name.
- The PDF uses the letters of western Europe. With others, such as ł or ж, the page names them and saves nothing. Currency signs outside them are written as letters (INR).
- 300 invoices, 40 lines each, no logo. Closed in a child's profile.

## What is kept

The invoices, with the names and addresses on them, on this device only (`athena.invoices.v1`), named on the Privacy page.

## How it works

`ui/invoice-source.mjs` reads the sentences by fixed rules, without her model. `ui/invoice-sums.mjs` does the sums, `ui/invoice-store.mjs` keeps them, `ui/invoice-layout.mjs` plans the paper, and `ui/paper-draw.mjs`, shared with the resume, draws that plan as the preview and as the PDF. `ui/invoice-view.mjs` and `ui/invoice.css` are the page.

## Proofs

- `node --test tests/invoice.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/invoice-browser.mjs <folder>`
- Not yet tried on a real PC or phone.
