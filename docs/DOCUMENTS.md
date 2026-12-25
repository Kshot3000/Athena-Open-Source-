# Asking about a document

Press **+**, then **Ask about a document**, and choose a PDF, Word (.docx) or
text file. Ask in plain words: "can I have a dog?", "when is this due?",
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
2. `ui/document-passages.mjs` picks what the question needs. A short document
   is sent whole. In a longer one, passages that share words with the question
   are chosen, up to 9,000 bytes on a PC and less on a small phone. "Summarize
   this" takes the start and places spread through the rest.
3. Each chosen passage passes the Aegis screens for hidden instructions and
   secrets. One that fails is left out, and the answer says how many were.
4. Files in shared folders come through `tool_read_document`, which has the
   same folder and name checks as every other read.

## Limits

- Scanned pages are pictures. They are read by the text reader in
  [PHOTOS.md](PHOTOS.md#copying-the-text-read-text-1), up to 60 pages, or 10 when she opens the file from a
  shared folder herself. **Stop reading** keeps what was read. Under the answer
  stands which pages came from pictures, because a letter or number can be wrong.
- Matching is by words, so a question in very different words can miss.
- A summary of a long document covers parts of it, and says so.
- 25 MB and 500 pages. No passwords, old .doc files or slides. Excel files open in [Spreadsheets](SPREADSHEETS.md).
- `search_files` does not look inside PDF or Word files, and says so.
- Tests use scripted answers. How well a real model answers is not measured.

To update PDF.js, copy `legacy/build/pdf.min.mjs`, `legacy/build/pdf.worker.min.mjs`,
`cmaps` and `LICENSE` from the `pdfjs-dist` package into
`apps/athena-aegis/ui/vendor/pdfjs`, then update the hashes in
`tests/document-text.test.mjs`.
