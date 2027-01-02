# Spreadsheets

Open an Excel or CSV file, change it, and save it as Excel again. The formulas
work themselves out. Everything happens on the device, with no account.

## Try it

- "Open an Excel file", or drop an `.xlsx` on the window. Added with the "+" it stays in the chat to be asked about ([DOCUMENTS.md](DOCUMENTS.md)), with **Open in Spreadsheets** beside it.
- "Make a blank spreadsheet", "make a sheet to split our trip costs", "open a time sheet".
- **Explore, Files, Spreadsheets**. Three ready sheets: monthly budget, shared costs, hours and pay.
- A sheet made in the Studio has **Go on in Spreadsheets**.
- **Ask Athena** brings what is in the sheet into the chat, to ask about it.

## What it does

- Typing, copying to and from other programs, filling down, bold, italic, money, percent and colors.
- **Add up** and **Average** find the numbers above or beside the cell.
- **Sort** puts the rows of the table around the chosen cell in order, by any of its columns:
  *Oldest first*, *Largest first* or *A to Z*, whatever the column holds.
- **Find** (Ctrl+F) goes from place to place where words or a number stand.
- Rows, columns and sheets can be added and removed. Every step can be undone.
- A formula with no answer says why in plain words.
- On a PC the keys are those of Excel (arrows, F2, Ctrl+C, Ctrl+Z, Ctrl+Home). On a phone,
  a press chooses a cell, a second press writes in it, and the dot at the corner chooses more.
- Function names and number signs follow the language: `=SUMME(B2:B3)` and `1500,5` in German.

The open sheet is kept on the device (`athena.sheet.v1`, an Excel file up to 400 KB) and is
there after a restart. A larger one says that it has to be saved. The original file is only
changed when it is saved over.

## Cells as they were written (CELLS-AS-WRITTEN-1)

A zip code "01234", a phone number "+1 555 201 3344", a card number of 16 digits, a code
like "12E4" and a line such as "- milk" stay as they are, typed, pasted or read from a CSV,
and in the saved Excel file. A CSV or a pasted table with the other country's decimal sign
("1.250,00" on a PC set to the United States) is read as the same figures.

## Times, days and looks (SHEET-TIMES-1)

- "9:00", "5:30 pm", "7am", "26:15", "Nov 3, 2026", "3 November" and "11/3/2026 2:30 PM" are times and
  days, typed, pasted or read from a CSV. Without a year it is this year. "3:5", "1/2", "Room 12" stay words.
- The engine gives a worked-out cell the look of the first cell it came from. Where that is wrong it is put
  right: a length of time is `8:30` (also over 24 hours), days between two dates are a number, hours times 24
  times pay is the pay. Only for cells without a look of their own. `answerLook` in `ui/sheet-when.mjs`.
- "8:30" in a cell that shows decimals (`0.00`), as in the ready sheet for hours and pay, is 8.50 hours.
- A cell with a look and nothing in it shows nothing.
- WRAP-GROWS-1: a row is as high as its wrapped words where the file gives no height. Only on the
  screen; nothing is written into the file.
- ROOM-FOR-NUMBERS-1: a number that is a little too wide loses decimals (only an unrounded one), then gets
  letters down to 74 percent, then `####`.
- Checks: `tests/sheet-when.test.mjs`, `tests/sheet-times-browser.mjs`.

## Going on by talking (SHEET-TALK-1)

After a sheet was opened by asking, the next sentence is about it: "put rent 1200",
"add groceries 400", "change rent to 1250", "B3 is 50", "sort it by amount", "what's
the total", "make a chart of it", "undo that". Sums under a table grow with it, and
one "undo" takes back all that one sentence did. `ui/sheet-talk.mjs`, no model.

## As people talk about a sheet (SHEET-REAL-1)

About 250 everyday sentences were said to four kinds of sheets. `ui/sheet-real.mjs` reads them, with no model:

