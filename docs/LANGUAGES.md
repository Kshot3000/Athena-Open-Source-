# Languages

Athena's menus, buttons and answers work in English, Spanish, French, German, Italian and Brazilian Portuguese. She follows the language of the device until you open **Language** and choose one.

## What changes

| | |
| --- | --- |
| Menus and buttons | Change at once, in the whole app |
| Her answers | In that language. If you write to her in another one, she answers in the one you wrote |
| Lessons, slides, documents and sheets | Written in that language |
| Opening a screen | "Abre el ajedrez", "Ouvre le ciel nocturne", "Zeig mir das Sonnensystem" |
| Her hearing | Needs one download, "Other languages" (375 MB). It understands your language and English |
| Her voice | Spanish, French, Italian and Portuguese, with the same download. **She cannot speak German aloud yet**; her answer is on the screen |

Hearing and speaking use the translator's native half: see [TRANSLATOR.md](TRANSLATOR.md).

## What stays in English

- Some ready-made answers, a few credits, and add-ons made by other people. Ours are translated.
- Example sentences for typed commands and code, because the commands themselves are English.
- Typed commands such as "remember that". One-time reminders, timers and alarms are the exception: they are read in all six languages (see [REMINDERS.md](REMINDERS.md)). Asked for a list, a note or a reminder that repeats in another language, she says in that language that nothing was set, and which English words set it. An answer of her model that claims it was done is not shown (`ui/true-done-words.mjs`).
- The screen that asks for a profile's PIN before the app opens.
- Whatever you or she wrote. Names, chats, notes and files are never translated.

The translations were made by an AI. No native speaker has read them yet; corrections are welcome in `ui/lang/`.

## How it works

- `ui/lang/<code>.mjs` maps each English text to its translation. `{}` is a gap for a name or number.
- `ui/language.mjs` translates texts as they appear on the page, before they are drawn. A text it does not know stays English, so a new screen works at once and can be translated later.
- Words of the owner or of other people, such as an email or a calendar event, go in a node with `translate = false`.
- Days and lengths of time inside an answer ("tomorrow at 9:00 am", "10 minutes left") are said by `ui/due-words.mjs`. An answer about a reminder is kept and spoken in the chosen language, not only shown in it.
- To add a text, add the same English line to all five files. `tests/language.test.mjs` checks that the files match and that no gap is lost.
- Code that redraws a text many times a second uses `setWords(node, words)`, so the page is not translated over and over.
- Code must not ask the page what a text says: in another language the page shows the translation. A line under the Ask bar that leaves after a moment ("Copied to the clipboard.") was compared with what stood on the screen, so in the five other languages it stayed until something else was said. `info` in `ui/app.js` now keeps what it wrote in `hintNow`, and `tests/brief-line-browser.mjs` holds it to that in German.
- The app sends the model a language code only. The sentence that tells her which language to use is written in `src-tauri/src/persona.rs`.

## Checks

`node --test tests/language.test.mjs`, and `NODE_PATH=$(npm root -g) node tests/language-browser.mjs es-ES` opens every screen at two sizes, lists what is still English (`LIST=1`), and fails where a longer word makes a screen too wide, is cut off, or runs out of its button.

A row of buttons gets `flex: 1 0 auto` and scrolls or wraps, never `min-width: 0` with `nowrap`: "Evidenziatore" lay over "Gomma" on the Whiteboard. A long word alone in a narrow card gets `overflow-wrap: anywhere; hyphens: auto`.

One English word with two meanings is two keys. "Clear" empties a list, so a clear sky was "Borrar todo" in Spanish. The sky is "Clear sky" where it stands alone (`skyAlone`), and the light of a 3D scene is "Lighting".

The real 4B model was asked for a lesson, a quiz question, slides and a sheet in Spanish, German and French, and the app could read all of them. It makes more language mistakes than in English. Nothing here was tried yet on Windows, on a phone, or with a real microphone.
