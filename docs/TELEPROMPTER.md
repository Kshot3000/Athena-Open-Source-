# Teleprompter

Your own words in large letters, rolling up the screen at the pace you talk, for a video, a toast, a class or a call. On the PC and on the phone, with no internet. Ask in the chat, by voice or by typing, or open **Teleprompter** under **My day**.

Then in the chat, right after it: "slower", "bigger text", "start", "stop" (PRESS-NEXT-1, `ui/press-next.mjs`).

- "Open the teleprompter", "I need a teleprompter for my speech", "Help me read my speech on camera"
- "Write a short toast for Sam and Lee", then "Put that on the teleprompter"
- "Teleprompter: Good evening, everybody ..." with the words behind it
- With a PDF or Word file in the chat: "Put this document on the teleprompter"
- Opening it works in the app's other languages too: "Ouvre le prompteur", "Öffne den Teleprompter"

## On the page

- Paste, type, **Open a file** (PDF, Word or text) or **Use her last answer**. Below stands how many words it is and how long it takes to say.
- Words in [square brackets] are notes for you, such as [Smile]. They are shown small and golden, and not counted.
- **Start** counts 3, 2, 1. Then the words roll past the golden mark, near the top so your eyes stay close to the camera. After a moment everything else goes out of sight.
- Tap the words, or press the space bar, to stop and go on. Drag them or turn the wheel to move them by hand.
- 60 to 260 words a minute, six sizes, and **Mirror** for a pane of glass in front of the camera.
- Keys: up and down for the pace, left and right (or a presenter's page keys) for one line of the script, + and - for the size, M to mirror, Home for the top, Escape for the words.
- While it rolls, with hands-free listening on: "Athena, slower", "faster", "pause", "go on", "from the top", "bigger". English only.

## Going on by talking (STAGE-TALK-1)

With the page open or just closed, the next sentence is about it. `ui/stage-talk.mjs`, no model:

- The speech itself, said or typed into the chat, goes onto an empty teleprompter. So does "here's my speech: ...".
- "How long will it take", "I only have 2 minutes" (the pace is set to fit, or she says how many words are too many), "how many words is it", "how fast is it going".
- "Add God bless you all at the end", "take out the last sentence", "change Bob to Ben", "take it off", "bring it back".
- "The text is too small", "mirror it", "it's going too fast", "where was I", "start over", "read it to me".
- "Make it a bit shorter" goes to her model with the speech beside it. Then "use that one" puts her version on, and "bring it back" returns yours.

It rolls evenly. It does not follow your voice, and the microphone is not used for it. A conversation by voice ends when the words begin to roll, so that she does not answer your speech. It stops when the window is out of sight, and keeps the screen on while it rolls.
- "How long is my speech" counts the words that lie on it and says how long they take at the pace that is set.

## What is kept

The words, the ones that were there before, and the pace, size and mirror, on this device only (`athena.prompter.v1`), named on the Privacy page. Up to 60,000 letters.

## How it works

`ui/prompter-logic.mjs` holds the words, the counting and the times, `ui/prompter-source.mjs` reads the sentences, `ui/prompter-view.mjs` and `ui/prompter.css` are the page. The whole text passes the mark in exactly the time its words take at the chosen pace. Her model has no part in it.

## Proofs

- `node --test tests/prompter.test.mjs`
- `node --test tests/stage-talk.test.mjs`, `tests/stage-sheet-browser.mjs` for what is said in the chat
- `NODE_PATH=$(npm root -g) node tests/prompter-browser.mjs <folder>` on seven screens, with the rolling measured against the clock.
- Not yet tried on a real PC or phone, nor by voice.
