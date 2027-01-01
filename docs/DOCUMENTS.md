# Asking about a document

Press **+**, then **Ask about a document**, and choose a PDF, Word (.docx),
Excel (.xlsx), CSV or text file. Ask in plain words: "can I have a dog?", "when is this due?",
"summarize this". The document stays with the conversation until **×** is
pressed. In a shared folder she can open one herself: "what is the rent in my
lease?"

## In the app

- Under each answer is what she was given to read, with its page or heading.
- If she names a page she did not read for that answer, the app says so.
- The file is read on the device. Its text is held in memory with the
  conversation and is never written to kept conversations.

## How it works

1. `ui/document-text.mjs` takes the text out. PDF pages are read by
   [PDF.js](https://github.com/mozilla/pdf.js) (Apache-2.0) in a worker that is
   stopped after a minute. Word files are unzipped and read by the app itself.
   Scripts, macros, links and pictures in a file are never run or opened.
   Text files may be UTF-8, UTF-16 (Notepad's "Unicode") or in the old Windows
   letters, as Excel writes a CSV. WordPad files (.rtf) lose their codes
   (`decodeText` and `rtfText` in `ui/document-source.mjs`; the same in
   `decode_text`, `src-tauri/src/agent_tools.rs`).
2. `ui/document-passages.mjs` picks what the question needs. A short document
   is sent whole. In a longer one, passages that share words with the question
   are chosen, up to 9,000 bytes on a PC and less on a small phone. "Summarize
   this" takes the start and places spread through the rest.
3. Each chosen passage passes the Aegis screens for hidden instructions and
   secrets. One that fails is left out, and the answer says how many were.
4. Files in shared folders come through `tool_read_document`, which has the
   same folder and name checks as every other read.

## Excel and CSV files: figures over every row (TABLE-ASK-1)

"How much did I spend on groceries?", "and in November?", "who still owes me?",
"how much per month?", "what was my biggest purchase?", "how many hours did I
work?": these are worked out by the app over every row of every sheet, never
guessed by her model, which has room for a few pages only. The answer says which
rows were counted ("Counted where “Category” says Groceries").

- `ui/table-file.mjs` reads the file. An Excel file goes through the engine of
  [Spreadsheets](SPREADSHEETS.md) in its worker, hidden sheets left out. Sheets
  with the same headings (one for each month) count as one table; any other sheet
  is asked on its own.
- `ui/table-read.mjs` finds the headings below a title, leaves out total rows,
  decides comma or point, day or month first, and which sign is money spent:
  debit and credit columns, charges above or below zero. `byMonths` turns a budget
  with the months across the top into rows.
- `ui/table-ask.mjs` reads the question. What names something the file does not
  have, or asks for another thing ("remind me", "what is 20% of 340"), goes on to
  the other tools and then to her model.
- Her model gets the sums as well (`tableFacts`) and is told not to add up the few
  rows it sees. Questions in other languages go this way.
- **Open in Spreadsheets** beside the file, or "open it in Spreadsheets", opens it
  to be changed. A file dropped on the window opens there right away.
- Limits: 10 MB for Excel, 25 MB for CSV, 400,000 cells. Two sheets are not
  matched with each other. Amounts in several currencies are not converted.
- Tests: `tests/table-ask.test.mjs`, in the page `tests/table-ask-browser.mjs`.

## When a file is not what it seems (FILES-AS-THEY-ARE-1)

`fileKind` in `ui/document-source.mjs` looks at the first bytes, not at the name.
`otherFile` and `pictureTrouble` turn that into one plain sentence: what the file
is, and what helps. Every tool that takes a picture opens it with `openPicture`,
so a HEIC photo from an iPhone, a TIFF, or a photo that is only half there is
explained the same way everywhere. A photo or a song added as a document goes to
the photos or the player. A new tool that opens files: use these, and write no
message of your own. Tests: `tests/files-as-they-are.test.mjs`.

## Limits

- Scanned pages are pictures. They are read by the text reader in
  [PHOTOS.md](PHOTOS.md#copying-the-text-read-text-1), up to 60 pages, or 10 when she opens the file from a
  shared folder herself. **Stop reading** keeps what was read. Under the answer
  stands which pages came from pictures, because a letter or number can be wrong.
- Matching is by words, so a question in very different words can miss.
- A summary of a long document covers parts of it, and says so.
- 25 MB and 500 pages. No passwords, old .doc or .xls files or slides.
- `search_files` does not look inside PDF or Word files, and says so.
- Tests use scripted answers. How well a real model answers is not measured.

To update PDF.js, copy `legacy/build/pdf.min.mjs`, `legacy/build/pdf.worker.min.mjs`,
`cmaps` and `LICENSE` from the `pdfjs-dist` package into
`apps/athena-aegis/ui/vendor/pdfjs`, then update the hashes in
`tests/document-text.test.mjs`.
