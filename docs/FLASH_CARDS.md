# Flash cards

Cards with a question on one side and the answer on the other, a few a day, each back on the day it is about to be forgotten. Ask for them in the chat, by voice or by typing, or open **Flash cards** under **Learn**. On the PC and on the phone, with no internet.

- "Make flash cards about the planets", "20 flash cards on the French Revolution"
- "Turn this into flash cards" uses the document that is open, or her last answer
- "Spanish flash cards", "Times tables flash cards", "Flash cards of the state capitals" open a set that is ready
- "Study my flash cards", "What flash cards are due today?"

## Say it

Once there is a set, she understands what people say about it. Names need not be exact: "my Spanish cards" finds *Spanish phrases*.

- "Quiz me on my Spanish cards", "quiz me on biology", "quiz me on all my biology cards", "quiz me on the cards I get wrong". On a day with nothing due you are quizzed anyway, and **Practice anyway** stands on the last page.
- "Add a card to my biology set: What is DNA? The genetic code", "add a flash card: perro = dog". Without a set she asks which one. A card with the same front gets the new answer.
- "Add por favor = please to my Spanish cards" right after cards that got no name: that set is called Spanish from then on (FLASH-NAME-1). "Delete the card por favor" finds it in every set. Another question, such as "quiz me on my Spanish cards", is never taken as the answer to "which set does it go in".
- "Make Spanish flash cards from this list: perro - dog, gato - cat" makes your own cards, with no model. "Make flash cards from these notes:" and the text lets her model write them.
- "Add 10 more cards to my planets set", "rename my biology set to Cell biology", "start my Spanish cards over"
- "Delete my Spanish deck", "remove the card about osmosis", then "undo". She asks first before she deletes all of them.
- "How many cards are due today?", "what flash cards do I have?", "when should I review my biology cards?", "how am I doing with my Spanish cards?", "which cards do I keep getting wrong?"

These sentences are in English for now; her answers come in the app's language. Without the words "flash cards" they count only while a set fits, so "delete my credit cards" is not about this page. `ui/flash-talk.mjs` reads and answers them by fixed rules.

"What cards should I study today?" counts what waits in every set, and "How many French verbs do I have to learn?" in the set of that name.

## How it goes

- **Her model writes** twelve cards, or as many as you asked for up to 30. She reads the Wikipedia article first (below). She can be wrong, so the cards are shown to read, change or remove before you learn them. **Add 10 more** writes others.
- **Ready sets** need no model: 72 phrases in each of twelve languages (the ones of Lessons), the times tables from 2 to 12, the 50 US state capitals, and in English sixteen lists: the capitals of the world and of each continent, state abbreviations, US presidents, planets, chemical elements, bones, the NATO and Greek alphabets, Morse code and Roman numerals. "Quiz me on the capitals of Europe" opens the list at once. They are in `ui/flash-facts.mjs`, with where each was checked; look at the capitals and the presidents once a year. With a voice for the language on the device, a small speaker says the phrase.
- **Paste a list**: one card on each line, with a comma, a tab, a semicolon, a dash, a colon, = or | between the sides. "Q: …" and "A: …" on lines of their own are one card, and so are two lines with an empty one after them. What Quizlet, Anki ("Notes in plain text") and spreadsheets copy is read too. Or write your own.
- **Learning**: look at the card, turn it over, and say **Not yet**, **It was hard** or **I knew it**. Under each stands when the card would come back. A card you did not know returns after a few others. Keys: Space turns it, 1, 2 and 3 answer.
- **The last page** shows how it went (FLASH-END-1): the cards you went over as a hand of cards, at most nine, blue for the ones you knew, light blue for hard ones and paper for the ones that took a second try, and how many of each. A card counts by the hardest answer you gave it in this sitting. The hard ones and the ones you missed stand under it to read once more. None of this is kept.
- **Your sets** each have a small pile with the number of cards for today on it, or a blue card with a tick when today is done.
- Ten new cards of each set begin in a day; **Learn 10 new ones now** goes beyond that.

## She reads first (READ-FIRST-1)

From what her small model remembers, two or three of twelve cards on the French Revolution were wrong. So for a subject she reads the first part of its Wikipedia article and writes from that: the Wikipedia on this device when it is there, else the one on the internet. The line over the cards names the article.

- Only when **Web access** is set to allow, never in a child's profile, and never for a topic with "my" or "our" in it. What is sent is the topic.
- No internet, no article or more than nine seconds: she writes from what she knows, as before.
- A figure in an answer must stand in the article, near what the card is about (`bornOut`), and an answer must fit its question (`makesSense`). Other cards are left out, so there can be fewer than you asked for.

`ui/topic-source.mjs` finds the article. Another tool that lets her write about a subject can use it too.

## Answering a card in words (LEARN-REAL-1)

With a card up, you say or type the answer instead of pressing. "It's Montgomery, I think" counts, "Montgomery, Alabama" counts, and so does a small slip in the spelling: she shows how it is written. The first wrong answer gets another try, the second one shows the card and brings it back in a little while.

| Say this | What happens |
| --- | --- |
| "I don't know", "show me", "what does it mean" | the answer |
| "give me a hint" | the first letter and how long the word is |
| "I knew that one", "I said that", "that was easy", "too hard" | the card is counted that way, also the one before |
| "skip it", "what's next" | it goes to the end |
| "how am I doing", "how many are left", "which ones did I miss" | she says it |
| "do the ones I missed", "shuffle them", "start over", "ten more" | a new round |
| "that's enough for now", and later "I'm back" | where you were is kept |

Said anywhere: "quiz me on Spanish", "help me study for my biology test", "I have a history test on Friday" (she offers to go over it). What belongs to another tool, such as "set a timer for 5 minutes" or "what's the weather", goes there and the card waits. A card of your own with no set named goes into "My cards", not into a ready set. In English only. `ui/learn-cards.mjs` compares an answer with the card, `ui/learn-sets.mjs` reads what is said around the cards, `ui/learn-does.mjs` does it.

## Limits

- 40 sets, 300 cards in one, 4,000 in all. Words only, no pictures.
- She does not remind you by herself. "Remind me every day at 6 to study my flash cards" is an ordinary reminder.
- Open in a child's profile.
- The older add-on of the same kind is called "Quick flash cards" now. Who has it keeps it and its cards; it knows nothing of this page's sets.

## What is kept

The sets and how well you know each card, on this device only (`athena.flash.v1`), named on the Privacy page.

## How it works

The days come from [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) 6.0.1 (MIT), with its FSRS-7 method as its makers set it, except that no card waits longer than a year and a card is due either within three hours or on another day. It is loaded when somebody first learns. `ui/flash-store.mjs` keeps the sets and asks it, `ui/flash-ready.mjs` holds the ready sets, `ui/flash-source.mjs` reads sentences, lists and her answers, `ui/flash-view.mjs` and `ui/flash.css` are the page.

Right after an answer about cards, "add a card: What is the capital of France? Paris", "add another one: ..." and "how many cards do I have" work also when there is no set yet (NEXT-SENTENCE-1).

More cards can also be said as pairs: "add adios means goodbye", "and perro = dog". "Call them Spanish words" names the set (FLASH-ADD-1).


## Proofs

- `node --test tests/flash.test.mjs tests/flash-talk.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/flash-browser.mjs <folder>`, and `tests/flash-talk-browser.mjs` for what is said in the chat
- `node --test tests/next-sentence.test.mjs` and `tests/follow-on-browser.mjs` have the second sentences of a conversation.
- `node --test tests/learn-real.test.mjs` and `tests/learn-real-browser.mjs`: cards, lessons and the kids' corner, talked to
