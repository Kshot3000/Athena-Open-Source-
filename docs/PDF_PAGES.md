# PDF pages

Combine PDFs and photos, put their pages in order, turn or remove some, write on a page, sign it, number the pages, put a watermark across them, black out what nobody should read, save them as pictures and lock the file with a password. Ask for it in the chat, by voice or by typing, or open **PDF pages** under **Files**. On the PC and on the phone.

- "Combine two PDFs", "Turn my photos into a PDF"
- "Sign a PDF", "I need to sign this contract"
- "Fill in a PDF form", "Put the date on a PDF"
- "Remove a page from my PDF", "Split a PDF"
- "Put a password on this PDF", "Password protect a PDF"
- "Add page numbers to my PDF"
- "Turn this PDF into pictures", "Save page 2 of my PDF as a JPG"
- "Put a watermark on my PDF", "Write DRAFT across every page of this PDF"
- "Black out Olive Park in this PDF", "Redact the phone numbers in my PDF", "Remove my name from a PDF"
- "Rotate page 3 of my PDF", "My PDF is upside down"
- "Make this PDF smaller", "Get this PDF under 5 MB", "My PDF is too big to email"

To change the words that are in a PDF, press **Change the words** or say "turn this PDF into Word": it opens in [Writer](WRITER.md) as a Word document.

With a PDF attached in the chat, "this PDF" is that one and opens on the page by itself. Pages of another file that were not saved yet are never thrown away for it; then the page stays as it is.

The pages a question names are chosen already when the page opens, so "rotate page 3" needs only **Turn**. With a PDF in the chat, "rotate it", "turn it into pictures" and "watermark it" mean that one.

Press a page to choose it. With a mouse, pages can be dragged into order; **Move earlier** and **Move later** do the same with a finger or the keyboard. What is done to the chosen pages stands below them. On a phone, the tools for the whole file wait behind the three dots at the top; on a PC only the ones used less often do. **Write or sign** opens one page large. What is put there can be dragged, made larger or smaller, and moved with the arrow keys.

**Make smaller** works out up to three sizes and shows what each comes to before anything is saved. A limit in the question marks the clearest size that fits, or the page says that none does.

**Page numbers** go at the bottom in the middle, at the bottom right or at the top right, as "2" or "2 / 9", with or without one on the first page. They follow when pages are moved, turned, added or removed, and Undo takes them off.

**Save as pictures** makes one picture of each page, or only of the chosen ones, with everything that was put on them: JPEG at 200 dots to the inch, or PNG at 300 for printing. One page goes through the save window. Several go into one folder that is chosen once, as "Lease page 01.jpg" and so on, and never replace a file that is there. On a phone they go to Downloads. **Stop** keeps what is already saved.

**Watermark** puts light words such as DRAFT across every page from corner to corner. They follow when pages are turned or added, and Undo takes them off. They are not taken along into Writer.

**Black out words** finds what is typed on every page, or all email addresses, phone numbers or account numbers, says how often it is there, and puts a black box on each place. **Draw by hand**, or **Black out** on a single page, draws boxes with the mouse or a finger. A page with a box is saved as a picture at 200 dots to the inch, so the words under it are not in the new file. The other pages keep their words. What those do not show themselves, such as the pictures of the blacked out page or the page a link led to, is left out too, and so is the title of the file. The same goes for pages that were removed, except in a rare file that cannot be followed.

**In a scan** the same works. Pages that are pictures, also ones that lie crooked, sideways or upside down and ones with only a line such as "Scanned with" under them or with words a scanner laid there unseen, are read on the device by the same reader as in [Photos](PHOTOS.md), a few seconds for each. The page says which one it is reading, **Cancel** stops it, and what was read is kept until **Start over**, so the next words are found at once. Letters a reader mixes up, such as 0 and O or 1 and l, count as the same there. The boxes are a little larger than in typed text, and the page names the ones that were hard to read.

**In a picture on a typed page**, such as a note that was photographed, a screenshot or the head of a firm's paper, the words are read and covered as well. Only the pictures are read, not the typed words around them, and one that stands on every page is read once. When the pictures can't be read, the page names the pages they are on.

**Lock with a password** saves a copy that opens only with the password that was typed twice. Whoever has it can also print and copy. To take a password off, open the file here with it and press **Save PDF**.

## Going on by talking (PAPER-TALK-1)

With pages on the page, the next sentence is about them: "turn the second page",
"delete pages 2 and 4", "keep only pages 1 to 3", "put the last page first", "swap
pages 1 and 2", "how many pages", "sign it", "put a password on it", "undo that",
"save it". A page that is not there is told. A watermark on every page is not
something she can do, and she says so.

## As people really ask (PAPER-REAL-1)

`ui/paper-real.mjs` reads what people say in passing and hands on a sentence the
older readers know, or a wish the page carries out itself: "I need to sign this
lease", "where do I sign", "put today's date next to it", "a bit bigger", "number
the pages, bottom right", "take out the blank page", "save just page 2", "email it
to my landlord". A signature, date or tick is put down and waits to be dragged, as
it always was. Nothing is saved or sent by itself. `tests/paper-real-browser.mjs`
signs, dates, numbers and saves a lease by talking, on a PC and a phone.

- A file that was added just now is the one that is meant, not the one on the page.
- What she cannot do is said plainly: add an empty page, copy a page, take the
  colors out, print a PDF from here.
- English only. The sentences on the page are in all six languages.

## What is kept

Nothing on disk. Files are read into memory, the work stays there until **Start over** or until Athena closes, and what is saved is always a new file. Nothing is sent anywhere. A password is gone from the page as soon as the file is saved, and Athena cannot bring it back.

## Forms (PDF-FORM-1)

