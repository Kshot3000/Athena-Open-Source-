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

## Going on by talking (SHEET-TALK-1)

After a sheet was opened by asking, the next sentence is about it: "put rent 1200",
"add groceries 400", "change rent to 1250", "B3 is 50", "sort it by amount", "what's
the total", "make a chart of it", "undo that". Sums under a table grow with it, and
one "undo" takes back all that one sentence did. `ui/sheet-talk.mjs`, no model.

## What it does not do

- No sorting, filters or charts yet.
- Charts, pictures, pivot tables and comments in a file are not shown, and a file saved here
  does not have them. The page says so when such a file is opened.
- `.xlsx`, `.csv` and `.tsv` up to 10 MB. No `.xls`, `.xlsm`, `.ods` or files with a password.
- Portuguese uses English function names.

## How it works

The engine is [IronCalc](https://github.com/ironcalc/IronCalc) 0.9.1 (MIT or Apache-2.0),
Rust built to WebAssembly: 2.8 MB in `ui/vendor/ironcalc`, loaded when the page opens a sheet.
`scripts/vendor-ironcalc.mjs` fetches it again and checks it.

| File | What it does |
| --- | --- |
| `ui/sheet-view.mjs`, `ui/sheet.css` | The page. Draws only the cells in sight |
| `ui/sheet-worker.mjs` | One worker for each workbook. The app's rules let WebAssembly run in a worker only, and a fault there cannot stop the app |
| `ui/sheet-engine.mjs` | The engine in plain calls |
| `ui/sheet-repair.mjs` | Adds the style parts some programs leave out, which stop the engine |
| `ui/sheet-logic.mjs` | Pure helpers and the ready sheets |
| `ui/sheet-source.mjs` | The words that open the page |

Checks: `node --test tests/sheet.test.mjs`, and
`NODE_PATH=$(npm root -g) node tests/sheet-browser.mjs` (PC, a smaller window, two phones, German).
