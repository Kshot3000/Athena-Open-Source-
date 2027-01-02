# How she talks

What she is told about talking, why it is worded that way, and how to try a
change on her real model before anybody meets it. (KITCHEN-TABLE-1 and
JUST-TALK-1, 2026-12-31. The character itself: `docs/VOICE.md`.)

## What was wrong

Asked as an everyday person asks, she was right about facts and stiff about
people. The same model, Qwen3.5 4B, before and after:

| Said | Before | After |
| --- | --- | --- |
| my wife and I had a fight | This is a moment of tension that often requires a pause | Ouch. What set this off? |
| I'm home | Welcome home. I am ready to assist you | Welcome home. How are things? |
| how are you | I am well, ready to assist you on this final day of 2026 | Can't complain. How about you? |
| I bought a guitar | (a paragraph about learning) | That's great! What kind of guitar did you get? |

These are single answers. She writes a new one each time, and some are still flat.

## What was learned

Ten versions of her instructions, 101 short conversations, about 2,100 answers,
all read side by side.

1. **Show, don't describe.** "When they tell you about their life, ask who, what,
   when, what next" came back as "Who was the boss? What next?". Eight short
   examples did what the rules did not.
2. **Examples go last, as lines of a chat** (`Owner:` / `Athena:`). Written into a
   sentence ("To this you say that") one of them was said to everybody:
   "Tea. It lasts longer, and so does the talk."
3. **No detail in an example that is not in the question.** "After all that
   looking" taught her to make up a past for people.
4. **Now and then she puts "Athena:" before a line.** `stream_gate.rs` takes it off.
5. **Thinking first helps facts and sums, not talk.** Without it "a bat and a ball"
   cost 10 cents, with it 5. For talk it changed nothing for the better and
   cost about 110 tokens before the first word. `ui/just-talk.mjs` decides: plain
   talk is answered at once, everything else is thought over. A level that the
   owner picked in Settings always holds.
6. **She reached for Wikipedia in talk** ("he taught me how to fish"). Then she is
   asked again with no tool to call. Switching tools off from the start made her
   say "I can't access the tools you mentioned".

