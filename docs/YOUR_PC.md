# Your PC: find files, tidy folders, open apps (PC-WORK-1)

Windows only. Ask in the chat, or open **Your PC** from the menu or its orb.

| Say | What happens |
| --- | --- |
| "find the lease pdf from March" | She looks by name, folder, kind, date and the words inside text and Office files, then lists the best matches with an Open button. |
| "show my downloads", "what did I download today" | The files in that folder, the last to arrive first. |
| "what's taking up space on my computer", "find the biggest videos" | The largest files in the folders she may use, with their sizes. |
| "where is it", "open its folder", "show me the rest" | After a search: where the file is, its folder behind the same card, and the results after the first eight. |
| "how big is it", "the older one", "what does it say about pets", "read it to me" | After a search: about the file just spoken of. A text, Word or PDF file is opened and read by her model. |
| "only the PDFs", "no, the one from 2022", "photos from Christmas", "files bigger than 100 MB", "downloads older than a year" | The search is made again with that in it. |
| "how many PDFs do I have" | She counts what she may look at, and says "at least" when it was too much for one go. |
| "tidy my downloads", "organize my desktop by month" | A card lists every move. After a yes, loose files go into subfolders. |
| "put all the screenshots on my desktop into a Screenshots folder" | The same card, for matching files only. |
| "undo that tidy" | A card lists what goes back, then the files return. Works after a restart too. |
| "open Spotify", "open the second one" | A card names the app or file. After a yes, it opens. |

These work without the model. The model can also ask for them, with the tools
`find_files`, `tidy_folder` and `open_on_pc`, behind the same cards.

On the phone she reaches no files, and says so instead of leaving it to her model.

## How a request is read (FIND-WORDS-1)

- `wanted` in `ui/pc-work.mjs` decides whether a sentence is about files on this PC. A word that can only be a
  file ("pdf", "spreadsheet", "budget.xlsx") is enough. "Photos" or "videos" also need "my", a day, a folder or
  a size, so "show me photos of cats" still goes to her. "Find me a pdf of the constitution" asks for something new.
- `describeFind` reads days ("last Tuesday", "July 4th", "the last 30 days"), and what comes first: `largest`,
  `newest`, or in Downloads `arrived`, which also counts the day a file came into the folder.
- "The pdf I downloaded" is looked for in Downloads, then everywhere else, because it may have been moved.
- The native side returns at most 40 files. The card shows eight, and her model reads eight.
- "What's in my Music" is refused, not answered with other folders, when she was not given Music.
- She does not delete, rename, print, attach or look for doubles, and says how it is done by hand.

## The sentences after a search (PC-REAL-1)

`ui/pc-real.mjs` reads what people say once files are on the screen. It gets the files she found, the one just spoken
of and the words they were looked for with, and answers with a line, a new search, an opening (behind the usual card)
or a file to read. `pcLately` in `ui/app.js` decides how long that lasts: an answer from another tool ends it, and up
to three answers of her model after she read a file do not. A bare word ("boiler") is tried as a name only after a
search that found nothing, and only when no other tool knows it.

On the phone `phoneReal` says where the phone's own files, screenshot keys and switches are, because she reaches none of them.

## Rules

- The first request shows a native question naming the folders. The answer lasts
  until Athena closes. "Add one folder" picks any other folder; a whole drive is refused.
- Every move and every open needs a yes, even when the tool permission is Allow.
  Pressing Open beside a named file is that yes.
- The native side makes the plan and keeps it as a single-use ticket for 15
  minutes. The screen can only say "run that ticket", so what runs is what the card showed.
- She never deletes and never overwrites. A taken name becomes "name (2)". A file that
  changed after the card, or that is open, stays and is named in the answer.
- Only loose files move. Folders, shortcuts, links, hidden and system files, unfinished
  downloads, unknown types and credential-shaped names stay. Software projects are refused.
- The undo record is written before the first move. It keeps the last 10 tidies on this device.
- Apps come only from the Start menu's own list, by name, with no arguments.
- Files that can run code (programs, scripts, shortcuts, web pages, macro documents) are not opened.

## Code

`src-tauri/src/pc_files.rs` (find, tidy, undo), `src-tauri/src/pc_open.rs` (apps and
files), the `pc_*` commands in `lib.rs`, `ui/pc-work.mjs` (plain words, cards, replies),
`prepareAgentStep` in `ui/agent-tools.mjs`.

## Checks

