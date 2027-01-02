# ATHENA-MEANING-1: Athena remembers by meaning

Ask "when is my sister's trip?" and she finds "Maya flies to Lisbon on the
14th of March", though the two share no word. It works over two things:

- **Her notes:** what you asked her to keep with "remember that". She now
  holds up to 1,000, and up to 8 that fit your question go to the model.
- **Earlier chats:** things you said about yourself in other chats still on
  this device. Up to 3 go to the model with the date you said them, and they
  are shown under her answer. Press one to open that chat.

## Asking for a note in your own words (NOTE-WORDS-1)

Her model has no tool for notes, so the app itself reads these, in English:

- **Keep:** "take a note: …", "note to self …", "write this down: …", "jot
  down that …", "make a note: …", "save this: …", "for future reference, …",
  besides "remember that …". "Remember that." alone keeps what you said just
  before, and her answer shows the words, so you see what was kept. It never
  keeps a question. "Take a note" with nothing after it asks
  for the words.
- **Read:** "read me my notes", "what did I ask you to remember", "what notes
  do you have", "how many notes do you have".
- **Remove:** "delete my last note" removes the newest and names it. "Forget
  that" right after a note removes that note and no other; at any other moment
  it is ordinary talk. "Delete the note about the gate code" removes by words.
- **Left alone:** "take notes" is the meeting tool, a sentence with "remind
  me" is a reminder, and a note for somebody or somewhere else ("write a note
  to my landlord", "add a note to the whiteboard") is not hers to keep.

Proof: `tests/note-words.test.mjs`, `tests/note-words-browser.mjs`.

### Politely, by pointing, and all at once (NOTE-SAY-1)

`ui/note-say.mjs` reads these, after the wordings above:

- **Politely:** "can you", "I need you to", "let me" and "hey Athena" may stand
  before any of them. "Can you remember that I parked on level 3?" keeps it;
  "can you remember my birthday?" is still a question to her.
- **By pointing:** "save that as a note" and "add that to my notes" keep what
  you said just before, or, when that was a question, her answer with the
  question. "Save your answer as a note" always means her answer. When it is
  too long for one note, its beginning waits in the Ask bar for you to change.
- **Into the notes:** "add the gate code is 4411 to my notes". "Add a note: the
  car needs oil" is a note and never lands on the shopping list.
- **All at once:** "delete all my notes" says how many there are and asks first,
  since they can't be brought back; "yes" right after it deletes them. It leaves
  the chats alone, unlike "forget everything".
- **Asking:** "what did I write about the plumber", "what's in my notes",
  "notes from last week".

Proof: `tests/note-say.test.mjs`, `tests/note-say-browser.mjs`.

## Finding and changing a note (NOTE-FIND-1)

Her model is sent eight notes at most, without their days, so the app looks
for a note itself (`ui/note-asks.mjs` reads the ask, `ui/note-find.mjs`
answers it), in English:

- **Find:** "search my notes for wifi", "do I have a note about the dentist",
  "which notes mention mom", "what did I write down about the car". One note
  comes with the day you asked her to keep it, several as a list, newest first.
  "Wi-Fi" and "wifi" are one word, and so are "mom" and "mother".
- **By day:** "show me my notes from last week", "what was my last note".
- **When no note has every word** she says so and shows the closest, by shared
  words or by meaning. With nothing close she says that you have no such note,
  and names the day you said it in an earlier chat, if you did.
- **Change:** "change my note about the gate code to 5544" keeps "The gate code
  is" and names both the new note and the old one. "Change 14th to 16th in my
  note about Lisbon" and "add to my note about the car: …" work too, and "change
  it to …" right after she showed one note. Without new words, or when it is
  not clear what they replace, the note goes into the Ask bar for you to edit.
  When two notes fit, nothing changes and she lists them.
- **In the Memory window** every note has Change beside Forget.

A changed note is screened like a new one and gets a new id, so a connected
device drops the old one. Notes of a meeting stay with Meeting notes, and with
a document in the chat "my notes on …" means the document unless a kept note
fits.

Proof: `tests/note-find.test.mjs`, `tests/note-find-browser.mjs`.

## Notes as they are in real life (NOTES-REAL-1, 2027-01-01)