**Write or sign** opens a page, and the boxes of a form on it can be pressed: write in one, tick one, choose from its list, or press the box for a signature and sign. Enter and Tab go to the next one. A box too small to write in comes closer first. What was filled in before can be changed. Each box is one step for **Undo**. A form that is only printed lines has no boxes: use **Write**, **Tick** and **Today's date** there.

`ui/pdf-form.mjs` holds all of it. The answers belong to the file, by the field's name, so a field that stands on two pages is filled in on both. PDF.js draws them through its own store of answers, pdf-lib writes them into the form before it becomes part of the page. Two things real forms do: a box to tick often says nothing about how it looks when it is empty (an empty picture is put in, or the form could not be saved as part of the page), and words its letters cannot write (Greek, Chinese) turn that page into a picture, as it was seen.

## Limits

- The signature is a picture, like one on paper. It is not a certificate, and a file that carried a digital certificate loses it when it is saved anew.
- The fields of a form are filled in where they stand (see Forms) and become part of the page when the file is saved, so nobody can change them in the new file. A form that reckons or checks by itself (a script in the PDF) does not do so here.
- Links between pages, bookmarks and attachments of the old files are not carried over.
- A file its maker locked against changes opens only with the maker's password. A file with an opening password is saved without one.
- The lock is AES-256, as PDF 2.0 describes it. Acrobat Reader, Edge, Chrome, Firefox and Preview open it; a very old reader may not. It is as strong as the password.
- A watermark is a word on the page, not protection: a PDF editor can take it out. One that was already in a file cannot be taken out here, and a logo cannot be used as one.
- Black out does not find a name that is spelled in another way, and not words in a picture smaller than about a centimetre or drawn as shapes. In a scan or another picture it can misread or miss words, handwriting above all, and it reads Latin letters only; for others the page says that it can't search there. A scan that brings its own hidden text is searched by that text, as good as the scanning program made it. Look through the pages before you send the file. Its name may still hold what was covered, and your own file keeps everything.
- A page with a black box can no longer be searched or copied from, because it is a picture.
- Pictures that lie inside a page are not taken out one by one: the whole page becomes the picture. A poster is drawn with at most 4,000 (JPEG) or 5,000 (PNG) dots on its long side.
- A number is put on top of the page, so a page that already has one there shows both. Choose another place then. Numbers that are already in a file cannot be taken out.
- Making a file smaller draws its pictures anew with fewer dots. Words stay words. Pictures in print colours (CMYK), JPEG 2000, black-and-white fax pictures and ones with a small palette are left as they are, and a file of words alone hardly shrinks. At the smallest size the small print of a scan can be hard to read.
- Together at most 80 MB and 500 pages.

## How it works

- `ui/pdf-pages.mjs` is the work on the files, with [pdf-lib in Cantoo's maintained version](https://github.com/cantoo-scribe/pdf-lib) (MIT, 2.11.1, `ui/vendor/pdf-lib`). A photo becomes a PDF of one page in the photo's own shape.
- `ui/pdf-view.mjs` and `ui/pdf.css` are the page. PDF.js draws it, with its own fonts and its readers for scanned pictures. Both libraries load when a file is first opened.
- `ui/pdf-smaller.mjs` finds the pictures in the finished file and puts smaller JPEGs in their place, drawn by the page's own canvas. A picture is only replaced when that saves a fifth of it.
- `ui/pdf-hide.mjs` finds words to the letter in PDF.js's list of drawing orders. `keepOnly` in `ui/pdf-pages.mjs` follows what the pages that stay draw and empties the rest of the file. When it cannot follow a page, that page is saved as a picture too. For a scan, `lettersRead` there makes the same kind of letters from what `ui/text-reader.mjs` read; its model tells the middle of each letter. `pictureParts` there finds the pictures on a typed page; the view draws each on white of its own and remembers by its dots what was read.
- `ui/pdf-source.mjs` holds the sentences that open it.
- Letters outside the PDF's own Helvetica (Greek, Chinese) are put in as a picture of themselves.

## Proofs

- `node --test tests/pdf.test.mjs`: the order of pages, where words land on a turned page, forms, passwords, sentences, translations. The files are read back with PDF.js.
- `NODE_PATH=$(npm root -g) node tests/pdf-browser.mjs <folder>`: the real page on a PC and a phone. The files it saves can be opened with any reader.
- `node --test tests/pdf-smaller.test.mjs` and `NODE_PATH=$(npm root -g) node tests/pdf-smaller-browser.mjs <folder>`: the same for smaller files, with a made scan whose colours are compared before and after.
- `node --test tests/pdf-form.test.mjs` and `NODE_PATH=$(npm root -g) node tests/pdf-form-browser.mjs <folder>`: a form with every kind of box filled in, by hand and by keyboard, on a PC and a phone.
- `NODE_PATH=$(npm root -g) node tests/pdf-lock-browser.mjs <folder>`: a password and page numbers, by asking and by pressing, on a PC and a phone.
- `NODE_PATH=$(npm root -g) node tests/pdf-pictures-browser.mjs <folder>`: pages as pictures and a watermark, by asking and by pressing, on a PC and a phone. The saved pictures are opened and measured.
- `node --test tests/pdf-hide.test.mjs` and `NODE_PATH=$(npm root -g) node tests/pdf-hide-browser.mjs <folder>`: blacked out words, with the saved file opened up and searched for them.
- `NODE_PATH=$(npm root -g) node tests/pdf-scan-browser.mjs <folder>`: the same in a scanned file, with the real reader, one page crooked and one upside down. The saved file is drawn again and looked at.
- `NODE_PATH=$(npm root -g) node tests/pdf-picture-words-browser.mjs <folder>`: the same for pictures on typed pages, one of them on its side, with the real reader.
- Not yet tried on a real Windows PC or phone, and not with a pen.
