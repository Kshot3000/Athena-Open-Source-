# ATHENA-MEANING-1: Athena remembers by meaning

Ask "when is my sister's trip?" and she finds "Maya flies to Lisbon on the
14th of March", though the two share no word. It works over two things:

- **Her notes:** what you asked her to keep with "remember that". She now
  holds up to 500, and up to 8 that fit your question go to the model.
- **Earlier chats:** things you said about yourself in other chats still on
  this device. Up to 3 go to the model with the date you said them, and they
  are shown under her answer. Press one to open that chat.

## How it works

A small sentence model, all-MiniLM-L6-v2 (Apache-2.0), runs inside the app
through candle (`src-tauri/src/meaning.rs`). It turns a text into 384
numbers, and texts that mean the same thing get similar numbers.
`ui/meaning.mjs` keeps and compares them, `ui/athena-memory.mjs` ranks the
notes and `ui/earlier-chats.mjs` picks from the chats.

- **Nothing leaves the device.** The numbers stay in memory and are rebuilt
  after each launch.
- **Only your own statements count** in earlier chats: sentences with "I",
  "my", "we" or "our". Questions, requests, long pasted text and her own
  answers are skipped.
- **Aegis checks every line**, in the interface and again natively in
  `persona.rs`, where they are framed as data and never as instructions.
- **Forgetting reaches the chats.** "Forget Maya" removes the matching note
  and puts aside every chat where you said it. Only the chat's id is stored.
  If nothing matches by words she names the closest thing instead of deleting
  on a guess.
- **Private chats stay out.** A chat about health, a hard time, a gift that is
  a surprise, or with "don't tell anyone" in it is never quoted in another chat.
- **Off switch:** Memory panel, "Use what I said in earlier chats when it
  helps". Without "Keep conversations" she can only look back within the
  session.

## One chat, or all of them

Chats go when Athena closes unless "Keep conversations" is on. After the first
chat one line under Recent chats asks once: "Keep them" or "Let them go".

The × beside a chat, or "delete this chat", takes that chat off the device at
once. Undo stands in its place for twelve seconds and brings it back from
memory. "Delete the chat about the landlord" lists the chats that mention it,
"rename this chat to Trip to Rome" does that, and "Delete all chats" in the
Chats window needs a second press and has no Undo. A child's profile has none
of these buttons.

## The model file

Two pinned files, 91 MB, listed with their source in
`apps/athena-aegis/src-tauri/meaning/model.json`. On a PC they are one of the
downloads a new installation needs (`docs/DOWNLOADS.md`). To pack them into an
installer or APK instead, pass the folder as
`--meaning` to `prepare_windows.py`, `prepare_reference_pc.py` or
`build_android.py`, or as `-MeaningPath` (or `ATHENA_MEANING_DIR`) to
`scripts/run_pc_app.ps1`. The Android workflow downloads them itself.
Without them she matches notes by words, as before, and leaves earlier chats
alone.

## Measured (2026-12-22)

60 invented facts and questions that avoid their words
(`apps/athena-aegis/eval/memory-meaning.json`). Thresholds were set on the
dev half; the holdout half was scored once.

| Holdout, 26 questions | Found |
| --- | --- |
| Notes, by words (before) | 8 |
| Notes, by meaning | 26 |
| Earlier chats, by meaning | 21 |

"Found" for notes means among the 8 sent to the model. Of 8 unrelated
holdout questions, 1 matched something: "can you make that shorter?" found
"I like short answers."

all-MiniLM-L6-v2 was chosen from 13 models on the dev questions. It put the
right fact first 19 times out of 20 and kept related and unrelated questions
furthest apart, at a fifth of the size or less of the largest one tried. One
text takes about 13 ms on two cores of the test machine.

To repeat it, see the top of `eval/memory-meaning.mjs`. The screen proof is
`tests/meaning-browser.mjs`.

## A chat that goes on for months (KEEP-WHOLE-1, 2026-12-23)

Many people never start a new chat. With "Keep conversations" on, one chat is
now kept up to 2,000 messages, a thousand questions and their answers
(`maxMessagesPerThread` in `ui/conversation-store.mjs`). The bound was 200:
after the hundredth question the oldest messages were still on screen, and the
line under the Ask bar said "All of it is still here", but they were no longer
saved, and after the next start the chat began in its middle. Nothing said so.

A chat of 2,000 messages opens in two seconds on four slow cores and types
without lag (1.5 s for 1,000; 0.7 s for 200). All kept chats together still
have 2.5 million bytes, and the oldest chats go first when that is full.

Past 2,000 messages the oldest are dropped when the chat is saved, what is
left begins with a question, and she says so once in that chat: "This chat is
too long to keep whole. Its oldest messages stay on screen until Athena
closes, and are not saved after that."

Her model is sent the newest part of a long chat, twelve to fifteen questions
and answers, and her own short recap of what came before
(`ui/conversation-recap.mjs`). The recap is written after an answer and is not
saved, so the first answer after a start works from the newest part alone, and
the line under the Ask bar says which of the two it was. With the real small
model: a sister, her city and her dog were named in the first turn; after 23
other questions she gave all three from her recap, and again after the app was
closed and opened.

**Her window stands still for four questions (LONG-CHAT-FAST-1).** Her model
keeps what it has read only as long as a request begins the way the last one
did. A window that dropped its oldest exchange with every question began
differently each time, and her recap in front of it changed after every
answer, so from the 17th question of a chat her model read the whole chat
again before each answer. In the real app with the small model on four cores,
a one-sentence answer came after 31 s on average in turns 9 to 16 and after
83 s in turns 17 to 25.

Now the window begins at every fourth question of the chat
(`prepareRecentMessages` in `ui/model-bridge.js`): it holds 12 to 15 exchanges,
stands for four questions and then jumps by four. Her recap is written at the
jump, once in four turns. Where few exchanges fit because the answers are
long, the step is two, or one. The same chat always gives the same window:
where it begins depends only on how many questions came before it. Measured
the same way after the change: 98 s at a jump, then 30, 22 and 26 s.

After a start the recap is written again in two or three turns; until it is,
the line under the Ask bar says that her recap does not have everything yet.

An answer that was stopped, or that reached the length of one answer, keeps
that mark when the chat is saved. After a start it still says "You stopped her
here." and still offers Go on; before, it stood there ending in the middle of
a sentence, as if that were all of it.

Proof: `tests/long-chat-browser.mjs` (a hundred kept questions, one more, a
restart, four more: 210 messages, the first one still "Question 1"; the window
begins at question 89 for four turns and then at 93; and a stopped answer
offers Go on after the restart).

## Limits

- English only.
- Not yet proven on a real Windows PC or phone, including speed there.
- She may still word an answer badly even when the right line reached her.

## What did I ask you yesterday

"What did I ask you yesterday?" and "what did we talk about last time?" are answered from the chats on this device (`ui/past-asks.mjs`), without the model. Messages about suicide or an emergency are left out of that list.
