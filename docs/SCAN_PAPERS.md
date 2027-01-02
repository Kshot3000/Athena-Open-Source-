# Scan papers

A photo of a letter, a receipt, a form or homework becomes a flat, clean page, and several pages become one PDF. Ask for it in the chat, by voice or by typing, or open **Scan papers** under **Files**. On the PC and on the phone.

- "Scan a letter", "Scan my homework", "Scan these receipts to PDF"
- "Turn this paper into a PDF", "Open the scanner"
- With a photo in the chat: "Scan this", "Straighten this photo of the letter"

**Use the camera** draws a line round the page it sees, gold once it holds still. The round button takes the page, and the next one can follow at once. The camera starts only when its button is pressed, and stops when it is left. Photos can also be chosen, pasted or dropped on the page.

Each page then stands straight, in its own shape: a sheet close to A4 or Letter gets exactly that size, and a receipt stays long and narrow.

- **Clean paper** takes away shadows and the yellow of a lamp, and keeps colors. **Black and white** drops the colors. **As in the photo** only straightens.
- **Edges** shows the photo with four corners to drag, with a magnifier. With the keyboard: Tab to a corner, then the arrow keys, with Shift for larger steps.
- **Turn**, **Move earlier**, **Move later** and **Remove**. **Put it back** undoes a removal, also of the only page.
- With a finger, a wipe over the page goes to the next one. With the keyboard: the left and right arrow keys in the row of small pages.
- On a phone the paper has most of the screen. **Add photos**, **Ask her about it** and **Start over** wait behind the three dots.
- **Save as PDF** writes one file. Its words can be searched, selected and copied in any PDF program (below). **Ask her about it** puts the PDF in the chat, where she reads the words off the pages ([DOCUMENTS.md](DOCUMENTS.md)).

## Going on by talking (PAPER-TALK-1)

"Add another page", "make it black and white", "clean it up", "turn it", "delete
it", "undo that" and "save it as a pdf" do what the buttons do, for the page in
sight or the one that is named.

Before the first page is there, and for what no button says (SCAN-TALK-1,
`ui/scan-talk.mjs`): "how do I do this", "it has five pages", "both sides", "can
you read handwriting", "take the picture", "it came out crooked", "how do I send
it to my wife".

## Words in the PDF (SCAN-WORDS-1)

The text reader of [PHOTOS.md](PHOTOS.md) reads the pages on the device, one after the
other, while they are looked at, so that saving rarely waits. When it does, it says which
page is being read, and **Save without waiting** writes the file at once: a page that was
not read yet is a picture, as all were before. The words are laid over the writing unseen;
what the page looks like does not change. Turning a page or moving its edges reads it again,
another look does not.

**Ask her about it** hands over the pictures without these words, so that she still reads
them herself and says that they came from a picture. **Black out words** in PDF pages reads
the picture of such a page too, also when another scanner laid the words there: they can be
misread, and a name that was misread would otherwise stay in sight.

## What it does not do

- It is not always right about the edges. When it is unsure it says so and asks for a look with **Edges**. White paper on a white table, crumpled paper, a page that runs out of the photo and a page with a strong printed frame are the hard cases.
- A page that bends, such as in a thick book, is straightened at its corners but stays bent.
- Words are read in the Latin alphabet only, and handwriting often not at all. What was misread is not found by a search.
- At most 60 pages at a time.

## What is kept

Pages that are not saved yet, on this device only ([KEEP-WORK-1](GUI_BASE_DESIGN.md)): a phone often closes Athena between two pages. Once they are saved as a PDF, or after **Start over**, nothing of them is kept. They stand on the Privacy page. Nothing is sent.

## How it works

- `ui/scan-worker.mjs` finds the sheet with [scanic](https://github.com/marquaye/scanic) 2.0.0 (MIT), 152 KB in `ui/vendor/scanic`, loaded only when a picture is read, in a worker whose ways to the network are shut first. `scripts/vendor-scanic.mjs` is the only way to change it. Its optional trained detector is left out, because the licence of its training pictures is unclear.
- `ui/scan-pages.mjs` holds the sums. `closeIn` moves the found line onto the real step from table to paper. `sheetShape` works out the true shape of a sheet seen from the side from its four corners (Zhang and He, "Whiteboard scanning and image enhancement", 2007). `cleanPaper` measures the light on the paper and divides it out.
- `ui/scan-words.mjs` lays the words over the pages. Each word is stretched to its own place by the middle of its letters, in a font of one plain block that is never painted (text mode 3) and is made here.
- `ui/scan-view.mjs` and `ui/scan.css` are the page. `ui/scan-source.mjs` hears the sentences, with a short form in the other five languages.

## Proofs

- `node --test tests/scan.test.mjs`: shapes, corners, edges, paper, the PDF, the sentences, the translations, the pinned library.
- `NODE_PATH=$(npm root -g) node tests/scan-browser.mjs <folder>`: the real page with drawn photos of a letter and a receipt and a made-up camera, on a PC, on phones upright and on the side, and in German. `ONLY=pc` runs one size.
- `NODE_PATH=$(npm root -g) node tests/scan-words-browser.mjs <folder>`: a letter and a receipt with the real text reader, saved and opened again: every word, and that it lies over its ink; then blacked out and turned into Word.
- No real camera has been tried yet, and nothing has been seen on a real PC or phone: row 4.241 in [PC_TEST.md](PC_TEST.md).
