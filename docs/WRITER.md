# Writer

Open a Word file, change it on its real pages, and save it as Word again. Everything
happens on the device, with no account and without Word.

## Try it

- "Open a Word file", "edit my Word document", "make a blank document", "open a letter template".
- Attach a `.docx` in the chat, then say "edit this document".
- **Explore, Files, Writer**.
- A document made in the Studio has **Go on in Writer**.

## What it does

- Shows pages, headers, footers, tables, pictures and links as they are in the file.
- Typing, bold, italic, underline, colors, headings, lists, alignment, size, new pages, tables and
  pictures. Every step can be undone.
- **Ask Athena** changes the chosen words, or the paragraph the cursor is in: fix mistakes, shorter,
  friendlier, more formal, or in your own words. Her wording is shown first and goes into the
  page only after **Use this**. Undo brings your words back.
- **Save as Word**, and on a PC **Print**.
- On a phone the page is a little larger while you write, and the title steps aside for the keyboard.

What is not touched stays as it was in the file. The original is only changed when it is
saved over. The open document is kept on the device (`athena.writer.v1`, up to 400 KB) and is
there after a restart. A larger one says that it has to be saved.

## What it does not do

- `.docx` only, up to 25 MB. No `.doc`, `.odt`, `.rtf` or files with a password. The page says how to
  save those as `.docx` first.
- Fonts that a file asks for and the device does not have are replaced on the screen, so a line
  may break elsewhere than in Word. The file keeps its own fonts.
- Her changes work in one paragraph at a time, and not across a picture or a note.
- Never tried yet: a saved file in Microsoft Word itself, a real PC, a real phone.

## How it works

The engine is the core of [DOCX Editor](https://github.com/eigenpal/docx-editor) 2.46.0
(Apache-2.0), 6.9 MB in `ui/vendor/docxedit`, loaded when a document is first opened. Only the free core
is used, none of the project's Pro, PDF or telemetry packages. `scripts/build-docxedit.mjs` fetches it
again, checks it and changes two things: pictures are shown as data addresses, and a link is
handed to the app, which asks before it opens a website.

- `ui/writer-source.mjs`: when it is asked for, and what she says.
- `ui/writer-logic.mjs`: files, sizes, the ready pages, what she is asked about chosen words.
- `ui/writer-view.mjs`, `ui/writer.css`: the page.
- `tests/writer.test.mjs`, and `tests/writer-browser.mjs` in a real browser.
