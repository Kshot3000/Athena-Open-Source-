# Dictate anywhere (DICTATE-1)

Windows only. Click where you want to write, in any program, and hold **Alt + Shift + D**. Speak, let go, and she types your words there. For something longer, press the keys once, talk as long as you like, and press them again.

- A small line at the bottom of the screen shows that she listens. The ring around the orb follows your voice.
- When you pause, she writes what you have said so far and goes on listening.
- **Esc** stops at once. What is not written yet stays unwritten.
- She writes only into the window you began in. If you go to another one, she waits until you are back, for up to two minutes.
- If the words did not arrive, they are under **Dictate anywhere** in **Files**, with a Copy button, until you dictate again or close Athena.

Ask "how do I dictate in Word?" to see the key, change it, try it or switch it off. "Turn off dictation" does it too. The cursor is in the field **Try it here** from the start, so the keys can be tried at once.

## What you can say

| You say | She writes |
| --- | --- |
| "new line", "new paragraph" | a new line, an empty line between |
| "comma", "full stop", "question mark", "exclamation mark", "colon", "semicolon" | the mark. Most marks come by themselves |
| "open quote" ... "close quote", "open bracket" ... "close bracket" | “ ” and ( ) |
| "scratch that" | takes back the last stretch. If you clicked or typed since, she leaves it alone |

"Um" and "uh" are left out, and so is a small word said twice ("the the"). Words that only sound like a command stay words: "a trial period", "a new line of shoes".

With other menus than English she hears that language and English:

| | New line, paragraph | Marks | Take back |
| --- | --- | --- | --- |
| Deutsch | neue Zeile, neuer Absatz | Komma, Fragezeichen, Ausrufezeichen, Doppelpunkt, Semikolon | streich das, lösch das |
| Español | nueva línea, nuevo párrafo | signo de interrogación, signo de exclamación, punto y coma | borra eso |
| Français | nouvelle ligne, nouveau paragraphe | virgule, point d'interrogation, point d'exclamation, deux points, point-virgule | efface ça |
| Italiano | nuova riga, nuovo paragrafo | virgola, punto interrogativo, punto esclamativo, punto e virgola | cancella questo |
| Português | nova linha, novo parágrafo | vírgula, ponto de interrogação, ponto de exclamação, ponto e vírgula | apaga isso |

## What she does not do

- She never presses Enter. A new line is Shift + Enter, so a chat program does not send your message half written.
- She does not type into a program that runs as administrator, because Windows does not allow it. She says so.
- She reads nothing from the program you are in. She knows which window is in front, and nothing about what is in it.
- **She can't tell a password box from another box.** What you dictate is written where your cursor is.
- The sound is worked out on this PC and thrown away. The words are not kept in a chat and not saved.

In a child's profile there is no key. Meeting notes and the translator have the microphone first: while they listen, the key says so. Her own name is not listened for while you dictate.

## How it is made

- `src-tauri/src/dictate.rs` tells the main window when the key goes down, is held, and comes up again. It remembers the window in front, types with `SendInput` as Unicode letters while that window stays in front, and keeps the line at the bottom of the screen, which never takes the keyboard and lets clicks through. Each command checks which window calls it.
- The key is held with `RegisterHotKey`, the way [Ask from anywhere](ANYWHERE.md) does it. Esc is hers only while she listens. There is no keyboard hook.
- `ui/dictate.mjs` runs in the main window, minimized too. It opens the microphone, sends each stretch to the speech model and hands the words over in order.
- `ui/voice-capture.mjs` cuts the sound where you pause (1.5 seconds), and at a breath after 16 seconds, because the speech model takes 30 at most.
- `ui/dictate-text.mjs` turns what was heard into what is written, with rules of its own for each language. "Um" is a sound in English, "at" in German and "a" in Portuguese.
- `ui/dictate.html`, `dictate.css` and `dictate-line.mjs` are the line. It may listen to events (`capabilities/dictate.json`), and nothing else.
- The setting is under `athena.dictate.v1`. It says which key and whether it is on.

## Checking it

- `node --test tests/dictate.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/dictate-browser.mjs` (a voice through the page's own audio, with a stand-in for Windows)
- `cargo test --lib dictate`; on Windows it also types into a real text box
- [PC_TEST.md](PC_TEST.md), the row "Click into Notepad, hold Alt + Shift + D", on a real PC