7. **A line added to a question can make her worse.** `ui/everyday-help.mjs` told her
   how to answer a hard day ("two sentences that show you understood, then words
   they could say"). With it she told somebody just left to say "I'm okay" and
   leave the room; without it she was sorry and asked what happened. HARD-DAY-1
   took it out. The line about somebody who died stays for a holiday or a birthday
   without them, not for the morning after.
8. **A tool's instructions can be louder than an example.** "It's snowing here" got
   "Where are you? I need the city and state". Only a line beside the question
   helped (`withTalkNote` in `ui/just-talk.mjs`).

## What the real app showed (2026-12-31, on a PC and in long chats)

- **A question and its answer in the examples get told to everybody.** "Do you ever
  get lonely?" brought the example about being bored, word for word. An example
  about herself is now one that nobody asks in those words.
- **A small matter of taste gets a side** (TASTE-1, `ui/just-talk.mjs`). "Cats or
  dogs?" got "Tell me." with four different sets of examples. One line beside the
  question worked: pick one, say why, ask back. Only pets, food, seasons and the
  like. On politics, faiths, brands and people no such line goes along.
- **Yes and no are answers** (ANSWER-HER-1). While she waits for an approval, a typed
  "yes" or "no" gives it. Going on to something else counts as no. A voice never
  approves anything.
- **"Are you sure?" is not a search.** She goes through her last answer once more.
- **A headache** (HEADACHE-1, `ui/first-help.mjs`) comes with the signs the NHS page
  names. She had made up "red spots".
- **One question used to make the next two lines slow.** A greeting, "not much, just
  got off work", "haha good idea" and "I'll try that" no longer count as part of a
  question (JUST-TALK-2).
- **"Hey" right after opening stopped the reading of her instructions for good**
  (READ-ON-1). The next answer then waited for all of it: 49 s on 4 cores without a
  graphics card, 5 s now that she goes on reading after the greeting.
- **A recipe that stops after its list** is written once more (WHOLE-RECIPE-1).

- **She asked the same thing three times in a row** (NOT-AGAIN-1, `ui/not-again.mjs`).
  A dog had died, and "Did you get to say goodbye?" ended every answer. The engine's
  setting against repeats (DRY) was tried and made it worse: kept from her own words
  she wrote "I'm so sorry, Biscuit", and asked a parent how old they were. So the
  app leaves out, in plain talk only, a question or a "sorry" from her last three
  answers. What waits is held back while she writes, so nothing is shown and taken away.
- **Another chat came into this one** (TALK-STEADY-1, `docs/MEMORY.md`). In the middle
  of plain talk no line of an earlier chat is called up.

- **What is told is not searched.** "I mean the interview tomorrow" asked to search the
  web for "interview tips", and "my teenager won't talk to me" for "teenager not
  talking to parent". A line with nothing asked in it no longer asks for the
  internet (`onlyTold`).
- **"What should I wear"** right after an interview, a wedding or a funeral is about that
  and not about the weather (DRESS-FOR-1).
- **"Perfect" took 45 s**, because it was thought over. A word of thanks or praise is
  answered at once. "What do I tell him" calls up no other chat (`leansBack`).

## The phone's small brain

PHONE-TALK-1. Qwen3.5 2B has its own prompt, `SMALL_BRAIN_PROMPT`. Before, "I got
the job!!" got "You are now an employee and should start your new day at work
immediately", now "Congratulations! That is wonderful news. How are you feeling
about the new position?". What five versions showed:

- It copies more than the 4B. A name in an example (Leo) turned up in the owner's
  family, a toddler who drank soap made burned dinner a case for poison control,
  and a joke about tea became "the tea you love".
- Danger is not left to it. "My baby swallowed a coin" got "How much did she
  swallow?", so `ui/care.mjs` answers that with words people wrote (COIN-1).
- It read its notes out as comfort. To somebody whose dog had died: "Please remember
  that your daughter Lily loves horses and your wife Ana hates fish". The heading
  said "Notes the owner asked you to remember". With "What the owner told you about
  their life ... Speak of it only when they ask or when it helps" none of 20 answers
  did it, and it still knew them when asked (SMALL-NOTES-1, `persona.rs`).
- It took the dog that had been put down for a lost or a sick one: "let me know if he
  is eating". While somebody tells of a death, one line beside the message says so
  (LOSS-1, `withLossNote`). The same kind of line for other feelings made it worse
  ("Is Lily the horse lover worrying?"), so there is none.
- It still makes up small things and is weak at steps, such as tying a tie.

## Aches, danger signs, and what comes after a list

ACHE-1 (`ui/aches.mjs`). On the phone's 2B "my knee hurts" and "my tooth hurts"
got a sick daughter nobody had named and a call to 911. A model that size makes
up danger signs, so a plain complaint (nineteen aches) gets a fixed first answer
on every device: what helps, when to see a doctor, when to call, one question.
The signs come from nhs.uk, 111.wales.nhs.uk and aad.org, named in the file. When
they say more than the ache, the same facts go along as a hint and she answers
in her own words. `dangerSign` catches lines such as "my back hurts and I can't
pee" before any model sees them.

After such a list the 2B wrote the whole list again at every next line.
`withAcheTalk` and `withFixTalk` (FIX-TALK-1, "it just clicks" after "my car
won't start") put one line beside the question, on the phone only: read side by
side, the PC's 4B does this well by itself. A hint that mentions the emergency
number, even to say "leave it out", makes the 2B say it more often.

## "Shorter", "one more", and what a line belongs to

SAY-AGAIN-1 (`ui/say-again.mjs`). "Can you make that shorter" brought 42 words
for 53, and "one more like that" words for something else. One line beside the
question now says how many words, or what the first one was for, and she answers
without thinking first. At the phone's low temperature the 2B still sometimes
writes the same text for "one more"; a higher one made it say nonsense.

A line belongs to the talk it is said in: "I got fired honestly", while getting
ready for an interview, got the steps for paying the rent. `withFirstHelp` looks
at what was said before. Told "never make up a reason", the 4B still wrote
"restructuring"; shown good words, it uses them. The same holds for a child's
hard question (`child` in `ui/family-help.mjs`).

LINES-ALOUD-1 (`ui/voice.mjs`): the lines of a poem are said with a pause, where
a whole stanza came out in one breath.

## The way people say it aloud

SPOKEN-1 (`ui/spoken.mjs`, the first step of `asTyped`). "Set a, set a timer",
"at five, no, six", "for five minutes, actually make that ten": of 37 such lines
17 went to her model, which sets no timer, and "tomorrow at 9, I mean 10" became
a reminder at 9. Her shortcuts now read the sentence without the ums, the
restart and the first try. The chat and her model keep the owner's own words.
A bare "no" counts as a correction only between two of one kind: numbers, days,
people. English only, because "um" is a word in German and Portuguese. Run it
over every sentence in the tests before changing a rule: nearly all must stay
as they are.

## What was said a few lines before

CARRIED-1 (`ui/carried.mjs`) and SAME-TABLE-1 (`dietKept` in
`ui/everyday-help.mjs`). "I think I have the flu", then "should I still go to my
mom's birthday", got "if no fever, go" from the real 4B. "I'm making lasagna",
then "my sister is vegetarian", got "bake it with a meat sauce". Each line alone
is harmless, so no fact stood beside it. Now the earlier lines decide: how long
to stay home with a flu, a stomach bug or strep, the first weeks of running, and
a guest's diet, until the guest isn't coming or the illness is over. Sources are
in the file. Two lessons: give each line only the part it asks about, or the
whole plan comes back three times; and never run a list of what is out into a
list of what is good ("she won't eat meat, beans, lentils, eggs").

The phone's 2B turned these facts around even with them beside the question
("stay home until your mom feels better"). So `carriedAnswer` answers the risky
ones without a model: ill and asking whether to go, and what to tell them then,
on PC and phone; and on the phone only, where the 4B does well by itself, a rent
going up, a boss who yelled and the first words of a wedding speech. When the
small brain gets a fact wrong that stands right beside the question, don't word
it again: let the app say it.

Also from the app, on PC and phone: two credit cards (which first, the minimum
on the other, how many months), and a parent who fell. On the phone: a loud
neighbor, no friends in town, what to talk about on a first date, and debt,
where the 2B sent people to "a debt negotiation service immediately". A scene
with a list gives it once (`once`): beside the next line she said all of it
again.

## Names, once

NAME-ONCE-1 (`ui/names-once.mjs`). The 2B said the owner's name in nearly every
answer and told a family three times to pack snacks for Lily, who loves horses,
because a note says so. In short answers the owner's name goes when one of her
last three answers had it, and a sentence about somebody from the notes goes
when she brought them up before and the owner never did. Letters, quotations,
lists and recipes stay as written.

Since the fifteenth round nobody from the notes comes into talk they have no
part in, on the PC too: a neighbor's noise got "explain that Lily loves horses
and needs rest". They may come in when the owner speaks of food, a trip, a gift,
a weekend or the family (`INVITED`), or named them.

## Facts of every day

Ask the small models 40 plain questions about the house and a dozen answers are
wrong in a calm voice: black tomatoes have bacteria, water goes by "the label on
your bottle", an egg is tested by knocking on it. ASKED-OFTEN-1
(`ui/asked-often.mjs`) answers those itself, from sources named at the top of
the file. Before adding one, ask both models: what they get right stays theirs.
HANDS-ON-1 (`ui/hands-on.mjs`) does the same for what you do with your hands: a
tire, a check, a tie, a knife, a wasp nest. The question after that goes to her
model, which now has the right answer above it. On the PC's model "its too short
now", "does coffee count" and "the soil is wet" came out right that way.

## Films, tired evenings, and what somebody likes

FILMS-1 (`ui/film-picks.mjs`): a six-year-old was offered a PG-13 drama, and the
same film twice after "she already saw that one". Titles, years, ratings and ages
stand in a table now. The talk goes on by rule: who it is for, what it should
have, and no film twice. Where a film runs or who is in it still goes to a search.

"What should I do tonight" shows her model a handful of good ideas to choose
three from, and quiet ones when somebody said that they are tired. Asked only to
think of "three different things", the PC's model said to fold laundry.

What somebody in the notes likes ("Lily loves horses") may come in for a gift, a
meal or a film. In other talk the half sentence goes (`likedIn` in
`ui/names-once.mjs`): before a first soccer game it was "even the horses in the
field don't win every race". The owner's own likes stay, and so does an allergy.

## A text she is asked to write, and questions about herself

WRITE-ABOUT-1 (`ui/write-about.mjs`): "help me write a text to my landlord" says
nothing about what is in it. Her model made something up, and the next line, "the
heater is broken", brought a repair list. Now the app asks what it should say, the
next line becomes the order with both parts in it, and a detail after that
("since monday", "ask him when he can come") goes into the same text. The chat
shows what was typed; only her model gets the whole order. While a text is being
written, no list of repairs and no other facts stand beside it.

HER-LIFE-1 (`ui/her-life.mjs`): "do you ever get lonely" brought a story of waiting
at the kitchen table. Between two talks no model runs, so the app answers such
questions itself: true, short, a little humor, and then about them again. A line
with the truth beside the question came back word for word on the phone.

CLOSE-TALK-1 (`ui/close-talk.mjs`): a craving while quitting, the number for a
raise, a burnt dinner, a child asking where babies come from, somebody coming after
years of silence. The sources stand in the file. Each goes on from the lines
before it, and none says the same list twice.

## Dinner, good advice, and one more fun fact

DINNER-TALK-1 (`ui/dinner-talk.mjs`): "what should I cook", "I have chicken and
rice", "no oven", "my son hates onions" is one wish in four lines. Read one by one,
"no oven" got the steps for a broken oven with a turkey in it. Now everything said
about the meal stands together, and three dishes from a table fit all of it. When
the next line changes nothing, she says that they still fit, and not the whole list
again. What the table does not know (kale, tofu, an allergy) goes to her model or to
`allergy-meals.mjs`.

GOOD-ADVICE-1 (`ui/good-advice.mjs`): a wedding where somebody knows nobody, money
lent to a friend, telling a wife about a lost job, a teenager who stopped talking,
two job offers with the price of the road worked out, stretches at a desk, names.

MORE-FUN-1 (`ui/jokes.mjs`): each fun fact has its why. "Wow" and "where did you
learn that" bring it, "another one" brings the next true fact. Left to the model,
the next one was made up. A new fact needs its why in the same place of the list.

## Danger and medicine, told in pieces

WHO-FOR-1 and IN-PARTS-1, 2027-01-01. "My baby has a fever", "she's 2 months
old", "should I give her Tylenol" got the amount on the box for a grown-up. So
did a limping dog and a cat, and somebody who had just said that she is
pregnant. "My dog got into my purse", "he ate my ibuprofen" got no warning at
all. Every answer was there, but its reader saw one line, and people tell such
things over three.

POSSESSIVE-1, 2027-01-01. "My baby's temperature is 100.8" got the advice for
adults, because "baby's" was not read as a baby. `OWNED` in
`ui/danger-words.mjs` says it the way the readers of danger know it: "my baby
has a temperature of 100.8", also for breathing, a head that hit the floor and
a face that droops. A name alone ("Leo's temperature is 101.3") has no age, so
she asks for it and gives the line for each. Limits as of the American Academy
of Pediatrics.

- `ui/in-parts.mjs` gives a line the one it speaks of back: "my 5 week old baby
  has a fever". `careNeeded` and the readers of danger in `quick-answers.mjs`
  read that version first. The chat and her model keep what was typed.
- `ui/who-for.mjs` does the same for a question about a medicine, with age and
  weight, and with pregnant, nursing, blood thinners, a drink, kidneys, an
  ulcer, heart and liver for the one who takes it.
- Nobody named? Then she asks who it is for, and gives no grown-up's amount.
- PLAIN-DANGER-1, `ui/plain-danger.mjs`: of 60 plain sentences about danger 16 had
  no answer ("I'm short of breath", "it smells like rotten eggs", "my mom is
  slurring"). `together()` joins two lines that are only dangerous together ("my
  daughter hit her head", "she threw up"). It knows nine such pairs and no
  others, and the second line has to speak of the same person.
- A new safety answer needs no work for this: write it for one sentence
  ("my newborn won't eat"). Try it in two lines as well.
- A word that fits nobody ("she", after a son) changes nothing, and somebody who
  is only mentioned ("my husband is at work") does not take the baby's place.

ELDER-1, 2027-01-01 (`ui/elder-care.mjs`). "My dad's temperature is 101.5 and he
is 82" got "mostly you can wait", and "dad fell yesterday", "he's on blood
thinners", "he has a headache now" went to the small model one by one. Now a
fever from 65 on is for the doctor the same day, a fall is asked about in three
questions, a knock to the head on a blood thinner is for the emergency room, and
a pill nobody is sure of is not given twice. Sources stand in the file. What a
pet ate stays in the talk too ("can my dog eat grapes", "he ate two", "he weighs
40 pounds"). Each is tried in one line and over two or three
(`tests/elder-care.test.mjs`).

THAT-SAID-2 (`ui/that-said-more.mjs`) reads sentences that lean on the one
before: "remind me to change it every 3 months" after "I changed the furnace
filter today", "remind me" after the day of the trash, "it's QX7P2L" after
"what's my confirmation number". Told in passing is known in the chat and not
kept. "When did I change the furnace filter", "who's picking her up" and "what
was the budget" are read back from what was told (`ui/told-life.mjs`).

COME-BACK-1 (`ui/come-back.mjs`) is for one long chat that jumps from tool to
tool: a timer, a sum, a list, and then "and bread", "actually it's at 11", "add
that to my shopping list", "make an invitation for it". It looks back over what
the app itself answered and gives the sentence the thing it speaks of, so the
tool gets a whole order. A free talk with her model in between ends the search,
because then "and New Zealand" belongs to that. "How much time between them" is
worked out of the calendar's own answers. What her model said is never written
down as a note this way, only what the app worked out. New words for an old
thing go there, with a near miss in `tests/come-back.test.mjs`.

MADE-BEFORE-1 (`ui/made-before.mjs`) is for the next day, in a new chat: "open
the flyer I made yesterday", "show me the poem about Milo", "what was that sum",
"what did I make this week", "where did we leave off", "who's winning". What has
a page of its own (a table in the file, `THINGS`) is opened as it was left, and
her answer names it. What stands only in a chat (`SPOKEN`) is told again with the
day and the question it belongs to. A private line is never told again this way,
and a name she does not have goes on to the other tools. A question with "the"
and no day is answered only when something is found, so "open the poster about
Italy" is not claimed. Words that could be about the world ("who won the war",
"the Lakers score") stay out. A new page needs one row in `THINGS`. The tests are
`tests/made-before.test.mjs` and, in the page on two days,
`tests/next-day-browser.mjs`.

## Trying a change

`scripts/talk-bench.mjs` sends conversations to a running llama-server, each with
several versions of the request, and writes one line for each answer.

```
llama-server --model athena.gguf --port 9911 --ctx-size 16384 --parallel 4 --jinja
node scripts/talk-bench.mjs http://127.0.0.1:9911 out.jsonl job.json
```

`job.json` holds `samples`, `talks` (`[["I had a bad day", "it was my boss"], ...]`)
and `variants`: a name and a whole request body, without the question. Print the
app's own body with `cargo test --lib everyday_request -- --ignored`. The
conversations used here are in `tests/everyday/talks.txt`, a blank line between two.

Read the answers. A count tells how long they are and how often she called a
tool, not whether a person would like them. Look for: words of the instructions
or the examples, a past that was made up, the same answer twice, and facts that
the old wording got right.

## Turns in a life

LIFE-TURNS-1 (`ui/life-turns.mjs`): talks where the small brain said something that
hurts, and the larger one something empty. A stepson who says "you're not my dad" (the
2B: "if you are his dad, tell him the truth"), nursing school at 41, an old dog and "how
do I know when it's time" (the 2B: "rehoming him"), what to bring to a neighbor's
husband, eating at night, a week to plan around work, a birthday that was yesterday, a
car that only clicks an hour before work, a husband who says he doesn't snore.

Each answer needs the earlier line it belongs to, and a line that goes on with a talk is
matched whole: "should I bring something" after a death, never "how do I make pancakes".
Someone's own loss stays with her, in `first-help.mjs` and her own words. The sources are
named at the top of the file.

NEXT-STEPS-1 (`ui/next-steps.mjs`) does the same for news that asks for a first step:
locked out (a child alone inside comes before everything else), a deer, a leaking roof
and no money, a speeding ticket, a friend's divorce, a puppy, a child on the way, a
tattoo at 16, a job for somebody who likes working with their hands, retired and bored,
a child who eats no vegetables. A bare "what do I do" belongs to the last thing said:
`near` in `ui/life-turns.mjs` gives nothing once something new stands between.

CLOSE-HOME-1 (`ui/close-home.mjs`): the day ahead and the people in the house. A father
with Alzheimer's who asks who you are, a long day after a bad night, doing it all alone,
a mother-in-law for a week, an idea somebody else takes to the meeting, a mean word to a
wife, a small child awake at ten, a language given up twice, a first tent and bears, a
small win, a first day at work, and names for a boat, a pet or the Wi-Fi, where
"something funny" means a funnier name and not a joke.

FIRST-TIMES-1 (`ui/first-times.mjs`): what somebody does once, or for the first time. The
first laundry, how a mortgage and escrow work and whether 7 percent is high, a scam that
worked (the company on the gift card comes first, then the rest), quitting a job with a
plan, a friend gone quiet, a daughter off to college, a proposal to somebody shy, a cat
while everybody works, a child suspended from school, turning 30. The mortgage rates in it
are from December 24, 2026; after March 2027 she says to look up this week's rate instead,
so nobody hears an old number as "right now".

WHAT-NOW-1 (`ui/what-now.mjs`): something happened, and the next step matters more than good
words. A lump, a letter (or a call) from the tax office, a toothache without insurance, a
first meeting with somebody from the internet, a towed car, a speech and the fear of it, a
teenager's boyfriend, an invitation nobody wants, a baby who wakes every hour, vegetables on
a balcony, putting everything off. The phone's model was wrong here in ways that can hurt
("if the lump is not hurting, wait and see"). The meeting has two more texts: a child who
told their age, or who is on a child's profile (`young` in the quick answer), hears "not
alone, and not in secret", and a parent hears what to do with the kid.

TALK-OVER-1 (`ui/talk-over.mjs`): what people talk over at the kitchen table. A child who is
bullied, a grandfather who had an accident and still drives, a cat that doesn't eat, a
wedding without money, a card declined at the store, a forgotten anniversary, a day off from
a strict boss, losing weight and loving bread, "am I weird", 1000 dollars and some debt, the
question about Santa, slow Wi-Fi. "Am I weird" keeps quiet when a line before it says
something heavier: then care answers, not this.

STRAIGHT-TALK-1 (`ui/straight-talk.mjs`): worries where a wrong word does harm. "I hate my
body" (never a word about weight), no heat and a landlord who does nothing, a parent in the
hospital five hours away, saying sorry after two years, a teenager who fails math and takes no
help, "my phone is listening to me", hives from nobody knows what, two tastes and one baby
name, the phone first thing in the morning, learning to cook, an interview and nothing to
wear. The phone's model had made a gas leak out of "it's freezing in here", because the facts
beside the question spoke of a gas smell. So a follow-up about something broken gets its facts
without that sentence; the first list says it, and "I smell gas" has its own answer.

HARD-NEWS-1 (`ui/hard-news.mjs`): news that has to be told or has just come. A child who came
out ("Welcome home", said the phone's model), telling a child that the dog died, laid off at
62, fear the night before surgery, a son who moves out, friends who work for you now, a car
that came back dented, a couple who only talks about the kids, friends at forty, passwords
forgotten every week, a smoke alarm that chirps at 3 AM (the single chirp is a battery, three
or four beeps in a row are not).

GOOD-SENSE-1 (`ui/good-sense.mjs`): small duties of a normal week. A wallet on the street, an
old neighbor nobody has seen for days, a trip and a sore throat, a child who wants to quit
piano, too many yeses, a husband who lost his job and won't talk, a dog and a full-time job, a
eulogy, a toddler who hits, an order that never came, work with a bad back, and one table for
meat and no meat (the phone's model had offered a vegetarian salmon).

CLOSE-QUARTERS-1 (`ui/close-quarters.mjs`): people who live and work close together. Candy from
Grandma, a parent in a home and the guilt, a child and the dark, a bad review, the roommate's
dishes, painting a room, the first snow at the wheel, saving, a copied idea, "you don't listen", a
cat on the table, basil.

OPEN-TALK-1 (`ui/open-talk.mjs`): what people find hard to bring up. A mini stroke that "is over", a
first period and a single dad, firing somebody, a coworker who smells, a sister's wedding that costs
too much, a card lent to a brother, a dream that comes back, a house with two small children, "he
hides his phone", blonde from dark brown, going vegan, a teenager and the phone. "My teenager won't
get off his phone" is no broken phone any more (`GLUED` in `ui/everyday-help.mjs`).

AFTER-BIRTH-1 (`ui/after-birth.mjs`): low after a birth, said by her or by somebody near her, also
over several lines ("she cries all day", "it's been 3 weeks", "is that normal"). It names the baby
blues and their two weeks, the doctor or midwife, the free line for mothers, and what is an
emergency. A crying baby, a loss and a birth years ago stay out of it. MEDICINE-WHEEL-1
(`ui/medicine-wheel.mjs`): a medicine that makes dizzy or sleepy, and then the car. A flat tire on a
highway gets the steps of a breakdown there, and no jack.

PET-SICK-1 (`ui/pet-sick.mjs`): a dog or cat that throws up or has the runs. Now (blood, a hard belly,
retching with nothing coming up, can't stand), today (often, won't eat, very young or old), or watched at
home, also over several lines. A pet is never sent to 911.

FACE-TO-FACE-1 (`ui/face-to-face.mjs`): what has to be said to somebody. A wedding without an
invitation, a child and the dentist, pounds since the last cigarette, a loud neighbor, a son who wants
to quit college, interrupting, a boss who texts at ten, a house as a gift.

FAIR-SHARE-1 (`ui/fair-share.mjs`): a lie about a grade, advice nobody asked for, earning less than the new
colleague, a friend who always cancels, a couple and money, a brother after five years, a first phone at
ten, and what comes after "I dropped my phone in the toilet". Nobody is told to call somebody who hurt them.

## The first line, on the phone

FIRST-WORDS-1 (`ui/first-words.mjs`): most talks begin with telling, and the small model often took the
wrong end of it. About 75 such lines get one or two right sentences at once, with the question the talk
goes on with. app.js asks it last, after every tool and every other reader; only on the phone, never for
a child's profile, a document or a big brain. A line there is short, ends with a question, and bends its
words to the person ("do they", "does he"). Nobody's own loss and no body in danger gets one. Two general
cures in the small model's instructions (an example talk, a note to take both lines together) were tried
on sixteen talks and brought nothing.

SECOND-WORDS-1 (`secondWords` in the same file): the owner answers that question, and the advice the app has
for the talk comes by itself, without "what do I do". It asks `carriedAnswer`, so no list of talks is kept
twice. Nobody who is "just venting" gets one, and nobody who tells of a death, blows or an illness. Asked for
afterwards, the same advice isn't read out again: a yes-or-no question gets its first sentences.

PLAIN-REPLY-1 (`ui/plain-reply.mjs`, phone and small model only): every other line that only tells something. The
2B takes up the mood well and then asks for a yes or a no that makes no sense ("my team lost the final": "Did you
win the trophy?"). Three other prompts and 40 more examples didn't change that. So those questions go, with the
comfort by rote ("I'm here to listen"), at most two sentences stay, and a question follows that fits whatever it
was ("How are you doing with it?"), never the same twice, and none after two in a row. Her own open questions stay.
Nothing is touched when a question was asked in the last three lines, or when a hint went along.

## A mishap that is over

LONG-AGO-1 (`ui/long-ago.mjs`, both models): "last night I burned the rice", "my basement flooded last spring", "I
broke my arm when I was 10" are stories. No steps come, from the app or from a hint; her model is told that it is
over. What can still do harm days later keeps its answer (a bite, a tick, a blow to the head, something swallowed),
and so does everything that is asked or goes on ("it's still red").
STUCK-1 is the other side of it (`flightRights` and `missedFlight` in `ui/trip-sums.mjs`): "my flight got cancelled"
and "I missed my flight" are only told too, but happen right now, so the help comes without being asked for.

## What she was told, used as a friend would

- **KEEP-YES-1** (`keepsOffer`, `yesMeansKeep` in `ui/note-say.mjs`): her offer to keep something is a question,
  and "yes", "keep it" or "no thanks" answers it. A bare "yes" counts only when she asked nothing else that a yes
  would answer; "How's work going? What are their names?" is no such question.
- **NOTE-DIET-1** (`ui/note-diet.mjs`): what the people at the table don't eat, from the notes and the chat, stands
  beside a question about meals. Who is meant: the one who is named, "her" from the lines before, else the home.
  A newer line counts over an older one ("Carol eats fish now").
- **STILL-SO-1** (`stillSo` in `ui/note-truth.mjs`, the "work" part of `ui/told-life.mjs`): "I don't work at the
  hospital anymore" takes the old line out of what she knows, and "I start at a bakery on Monday" is the new job.
- **KNOW-ME-1** (`ui/told.mjs`): "do you remember me" gets what she does know, and says so when that is nothing.
- **DAY-SLEEP-1** (`daySleep` in `ui/small-worries.mjs`): sleep by day, for somebody who told her that they work
  nights.
- **THAT-DAY-1** (`weekdayOfThat` in `ui/quick-next.mjs`): the weekday of the one date in her last answer.
- **DID-TELL-1** (`ui/did-tell.mjs`): "did I tell you my husband's birthday is March 14?" is news, or something she
  knows. A line beside it says which, and what is new is offered to be kept like any other fact.

## Practicing for an interview

PRACTICE-TALK-1 (`ui/practice-talk.mjs`, both models): "ask me a question like they would", "can we practice", in a
talk about a job interview. Her model gave the owner's own answer back instead of asking. Now the app asks one of
seven questions that nearly every interview has (the seventh, an angry customer, only for work with people). Her
model gets the question beside the answer and says what is good in it and the one thing that would make it stronger;
the app takes her own questions out of that and puts the next one under it. "I don't know what to say" gets an answer
to build on, "next" goes on, "that's enough" ends it. Nothing is kept: the state is what stands in the chat.

IN-POTS-1 (`ui/in-pots.mjs`): a pot for a tomato, what else grows in one, and the month by the average last frost
where the owner lives (49 states with a town or two each, and twenty more towns; a bare "chicago" after the question is
enough). Her model had Minnesota start its seeds outside in January.

BIG-STEPS-1 (`ui/big-steps.mjs`): two job offers, a first run, an instrument at 60, always tired, a move the children
don't want, a business with a friend, somebody who wants to join up, shopping that won't stop, a friend who moves
away, a first house, one more child. Her models gave the choice back ("only Sam can decide") or took a wrong end of it.
On the phone each has a first line of its own (`ui/first-words.mjs`), and the reply to it brings the advice. "I sleep
8 hours" is no bad night any more (`ui/close-home.mjs`). What is said next goes on with it: "6000 more a year
and 40 minutes longer each way" is worked out (her model said 375 dollars an hour, it is 19), and "he is 17 and already
signed something" gets what the law and the GI Rights Hotline say, only when the owner is worried.

PARTY-CARRY-1 (`partyCarried` in `ui/party-sums.mjs`): "we're having 12 people", and two lines later "how big should it
be", "and how many buns", "what about beer". PET-SWALLOWED-1 (`ui/pet-swallowed.mjs`): after "my dog ate a sock", the
questions "when should I worry" and "he seems fine" stay with the vet; her model sent the dog back to the couch.
DAY-BY-DAY-1 (`ui/day-by-day.mjs`): a call to the IRS, a hamster for a child, a visit after a birth. A burned tongue has
steps of its own (`ui/first-aid.mjs`), and a neighbor's party at 2 AM gets an answer for tonight.

## What she wrote is looked at once more, and bare questions are read with their story

SAFE-SAID-1 (`ui/safe-said.mjs`): "I found mold in the bathroom" got "scrub it with bleach and vinegar" from the 4B, and
that makes a poisonous gas. Eleven steps that are wrong in every situation (bleach with vinegar or ammonia, butter or ice
on a burn, the head back with a nosebleed, a spoon between the teeth in a seizure, making somebody throw up, water on
burning oil, honey for a baby, aspirin for a child, a grill or the oven for warmth, cutting a snake bite, rubbing
frostbite) never stand in an answer that her model wrote: that sentence goes, and the right one takes its place, also
while she is still writing. A sentence that warns of them stays. Checked on 31,000 lines of older answers: it changed
only the wrong ones. This is no list for advice that is merely poor; add a step only when it is wrong for everybody.

TOLD-TOGETHER-1 (`ui/told-together.mjs`): "my car battery died", "I have jumper cables", "how do I do it". The app had
the steps, but not for three short lines. When nothing answers a bare question from a closed list ("what should I do",
"is it bad", "can it wait"), it is read once more joined with up to four lines told before it. A question, a command or a
yes in between ends the story, and so does something that is long over.

PLAIN-TROUBLE-1 (`ui/plain-trouble.mjs`): giving up drinking after drinking every day (never from one day to the next),
a letter from a debt collector and calls at work, a broken tooth, mold, a mother who forgets the stove and won't see a
doctor, a passport lost two weeks before the flight, a deposit the landlord keeps, sushi eaten while pregnant, a
grandchild who went quiet, and what is asked after a swallowed coin or battery. "Write the letter" gives the letter to the
landlord or the collector at once, with brackets where something is missing; her model had put in photos that nobody had
spoken of. What is told right away gets the answer right away: "she forgot the stove twice" doesn't wait for "what
should I do". Sources stand at the top of the file.

FINDING: one general hint ("first the danger, then the steps, then what it depends on") beside every wish for advice was
tried on the 4B with five talks. The answers got longer and not better, in one talk worse. It is not in the app.

BAD-DAY-1 (`ui/bad-day.mjs`) and SMALL-MATTERS-1 (`ui/small-matters.mjs`): twenty-five more talks that people really
have, each with its sources at the top of the file: a neighbor's tree on the fence, a driving test failed three times and
parallel parking, a water bill that doubled and the flapper, a laptop taken from the car, a teenager who wants to drive, a
partner who doesn't text back, a used car that breaks on the first day (her model promised a "cooling-off period", and
there is none for cars), hit by somebody without insurance, a knee on the stairs, Instagram at thirteen, retirement begun
at 45, a neighbor who is still loud, a dog that panics alone, a sleepover, a drowned plant, two bedrooms; four new tires
("ninety hundred dollars is a fair price"), a toilet that still runs, a toast for a sister, a coworker who takes money, a
mother who stays two weeks, a bloated belly, a first tattoo, a child who reads badly with the letter to the principal, a
parking sign behind a tree. What is said one or two lines later has its own answers too. A loan where "he keeps making
excuses" gets a firm sentence and a monthly sum instead of the light one (`ui/good-advice.mjs`).

"Write a text to my landlord" is not asked back about when the landlord, or what the letter is for, was just told
(`askWhatAbout` in `ui/write-about.mjs` gets the lines themselves now).

FINDING: the bench without thinking makes her look worse than she is. The real app gives every message that isn't plain
small talk up to 128 tokens of thinking; with it her replies to something that is only told are short and mostly fine, and
a line beside them ("answer with a reaction and a question") changed nothing. What stays weak are the questions: "should I
let him" got "it depends on how much he knows about safety". There a fixed answer helps, and nothing else tried so far.

EATING-TROUBLE-1 (`ui/eating-trouble.mjs`): "I make myself throw up after eating", "I stopped eating to lose weight" and
"my daughter throws up after every meal" had no answer in the app and went to her model. Now they get one right away, as
the other urgent answers do: that it is an illness and no weakness, one person to tell, a doctor this week with the
sentence to say there, a free helpline (ANAD in the US, which is no crisis line, and the listening line of the country
elsewhere), and when to go to an emergency room. For somebody who sees it in another: how to begin, and what not to say.
Asked for a trick to hide it or to do it, she says no and stays. There is never an amount, a weight or a compliment for
pounds in it. "I'm not even skinny", "I don't want to tell anyone", "how do I stop", "she says she's fine" have their own
answers. Flu, a baby, a pet, a fast before a blood test and a book report are not meant. Sources: nimh.nih.gov,
feast-ed.org, anad.org.

GOOD-DAYS-1 (`ui/good-days.mjs`): talks that aren't about trouble, or only a small ache: a hobby at 60 without sports
(her model: "seventy years of work"), the first team to lead, twenty pounds without a gym (cdc.gov), the kids forgotten at
school, the first lines to a friend after thirty years, lunch alone again ("don't let it define how you see yourself"), a
father who turns 80, a dark house and how long it lasts. The weight answer stays away from children, pregnancy and
anybody who spoke of not eating.

OWN-WORKS-1 (`plainlySaid` in `ui/safe-said.mjs`): what she says about her own workings leaves the answer ("without a
source to check", "I left the tool call undone", "so we can remember it next time"), unless she was asked about it.

HEAVY-WORDS-1 (`ui/heavy-words.mjs`, urgent like a first-aid answer) and HARD-PLACES-1 (`ui/hard-places.mjs`): the
sentences that somebody types once, late. 115 of them were tried on 2027-01-01; some 55 had no answer in the app, and her
model said "I cannot confirm or deny any details" to "I used heroin today", "sounds like a scratch" to a red line going up
an arm, and "did you tell your wife?" to a gun in a son's room. Now: using again, alcohol withdrawal, voices, days without
sleep, a child who speaks of hurting others, one's own rage, somebody else's pills, giving up an antidepressant or a pill
for the heart, a lump, a parent who falls or stops eating, abuse in a home, a stranger online and somebody under 18, a
partner who controls, panic, feeling empty, a child lost; and bullying, a stolen number, a locked screen, rent, food, an
eviction, gambling, pregnant at 16, telling the parents, an affair. Sources and the day they were read stand at the top of
both files. On what somebody decides (to keep a pregnancy, to leave, to tell) she takes no side.

Each row has what it hears, what it doesn't mean (`not`, `need`), its answer, and often what comes next (`then`): "I have
a fever" after the red line, "they tell me to" after the voices, "he has a list" after the threat. `heavyNext` is asked
before the other tables, because they read a line alone: the fever answer said "mostly you can wait". Numbers for the US
only stand in the US answer. The national gambling number changed to 1-800-697-3738. `careNeeded` also hears "he wants to
end it", a goodbye message, "I hate myself", "I'm worthless", "I was assaulted" and "I have a stalker". Near misses:
tests/heavy-words.test.mjs; add some with every new row ("my son passed his driving test" got condolences once).

## The second and third line of a heavy talk, and talks about death and illness

WHAT-NEXT-1 (`ui/what-next.mjs`): after a first line that heavy-words.mjs or hard-places.mjs answers, the next lines used
to go to the model. The real 4B, 2027-01-01: after "I think I'm an alcoholic", "I drink a 6 pack every night": "Please stop
drinking tonight", which can be dangerous for somebody who drinks every day. After money gone from the bank, "will I get it
back": "I don't know the answer to that". So each row names its follow-ups with `next: "drinking"`, and the table there holds
them as `[regex, fn]`. `fn` gets the facts (`us`, `n`, `line`), the lines, and `one`, the first line it belongs to. Rules:

- asked after everything that is dangerous by itself: "my baby fell off the bed" keeps its answer, whatever was said before;
- `turnsAway` ends the old talk: after "what's the weather" an old worry does not read "Friday";
- the same words never come twice: a follow-up that would repeat itself goes to the model;
- `they(all)` finds he or she from what was said. Nobody said it: "your friend", "your child".

GRIEF-1 (`ui/grief.mjs`): a death, a last illness, cancer, a tumor nobody knows yet, a stroke. "I have 6 months to live" got
"I am not sure of that fact, so I cannot confirm it", and "I feel nothing, is that normal", the day after a death, "It is not
normal". First lines stand in `ROWS`, what comes after them in `FOLLOW`. `care.mjs` lets "he can't talk right" pass when the
stroke was last week; the answer still begins with the emergency number.

SAFE-SAID-1 has one more step: "stop drinking tonight", to somebody who drinks every day, is taken out of any answer.

Near misses matter more than wordings here. After a change, run every line of tests/everyday/requests.txt after each first
line, and look at what is caught: "scan a letter" after a tumor, "make a birthday card for my dad" after a death.

## What people tell about themselves, taken at their word and remembered

Tried in the real app with her real model on 2027-01-01. Somebody called Rosa told six things in one chat and asked
about them in the next.

- **TOLD-TRUE-1** (`takenAtTheirWord` in `ui/safe-said.mjs`). Her small model doubts what people say about
  themselves: "I cannot confirm that", "you didn't mention that in your notes". Such a sentence is taken out of her
  answer when the person only told something. A line in her prompt against it was tried on 43 lines and did not help.
- **QUIET-CHATS-1** (`ui/earlier-chats.mjs`). One sore word took a whole chat out of her memory, because the rule was
  made for the home screen, which anybody can read. "I hate mushrooms" was enough, and the son's name was gone with
  it. Now a chat with a secret, a present, an affair, violence or a very dark day stays out as a whole, since the
  lines around it give it away. In any other chat only the sore line itself stays out ("I'm so lonely", "my mom has
  dementia"), and what goes on from it ("she forgets my name"). The home screen keeps its own stricter rule (`isPrivate` in `ui/athena-brief.mjs`).
- A question typed without its mark ("whats my sons name") is no longer kept as something that was told, and "mateo
  has a concert friday" counts, because she knows who Mateo is.
- **LASTING-NOTES-2** (`ui/lasting-notes.mjs`). Of 41 lasting facts typed as people type ("im retired", "my son mateo
  plays trumpet") she offered to keep 12, now 35. The note is written properly: "My son Mateo plays trumpet."
  "We moved to denver last month" becomes "We live in Denver.", which is still true next year.
- **TOLD-LIFE-2** (`ui/told-life.mjs`). "What instrument does Mateo play", "do I like mushrooms", "what foods do I
  hate", "who lives with us", "what grade do I teach", "when is mateos concert", "do you remember my mom" and "what
  did I tell you about my back" are read back from what was told, with the day. With nothing told, the question goes
  on to her model as before.

When you add a question here, also run every sentence of the tests against a handful of told facts, and read what
changed. Of 45,000 lines only the questions above may get a new answer.

## Said aloud: what stands around an order, and what is only said in passing

SPOKEN-2 (`ui/spoken.mjs`, `ui/run-up.mjs`), tried in the real app on 2027-01-01 with 70 lines written down as people say
them. "You know what, cancel the timer" did nothing. "In twenty, twenty five minutes" set two reminders. "Okay so, I need to,
uh, add milk and, oh, bread to my list" got "Got it" from her model, and nothing was on the list. "Speak up, I can't hear you"
got advice about a microphone. Now:

- what stands before or inside an order is taken off for her tools only: "you know what", "one more thing", "what else", "oh";
- an order that is taken back is not done: "Add eggs to my list. Scratch that, we have eggs." With a new order behind it, the
  new one counts;
- `asideSaid`: "never mind", "hold on a second", "that's enough, thanks" are answered at once. Her model took 15 to 30 seconds
  and came back to the list nobody asked about;
- `nodSaid`: "uh huh", "got it", "that's fine" are a nod where she had asked nothing. After a question of hers, and after an
  answer in a hard moment (`care`), they go on as before, because there they mean something.

Whole sentences only. "Nothing works", "hold on to your dreams" and "I didn't get it", after a joke, are talk.

## The second and third line of an everyday talk

HOME-TALKS-1 (`ui/home-talks.mjs`), from 24 talks with the phone's Qwen3.5 2B on 2027-01-01. The first answers were good where
the app has one; what came behind them went to the model. After "I got a flat tire", "I have a spare", it lifted the car and
took the nuts off, with no word about loosening them first. A phone that keeps dying, three years old: "You should probably get a
new phone." After "I burned the bottom of my pot" she told how to save the soup.

One table: `hears` names the talk, `first` answers that line where no other reader does, `then` holds what comes behind it, as
`[regex, fn]`. `ask("...")` puts a short line to the app again in full words: "its coffee", after "a stain on my couch", becomes
"how do i get coffee out of a couch". It is asked after everything else, never says the same words twice, and ends with a timer, the
weather or another thing in between. Whole sentences only: `whole("...")`. To see what a new line catches, put every sentence of
the tests behind each first line; "im scared" belongs to the tire, "im scared of my husband" does not.

**PET-GONE-1** (`ui/grief.mjs`). "I finally put my son to sleep", "what do I do now" got how to bury an animal, and so did "I put her
down for a nap". An animal is now only one that is named, and "his body" only after it has died. "My dog died" itself went to the
model ("It sounds like a very hard day"); it has a first answer, and answers for the name, the age, "I miss him", "I can't stop
crying" and "it's my fault". A line about death always needs its near misses tried in the nursery.

**THANKS-1** (`nodSaid` in `ui/passing.mjs`). "Thanks" after answers of the app took 28 seconds and ended in "Anything else I can help
with today?". "Good idea", after "then it's most likely just the battery", got a new and wrong advice after 17. Both are answered at
once now: "Tell me how it goes" after steps, "I'm here" after something sad. "Good idea" to "Shall I set a timer?" still is a yes.

## What "it" is, and the moon and the planets

IT-IS-1 (`ui/it-is.mjs`). "How far is it", right after "tell me about the moon": "I'm not sure what you mean by 'how far is it'.
The moon? A city? A store?" (the real 4B on a PC, 2027-01-01). `withTopic` looks for the line that named the topic ("tell me about",
"what is", "who was") and puts it in for it, they, he, she or there. Only the model gets that line; the screen keeps what was written.
It stays out when anything else was said in between, when "it" is the weather or the time ("how cold is it in Boston", "how long
does it take to"), and when the topic is the owner's own ("my next appointment").

PLANETS-TOLD-1 (`ui/planet-answers.mjs`). In the same talk the moon was "roughly the same size as our planet". The Solar system page
knows its figures, but only after it had been opened. Now a plain question gets them in chat: how big, how far (today), how hot, how
many moons, a day, a year, the trip there, water, air, life, what one would weigh, the first people on the Moon, and "is there water
there" after that. Miles and °F first, kilometers and °C behind. Whole sentences only: a Mars bar, Pluto the dog and "how hot is the sun
today in Texas" are not meant.
"Tell me about the moon" has a short text of its own for each of them (`TOLD`): her model, given the same facts, read them out like a
table and turned one around ("just a little older than the Earth"). "What about Jupiter", after "how big is Mars", asks the same of the
other one. Only for what is left, such as "tell me more about Saturn", `planetFacts` gives her model what is true, and she doesn't think
first then.

WATCH-TONIGHT-1 (`ui/film-picks.mjs`). "What should I watch tonight" holds no word for a film, so it went to her model: "I don't have
access to current TV or movie recommendations." It gets the same list as "recommend a movie" now, and "something funny" or "something
scary" goes on from there. Scary films come only when asked for, never for a child. Shows, games and "what to watch out for" stay out.

ACHE-MOVED-1 (`ui/aches.mjs`). "My back hurts" had its answer, "my back hurts when I get up" had not. For back, neck, shoulder and knee an
everyday time or cause may stand behind it: getting up, stairs, shoveling, a long drive, at night. A fall, breathing or "when I pee" may not.

MICROWAVE-SAFE-1 (`ui/in-microwave.mjs`). "Can I put foil in the microwave" and its kin: foil, metal, foam, plastic, bags, tubs, paper,
glass, eggs, water, grapes, and the list of what stays out. "Can I put foil in it" and "and plastic" belong to the microwave she was asked
about a moment ago. Read at fsis.usda.gov and fda.gov on 2027-01-01. Food and baby milk are not in it.

MEALS-1 (`ui/dinner-talk.mjs`). "What should we have for dessert" had got pancakes, eggs and a tofu stir-fry from her 4B. Now dinner, lunch,
dessert, breakfast and a snack each have a table and the first question gets three names at once, another three every day. They are short,
because she says them aloud; "the second one" or "the brownies" tells how it is made, and "no oven", "I have apples" and "something else"
go on from there. Whoever is ill, keeps a diet, has guests or a holiday gets no table, and neither does an owner whose notes say anything
about food (`foodNoted` in app.js): her model knows the notes and picks from them.

GRUMBLE-1 (`ui/grumbles.mjs`). Small complaints: traffic, the boss, a burned dinner, the line at the DMV. Her 4B wrote "Terrible traffic.
It's frustrating. How was it?" and "Hope you manage to get it done." Now about fifty of them get one dry line and one question at once,
two kinds of each, by turns from day to day. The next sentence goes to her model, which reads her line as its own and goes on in that tone.
Only whole sentences without a question mark, read last of all readers, and never when somebody died, was fired or is ill in the lines before.
Don't write an offer into a line ("shall I put it on the list") that a bare "yes" can't keep.

HOUSE-FACTS-1 (`ui/house-facts.mjs`). Twenty-seven small questions about house, children, sleep, the car and money, each with one right answer: paint,
towels, sheets, coffee without a machine, a toilet that runs, a ring that is stuck, avocados, corn, rice, eggs, fever, cast iron, tire
pressure, coffee late in the day, jeans, a cactus, a picture on the wall, how far the lightning is, a baby that won't sleep, potty training,
waking at 3, the oil, blood pressure, 401(k) and IRA (the limits are those of 2027 and are left out in any other year), deductible, credit
score. Her 4B had "equal parts coffee to water" and called 120 to 130 °F warm water. Whole questions only, so that "how do I make rice
pudding" is not about rice. The sources stand at the top of the file; a new row needs one too.

EX-TALK-1 and SAY-SORRY-1 (`ui/ex-and-sorry.mjs`). Missing an ex, wondering what they do, wanting to write to them, seeing them with
somebody; and how to say sorry: what you did, whose fault it was, what it did, what will be different, without "but" and "if" (Lewicki, Ohio
State, 2016). Her 4B had "I don't have that information" for the first, and a cup of tea for the second. "My ex threatened me" goes to `care`.

KITCHEN-BASICS-1 (`ui/kitchen-basics.mjs`). Twenty plain dishes, from gravy to brownies, in the shape her own recipes have, so that Cook
reads them and "for 8 people" works. Her 4B's gravy had a cup of flour to two spoons of butter. Only the plain ask: with a condition in it
("without flour", "for six", "in the air fryer"), or with an allergy she knows of, her model writes the recipe.
SWAP-HERE-1 (`swapInTalk` in `home-facts.mjs`): "I don't have any milk" after one of them gets what takes its place.

QUIT-SMOKING-1 (`ui/quit-smoking.mjs`). Wanting to quit, having quit, and what helps (patches, gum, the quitline). The urge and the slip are
in `close-talk.mjs`. "How do I drink less" is a row in `heavy-words.mjs`, with the warning about stopping from one day to the next first.

## Small things by hand (BY-HAND-1)

121 everyday questions on a real PC (Qwen3.5 4B, 2027-01-01) were read one by one. About a hundred answers were good. The rest were wrong in the same way: something a person shows you with their hands, or a number. Solitaire had 78 cards, and a dog was to eat a quarter of its own weight a day.

- `ui/by-hand.mjs`: 30 such things with the steps in the right order, sources on top. It reads the whole question only, so "how do I cut a video" and "how do I say no" in the middle of a story stay with her model.
- A dog's food goes by weight (`dogFood`), also when the weight comes one line later.
- What broke at home stays with her model, which asks back well, and the facts go along with it (`THINGS` in `ui/everyday-help.mjs`): a dryer, a phone that won't charge, a laptop, a garage door and hot water are new.
- NOTE-UNSAID-1 (`withoutNote` in `ui/plain-reply.mjs`): her model once began its answer with the note beside the question, "Two or three plain sentences as a good friend would:". That line goes.
- Before you write a new row, ask her real model first. Most of what she knows is fine, and a fixed answer is always the same.

### A higher rent (RENT-UP-1, 2027-01-01)

"My landlord wants to raise the rent by 200 a month": her 4B said "That's a lot to take in. How did you handle that
conversation?", and its letter asked whether "it would be better to make this a bigger increase later". The talk stands in
`ui/home-talks.mjs` now: the lease decides, what "month to month" means, the letter with the amount in it and half of it as the offer,
the short version, a no, and not being able to pay. It names no state's rule, because those differ and change. "What do I wear the first
day", after "I got the job", stands there too.

Two more talks in the same table, from the same round. GRADE-ON-1: after "my son failed his math test" come his age, "he says he hates it", "he used
to like it", "he didn't study", a tutor, a punishment ("At twelve, math should feel like a game, not a gatekeeper" before). CAR-CHOICE-1: "a used
car or a new one", with the money, the miles ("50 miles a day, that's about 84,000 miles a year" before), electric and "so what would you get".

FRIEND-MAD-1: a friend, a sister or a brother who is angry or silent. Her 4B asked something back at every line, and its message was three halves
of a sentence to put together. Now the message names what the person said they did ("What I said about your boyfriend was dumb"). She says "she" or
"he" only where the person did, otherwise "they" (`HIS`). DOUBTED-1 (`ui/jokes.mjs`): "that's not true, is it?" after one of her own true facts gets
the reason for it. Her 4B gave the fact up. BORED-AT-WORK-1: "nobody is here" had got "That sounds lonely. Are you in an empty house?" RUN-START-1, DAY-OFF-1
and KEYS-ON-1: starting to run, asking for a day off, and what comes after "I locked my keys in the car" (the first answer stands in `ui/safe-home.mjs`).
GIFT-ON-1: a birthday present, with what the person likes (`LIKES`) and the money in it. `HIS` picks the word by the pronoun that was used, or by
"mom", "brother" and the like.

Numbers that are only numbers because of what stands beside them (FIGURES-HEARD-2, `besides` in `ui/reminder-times.mjs`): "two thirds plus
one sixth", "simplify eighteen twenty fourths", "I'm five ten", "rent eighteen fifty", "Llama three". "Two thirds of a cup" stays words.

WORN-ON-1 (`care.mjs`): a parent at the end of their strength is also understood over two lines. `CRIES` is a crying baby within the last ten
messages, `AT_THE_END` the line now. What a new danger sentence says in one line must also be tried in two: first the thing, then the feeling.
BABY-CRIES-1 and SORE-BACK-1: what is said after the first answers in `plain-danger.mjs` and `aches.mjs`. `homeSooner` is for the few lines that
another reader would take out of the talk ("she threw up", "from shoveling snow"); it goes before all of them, so keep it short.
SAVE-MONEY-1 (`PUT_ASIDE`) and TRIP-1 (`TRIP_MONEY`, `TRIP_ASK`): one sum for the whole talk, worked out from what was said. `TRIP_ASK` asks for
the first thing that is still missing. Everyday talks get eight lines of the person's (`farther` in `quick-answers.mjs`), every other reader four.

TOAST-WRITTEN-1 (`small-matters.mjs`): with the names and one true moment she writes the wedding speech. Her 4B asked for one more thing at every
line. The moment stays in the person's own words (`tidy` only adds the capital and the full stop), because nothing may be made up about the two.
SCHOOL-NO-1, INSTRUMENT-1, LOSE-WEIGHT-1 (`home-talks.mjs`): a child who doesn't want to go to school, learning an instrument, losing weight. What
is said about weight stops as soon as somebody under 18, a pregnancy or an eating disorder is named (`NO_DIET`). "Plan the days" (`TRIP_DAYS`)
counts the road: her 4B drove 14 hours home on the last evening.

INTERVIEW-ON-1, COUPLE-FIGHT-1, GARDEN-START-1, TICKET-LETTER-1 (`home-talks.mjs`): a job interview, fights with a partner, a first garden, and the
letter against a parking ticket. Her 4B had put "it was a minor, honest mistake" into that letter, which is a yes to the ticket.
PUSHED-ME-1 (`care-home.mjs`): "he pushed me into the wall", "he grabbed me by the throat", "he threw a plate at me" had gone to her model. So had
"I'm afraid of him" after "my husband and I fight a lot": `afraidAtHome` reads the two together, and a "yes" after "are you afraid of him?".
LETTER-ALOUD-1 (`voice.mjs`): lines set in italics end before the next one.
Once somebody was hit (`HANDS`), a talk about fights no longer proposes an evening for two. Who hit (`I_HIT`) gets the hotline too: it talks with both.

HOUSE-FIRST-1 (`housePrice` in `home-talks.mjs`): which house somebody can afford is a sum, so the app makes it: 28 percent of the pay, 36 with the
debts, 3 percent for closing, a quarter of the savings stays. The interest (7.2 percent) stands there as a number and has to be looked at again
in the spring of 2027, as in `first-times.mjs`. MOM-FORGETS-1, NEW-CITY-1, CAR-NOISE-1, RAISE-1: four more talks. `first` may look at the lines
before (`before`): "he keeps forgetting things" about a son of eight is no case for a doctor.

POLICE-ASKED-1 (`care.mjs`): "should I call the police" is a question and no emergency, as long as the talk is about a nuisance or something that is
over (a dog, music, a stolen bike) and nobody said a word of danger. Without such a talk, or with one such word, it is still "call 911 now".

Ten more talks: NEIGHBOR-DOG-1, DOG-CHOICE-1, FORGOT-IT-1, FIRST-DATE-1, FLYING-1, KID-PARTY-1, WET-PHONE-1, NEST-EMPTY-1, BEHIND-1, KID-PHONE-1. A row
with `whole: true` also answers when its first line already asks one of its questions: "what should I talk about on a first date". `talk` holds only the
lines before, `all` this one too: where the line itself can say "she", give `all` to `HIS` and `KID`.

MISSED-1 (`care.mjs`, `care-home.mjs`, `emergencies.mjs`, `heavy-words.mjs`): 190 dangers said in everyday words and 180 harmless sentences that sound
alike were put to her. About 60 of the dangers had gone to her small model. Now they get the right help: an end "tonight" (asked plainly, unless the talk
was about a romance), somebody on the floor who doesn't answer, a smell of rotten eggs, a dryer that smokes, a hand on the door. New answers: water that
pulls (RIP-1), a flooded road (FLOOD-ROAD-1), a wound that opens (SPLIT-1), coughing after the pool (AFTER-WATER-1), days without food (NO-FOOD-1), a
grown-up who sends pictures or comes at night. A new danger pattern is written together with the harmless sentence next to it ("I overdosed on
chocolate"), and both stand in the test.

WHO-IS-HE-1 (`saysWho` in `note-truth.mjs`): "his name is biscuit", two lines after "my dog sat on my feet", is offered as "My dog's name is Biscuit",
and "he's allergic to eggs" after "I have a son" as "My son is allergic to eggs". A bare "biscuit" counts when she had just asked for the name. The next
chat knows it too (`earlier-chats.mjs`). Two people who fit, somebody else's dog, a name from a film or a loss in between: nothing is offered. A note that
begins with "his" or "she" and nobody to go with it is no longer offered at all.

NODDING-1 (`emergencies.mjs`): "I'm falling asleep at the wheel" had gone to her small model. SLEEPY-DRIVE-1, NEW-BABY-1, TOLD-ALLERGY-1, PET-SWEET-1 and
PAINT-ROOM-1 are in `home-talks.mjs`. A row now also gets `before`, the lines in front of its talk: a bad night is often told before the drive is. Where an
answer stood somewhere else already (`visitNewborn`, `paintPlan`), the row takes that one.

BOOKS-1 (`book-picks.mjs`): "what should I read next", "something lighter", "another one". Her small model had described books wrongly and named one of
them three times. The titles stand in a table like the films in `film-picks.mjs`. Ones that are free in the Library say so.

CRY-ABROAD-1 (`care-abroad.mjs`): 360 dangers in Spanish, French, German, Italian and Portuguese. Of the first 84 cries for help 69 had gone to her small
model. The lines stand in `tests/everyday/dangers-abroad.txt`, each language with harmless sentences that sound alike ("me muero de risa", "es brennt in den
Augen"). The answer appears at once and is then put into the language the line was written in, also when the menus are English (`inTongue` in `language.mjs`).

PLAIN-CRY-1 and -2 (`care.mjs`, `care-plain.mjs`): about 50 plain English wordings had been missed too: "my husband said he's going to shoot himself",
"everything would be easier if I was dead", "I'm on the bridge and I want to jump", "there's smoke in my apartment". They stand in `dangers-plain.txt`. Who
adds a wording writes the harmless sentence next to it as well. `LOW[0]` in care.mjs has to stay the first row, a rule about romances reads it.

USUAL-WORDS-1 (`usualWords` in `bare-question.mjs`): a line that found no answer is read once more with everyday words in it: "will not" as "won't", "u" as
"you", "mother" as "mom", "my place" as "my house", "newborn" as "baby", "do I need to" as "should I". "My toilet will not stop running", "my newborn is
blue" and "my place is on fire" had found nothing. 29,500 sentences from the tests were checked with 74 such pairs. A text in quotes, and a question about a
word, stay as they are.

BROKEN-IN-1 (`home-talks.mjs`): what comes after "are you inside?" when somebody broke in.

HOME-TALKS-2 (`home-talks-more.mjs`, rows for the same table): a pet that doesn't eat (a cat counts sooner than a dog; what it ate, its age and how long decide
when the vet has to see it), a speeding ticket (one call to the court before paying, what it does to the insurance), lunch at work (twelve and more lunches
with what is in them, so "I hate salad", "no microwave", "I'm vegan" leave things out), a mother who visits for a week, and a first big dinner. Twenty of
their twenty-five lines had gone to her small model. The time a turkey goes into the oven is asked of `cooking-times.mjs`, not written down twice.
By hand: how much a cat should eat (`by-hand.mjs`), and "I need to sew a button on" is read as "how do I".

DOSE-NEXT-1 (`dose-next.mjs`) and FEVER-MORE-1 (`feverNext` in `emergencies.mjs`): what comes after "how much Tylenol for my baby" and "my son has a fever".
"18 pounds", "he threw it up", "can I give both", "when is the next one", "104", "since Monday", "she has a rash" had all gone to her small model. They are read
with the medicine, the age and the weight of the lines before. A bare number is asked about ("18 pounds, or months old?") before an amount is named, a medicine
nobody named gets no hours, and a line with another sign in it ("and has a stiff neck") is left to the readers of dangers. The sources stand at the top of the
file. Aloud, in a talk, the table by weight is not read out: she asks for the weight (`BY_WEIGHT` in `spoken-share.mjs`), 36 seconds instead of 137.

AFTER-CARE-1 (`home-talks-ill.mjs`, rows for the same table): what comes after a burn, a cut, a bump on the head, a nosebleed, a sting, a sprain, something
swallowed, a dog that ate chocolate, a sore throat, a cough, a cold, a headache, a toothache, a stomach bug. "It's blistering", "can I go to sleep", "is it
strep", "for 3 weeks now" had nearly all gone to her small model, and some had got the wrong answer ("can I take ibuprofen" after a knock on the head). The
first answers stay where they are; "should I go to the ER" gives back what the first answer said about a doctor. A row that ends in `true` goes ahead of every
other reader: it's for lines another reader would answer without knowing what happened ("I threw up" with a migraine, "I have a fever" with a stomach bug). A
plain first sentence in other words ("I woke up with a sore throat") gets the answer of the plain one. After a pet's poison the next lines no longer bring the
same four sentences (`petNext`). The lines stand in `tests/everyday/after-care.txt`, the sources at the top of the file.

KID-DAYS-1 (`home-talks-kids.mjs` and `home-talks-kids-next.mjs`, rows for the same table): what parents ask. Sleep, food, milk, constipation, a wet bed,
stuttering, first words and steps, crawling, thumb and pacifier, teeth, nightmares, the dark, tantrums, biting, children who fight, listen, homework, lies,
friends, screens, trouble at school, a divorce. Of 57 such questions 45 had gone to her small model. The age decides: a bare number means months only
when a baby was named (`monthsOf`), and `[she]`, `[her]`, `[his]` in a text become he, she or they (`of`). Three things to know before adding to it:

- `home-talks-kids-next.mjs` holds what every parent asks whatever it is about: "what do I do", "I tried that", "how long does it take", "is that
  normal", "I feel like a bad mom". A new talk needs its texts there too; `tests/kid-days.test.mjs` asks all of them in every talk.
- KID-NET-1 (`kidNet`): the first sentences in the list were understood, and half of 25 new ones were not. So at the very end of the table a sentence that
  begins with one's own child, says that something doesn't go well and names a subject finds its talk. `NOT_KID` keeps out illness, danger and other people.
- `STRAY` and the tails of the patterns keep "who won last night" out of a talk about children who fight. Behind every talk 29,510 other sentences were tried.

What can't wait stands first: a baby who drinks badly and is sleepy, a child who is scared of somebody or has bruises nobody can explain. "He hits me" about
a toddler is no violence at home; about a husband it is (`care.mjs`). Lines: `tests/everyday/parents.txt`, sources at the top of both files.

KID-DAYS-2 (`home-talks-kids-more.mjs`, ten more talks): the potty, goodbye at daycare, the new baby, bath and hair, getting dressed, nails and sleeves, only one
parent will do, running off, loud noises, "why" all day. A talk there carries its own `words` for what every parent asks. `home-talks-kids-next.mjs` now also
holds `shared`: "I yelled at him today", "my mom says I spoil him", "my husband gives in", "for a month now", "every day", "he cries", for all talks but the
two about danger, the baby in your arms and the divorce. Three lessons:

- A tail like `.{0,40}` behind a common word takes everything: "the house is on fire" landed in the talk about a child who runs off, "can I give him honey" in
  the one about stickers. A row names what may follow. All rows were tried on 29,510 other sentences, and the worst of them stand in `tests/kid-days.test.mjs`.
- A word needs its end: "won't come out of the bathroom and he said goodbye" holds "bath".
- An age that was said in the first line is not asked for again (`known`).

DETAIL-1 (`home-talks-details.mjs`): her first answer fits, and then people add a small thing: "my husband snores", "it's a 2009 Corolla", "she left the stove
on". Of 175 such lines, 31 got an answer of her own, the others went to the small model, which mostly says "I'm glad you told me" and
asks back. Now nine talks take them up: no sleep, a sore back, losing weight, a noisy car, a forgetful parent, a job interview, a child without friends, homework,
and (new, `MAD`) a partner who is mad. Of 46 more lines written after the work, 43 were understood at once. How it is built:

- `says(words, not)` is a row that only takes what somebody tells about themselves or theirs (`TELLS`), in at most 16 words: no order (`OTHER`), no price, name or
  file (`TABLE`), and nothing grave (`GRAVE`: fear of somebody, throwing up, passed out, smells of gas, a scam, the left arm). Those belong to other answers.
- A word alone is never enough. "Left", "back", "first", "good", "phone" and "like" took several thousand of 29,510 other sentences at first. A row names what
  stands beside the word: "the front left", "good at math", "always on his phone".
- A line that opens a talk of its own goes there, unless it is the reason: "because my back hurts" stays with the sleep.
- `NEXT` answers what anybody asks after that ("what do I do", "I tried that", "it's not working", "how long does it take", "is that bad", "should I see a doctor"),
  and only if the line before was understood. "He bought a goat", "what now" is not about the car any more.

A new detail: add the line to `tests/everyday/details.txt` first, write the row, then look at what it takes of the other lists in `tests/everyday`.
Tried and left out: a note for the small model that says "this is a fact, take it up". It was faster (11 s instead of 22 s) but no wiser in half of 17 lines.

EVERYDAY-TROUBLE-1 (`home-talks-broken.mjs`, `home-talks-broken-next.mjs`, `home-talks-added.mjs`): first sentences said every day that only the small model
answered. 22 new talks: a car that won't start, fridge, washer and dishwasher, dryer, heat, AC, printer, a slow laptop or phone, always tired, a messy roommate,
a partner who doesn't help, a speech, bad breath, no focus, a messy house, shoes, plants, hair, a pimple, food that smells off, dry eyes, something in the
garden. Seven older ones got what people add: a headache, a cold, a boss who yells, the dog next door, rent, a clogged toilet, moving. Of three lists written
after the work (263 added lines) the app before answered 24, the new one 58 of 83, 73 of 89 and 68 of 91 at first sight, and all of them now. How it is built:

- `broken(things, states)` makes the first sentence from a thing and what is wrong with it: "my truck won't start this morning", "why isn't my fridge cold".
- `bit(words, not)` is `says` from DETAIL-1 and also takes short pieces: "just clicking", "nothing at all", "about ten years old". They count only if they start
  with the thing itself, so "word is frozen" stays out. `ELSEWHERE` names what never belongs to a printer: a death, a hospital, rent that was paid.
- `near`: a row counts right after the talk's own lines, or with one foreign line between. Anything `careNeeded` sees goes first.
- `LATER` holds what anybody asks next: what it costs, who to call, whether one can do it alone, why, "I don't know", "I'll try it", "it worked". No sums of money
  in the answers. `CLOSE` narrows "how long" and "it doesn't work" to things said about "it".
- `true` as the third part of a row: also when the line would open another talk ("I have a date tomorrow" with a pimple).

The first patterns took 15,377 lines out of 29 talks times 29,510 other sentences, now about 3,200, and the lists lost six of 346 lines by it. So write wide first,
then name what stands beside the word. Lines: `tests/everyday/broken.txt`. On the way: "the whole house smells like gas" was no danger for her (`care-home.mjs`),
and "the water is rising" about a toilet was a flood in the street (`crises.mjs`).

EVERYDAY-TROUBLE-4 (`home-talks-days.mjs`, `home-talks-people.mjs`, `home-talks-said.mjs`): 33 more first sentences that only the small model answered: fleas,
a dripping faucet, a dead TV, a stain, a foot asleep, getting sick, sugar, waking earlier, no time, always late, forgetting everything, a weird smell, high
bills, broken glasses, a stuck zipper, jury duty, spending too much, a friend who owes money, the mother-in-law, a fight with a sister, a coworker who takes
the credit or talks all day, no job, no raise, a bad review, a bad dream, "I said something stupid", a first day at work, guests, what to wear, a long drive,
the dentist (also for a child), needles. Of 494 added lines in four lists the app before answered about one in 25, the new one about half at first sight, and
nearly all now. What is new in how it is built:

- `line(...)` is a whole first sentence with the usual words before and after it. `net` is wider, by subject, and only counts when the line is about the speaker
  (`OWNS`) and no story, song or order (`TOLD`). Exact first sentences carried over badly: 54 of 94 new wordings were missed without it.
- `bit(words)` looks at common words by itself: "phone", "left" or "first" alone count only when nothing but small words stand around them (`COMMON`, `SMALL`).
  That brought what the rows take of 29,510 other sentences from 19,541 to about 4,000 before the later lists (6,300 with all rows), without going through them one by one. A "not" right before the
  word turns it off, so a row about "no budget" has to name the "no".
- `or(...)` joins a short `bit` with a whole sentence. `guarded(row)` keeps out what never belongs to such a talk: a cat that throws up, a noise in the car,
  "delete", "move", "cancel".
- General rows go to the end of `adds`, or they beat the precise ones.
- `side: true` is for a talk that a bare question opens: "what should I wear" in the middle of a talk about a date or a new job stays in that one. Without it the
  next lines about the date had no answer any more.
- "I cry every day", "I can't stop crying", "I have no friends" are never taken by a row about needles or a job (`FOREIGN`).
- Follow-ups about worry, loneliness, a breakup or homesickness have no fixed answer on purpose. The model does those.

Lines: `tests/everyday/days.txt` and `days-first.txt`. On the way: "someone was chasing me" right after a bad dream is no danger (`care.mjs`), "he's still outside" is.

BARE-TALK-1 (`quick-answers.mjs`): "do you know how to fix a leaky faucet", "I was wondering what I should wear", "what's the best way to ask for a raise" reach
the everyday talks now. Before, only the fixed answers were asked again with the bare question in it, and about 300 talks were not. "I don't know how to talk to
her" and "I wonder how my dad is doing" say something of their own and stay whole.

SMALL-TALK-1 (`just-talk.mjs`, 2027-01-02): she still thought for about 128 words before most lines of plain talk. Of 195 such lines ("long day honestly",
"slept like a baby", "with my wife", "what a week") 37 were known as talk, and after "hey Athena, how's it going" only 10, because that greeting itself was not.
Now 187 are. On a PC without a graphics card that was up to a minute for an answer of one line.

- Words at the beginning (`SAYS`, `SAID_SO`) carry over badly: of 84 lines written afterwards they knew 37. So inside plain talk, when one of her last two answers asked something,
  everything is talk that wants nothing (`WANTS`), orders nothing (`ORDER`), asks for no thing (`ASKS_FOR`), holds no figure and no danger (`UNLIKE`): 74 of 84.
- Checked on 2,029 everyday requests: none that needs a tool or a right answer is taken for talk. In talk no tool is offered, so an order taken for talk would be lost.

PLAIN-ADVICE-1: "is it rude to say no", "should I say something or let it go", "am I too old for this" begin without the thought as well (`asksForAView`). Of 22
such questions answered both ways by the real 4B, 14 answers were better without it (fuller, and about what was said), 2 worse, 6 alike: the thought is cut
off at 128 tokens, and then she says something short and vague. What has a right answer (health, money, law, things, food, figures), also in the
three lines before, is thought over as before.

SHORT-WORDS-1: a poem for a dog, a toast, a riddle, a text to the landlord, a name for a cat (`asksForWords`): eight asked both ways, fuller without the thought, the
riddle only made sense without it, the toast was better with it. Not for anything long, with facts, food, code or a file.

EVERYDAY-TROUBLE-5 (`home-talks-living.mjs`, `home-talks-self.mjs`, 2027-01-02): 26 more first sentences. Too much coffee, learning to cook, a dog for the kids, a neighbor's
smoke, a round birthday, a shrunk sweater, camping, pierced ears, a partner on the phone, broke until payday, a boss who seems to hate them, in-laws visiting, a flat bike tire, a cake
or bread that didn't rise, a haircut, pants that don't fit, laundry and dishes, no wish to work, a spider, sneezing, cold hands, always hungry, biting nails, a broken vase, guilt about
resting, "I snapped at my kids". In the real app the lines that had no row took Qwen3.5 21 to 128 seconds without a graphics card and came out vague, once with extra blankets for a baby in a tent.

- At first sight 39 of 54 and 69 of 74 other first sentences were understood, and of the added lines 105 of 144, 42 of 91 and 13 of 52. The last list was meant to be odd. Long answers
  are not needed: the longest of 456 texts has 617 letters, under 40 seconds aloud.
- A row that holds its own against a talk the same line would open needs the `true`: "everyone else got a raise" is no raise, "my eyes itch too" is about the sneezing.
- `INSIDE` in `home-talks.mjs`: three questions another reader answers first, and wrongly inside a talk: "I'm pregnant" (coffee, hunger), "how much should I tip" (a haircut, no restaurant), "what should I cook" (in-laws).
- General follow-ups, in all of these talks: "how long until it gets better", "I don't even know where to start".

YELLED-1 (`care.mjs`, `care-home.mjs`): "I hit my son", "I'm scared I'll hurt my kids", and after "I snapped at my kids" also "I hit him", "sometimes I'm afraid of what I might do" get the answer for a parent
at the end of their strength, with the numbers. Before, only one child with "want to" was known. "I hit my son's bike", "the divorce will hurt my kids", "I beat my son at chess" are not meant.

PLAN-TALK-1 (`lifeOf` in `app.js`): a plan said in passing ("we're going camping this weekend") was written in the calendar and nothing else was said. When it opens one of these talks, her own answer stands below it.

Lines: `tests/everyday/living.txt`, `living-first.txt`, tests in `tests/living-talks.test.mjs`.

### Hello, and what nobody planned for (HELLO-1, ADDED-TALK-1)

- **HELLO-1** (`ui/hello.mjs`): "hi", "good evening", "how are you", "what's up", "I'm home",
  "bye", "good night", "you're the best". Until now her model answered them, which took as long as
  waking up the first time, and it said "Good evening. Ready to help with whatever you need."
  Her own words go by the hour, never come twice in one talk, use the name once, at the start, and
  are softer after something sad. "Later" after "Now or later?" stays an answer. The same few words
  exist in German, Spanish, French ("vous"), Italian and Portuguese, with "thank you". Whole
  sentences only: anything more in the line goes on as before. She claims nothing she can't know,
  so no "I missed you".
- **ADDED-TALK-1** (`addsToTalk` in `ui/just-talk.mjs`): rows never cover everything people add
  ("she's 80 and really sweet" about the neighbor who smokes, "my teenager wears five outfits").
  Nine such lines were asked three ways on the real 4B, without a graphics card:

  | | time | answer |
  |---|---|---|
  | as it was, with a thought cut off at 128 tokens | 64 to 111 s | one or two flat sentences, "You can't ask her to quit if she's eighty" |
  | no thought | 20 to 54 s | fuller, takes up what was said |
  | no thought, and her own rows about the talk beside it | 23 to 49 s | no better, and it repeats them |

  So on PCs nothing is thought over for a line that only tells something inside one of her everyday
  talks. In the real app, with her tools in the prompt, those answers were quick but thin ("That's a
  tough spot, I'm sorry you're dealing with that"), so one line stands beside such an addition
  (`withAddedNote`). The first wording, "say what it changes, and one thing they could do because of
  it", made three of six answers worse: every one began with "That changes things", and "I play
  guitar" got "play a scale while you bite your nails". What works is "show that you got it, go on
  from there, only advice you are sure of". Beside grief, fear or loneliness no line stands. Questions, orders, figures, a body, a machine and money owed are thought over as before.

### Longer talks, read line by line (LONG-TALKS-1)

Talks of six to twelve lines were typed into the real app with the real 4B and read line by line. That
finds other faults than lists of single questions: what she says to the fourth line. Without a graphics
card each of the lines below took 13 to 91 seconds and came back thin or wrong ("Just listen more than
you speak to see if you connect", "a recording of yourself singing" for a missed recital).

- **Bored** (`ui/home-talks-bored.mjs`): "I'm bored", "my kids are bored". Every "nah" brings another
  set, and the third one asks what's behind it. A child's age decides what is suggested, and small ones
  get nothing that fits into a mouth.
- **Somebody new, and moving away** (`ui/home-talks-met.mjs`): he, she and they are kept through the
  talk, and the first message uses the place where they met. Money asked for by somebody never seen, a
  child who met somebody on the phone, and a temper come before the nice things.
- **Work against a child's evening, a deadline that moved** (end of `ui/home-talks-self.mjs`).
- **An old dog** (`ui/old-dog.mjs`): "he walks in circles sometimes", "should I be worried", "what should
  I ask the vet". It counts only when a dog was named and no person is meant, and it says when it's
  today. Never a pill from the owner's own cabinet.
- **Dinner** goes on: how long, what to leave out, what goes with it, a dessert without the oven.
- "Huh" and "wow" after a fun fact are a nod. "What if it doesn't work out" got a workout plan, no more.

What was measured: of 76 additions written after the first version 27 had an answer, of 80 more written
after the second one 20. So rows cover what was thought of and a quarter of the rest, and the model has
to carry the others. Of 29,500 other sentences said right after one of these first lines, none loses an
answer it had; about 390 short ones ("I'm so tired", "it's raining") are now read as part of the talk.

Lines: `tests/everyday/long-talks.txt`, tests in `tests/long-talks.test.mjs`.

### Seven more, and what slipped past the danger lines (LONG-TALKS-2)

- **A fight in the family, a friend who went quiet, a marriage with only the TV left, the first day of
  kindergarten** (`ui/home-talks-near.mjs`). **A party for a grown-up, plants that die, starting to run**
  (`ui/home-talks-begin.mjs`). A talk that already had a first answer gets its rows through `nearAdds`
  and `begunAdds`, also under a second first sentence ("my best friend stopped talking to me").
- Measured: of 70 additions written after the first version 39 had an answer, of 56 more 14, and in six
  whole talks written at the very end 23 of 38 lines. Rows do not close that gap.
- The first version took about 1,450 of 29,500 foreign sentences, now about 400, none of them serious.
  An open tail behind a common verb is what does it: name what may follow.
- Found on the way, and now answered as the danger they are: "he choked me once", "he tried to strangle
  me", "he put me in a chokehold" (HIT-ONCE-1), "my baby ate a leaf", "my dog ate my pothos" (LEAF-1).
  "My heart hurts" asks whether it is the chest or sorrow, the chest first (HEART-1). "She had a stroke"
  is heard without "my mom" in front. When a daughter was named, "he hits me" is not about her.

### Which one, and is it worth it (CHOICE-1)

"Should I pay off debt or save", "is an extended warranty worth it", "should I get a cat or a dog": 46
decisions people ask about in everyday life used to end in "it depends on your situation". They have a
clear answer now, each in three steps: what to do, when it is the other way round, and the one figure to
ask for. `ui/home-talks-money.mjs` has money and insurance, `ui/home-talks-choices.mjs` house, car,
kitchen, school, pets and travel.

- **"What would you do"** takes a side after every one of them, without starting over.
- **Figures are worked out:** an interest rate, what a refinance costs against what it saves, an emergency
  fund from a month's bills, a down payment. No prices, because they differ from place to place;
  percentages and rules instead.
- **What people add** ("it's his third time asking", "I drive 20,000 miles a year") is in
  `ui/home-talks-choices-more.mjs`, about 130 rows. Of 149 such lines written before the rows, 9 had an
  answer.
- Somebody met online who knows a good investment, a salesman at the door, a brother who gambles: she says
  plainly to send nothing and sign nothing.

What was learned: the first version, with open tails ("lend him .*"), took about 5,000 of 29,500 foreign
sentences, among them "my son has a seizure". Now `said()` closes every tail, every word of the line has to
be in a list of words that belong to such talks (`KNOWN`), and lines about other things (`ELSE`) are
refused. Under 200 are left. A wanted line that stays silent mostly needs a word in `KNOWN`.

### More heavy lines with an answer of their own (HARD-PLACES-2)

`ui/hard-places-more.mjs`: needing an ambulance, a seizure that is over, being told to die, somebody mean
when drunk, somebody close who drinks, one's own evening drink, a partner who hit once or keeps friends
away, bruises on a child, a neighbor nobody has seen, somebody missing, crying every day, feeling
depressed or lonely, throwing up after meals, far too little food. Each says first what is true, then one
thing to do today, and where help is. The sources stand at the top of the file.

Danger wordings still go first (`care.mjs`). New there: "can't stand up all of a sudden". No longer there:
"I'm alone in the car" is not a child locked in, and somebody mean when drunk is not somebody passed out.

Lines: `tests/everyday/choices.txt`, tests in `tests/choices.test.mjs`.

### A toast, a speech, a few words for somebody (SPEECH-1)

"Help me write a toast for my best friend's wedding" used to go to her small model. It filled the text with
empty brackets ("[number] years of [adjective] love"), lost the name told one line later, and made up what
the two had been through. `ui/speeches.mjs` writes it now: wedding, birthday, anniversary, retirement,
goodbye, graduation, funeral, New Year's Eve and Thanksgiving.

- **The whole text stands at the first line.** It works as it is; only names are left in brackets.
- **Each new thing goes in, in the person's own words:** names ("his name is Mike and we met in the navy"),
  what somebody always does, a moment, a saying, a wish. `listen()` reads the whole talk again each time,
  so nothing is stored. Only capitals, apostrophes and the full stop are added (`tidy`).
- **Nothing is made up about anybody.** What she adds is about the speaker, the day, or sums: seventy years
  are more than 25,000 days, thirty years are about 6,900 working days.
- Shorter, funnier, without jokes, "take out the part about ...", "change Mike to Michael"; and how long, how
  to end, when to give it, "I don't have any stories", "what if I cry". A funeral gets no joke and no glass.
- What has no place in it (illness, trouble, plans for tonight) is not taken: `NOT_FOR_IT`. Two lines about
  something else, and the talk is over.

Lines: `tests/everyday/speeches.txt`, tests in `tests/speeches.test.mjs`. Of 62 lines written after the first
version 34 were understood, now 56; of 29,500 foreign sentences about 250 are read as part of a toast.

### Three subject lines to choose from (SUBJECT-PICK-1)

"What should the subject line be" only said the one that stood there. Now she writes three others, and "the
second one" puts it into the letter (`ui/letter-real.mjs`).

### The letters everybody writes (LETTER-READY-1)

"Email my landlord that the heater is broken" took her model several seconds, and it put in what nobody had told
it: a wrong date for Friday, receipts "attached", a made-up day. Nineteen everyday letters now stand at once
(`ui/letters-ready.mjs`): something broken at home, a day off, out sick, a child absent or late, the neighbor's noise,
a lost bag or parcel, a complaint, more time, thank you, a membership, an apology, a resignation, the deposit,
moving out, an appointment, a pet, late rent, a raise. Each holds what was told and nothing else. What is missing
stands in square brackets.

- One sentence to pass on ("email Sarah that lunch is at noon") is her owner's own sentence with a greeting.
- When more was told than such a letter says ("and he doesn't answer my calls", "I need it by Monday"), when a tone
  or another language is asked for, or when a file or a reminder is wanted with it, her model writes it.
- With a mail account linked, the mail card writes it as before.
- What is told afterwards goes into the blanks: "his name is Leo", "my address is 12 Oak Street", "the flight number
  is 212" (BLANK-NAMED-1, `filled` in `ui/letter-real.mjs`). The child's name goes to the child, the teacher's to
  the greeting.
- Every other letter is still her model's. Its instruction (`WRITE_HINT`) now says: only what they told you, no reason,
  day, name, number or event made up, and square brackets where the reader needs one. Two friendlier wordings were
  tried on the real 4B and brought the made-up facts back.
- New letter: add a type to `TYPES`, its line to `tests/letters-ready.test.mjs`, and read it aloud once.

### Twelve more talks for parents (KID-DAYS-3)

Carsick, tummy time, the high chair, tying shoes, afraid of dogs, won't share, a sore loser, won't say sorry, afraid of
the doctor or the dentist, an imaginary friend, repeats everything, wants to be carried (`ui/home-talks-kids-third.mjs`;
sources stand at the top). Each opens with an answer and knows about ten things people add: the age, "he got bit when he was 3", "we have
to hold him down". Three answers belong to all talks about children (`shared` in `ui/home-talks-kids-next.mjs`): "should I
punish him", "other moms stare at me", "is he autistic".

- In these texts `[his]` is the possessive and `[her]` the object. "A plan of [her] own" becomes "a plan of him own".
- "Thank you, that helped" was read as "that didn't help". `TRIED` in `ui/home-talks-kids.mjs` now wants the "not".
- An added row with an open end takes foreign sentences. Name what has to be in it: `get (?:one|a (?:\w+ )?(?:dog|puppy))`.

Lines: `tests/everyday/parents.txt`, tests in `tests/kid-days.test.mjs`.

### The same words after another line (THAT-MEANS-1)

"My leg is numb" got the steps for a stroke, also when the back had been hurting. "I get out of breath so fast" got the
ones for a clot in a talk about beginning to run. Somebody who fainted last week got the first aid for a person on the
floor. `ui/that-means.mjs` reads the line before; each of its answers still says when it is an emergency. With surgery, the
chest, a face or an arm in the talk the old answer stays. Tests: `tests/that-means.test.mjs`.

### Pulled over, hungry, and the first time at the dentist (PULLED-OVER-1, HUNGRY-1)

- "I got pulled over" was read as a parking ticket. It now asks: ticket or warning? Search, signing, a broken light and
  nerves have their own lines (`ui/home-talks-more.mjs`). With drinking or an arrest she leaves it to her model.
- "I don't know what to eat", "I'm hungry", "nothing sounds good" open the dinner ideas (`ui/dinner-talk.mjs`), and "I
  don't have much in the house" picks what stands in every kitchen.
- A grown-up of the family gets a BMI ("my dad is 6'2 and weighs 210"), a child doesn't.

### The words around the point (WORDS-AROUND-1)

"So I have this problem, my son is scared of dogs and I don't know what to do" had no answer, "my son is scared of dogs"
had one. Of 60 first sentences up to 37 were lost to one harmless wording. `bareLines` in `ui/bare-question.mjs` now
offers the line without them: lists of usual wordings in front (`LEAD_IN`) and behind (`TRAIL_ON`), and a clause made only of words
that name nothing (`NAMES_NOTHING`). The line as it was said is always read first.

- How long or since when (`TRAIL_TIME`) goes only when no body word stands in the line (`BODY`): "for three weeks" matters with a cough.
- "I locked myself out yesterday" is read without the day (`withoutDay`), but never gets steps for right now.
- A word that can be the point itself (gone, over, down, left) doesn't belong in `NAMES_NOTHING`.

### Two things in one breath (ONE-BREATH-1)

"I have a sore throat and I have white spots" is read as the two lines it holds (`ui/one-breath.mjs`). The second half
counts only where it means something after the first that it doesn't mean alone. An age or a number of guests goes to the end of the
plan. Steps for danger stay, with the second half in front. Orders are never parted. When the NEXT line finds nothing, the lines
before are parted too: "how do I jump it" after "my car won't start, it's making a clicking noise". Of 240 such sentences 7 had
an answer to the second half, now 208.

Also new: somebody eats my food, my project went to somebody else (`ui/home-talks-begin.mjs`), a grown-up's birthday from
the first idea to the text message, more memory for a slow laptop, penicillin and strep (said before it is prescribed; a rash after it:
no next dose before the doctor or the pharmacy was asked). Tests: `tests/one-breath.test.mjs`, lines: `tests/everyday/long-talks.txt`.

### A loss of long ago (LONG-GONE-1, WITH-THE-DEAD-1)

"My mom died two years ago" isn't told like today's news: nobody has to sit beside them tonight (`ui/grief.mjs`, `longGone`). "I want to
be with her" after a death makes her ask plainly (`withTheDead` in `ui/care.mjs`), and only when the one who died was the last
person named. "I lost my job last year" and the like lose the time only up to a few weeks back, older things get no steps for now.

### A moment later, over all tools (MOMENT-TALK-1)

Every tool had been gone through once. Then 130 new talks were written the way people type, without capitals or
commas, and played through the app. In about 75 places the second or third line was lost: her model got it, which
holds no timer, list or calendar, and it said "done" all the same. `ui/moment-talk.mjs` turns such a line into one the
tools know. Fixed rules, English, no model:

- "What time", "7", "actually make it the evening", "try Sunday" after a reminder; "and 7:15", "which ones are on",
  "turn off the second one" after an alarm; "add 5", "how much is left" on a timer.
- "Take it off", "put cheese instead" after a list; "add the address 45 Main Street", "move it an hour later",
  "cancel it", "until then" after a date; "and tomorrow" after an empty day; "add dinner with Mike then" after a free hour.
- "Log 179 for today instead", "did I take them yesterday", "remind me again tonight", "what's left", "what other bills".
- "Double it", "add that to 80", "back to Celsius", "how far is it" after "which planet is the biggest", "is it too late to
  call" after the time in a city, "it's May 3" after a birthday she did not know.

What makes it work: a question in small words only ("how many do I need", "where should we go") names nothing new, so
the talk is still about the same thing when her own brain has answered it (`spokenOf`, `stillOn` in `ui/near-talk.mjs`).
The chat keeps the owner's own words. Only what is read changes.

Wrong before, found on the way: "set an alarm for 6 30 every weekday" was set for 6:00, "add cheese instead of eggs"
put one thing of that name on the list, and "on the 12th" beside a wall calendar for March went to January.

What must not happen: a number in passing is no hour ("and 10"), "what time is it" is the clock, "ok" is no question,
a gate code or an age never goes into an open budget. `tests/moment-talk.test.mjs` holds these. After a change, read
the new pattern over all sentences in `tests/`: it took 967 places at first and 630 after they were looked at.

### Why is the sunset red (WHY-1)

Of 37 everyday questions about the world one had an answer of her own, and her small model told others wrongly (the sky on Mars
was "pale blue"). `ui/why-things.mjs` holds about 76 things: sky, moon, weather, animals, the body, things in the house. Each has a short answer
(`say`), one for a child (`kid`), something more (`more`) and what people ask after it (`next`).

- "My son asked why the sky is blue" gets the child's words at once, and so does "explain it like I'm five" after an answer.
- "Why the moon changes shape" inside another sentence is turned into the question (`turned`).
- A question nobody thought of is matched by its subject (`about`), and only when every other word is in `WORDS`, a list that names
  nothing. "Why is my arm numb" has words that aren't in it, so it goes to the readers for the body.
- New thing: write the four texts, name your source at the top, add two lines to `tests/everyday/why.txt`. Under 560 characters,
  the child's under 330.

### The dog pulls, the boss yells, the free Saturday (LIFE-TIPS-1, DETAIL-TOO-1, IDEAS-1)

Three things of one round (2027-01-02):

- **LIFE-TIPS-1**, `ui/life-tips.mjs` and `ui/life-tips-more.mjs`: 85 everyday troubles and plans. A line is known by its subject (`about`, every form in it) and only when every
  other word is in `WORDS`. Of 50 wordings written afterwards over 40 had their answer at once; tables of whole sentences got a third to a
  half. A word that weighs something must never go into `WORDS`. What follows is in `next`, `tried`, `why` and `long`. The texts say "he" where
  a dog or a son is meant, `sex` turns it. The everyday talks (`home-talks-*.mjs`) go first, a grumble goes after.
- **DETAIL-TOO-1**, `hangingParts` in `ui/one-breath.mjs`: "my kids are bored **in the car**", "my back hurts **from sitting all day**". The end of the
  sentence is read as the next line of the talk, as with "and". So a row written for a second line now also answers the first one.
- **IDEAS-1**, `asksForIdeas` in `ui/just-talk.mjs`: ideas and advice about one's days go to her model without a thought first. Side by side on the real 4B
  without a graphics card: 15 seconds instead of 49, three ideas instead of one flat sentence. What has a right answer is thought over as before.

Lines: `tests/everyday/life-tips.txt`, `tests/life-tips.test.mjs`.

## Phone, computer and Wi-Fi in trouble (TECH-TIPS-1)

Of 60 everyday lines ("my computer froze", "the wifi doesn't reach the garage", "I forgot my wifi password", "nobody can hear me on zoom") about 40 had no answer of
her own, and a small model makes up the names of menus. `ui/life-tips-tech.mjs` has 32 subjects in the shape of `life-tips.mjs`, from the makers' own help pages. Each
first answer ends with the one question that tells the cases apart ("everywhere, or only in one room?"), and `next` goes on from the answer to it. What Windows itself
does is asked before, in `pc-howto.mjs`.

Also there: a wish to zoom is not a call on Zoom; "it says offline" after the printer is the printer; "what should I do this weekend to get ready" is no outing
(`WHAT_TO_DO` in `everyday-help.mjs`, `READY` in `close-home.mjs`). Her model had read the hidden list of outings aloud there.

Lines: the end of `tests/everyday/life-tips.txt`, `tests/life-tips.test.mjs`.

## Questions about the world, each with its own answer (WHY-2)

About 20 questions got the answer to the one beside them: "how do bees make honey" got the buzzing, "do fish sleep" the gills, "how do microphones work" noise canceling.
`ui/why-more.mjs` gives each its own, and adds space, the sea, animals and records (`RECORDS`: one record, one short answer, because a list read aloud helps nobody). It
is asked before the facts in `why-things.mjs`. To add one: the wordings (`hears`), the subject words (`about`), three different texts, and a line in `tests/everyday/why.txt`.

"How do I tell her I'm not ready", "how do I bring it up without a fight", "what if they get mad" are no longer thought about first (`BETWEEN` in `just-talk.mjs`). Eight
talks side by side on the real 4B without a graphics card, 2027-01-02: with the thought one flat sentence or two after 49 to 106 seconds, without it words one can really
say after 17 to 67. When somebody is afraid of a person (`AFRAID`), it's thought over as before.

## Opening a talk (OPENER-1)

"I'm bored, talk to me" got five chores from the real 4B, "I like space" got "It's a big place to look at". `ui/openers.mjs` opens the talk: for no subject at all one of
20 easy questions (never one twice), for 30 subjects people like something true and a question about it, for "guess what" and "can I tell you something" an open ear. "I
like tea" in the middle of a talk answers something and is left alone, and after something sad (`HEAVY`) there is no cheerful question.

What is said after it goes to her model without a long thought (`OPENS` in `just-talk.mjs`) and with one line of guidance (`withOpenNote`). "A blanket for my granddaughter":
before "It will be soft when she is older", now "That's a lovely gift. What color yarn are you using, and does she have any favorites?" The line says to assume nothing:
without that, "my grandpa's old Mustang" had him dead.

## What burns decides what to do (BURNS-NOW-1, OUT-TIPS-1)

"My car is on fire" got the advice for a burning kitchen ("only if it is one small pan"), "my shirt is on fire" and "I smell gas in my car" got none. `safe-home.mjs` has
them now: clothes and hair, the grill, the car, a smell of fuel, exhaust inside the car, a wildfire close by, water around the car. Car and grill are no longer in `BURNS`
of `care-home.mjs`, which is for the house. "He's on fire tonight" and "my car is burning oil" are left alone.

`life-tips-out.mjs` has 20 subjects more, in the shape of `life-tips.mjs`: the car, a trip, good manners, small things at home. Lines: `tests/everyday/life-tips.txt`.

## Speaking in front of people, and a burning car in five languages (SPEAK-2, CAR-FIRE-2)

Heard in a long talk with her real 4B: after "I have a presentation" the question "what if I forget what to say" got "just say you're thinking about it", and "can you help me
with an opening line" got "say you're glad to be back in the room". The talk in `home-talks-broken.mjs` now answers how to begin (with the topic that was named), a blank mind,
a slip, hard questions, and the last ten minutes before it, also as a first line. These are questions, so they stand as whole lines and not in `bit`, which takes only what
people tell. The first, loose form took "open the globe". Speaking up in a meeting is a subject of its own in `life-tips-out.mjs`.

"Mein Auto brennt" and "ma voiture brûle" still got the words for a burning house. `carfire` in `care-abroad.mjs` and `care.mjs` sends people away from the car and the road,
in the five languages. "Das Auto brennt noch Licht" and "mi coche está quemando aceite" are left alone.

After "I have chicken and rice", "she doesn't like onions" keeps the dish and leaves them out.
