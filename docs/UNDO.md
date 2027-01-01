# Taking it back

"Undo that", "put it back" and "take that back" right after Athena did something
put things back as they were. English only.

- **Notes** (NOTE-BACK-1, `noteBefore` in `ui/app.js`): what she kept, changed or
  forgot. "Forget the gate code" also sets aside the chats it was said in, so she
  does not tell it from there; taking it back brings those along.
- **Pages** (UNDO-1, `keepStep` and `stepBack` in `ui/app.js`): greeting cards, QR
  codes, graphs, the wheel, the metronome, text size, captions and contrast, step
  by step. A new tool calls `keepStep(t, run, then)` right after its answer: `run`
  puts it back and returns her words, `then` gives the new answer what the next
  sentence leans on. Tools with an undo of their own (lists, reminders, calendar,
  spending, invoices, posters, flash cards, beats) keep it.
- **Start over** (START-OVER-1, `startsOver` in `ui/page-next.mjs`, `startOver` in
  `ui/app.js`): "start over", "clear it" and "throw it away" empty the page she
  just opened or changed, and "undo that" has it back.
- **All of one kind** (FORGET-KIND-1, `parseForgetKind` in `ui/privacy.mjs`):
  "delete all my bills" opens the Privacy page at the bills. Nothing is deleted by
  the sentence. A new kind in `KEPT` needs its words in `NAMED`.
- **Nothing to take back**: she says so. Her model would have said "done".
- In the video page "Start over" takes a second press, as it does for scans.

Tests: `tests/take-it-back.test.mjs`. Not yet tried on a real PC or phone.
