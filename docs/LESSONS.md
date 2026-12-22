# Lessons

Say "teach me about black holes". Athena plans a few small steps, writes them
one at a time in front of you, and asks a question after each. She remembers
how you did and brings the questions back on later days.

## Using it

- "Teach me the basics of investing in five steps", "give me a lesson on the
  French Revolution", "tutor me in algebra". With a document attached, "teach
  me this document" teaches only from it.
- Each lesson is a small constellation. A step's star is blue when it is ready,
  white when you have worked through it, and gold when you got its question right.
- **Explain it another way**, **Read it to me** and the Ask box work on the step
  you are reading. Asking interrupts the writing, which is then done again.
- "What should I review?" or "quiz me on my lessons" goes over what is due. On
  the day something is due, her greeting says so.
- "Continue my lesson on tides" goes back to where you stopped.

A right answer comes back after 1, 3, 7, 16, 35 and then 90 days. A wrong one
starts over tomorrow. Trying a question again in the lesson is only practice.

## How it works

- `ui/lessons-source.mjs`: recognises the request, writes the prompts, reads the
  replies, and keeps the schedule. No DOM and no clock of its own.
- `ui/lessons-teacher.mjs`: does the writing through `ui/model-turn.mjs`, so the
  chat always comes first.
- `ui/lessons-view.mjs`: the screen.

A small model sometimes marks its own question wrongly. So every question is
answered a second time from the step's words, without the key and with the
options in a new order. If the two disagree she writes another, and after three
tries the step says it has no question.

Lessons are kept on this device under `athena.lessons.v1`, 30 at most. They are
listed on the Privacy page and deleted from there or from the lesson itself.

## Limits

- The words come from the model on this device and can be wrong. Every lesson
  says so. The second reading catches a wrong key, not a wrong lesson.
- A lesson from a document needs that document until every step is written.
- On a PC without a graphics card a step and its question took about 45 seconds with
  the bundled 4B model (four cores). She writes ahead while you read.

Proof: `NODE_PATH=$(npm root -g) node tests/lessons-browser.mjs <folder>` in
`apps/athena-aegis`.
