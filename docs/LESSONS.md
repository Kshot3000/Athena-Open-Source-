# Lessons

Say "teach me about black holes". Athena plans a few small steps, writes them
one at a time in front of you, and asks a question after each. She remembers
how you did and brings the questions back on later days.

Then in the chat, right after it: "I don't understand", "next", "read it to me" (VIEW-NEXT-1, `ui/view-next.mjs`).

## Subjects and courses

Lessons opens on a library: 21 subjects with 99 courses, from fractions to
quantum computing, with history, law, music, money, coding and 12 languages.

- "Teach me quantum physics", "I want to learn to code" or "teach me Spanish"
  starts the course, or goes on where you stopped. "Teach me about black holes"
  is still one lesson.
- "Give me a course on beekeeping" plans a course the library does not have.
- On a course's page you say how much you know: *New to me*, *I know the basics*
  or *Go deep*. It counts for steps not written yet.
- The same page shows the way through the course: a ring round the sign fills
  as lessons are done, the lessons hang on one line that turns gold behind you,
  and the next one is lit.
- Lessons in science hold formulas, lessons in coding hold code that can be
  copied and, where the Workshop can run it, run.
- *Test me on it* asks the questions of the lessons you have done.

The names of the lessons are fixed. Their words are written by the model on
this device when a lesson is opened, except in the languages.

A language course has 72 phrases in 12 lessons, each with how to say it and what
it means. They are in the app (`ui/lesson-phrases.mjs`), because the 4B wrote
stiff and wrong ones. No model is needed for them. Athena says Spanish, French,
Italian and Portuguese aloud once her voices for other languages are downloaded.

## Using it

- "Teach me the basics of investing in five steps", "give me a lesson on the
  French Revolution", "tutor me in algebra". With a document attached, "teach
  me this document" teaches only from it.
- A lesson on a subject (volcanoes, the French Revolution) is taught from its Wikipedia
  article, which the last page names. From memory the 4B called the French Revolution a
  quarrel about food. Mathematics, languages, code and "how to" are taught without it.
- Each lesson is a small constellation. A step's star is blue when it is ready,
  white when you have worked through it, and gold when you got its question right.
  A finished lesson shows the whole figure, large. With six steps or more, a phone
  or a small window shows the stars without their names.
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
- `ui/lesson-courses.mjs`: the subjects, the courses, and what is added to the prompts.
- `ui/lessons-teacher.mjs`: does the writing through `ui/model-turn.mjs`, so the
  chat always comes first.
- `ui/lessons-view.mjs`: the screen.

A small model sometimes marks its own question wrongly. So every question is
answered a second time from the step's words, without the key and with the
options in a new order. If the two disagree she writes another, and after three
tries the step says it has no question.

Lessons are kept on this device under `athena.lessons.v1`, 120 at most. They are
listed with the progress in each course on the Privacy page and deleted from there or from the lesson itself.

## Limits

- The phrases were written by an AI and not checked by a native speaker. The app says so.
- Course names are translated in the app's other languages. Lesson names stay in
  English until the lesson is written.
- A course on a language that is not among the 12 is written by the model, and
  its phrases can be wrong.

- The words come from the model on this device and can be wrong. Every lesson
  says so. The second reading catches a wrong key, not a wrong lesson.
- A lesson from a document needs that document until every step is written.
- On a PC without a graphics card a step and its question took about 45 seconds with
  the bundled 4B model (four cores). She writes ahead while you read.

## Talking to a lesson (LEARN-REAL-1)

"Next", "go back", "B", "is it the second one", "I don't know", "give me an
example", "tell me more", "I don't get it", "why does that matter", "I already
know this", "too easy", "skip to lesson 3", "what is this lesson about", "how much
is left", "start over" and "can I take a break" all work while a lesson is open.
"Next" before the question is answered asks the question first; "skip this step"
goes past it. On the other pages a subject or a course opens by its name.
"Go back" in a lesson is one step back, not the way out. Said anywhere: "teach me
something in 10 minutes", "be my math tutor", "I want to learn some Italian for my
trip". She can't judge how well you pronounce a word and says so. In English only.
`ui/learn-lessons.mjs` reads it, `tests/learn-real-browser.mjs` is the proof.

Proof: `NODE_PATH=$(npm root -g) node tests/lessons-browser.mjs <folder>` in
`apps/athena-aegis`.
The library: `tests/courses-browser.mjs`, run the same way.