- **Questions**: "how much is rent and food together", "which ones are over 400", "what percent is rent", "what's left
  from 2500", "how much would that be a year", "split the rent 3 ways", "who worked the most", "who is missing hours".
- **Figures that changed**: "gas went up to 140", "double the food", "everything went up 5 percent", "give everyone a
  dollar raise", "Anna worked 2 more hours", "add internet 60 and phone 45". Cells that are worked out are never written
  over, and the sum under the table takes in every new line.
- **Lines**: "delete row 3", "put gas under rent", "swap food and gas", "add a row at the top".
- **Under the table**: "add a total", "add 8 percent tax", "take 10 percent off". These are formulas. With a line for
  income the last line is "Left over", not a total that adds pay and bills.
- **Looks**: "make the top row bold", "make the rent red", "show the cents", "make the columns wider", "freeze the top row".
- **An empty sheet** takes its first words: "rent 1200 food 450", "the columns are name, hours and pay", "Anna worked 40 hours at 18".
- "Save it as June costs", "print it" (PC), "make a chart of the hours".

What is only told in passing is no line: "dinner at 7", "the store opens at 9", "his fever is 102", "my rent is too high".
Checks: `tests/sheet-real.test.mjs` (the real engine; every change is taken back again), `tests/stage-sheet-browser.mjs`.

## Sorting and finding (SHEET-SORT-1)

Whole rows change places, with their colors and number formats, in one step that
**Undo** takes back. A title, the names of the columns and a total at the foot stay
where they are; *The top row stays on top* changes that by hand. Days go by the
calendar, also where a file wrote them as words ("13/02/2026"). Empty cells come last.
A formula keeps the cells it used, so every row shows what it showed before.

Nothing is changed, and the page says why, where cells are joined or a formula adds
up only some of the lines. A formula outside the table that points to one of its rows
stays as it is, as in Excel, and the page says to check it.

By talking: "sort it by date, newest first", "sort by shop and then by amount", "the other
way around", "find the pharmacy", "next one", "go to row 200". She reads up to 20,000
rows or 200,000 cells; for a longer sheet she says so instead of adding up a part of it.

Sorting 20,000 rows takes about 3 seconds in the container.

## What it does not do

- No filters. A chart is made by asking, not on the page.
- Charts, pictures, pivot tables and comments in a file are not shown, and a file saved here
  does not have them. The page says so when such a file is opened.
- `.xlsx`, `.csv` and `.tsv` up to 10 MB. No `.xls`, `.xlsm`, `.ods` or files with a password.
- Portuguese uses English function names.

## How it works

The engine is [IronCalc](https://github.com/ironcalc/IronCalc) 0.10.0 (MIT or Apache-2.0),
Rust built to WebAssembly: 2.8 MB in `ui/vendor/ironcalc`, loaded when the page opens a sheet.
`scripts/vendor-ironcalc.mjs` fetches it again and checks it.

| File | What it does |
| --- | --- |
| `ui/sheet-view.mjs`, `ui/sheet.css` | The page. Draws only the cells in sight |
| `ui/sheet-worker.mjs` | One worker for each workbook. The app's rules let WebAssembly run in a worker only, and a fault there cannot stop the app |
| `ui/sheet-engine.mjs` | The engine in plain calls |
| `ui/sheet-sort.mjs` | Tables, their order, finding words, and how both are asked for |
| `ui/sheet-when.mjs` | Times and written days, and the looks of what is worked out from them |
| `ui/sheet-repair.mjs` | Adds the style parts some programs leave out, which stop the engine |
| `ui/sheet-logic.mjs` | Pure helpers and the ready sheets |
| `ui/sheet-source.mjs` | The words that open the page |

Checks: `node --test tests/sheet.test.mjs tests/sheet-sort.test.mjs`, and with
`NODE_PATH=$(npm root -g)`: `node tests/sheet-browser.mjs` (PC, a smaller window, two phones, German)
and `node tests/sheet-sort-browser.mjs`.
