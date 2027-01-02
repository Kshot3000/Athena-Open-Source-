# Studio

Say "make slides about tides", "write a guide to house plants" or "make a budget
spreadsheet". Athena plans it, writes it one piece at a time in front of you,
and saves a real PowerPoint, Word or Excel file. Everything happens on the
device: the local model writes, the app draws and saves.

## Using it

- With a PDF or Word file attached to the chat, she writes from that file and
  says so. "This" with no file means her last answer. "Write a report on" a
  topic with nothing attached is a [long job](LONG_JOBS.md), which searches the web.
- Slides and documents about a subject ("make 4 slides about volcanoes") are written
  from its Wikipedia article: the one on this device, else the one on the internet
  when Web access is on. The side and the last line name the article. Years and
  sizes it does not give are left out (`ui/topic-source.mjs`). Plans, letters,
  stories and anything of your own are written without it.
- "Turn that into a Word document" takes her last answer word for word, without
  asking the model again. **Save or send** under any answer does the same with
  one press, and makes an Excel sheet of its longest table. Bold, links, boxes to
  tick, line breaks and lists inside lists are kept, on the page and in the file.
- Press any words to change them. **Rewrite it** takes an instruction for one
  slide or section. Slides have four looks and five layouts. Three of
  the looks stand in a place of their own (SLIDES-3D-1): a marble colonnade by
  night, by day and by the sea, drawn by `release/abilities/slides.py` into
  `ui/assets/slides`. The PowerPoint file holds the same pictures.
- **Present** fills the window. **Athena presents** reads the speaker's words
  in her own voice and moves on by herself.
- Packing lists, shopping lists, budgets, workouts, chores, meal plans and a few
  more get columns the app knows (`ui/sheet-shapes.mjs`); she writes the rows.
- In a spreadsheet, columns worked out from others and the totals are real
  formulas. Figures nobody gave her are left empty for you.
  A home budget with an income ("a budget for 4,800 a month") is filled in with the
  usual shares of US households (Bureau of Labor Statistics, 2025; `USUAL` in
  `ui/studio-source.mjs`, look again each October), and bills you name are kept.
  **Go on in Spreadsheets** opens it to work on ([SPREADSHEETS.md](SPREADSHEETS.md)).
- **3D scene** builds in Blender ([BLENDER.md](BLENDER.md)).
- A finished video or 3D film goes on to **Edit videos** ([VIDEO_EDITOR.md](VIDEO_EDITOR.md))
  for cutting, music and her voice.
- The last 12 are kept on this device until you delete them.

An Excel file keeps the money sign its figures came with ($1,250.00, in totals too), shares
are real percentages, and a column with a zip code such as 02134 in it stays a column of codes.

## Going on by talking

Right after the Studio made something, the next sentence is about it
(STUDIO-TALK-1, `ui/studio-talk.mjs`).

- A sheet: "make the rent 1400", "we spent 550 on groceries", "add pets 50",
  "add 25 to pets", "remove insurance", "add a column for due dates", "biggest
  first", "what's the total", "how much is left", "what costs the most". Fixed
  rules do these, no model, so the sums are right.
- Slides and documents: "remove the last slide", "make slide 2 simpler", "make it
  shorter", "translate it into Spanish", "call it Mountains of Fire", "how many
  slides are there". What needs writing goes to her model, piece by piece.
- "Undo" takes the last change back.

A cover letter is not a Studio document: she writes it in the chat, as a letter. Work
you did not tell her about stands there as a blank, not as a claim.

### As people really ask (STUDIO-REAL-1)

About 190 everyday sentences were said to finished slides, a document and a sheet, and then
65 more in other words. What a small model had to guess before, the app now knows or does:

- **Slides:** "what should I say on slide 2", "how long will it take", "slide 2 and 4 should be
  switched", "take slide 5 out", "rename slide 2 to ...", "turn slide 4 into steps", "add a slide
  after slide 2 about gravity", "make it blue", "start the presentation".
- **Documents:** "combine the two sections", "take out the last sentence", "add my phone number
  555-1234 at the bottom", "make it fit on one page", "make a copy".
- **Sheets:** "which costs the most" means the worked-out cost, "add 8 percent tax", "what if
  boards were 12 each" (only asked, nothing changes), "we bought the boards", "what do we still
  need to buy", "lowes for the rest", "swap quantity and price".
- **Empty sheets** to print and fill in by hand: a sign-in sheet, phone list, mileage log,
  inventory, work schedule, health log, donations.
- **Your own figures**: "make a spreadsheet of my workout monday 30 minutes tuesday 45" is filled in
  at once, with no model. The questions and changes of [SPREADSHEETS.md](SPREADSHEETS.md)
  (SHEET-REAL-1) work here too, and "a sheet for my employees' hours" works out the pay.
- **Files:** "save it to my desktop", "print it", "make it a PDF", "send it to my phone".

Left to her model on purpose: what needs judgment, such as "is there anything missing". She gets
the work itself with the question. "I forgot my password", said beside an open sheet, is no row.

`ui/studio-real.mjs` reads the sentence and changes nothing, `ui/studio-does.mjs` does it and
answers. Both load after the home screen. Proof: `tests/studio-real.test.mjs` and
`tests/studio-real-browser.mjs`.

## How it works

- `ui/studio-source.mjs`: recognises the request, writes the prompts, reads
  the replies. A small model writes one good slide, not a good deck, so each
  piece is its own question. A reply that cannot be read is asked for once
  more and then reported, never filled in.
- `ui/studio-layout.mjs`: each slide is a list of boxes in inches. The preview
  and the PowerPoint file are drawn from the same list.
- `ui/studio-files.mjs`: PptxGenJS, docx and write-excel-file (all MIT) write
  the files. They load when you save, not before.
- `src-tauri/src/made_file.rs`: the only way out. The page gives a name and
  bytes; the system's save window decides where. On Android the file goes to
  Downloads.

## Limits

- The model can be wrong about facts, and the Studio says so beside every work.
- Five or six steps with long words stand in two rows (`stepsTwice` in `ui/studio-layout.mjs`), and the
  columns of a table in a Word file are as wide as what stands in them (FILES-SEEN-1).
- Files were opened in LibreOffice and checked by the tests. Microsoft Office,
  Windows' save window and Android's Downloads have not been tried yet.
- English prompts only. Slides have no pictures yet.

Proof: `NODE_PATH=$(npm root -g) node tests/studio-browser.mjs <folder>` in
`apps/athena-aegis`. Set `ATHENA_LLM=http://127.0.0.1:8099` to use the real model
behind a llama.cpp server.

### She speaks of herself as "I" in the chat (HERSELF-1)

The line under the work is written about her: "She needs her camera first". The same line goes into the chat when a piece does not work out, and there `herself` in `ui/studio-source.mjs` turns it into "I need my camera first". Write a new line for the page with "she" and "her"; the chat follows by itself. The chat line is English, like everything else the Studio says in the chat.