- `cargo test --lib pc_` and `node --test tests/pc-work.test.mjs`
- `node --test tests/pc-real.test.mjs` and `node tests/pc-real-browser.mjs <folder>`: whole talks about files, on a small stand-in PC.
- `node tests/pc-work-browser.mjs <folder>` drives the real screen and the real file code
  over a throwaway folder. The folder question, model answers and final launch are scripted.
- The Rust tests also cross-build for `x86_64-pc-windows-gnu` and run under Wine.

Not proven yet: a real Windows PC (the native question, the Start menu list, OneDrive
folders), and how often the real model picks the right tool. Words inside PDFs are not
searched; a PDF is found by its name, folder and date.

## Asking about the computer itself (THIS-PC-1)

Heard by the app, never by the model (`ui/this-pc.mjs`, `src-tauri/src/this_pc.rs`):

- "read this pdf" opens the file window of *Ask about a document*.
- "print this" and "print my shopping list" lay her last answer, or the list, alone on a white page and open Windows' print window (`ui/print-sheet.mjs`, `ui/print.css`). Nothing prints until the owner presses Print there.
- "set the volume to 50", "turn the volume down", "mute the computer" change the sound Windows plays through now. While her own music is on, "turn the volume down" means the music.
- "why is my computer so slow", "how much space is left", "how much battery is left", "what is my IP address": free memory, the drive Windows is on, the time since the last restart, the battery and the address on the home network. They are measured when asked, shown, and sent nowhere. The address websites see is the router's, so she says that she does not know it.

A child's profile gets none of this.

To ask her while you work in another program, see [Ask from anywhere](ANYWHERE.md).

## The computer in a conversation (PC-REAL-2)

`ui/pc-talk.mjs` reads what people say next, and what the older readers let go. It is asked right after
`pc-real.mjs`, has no model, and hands a search, an opening, a measurement or a Windows question to the
reader that already does it.

- **A full disk.** "My computer is full", "is that a lot", "what is taking up so much space", "what can I delete", "I emptied the recycle bin" (measured again). She names what may go and deletes nothing.
- **Files just found.** Sorting by size, date or name; "what about that video"; "the newer one"; "how much is it" is read out of the file. A copy, a zip, a PDF, a wallpaper, moving several: she can't, and says how it is done.
- **Volume.** "A bit more" goes on in the direction it went, "mute it", "half".
- **Programs.** She can't close or install one, and gives the way. One that is not on the PC is said to be missing.
- **The plan on the card.** "Is anything deleted" or "what will you move" is answered on the card, which stays. Anything else still counts as a no, and only a yes or the button moves a file.
- "What can I get rid of", "what now" and "I emptied ..." belong to the disk only right after it was spoken of.
- **On a phone** `phoneTalk` gives Android's own steps, from Google's help pages.

What a later sentence can mean is kept beside her last answer (`pcTold` in `ui/app.js`), in the open chat
only. Proofs: `tests/pc-talk.test.mjs`, `tests/pc-talk-browser.mjs`.

## "How do I" about Windows (PC-HOWTO-1)

Her model knows an older Windows and mixes its menus up. `ui/pc-howto.mjs` holds the steps of Windows 11 for the things people ask most, from Microsoft's own support pages: the Wi-Fi password, a screenshot, bigger text, copy and paste, a second monitor, a printer, no sound, a stuck program, a deleted file, a fake virus warning and more.

- Where a page of Windows Settings belongs to the answer, a button under it opens that page. "Open it" and "open wifi settings" do the same. Opening a page changes nothing.
- The page is asked for by a name from a fixed list in `src-tauri/src/this_pc.rs`. No address and nothing the owner typed ever reaches Windows.
- A child's profile gets the steps and no button.
- "Turn off wifi", "take a screenshot" and "restart my computer" are orders she cannot carry out. She says so and gives the way (`parseOrder`).
- Another device or a program with its own way of doing it ("on my iphone", "in excel") goes on to her model.
- On the phone a few of them are answered (screenshot, restart, Wi-Fi, Bluetooth, flashlight, free space). The rest go to her model.

## How it looks (YOUR-PC-LOOK-1)

`planLook` in `ui/pc-work.mjs` draws what waits for a yes: every file, whole, under the folder it
goes to, or the one thing that opens. It shows what the preview's plain text says and leaves nothing out.
Names of real files and folders are never translated. Proof: `tests/your-pc-look-browser.mjs`.
