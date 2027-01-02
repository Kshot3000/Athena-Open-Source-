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
- Commands for the bigger tools (the Studio, posters, graphs, the 3D pages) and everything in "What she can do". The everyday ones are read in all six languages, see below. Asked for something in another language that no rule reads, her model answers, and an answer of it that claims something was set or saved is not shown (`ui/true-done-words.mjs`).
- The screen that asks for a profile's PIN before the app opens.
- Whatever you or she wrote. Names, chats, notes and files are never translated.

The translations were made by an AI. No native speaker has read them yet; corrections are welcome in `ui/lang/`.

## Everyday asks in five more languages

**SAY-ABROAD-1, 2027-01-01.** In Spanish, French, German, Italian and Portuguese these are done by the app itself, like in English. Before, only one-time reminders, timers, passwords, QR codes and opening a page were; the rest went to her small model, which cannot look up the weather or write on a list.

| Ask | For example |
| --- | --- |
| Lists | "füge Brot, Milch und Eier zur Einkaufsliste hinzu", "¿qué hay en mi lista de la compra?", "enlève le lait de la liste de courses" |
| Notes | "merk dir, dass ...", "anota: llamar al fontanero" |
| Weather | "che tempo farà domani a Roma?", "vai chover hoje?", "brauche ich einen Regenschirm?" |
| Sums, units, money | "was sind 15 Prozent von 80?", "10 millas en kilómetros", "combien font 100 dollars en euros ?" |
| Clock and days | "wie spät ist es in Tokio?", "¿cuántos días faltan para Navidad?" |
| Calendar | "trag am Freitag um 10 Uhr Zahnarzt in den Kalender ein", "qu'est-ce que j'ai demain ?" |
| Spending | "he gastado 45 euros en gasolina", "quanto ho speso questo mese?" |
| Reminders that repeat | "me lembra toda segunda às 9 de tirar o lixo" |
| Coin, die, stopwatch, music, news | "pile ou face", "starte die Stoppuhr", "pon música" |
| Opening a page | "kannst du mir bitte den Kalender zeigen?", "abre la configuración", "je voudrais jouer aux échecs", "vai alle impostazioni" |

- **Opening a page (OPEN-ABROAD-1):** `ui/open-abroad.mjs` reads the ways people ask (an order, a question, a wish, a game, "where are my ..."). A page's name on the screen and the everyday words in `ui/findwords/` are enough, so a new page needs nothing there. Wishes about life ("ich will schlafen", "quiero ver el mundo") open nothing.
- **The next sentence** goes on with the same tool: "und am Samstag?", "y azúcar", "et 20 % ?", "lieber um 18 Uhr", "annulla".
- **Her answer** is in the language of the menus, with days, clocks, sums of money, units and the names of countries written the local way. What is on a list, in a note or in the calendar stays as it was written. It is the same on the page, read aloud, copied and saved.
- **How:** `ui/say-abroad.mjs` turns the ask into the English one the tools read, with the owner's own words kept letter for letter. `ui/answer-abroad.mjs` has a form of each answer in each language (typed gaps: a day, a clock, money, a sky), used before the packs. A new answer needs a line in `RULES` there, or a line in the packs.
- Not yet: "how do you say X in Japanese" asked in another language, moving a thing between lists, and two asks in one sentence. They go to her model.

- **Polite or familiar** (VOUS-ASK-1): "ajoutez", "ponga", "aggiunga", "fügen Sie" and "can you add …" in all five languages reach the same tools as "ajoute" and "pon". `ui/polite-asks.mjs` turns the beginning of an ask into its familiar form before the readers look.

## One way of speaking (VOUS-1)

