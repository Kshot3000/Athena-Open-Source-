# Writer

Open a Word file, change it on its real pages, and save it as Word again. Everything
happens on the device, with no account and without Word.

## Try it

- "Open a Word file", "edit my Word document", "make a blank document", "open a letter template".
- Attach a `.docx` in the chat, then say "edit this document".
- "Turn this PDF into Word", "I want to edit the text in this PDF", "pdf to word", with the PDF in the
  chat or without one.
- **Explore, Files, Writer**. **PDF pages** has **Change the words**.
- A document made in the Studio has **Go on in Writer**.

## What it does

- Shows pages, headers, footers, tables, pictures and links as they are in the file.
- Typing, bold, italic, underline, colors, headings, lists, alignment, size, new pages, tables and
  pictures. Every step can be undone.
- **Ask Athena** changes the chosen words, or the paragraph the cursor is in: fix mistakes, shorter,
  friendlier, more formal, or in your own words. Her wording is shown first and goes into the
  page only after **Use this**. Undo brings your words back.
- **Find** (Ctrl+F, or Ctrl+H to replace) looks for words in the text, tables, notes, headers and footers, marks
  them on the pages and goes from one to the next. **Replace** changes the one in sight, **Replace all** the others.
- **Save as Word**, and on a PC **Print**.
- On a phone the words have their normal size and wrap at its edge, for reading and for writing. **−**
  and **+** change how large they are. **Show the page** shows it as it is on paper, **Large words** goes
  back. The title steps aside for the keyboard.

What is not touched stays as it was in the file. The original is only changed when it is
saved over. The open document is kept on the device (`athena.writer.v1`, up to 400 KB) and is
there after a restart. A larger one says that it has to be saved.

## A PDF as a Word document

A PDF only knows where each piece of text stands. Athena finds the paragraphs, headings, lists,
tables, columns, links, colors and page numbers in it and makes a new Word document. The PDF is never
changed. Pictures and drawings come along as pictures. Scanned pages are read by the text
reader; a page she cannot read comes as a picture, so nothing is silently left out.

- The look can differ: typefaces become the nearest one Word has, colored backgrounds and frames
  are left out, light words on a dark page become black, and two columns become one.
- What stands right on a page that is one large picture keeps its words, not the picture.
- The words inside a drawing stay a part of that picture. Large first letters, formulas and tables
  whose words touch can come out wrong.
- The first 200 pages, 60 of them scanned, and files up to 25 MB.
- A file with a password, or one its maker locked against changes, has to be opened and saved in
  **PDF pages** first, which asks for the password.
- The other way, Word to PDF, is only there on a PC, through **Print**.

## Going on by talking (WRITER-TALK-1)

"Add a title Summer party", "add a heading Desserts", "write: We bring cake", "add a
list: cake, ice cream and plates", "make it bold", "center the title", "replace Tom
with Dana", "delete the last paragraph", "how many words", "call it Party plan",
"undo that", "print it", "save it". What is to be written is taken as it was typed,
after "write" and a colon. "Write a poem about the sea" is for her, in the chat.

## Finding and replacing (WRITER-FIND-1)

By talking: "find the word deposit", "where does it say pets", "is there anything about parking in it", "how
many times does it say landlord", then "next" and "the one before"; "go to page 3", "go to the end"; "change every
Tom to Dana", "take out the word very". She reads the sentence and says on which page it is. "Find my keys" and
whatever else is not in the document goes on to her other tools. In a new chat, "find a word in a word file".

- Large and small letters are the same, and so are the curly quotes, long dashes and fixed spaces Word writes.
  Accents count ("schon" is not "schön"), unless the word is nowhere with the accents as typed.
- New words keep the look of the old ones: "Tenant" becomes "Renter", "TENANT" "RENTER".
- **Replace all** changes whole words first. Words that only have it inside ("Ann" in "Annual") stay, she names
  one, and a second press changes them too. By talking, only whole words are changed. One undo takes all of it back.
- At most 2,000 places at once. In a document of 45 pages, 1,800 took 4 seconds in the test container.
- Not found: words Word fills in by itself, such as page numbers and a table of contents, and words struck out
  with "track changes".
- The marks are only on the screen. They are not in the saved file and not on paper.

## What it does not do

- `.docx` and PDF only, up to 25 MB. No `.doc`, `.odt`, `.rtf` or files with a password. The page says how to
  save those as `.docx` first.
- Fonts that a file asks for and the device does not have are replaced on the screen, so a line
  may break elsewhere than in Word. The file keeps its own fonts.
- With large words on a phone there are no page numbers, because the pages are not those of the paper.
  Columns of a newspaper stand under each other, and far indents come closer. A table whose words
  need more room is pushed aside with a finger. A large picture that floats beside the words can be cut
  at the edge: **Show the page** has all of it. Choosing a picture to change its size needs a mouse.
- Her changes work in one paragraph at a time, and not across a picture or a note.
- Never tried yet: a saved file in Microsoft Word itself, a real PC, a real phone.

## How it works

The engine is the core of [DOCX Editor](https://github.com/eigenpal/docx-editor) 2.46.0
(Apache-2.0), 6.9 MB in `ui/vendor/docxedit`, loaded when a document is first opened. Only the free core
is used, none of the project's Pro, PDF or telemetry packages. `scripts/build-docxedit.mjs` fetches it
again, checks it and changes a few things: pictures are shown as data addresses, a link is
handed to the app, which asks before it opens a website, and on a phone the drawing asks
`ui/writer-phone.mjs` how wide the page, a table, a picture and an indent may be. That is only for the
screen; the document knows nothing of it, and the browser test compares the sizes in the saved file.

- `ui/writer-source.mjs`: when it is asked for, and what she says.
- `ui/writer-logic.mjs`: files, sizes, the ready pages, what she is asked about chosen words.
- `ui/writer-phone.mjs`: large words on a phone.
- `ui/writer-follow.mjs`: the page goes along with the cursor (WRITER-FOLLOWS-1): while writing, after a
  paste, with the arrow and page keys, after Undo, and when a phone's keyboard opens. It stays where it is
  once the page is moved by hand.
- `writer.css`: pages out of sight are neither styled nor laid out (LONG-PAPER-1), because the engine
  draws all of them. With 35 pages a letter took five times as long without it.
- `ui/writer-talk.mjs`: the next sentence to an open document.
- `ui/writer-find.mjs`: where words stand, what takes their place, and how it is asked for.
- `ui/writer-view.mjs`, `ui/writer.css`: the page.
- `ui/pdf-layout.mjs`: from places on a page to paragraphs, lists and tables. `ui/pdf-word.mjs`: reads
  the PDF with PDF.js and writes the Word file with the Studio's docx library.
- `tests/pdf-word.test.mjs`, and `tests/pdf-word-browser.mjs` in a real browser, with the real text reader.
- `tests/writer.test.mjs`, and `tests/writer-browser.mjs` in a real browser.
