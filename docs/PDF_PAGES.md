# PDF pages

Combine PDFs and photos, put their pages in order, turn or remove some, write on a page and sign it. Ask for it in the chat, by voice or by typing, or open **PDF pages** under **Files**. On the PC and on the phone.

- "Combine two PDFs", "Turn my photos into a PDF"
- "Sign a PDF", "I need to sign this contract"
- "Fill in a PDF form", "Put the date on a PDF"
- "Remove a page from my PDF", "Split a PDF"

Press a page to choose it. With a mouse, pages can be dragged into order; **Move earlier** and **Move later** do the same with a finger or the keyboard. **Write or sign** opens one page large. What is put there can be dragged, made larger or smaller, and moved with the arrow keys.

## What is kept

Nothing on disk. Files are read into memory, the work stays there until **Start over** or until Athena closes, and what is saved is always a new file. Nothing is sent anywhere.

## Limits

- The signature is a picture, like one on paper. It is not a certificate, and a file that carried a digital certificate loses it when it is saved anew.
- The fields of a form become part of the page, with what was filled in. Write on them with **Write**.
- Links between pages, bookmarks and attachments of the old files are not carried over.
- A file its maker locked against changes opens only with the maker's password. A file with an opening password is saved without one.
- Together at most 80 MB and 500 pages.

## How it works

- `ui/pdf-pages.mjs` is the work on the files, with [pdf-lib in Cantoo's maintained version](https://github.com/cantoo-scribe/pdf-lib) (MIT, 2.11.1, `ui/vendor/pdf-lib`). A photo becomes a PDF of one page in the photo's own shape.
- `ui/pdf-view.mjs` and `ui/pdf.css` are the page. PDF.js draws it, with its own fonts and its readers for scanned pictures. Both libraries load when a file is first opened.
- `ui/pdf-source.mjs` holds the sentences that open it.
- Letters outside the PDF's own Helvetica (Greek, Chinese) are put in as a picture of themselves.

## Proofs

- `node --test tests/pdf.test.mjs`: the order of pages, where words land on a turned page, forms, passwords, sentences, translations. The files are read back with PDF.js.
- `NODE_PATH=$(npm root -g) node tests/pdf-browser.mjs <folder>`: the real page on a PC and a phone. The files it saves can be opened with any reader.
- Not yet tried on a real Windows PC or phone, and not with a pen.
