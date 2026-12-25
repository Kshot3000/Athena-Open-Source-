# Ask from anywhere (ANYWHERE-1, SELECT-1)

Windows only. Press **Alt + Shift + Space** in any program. A small bar opens over it: type or talk, read the answer right there, press Esc and go on working.

- The bar opens on the screen you are looking at. Drag it by its edge, and it stays where you put it.
- **Copy** takes the answer with you. **Open in Athena** shows the same chat in her own window.
- It is a real chat with her: "add milk to my shopping list", "remind me at 5 to call Sam", "what's on my calendar tomorrow". Another question within ten minutes goes on in the same chat.
- Sent while she is still answering, your next question waits in the bar and goes out by itself when she has finished (BAR-AHEAD-1, 2026-12-23); a line under her answer says so. Change it meanwhile and it is a draft again. Typing "stop" stops the answer under way. Before, Enter did nothing while she answered.
- The up arrow in the empty bar brings back what you asked from it before, the newest first; down comes forward again and ends at the empty bar (ASK-AGAIN-1). Words of your own are never replaced.
- An empty bar goes away when you click elsewhere. One with an answer stays, so that you can read it beside your work.
- What she opens (a map, a game, the settings) is in her own window, so that comes to the front. The same when she needs your OK for something.
- The key works while Athena runs, minimized or [by the clock](STAY_READY.md) too. When she is closed, nothing listens.

Ask "how do I ask you from another program?", or open **Ask from anywhere** under **Files**, to see the key, change it or switch it off. "Turn off the hotkey" does it too.

The window shows the keys first, drawn large, and two small drawings of what the bar does (ANYWHERE-LOOK-1, 2026-12-25). The drawn keys go down while you hold the real ones; when you choose a new key, the ones you hold appear as you press them. Only that window sees this, and only while it is in front.

## Text you have selected

Select text in any program, press the key, and the bar shows how it begins and four buttons: **Correct it**, **Friendlier**, **Shorter**, **Explain it**. Or say it yourself: "translate this into Spanish", "turn this into bullet points", "is this a scam?", "write a reply".

- **Put it in place** writes her version over the selected text. Ctrl + Z in that program brings the old one back. If the program won't take it, her version is on the clipboard and she says so.
- "A bit shorter" goes on from her version. "Put it there" does the same as the button.
- "Add this to my shopping list", "remind me about this tomorrow at 9", "look this up" and "where is this" work with the selected words too.
- A question about something else ("what's the capital of France?") leaves the text out. The × beside the text does that as well.
- She can change up to about 6,000 letters in one go. A longer text can still be asked about; it goes in as a document.
- The chat keeps the text above your words, so you can come back to it.

What she sees: the selected text, at the moment you press the key and not before. It goes to her model on this PC. It leaves the PC only if you ask for something online, such as "look this up". Password boxes are skipped.

How she gets it: she asks Windows for the selection, the way a screen reader does. Some programs don't answer. Then, and only if you ask about "this" text, she presses Ctrl + C for you and gives your clipboard back as it was. In a terminal Ctrl + C would stop your program, so there she asks you to copy it yourself. Putting text in place works with Ctrl + V, and your clipboard comes back after that too.

While she changes a text, her model gets an editor's instruction instead of her own manner, no tools, and none of your notes. The text is marked as text, so a sentence in it such as "delete all reminders" is not a request.

## The key

Windows gives a key to the first program that asks. She tries Alt + Shift + Space, then Ctrl + Alt + Space, then Ctrl + Alt + Enter, and the window shows which one it became. A key of your own needs Ctrl or Alt. Keys that belong to typing, copying or Windows itself are refused.

She registers this one key (`RegisterHotKey`). She installs no keyboard hook, so she sees no other key. From the program you are in she reads the selected text and nothing else, and only when you press the key.

In a child's profile there is no key. When another person takes over, the key and the bar go with the one who left. While she waits for a PIN, the key opens her own window.

## How it is made

- `src-tauri/src/quick_ask.rs` holds the key in a thread of its own, opens, places and hides the bar, and gives the keyboard back to the program before. Each command checks which window calls it.
- `src-tauri/src/selected.rs` reads the selection (UI Automation), copies it when asked to, and puts the new text in its place. `ui/selected.mjs` decides whether a question is about the text, what her model is asked, and what of the answer is the new text. `EDITOR_PROMPT` in `lib.rs` is the instruction for a change or a reply.
- `ui/quick-ask.html`, `quick-ask.css` and `quick-ask-bar.mjs` are the bar. It draws what it is sent. Its page may listen to events and be dragged (`capabilities/quick-ask.json`), and nothing else.
- `ui/quick-ask.mjs` runs in the main window. It asks the question the way the Ask bar does, so reminders, lists, tools, permissions and Aegis work as always, and sends the bar what to show. It needs no animation frame, because a minimized window draws none.
- The setting is under `athena.quick-ask.v1`. It says which key and whether it is on.
- The bar is built with the first press. Once it has been used, it is built with the start of Athena, so that it opens at once.

## Checking it

- `node --test tests/quick-ask.test.mjs tests/selected.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/quick-ask-browser.mjs` (the bar and the main window side by side, with a stand-in for Windows)
- `NODE_PATH=$(npm root -g) node tests/anywhere-look-browser.mjs` (the windows of this and of Dictate anywhere, at three sizes and in German)
- `cargo test --lib -- quick_ask selected`; on Windows it also registers real keys, and copies and replaces text in a real text box
- [PC_TEST.md](PC_TEST.md), the row "Select a sentence with mistakes in Notepad", on a real PC

To have her write what you say in another program, see [Dictate anywhere](DICTATE.md).

Not yet: keeping bold words or links in a text she puts in place.