French says **vous** on every page, in her answers and in the examples to say. Only what is told to a child (Kids' corner, Coding blocks) says "tu". German says du, Spanish tú, Italian tu, Portuguese você. `tests/vous-asks.test.mjs` names a French text that slips back.

French also puts a space before ? ! : ; » and %. `french` in `ui/language.mjs` makes it one that never breaks, so no line begins with a lone "?" (LINE-END-1).

## Days, hours and figures

Pages write a day or a clock the English way ("Jan 1, 5:30 PM"). A text that is nothing but a day, a clock or a number is turned on the way to the screen by `dayWords` (DATES-1) and `figureWords` (FIGURES-1) in `ui/due-words.mjs`, also inside the `{}` of a pack text. So a page needs no translation for them. "Sun", "Mon" and "Sat" alone are left, because they mean other things too: such a head uses `LOCALE`. "12,742 km" becomes "12.742 km" in German; a number with three places behind a dot stays, because it may already be the local way.

An answer with names in it has its form in `RULES` of `ui/answer-abroad.mjs`. SAY-WHOLE-1 in `tests/local-figures.test.mjs` asks that no English word is left in the everyday ones: a new answer of a tool that can be asked in the five languages gets a line there.

## How it works

- `ui/lang/<code>.mjs` maps each English text to its translation. `{}` is a gap for a name or number.
- `ui/language.mjs` translates texts as they appear on the page, before they are drawn. A text it does not know stays English, so a new screen works at once and can be translated later. OWN-WORDS-1: `tests/own-words.test.mjs` reads the texts of index.html and the short messages of every page from the source and names the ones no pack knows. LATER-WORDS-1: pages that are still closed are translated in idle moments, or as they open.
- FORMS-NEAR-1: about 1,760 texts have a gap. Only those that begin and end with the same letters as the text are
  tried, the most particular one first. Trying all of them made every list of names and notes slow in these languages.
- REPEAT-ABROAD-1: how often something comes back ("every other Sunday at 8:00 am", "on the last Friday of every month") is written by
  `whenWords` in `ui/routine-rules.mjs` and turned whole by `repeatWords` in `ui/due-words.mjs`. A new way of repeating needs a line in both;
  `tests/local-figures.test.mjs` goes through all of them.
- SENTENCES-RUN-1: a text of several sentences is cut into the longest runs that are known, so a page may put "Venus." before what it
  tells, and a credit behind it. A name that is known is also known with a full stop. A short form such as "See: {}" takes a long
  gap only when the gap is a known text itself; the owner's own lines stay as they are.
- What a page lists or tells of its own things (every planet, every kind kept under Privacy) is best read from its source and tried in
  all five languages, as `tests/language.test.mjs` does for Solar system and Universe. Opening the pages shows the first of them only.
- Words of the owner or of other people, such as an email or a calendar event, go in a node with `translate = false`.
- Days and lengths of time inside an answer ("tomorrow at 9:00 am", "10 minutes left") are said by `ui/due-words.mjs`. An answer about a reminder is kept and spoken in the chosen language, not only shown in it.
- To add a text, add the same English line to all five files. `tests/language.test.mjs` checks that the files match and that no gap is lost.
- Code that redraws a text many times a second uses `setWords(node, words)`, so the page is not translated over and over.
- Code must not ask the page what a text says: in another language the page shows the translation. A line under the Ask bar that leaves after a moment ("Copied to the clipboard.") was compared with what stood on the screen, so in the five other languages it stayed until something else was said. `info` in `ui/app.js` now keeps what it wrote in `hintNow`, and `tests/brief-line-browser.mjs` holds it to that in German.
- The app sends the model a language code only. The sentence that tells her which language to use is written in `src-tauri/src/persona.rs`.

## Checks

`node --test tests/language.test.mjs tests/say-abroad.test.mjs` (230 everyday sentences in `tests/everyday/abroad.txt`), and `NODE_PATH=$(npm root -g) node tests/language-browser.mjs es-ES` opens every screen at two sizes, lists what is still English (`LIST=1`), and fails where a longer word makes a screen too wide, is cut off, or runs out of its button.

A row of buttons gets `flex: 1 0 auto` and scrolls or wraps, never `min-width: 0` with `nowrap`: "Evidenziatore" lay over "Gomma" on the Whiteboard. A long word alone in a narrow card gets `overflow-wrap: anywhere; hyphens: auto`.

One English word with two meanings is two keys. "Clear" empties a list, so a clear sky was "Borrar todo" in Spanish. The sky is "Clear sky" where it stands alone (`skyAlone`), and the light of a 3D scene is "Lighting".

The real 4B model was asked for a lesson, a quiz question, slides and a sheet in Spanish, German and French, and the app could read all of them. It makes more language mistakes than in English. Nothing here was tried yet on Windows, on a phone, or with a real microphone.

## Everything easy to find (ASKS-ABROAD-1, QUOTES-1)

Find and Explore look for the words of `ui/findwords/<code>.mjs`. A new page needs its everyday words there in all
five languages: not its name again, but what somebody types who doesn't know the name ("Miete" for the bills page).
`MEANT` says which page a word means when several have it.

`ASKS` in the same files are the rows for what Athena does when asked and that has no page (timer, calculator, days
until a date). Every ask must be one that the app itself answers in that language; `tests/find-things.test.mjs` tries
each of them. In the browser: `node tests/find-own-browser.mjs <new folder>`.

Words of a person in quotation marks are shown with `quoted()` from `ui/language.mjs`, in CSS with `--a-open` and
`--a-close`: „German“, « French », «Spanish», “English, Italian, Portuguese”.
