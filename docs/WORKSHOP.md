# Athena builds small apps and scripts

Say "make me a tip calculator app" or "write a Python script that adds up my
spending", or open Workshop from the Constellation. She writes it, runs it in a
closed box, reads what went wrong and fixes it before she calls it done. If a
problem is left after three rounds, she says so.

**While she writes** you see the code in colors and, beside it, the page as it
takes shape. That look leaves her scripts out, since half a script does nothing,
and it runs in the same closed box. A change to a longer program is shown as the
lines that go and the lines that come.

**The finished app** can be shown as wide as a phone, a tablet or the whole page,
or made as big as the window. Escape goes back, also while the app inside has the
keyboard, unless the app uses Escape itself. An app a little too tall for its
place is drawn smaller, so its buttons are in sight; a much longer one scrolls.

**What she makes.** An app is one HTML page that also opens in any browser. A
script is Python (standard library) or plain JavaScript. A script can read text
files you add, up to 2 MB each, and hand files back. You can ask for changes,
undo the last three, see the code and save it. Code in a chat answer has a Run
button that opens it here.

**How she tests.** A page is opened out of sight, its fields are filled and up
to 24 of its buttons pressed; any error is a problem to fix, and so is a page
that shows nothing. A script must end without an error within 30 seconds and
print something or make a file. That shows it runs. It does not show that every
answer it gives is right.

**What she says after a change.** Her test cannot see whether a change does what
you asked. On her small model, "count down three seconds before it starts" came
back four times out of four as a plain wait of three seconds with nothing counted
on the screen, while "make the Start button bigger" was right four times out of
four. So after a change to an app she says that it still runs without an error,
asks you to look whether it does what you asked, and names "Undo the last
change". A file that comes back with only its empty lines or line ends different
counts as no change.

**The box.** The code runs in a frame with an origin of its own that no other
part of the app shares (`src-tauri/src/workshop.rs`,
`src-tauri/src/workshop_frame.html`).

- No internet: the policy lets the frame load its own Python and nothing else.
- No app: it cannot call Athena's commands, or read chats, notes or files.
- No windows, downloads, camera or pop-ups. A file it makes is offered to you
  through the system's save window.
- A loop that never lets go is stopped after 2 seconds in a page, and a script
  after 30.
- What an app keeps for itself stays with that app, up to 100 KB.

**What is kept.** The last 30 finished ones, on this device, under
`athena.workshop.v1`. "Delete everything" on the Privacy page removes them.
Files you add are read into memory and never kept.

**The model.** Code turns ask for `long` (lib.rs): up to 4,096 tokens of answer
on a PC, a programmer's prompt instead of the persona, no tools, notes or
photos. A program longer than one answer is continued; a change to a longer one
comes back as pieces that must each fit exactly one place.

**Python** is [Pyodide](https://pyodide.org) 314.0.8 (Python 3.14) in
`ui/vendor/pyodide`, 13 MB, loaded only when a script runs. Packages such as
numpy are not included.

Code: `ui/workshop.mjs` (rules and prompts), `ui/workshop-runner.mjs`,
`ui/workshop-sandbox.mjs`, `ui/workshop-view.mjs`. Proof:
`tests/workshop.test.mjs`, `tests/workshop-browser.mjs` (escape attempts, real
Python, the view) and `tests/workshop-app.py` (the same box in the real app on
Linux). Not proven: Windows and Android.

**With the real model.** On 2026-12-22 the bundled Qwen3.5 4B wrote a Python
spending script and a tip calculator that both worked at the first try. The
calculator took 18 minutes on a busy processor without a graphics card.

## In the chat

What is said after she built something is about it: "make the button bigger", "add a reset button", "the total is wrong when I type 20 percent" go to the program as a change. "Save it", "undo that", "open it again", "run it again", "show me the code", "full screen" press what the page has. "It doesn't work" looks for the fault when one is known, and asks what happened when her own trial found none. "Can you put it on my phone" and "can I use it on my files" are answered with what is true. "Delete it" opens the page: the press stays the owner's. With a question about it ("what does it do") her brain gets the program to read.

`ui/shop-talk.mjs` reads the sentences with fixed rules, `ui/shop-does.mjs` does them. Proofs: `tests/shop-talk.test.mjs`, `tests/shop-talk-browser.mjs`. English only.