`ui/notes-real.mjs` reads what the wordings above miss, in English. A note stays
what it is, one line of up to 200 characters in Memory, and old notes read
unchanged.

- **Line by line:** "start a note called packing tips", then one line after the
  other, and "done". When the note is full it goes on in "Packing tips, part 2".
  "Take a note" asks "What should I write down?" and keeps the next sentence.
- **What changed:** right after she read a note, "they changed it, its 5522 now",
  "he came down to 420" and "she moved it to the 16th" are only told, so she asks
  "Shall I change it to ...?" and "yes" does it. "Change it to gloves", "update
  my note about Jake to size 10" and "remember that Jake changed to size 10" are
  orders and are done at once. Only like goes in the place of like: a number for
  a number, a weekday for a weekday. What is about something else ("netflix went
  up to 17.99") never touches the note.
- **Asking:** "when does Maya fly", "what did the mechanic say" and "how much was
  it" are answered with the note itself. When it is not in there she says "The
  note doesn't say" and reads what it has.
- **By day and by topic:** "what have I written down in the last two weeks",
  "since Christmas", "in November", then "which of those are about the car", "the
  oldest", "show me all my ideas".
- **Done with it:** "I finished it, take it off", "get rid of the garden one too",
  "delete notes from November" (she names them and asks first). "Undo that" has
  them back.
- **Onward:** "turn that into a reminder", "put it on my calendar", "remind me a
  week before", "put my gift ideas on a list", "say it in Spanish".
- **Said plainly:** notes have no folders, tags, pins or locks, and she tells what
  works in their place.

Proof: `tests/notes-real.test.mjs`, `tests/notes-real-browser.mjs`.

## Asking for what you told her (TOLD-ME-1)

"Where did I park?" and "how long until mom's birthday?" have one right
answer, and her small model sees notes without the day they were said. So the
app reads these itself (`ui/told.mjs`), in English:

- **Where:** "where did I park", "where's my car", "where did I put my keys",
  "have you seen my passport". The newest place wins and the day comes with it:
  "On level 3. You told me that today at 9:05 AM." Car keys and spare keys are
  two things, so "my keys" names both.
- **Birthdays and anniversaries:** "when is mom's birthday", "how long until
  our anniversary", and "how old is Mia" when you told her the year. A
  birthday on the calendar counts too.
- **Your name:** "what's my name".

It reads her notes, this chat, earlier chats when that switch is on, and never
a chat put aside by "forget". When nothing was told she says so and how to tell
her. She stays out, and leaves the question to her model, when it is about
something else ("where is my package"), when two people fit, or when something
newer says a thing was moved or lost.

After "I parked on level 3" or "mom's birthday is May 3" she offers to keep it,
as with other facts. Nothing is kept without your press or your "remember". A
new place for the same thing takes the place of the old note, and she names the
note that went.

Proof: `tests/told.test.mjs`, `tests/told-browser.mjs`.

"Whose birthday is next?", "any birthdays next month?" and "upcoming birthdays"
list what she was told and what is on the calendar, the soonest first
(NEXT-BIRTHDAY-1). "Dave owes me 20 dollars" and "I lent my ladder to Steve"
answer "how much does Dave owe me", "who do I owe" and "who has my ladder", until
"Dave paid me back" or "Steve brought my ladder back" (TOLD-DEALS-1,
`ui/told-deals.mjs`, `tests/told-deals.test.mjs`). Like everything told in
passing, it is kept beyond the chat only when the owner presses Keep.

A thing told under a name is read back as it stands, with the day it was told: "what's my locker combination", "what's the wifi password at the cabin", "what size shoe does Jake wear", "who's my dentist". Her small model may miss a digit, so it is not asked. With two different ones ("at home" and "at work") she leaves the question to her model, which can ask which. Right after that, "actually it's bluebird43" puts the note right. "What did I tell you about Jake" and "change Jake's shoe size to 10" find the note by its own words (FOLLOW-ON-1).

### Plain facts about somebody's life (TOLD-LIFE-1)

"We adopted a cat, her name is Olive" in one chat, "what's my cat's name" in the
next: she said nothing was saved about a cat. Names, where somebody lives, the
owner's work, pills, car and "when is my surgery" are now read from the notes
and from what was said in this and other chats (`ui/told-life.mjs`), with the
day. What has a day of its own is read back in the owner's words, because "on
monday" means another Monday a week later. Two sisters, or a job that ended, go
to her model. This works without the file for meaning; before, other chats were
not looked at where that file was missing.

Names typed small count too ("my wife's name is sarah"), but "my sister will be
late" names nobody. "What is Emma allergic to" reads the sentence back as it was
said, and never one about somebody else. Tests: `tests/asked-back.test.mjs`.

### What she offers to keep (LASTING-NOTES-1)

Of fifty everyday lines that stay true she offered to keep seventeen.
`ui/lasting-notes.mjs` adds the plain ones: a pet's name, where a friend moved,
shifts, pills, foods somebody can't stand, a hobby, sizes, glasses, the car.
Never offered: a passing mood, a song, a loss, a hard illness in the family,
anything about faith. "I'll remember that Carla moved to Denver", said by her
model, now turns into the offer it has to be (NOTE-TRUTH-1).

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
- **Private things stay out.** A chat with a secret, a gift that is a
  surprise, "don't tell anyone", violence or a very dark day in it is never
  quoted in another chat. In any other chat a line about an illness, a loss,
  money trouble or a hard time stays out, with what goes on from it.
- **Off switch:** Memory panel, "Use what I said in earlier chats when it
  helps". Without "Keep chats" she can only look back within the
  session.

## One chat, or all of them

Chats go when Athena closes unless "Keep chats" is on. After the first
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

Many people never start a new chat. With "Keep chats" on, one chat is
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

## Notes that are clear and true later (NOTE-TRUTH-1, 2026-12-31)

From one ordinary chat with the real 4B, `ui/note-truth.mjs`:

- **Who "she" is.** "My sister Maria is coming", then "remember that she's
  allergic to cats", is kept as "My sister Maria is allergic to cats". Only when
  one person spoken of in the last six lines fits. With two sisters, or nobody,
  the words stay as they were said.
- **"I will remember that" from her model keeps nothing.** The app takes the line
  out and offers the note with the Remember button: the words her model quoted,
  or the owner's own sentence. After "actually, it's her husband Tom" the note
  just kept gives way to it.
- **What is no longer so.** "I don't work nights anymore, I moved to days" offers a
  note that takes the place of "I work nights as a nurse" and keeps those words
  behind it ("Before that: ..."), so that being a nurse is not lost. Asked about the
  job afterwards she said: "You're a nurse now. You used to work nights, but you
  moved to days."
- **The owner's own life is not looked up** (OWN-LIFE-1). "What do you know about my
  job" had asked to search the web for "nurse job 2026".

Nothing is stored without the owner saying or pressing it. English only, like the
other rules that read what somebody tells her.

## What she reads again before an answer (NOTES-STEADY-1, 2026-12-23)

Her small model, Qwen3.5 4B, keeps what it has read of a request and reads
only what is new, as long as the request begins the way the last one did. It
is a model that cannot step back to any place in what it has read: its engine
saves its state where a request ends and at the start of the newest question,
and a request that differs before those places is read again from its first
word. Measured with the real model on three of four slow cores, with no
graphics card:

| Request | She reads | Before her first word |
| --- | --- | --- |
| The first one after she wakes, nothing read ahead | 2,165 tokens | 50.6 s |
| The next question, everything before it the same | 28 tokens | 1.6 s |
| The same, one of her notes swapped for another | 2,211 tokens | 47.3 s |
| Each question of a six-question chat | 104 tokens | 2.6 s |
| A new chat after nineteen questions | 516 tokens | 12.6 s |
| An older question changed | 220 tokens | 6.2 s |

Her notes stand in her instructions, before her tools and the whole chat.
Eight fit in one request. With more, the left-over places went to the notes
closest in meaning to each question, so they were different notes with nearly
every question, and what was read ahead when she woke was read for nothing.
Counted with the real meaning model and the app's own ranking, over everyday
questions with every fifth one about something she was told
(`eval/memory-meaning.json`):

| Notes | Requests that changed her notes, before | Now | Right note sent |
| --- | --- | --- | --- |
| 8 or fewer | none | none | every time |
| 12 | 50 of 50 | 9 of 50 | 10 of 10, as before |
| 20 | 70 of 70 | 20 of 70 | 14 of 14, as before |
| 60 | 230 of 230 | 153 of 230 | 47 of 47, as before |

Now a note that went with the last request goes with the next one too
(`keep` in `memoryPromptSelection`, `sentNotes` in `ui/app.js`). A note the
question matches by a word or by meaning still comes first and takes a place,
and so does one that is almost close enough (0.25, where 0.3 counts as a
match): four of the 46 right notes in the evaluation stand between 0.27 and
0.30. What is read ahead when she wakes is that same set, so the first
question finds it.

Lines from earlier chats came and went with every question in the same way
(21 of 40 requests changed them, now 13 of 40; the right line was sent 6 times
of 8 both ways). While a question needs no other line, the lines of the last
request go again in the same order; a new one comes first and the old ones
stay as far as the three places and their bytes allow (`steadyEarlier` in
`ui/earlier-chats.mjs`). A line that was forgotten, set aside, written down as
a note, or said in the chat that is open now never goes again, and switching
earlier chats off ends it at once. The line "From your earlier chats" under an
answer still names only what her answer leans on.

What still makes her read everything again, each time once: a note or a line
that a question needs and that did not go last time; her recap when the window
of a long chat jumps; a question for which the app holds her tools back (a
recipe, a shopping list, a Word file, a photo) and the question after it; and
the part of the day changing. With many notes that is still often (the last
row of the table). The way to end it would be to send what one question needs
together with that question, after the chat, instead of in her instructions;
that changes how her small model sees her notes and needs its own evaluation
with the real model first.

In the middle of plain talk no line of another chat comes in any more
(TALK-STEADY-1). "I miss him already", said about a boyfriend, brought back "I
had to put my dog down this morning" from the chat before: 34 s of reading, and
the wrong "him". The first line of a chat still calls them up.

For new work: anything that differs from question to question belongs at the
end of a request, with the question. Whatever stands in her instructions has
to stay word for word the same between questions, or every answer on a PC
without a graphics card starts most of a minute late.

Proof: `tests/notes-steady-browser.mjs` (fourteen notes: the read-ahead and
four everyday questions send the same eight; a question about an old note
brings it in and seven stay; a line from an earlier chat stays for the next
question and for a new chat, and goes when earlier chats are switched off).

## A food allergy in a note (ALLERGY-KEPT-1, 2026-12-23)

A note such as "My son Max is allergic to eggs" is not only handed to her model.
When somebody then asks for dinner ideas, whether a food is all right, or a recipe,
the app answers itself, with the same checked answers as when the allergy stands in
the question, and says first that it keeps to the note. Where no checked answer
fits, such as a recipe for lasagna, she says that she will not make one up and
where the food hides. Her model is not asked, because on a real PC it offered
soft boiled eggs to a child allergic to eggs with the rule in front of it.

- It counts for a note about the people of the house: "I", "we", "my son", "my
  wife". "My friend Dana is allergic to shellfish" changes nothing.
- It counts for the nine foods a US label must name. A note about cats, pollen
  or penicillin changes nothing.
- An allergy named earlier in the same chat counts the same way, for whoever has it.
- "no allergy this time" in the question sets it aside for that question.
- Only a clear question about a meal, a food or a recipe is taken. "Dinner is
  at 6", the calendar, a search and a baking mishap are left as they were.

The code is `allergyKept` in `ui/allergy-meals.mjs`; `allergyKnown` in `ui/app.js`
hands it the notes and the last twelve things typed in the chat.

## Limits

- English only.
- Not yet proven on a real Windows PC or phone, including speed there.
- She may still word an answer badly even when the right line reached her.

## What did I ask you yesterday

"What did I ask you yesterday?" and "what did we talk about last time?" are answered from the chats on this device (`ui/past-asks.mjs`), without the model. So are "did we ever talk about banana bread?", "when did we talk about the landlord?" and "how many chats do we have?". Messages about suicide or an emergency are left out of that list.

## A note that is out of date

"The gate code is now 5521", while a note says 4412: she asks "Shall I change it?"
and "yes" changes the note (`noteNews` in `ui/note-find.mjs`). Nothing is changed
without that yes. Tests: `tests/changed-by-talking.test.mjs`.
