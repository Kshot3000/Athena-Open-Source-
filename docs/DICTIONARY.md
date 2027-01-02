# Dictionary

What a word means, other words for it, its opposite, how it is said, its forms and what rhymes with it. On the PC and on the phone, with no internet. Ask in the chat, by voice or by typing, or open **Dictionary** under **Learn**.

- "Define ubiquitous", "What does ephemeral mean?"
- "Another word for happy", "Give me synonyms for angry"
- "What's the opposite of generous?"
- "What rhymes with blue?", "How many syllables in chocolate?"
- "Five letter words starting with qu", "words ending in ght", "unscramble tca", "anagram of listen", "what words can I make from planet?" The words come from the book of sounds, the ones people use most first, without names and rude words.
- "Plural of octopus", "Singular of geese", "Past tense of swim", "Comparative of good"
- "How do you pronounce quinoa?", "How do you spell ubiquitous?"
- "Use brave in a sentence", "Is quickly an adverb?"
- "Is funner a word?", "swam or swum", "is it less or fewer", "is it gray or grey", "I did good or I did well"
- "What does ASAP stand for?", "what does once in a blue moon mean", "what's an adverb"
- "How do you pronounce Siobhan?", "how do you spell Cincinnati?"
- "Teach me a new word", "good words that start with B", "a synonym for big that starts with E", "what can I say instead of very"
- "Open the dictionary"

## What can be said after an answer

"Spell it", "what's the noun", "use it in a sentence", "the opposite", "is it an insult", "how many letters", "is it one C or two", "save it" (a flash card), "open it". After other words: "more", "a shorter one", "something fancier", "one that starts with S". After a plural, a past tense or a rhyme, "and goose" asks the same of another word. After a spelling, the word typed again is compared with it. Over the open page a word alone goes there, and "go back", "hear it", "all meanings" and "close it" work.

Where a word comes from stands in no book here. She says so and offers to look it up on the web, and searches only after a yes.

A small language model gets rare words wrong and sounds sure of it. These answers are put together from a dictionary people made, so they are the same every time, and come at once. **Dictionary · on this device** above the answer opens the page at that word.

## The page

The word stands in the middle and its neighbours around it: what is alike in blue, its opposite in gold, what it is a kind of above. A press on any of them goes there, and **Back to** returns. Beside it are all its meanings with examples. **Hear it** says the word and its first meaning in Athena's voice. Under the word are how to say it in plain letters, its syllables, its forms and a few rhymes. A word that is not in the book gets the page to itself: what is spelled nearly like it, each with its meaning and with the letters marked that were different, or, when nothing is close, a line that says so. **Ask Athena** puts the question in the Ask bar, and **Back to** leads to the word before. The first page has a word for each day.

## What goes to her model instead

- A word that is not in the book, such as a brand or a new word.
- Short words that are also abbreviations ("What does AI mean?").
- "What does slay mean?" and some 90 other words whose everyday meaning today is newer than the book. "Define slay" opens the book.
- Anything about "that", "the song", "my dream", and words asked for in another language.

- A name that is not in the list of well-known ones, a sentence with a word that has no example in the book, and anything about "it" or "my name".

## Limits

- English words, explained in English, in every language of the app. The buttons are translated.
- The meanings are written for exactness and are sometimes stiff. The first one is the most usual in the source, not always today.
- The book also holds rude words. They are marked, and other words do not lead to those marked as obscene or as ethnic slurs. It is closed in a child's profile, where only questions about rhymes, syllables, forms, spelling and sounds are answered, and not for rude words.
- Sounds are American. Words with two usual ways to say them show both. Read aloud, she says the word itself, not the plain letters.
- Forms follow American spelling ("traveled"). About 400 words that keep no rule are written down in `ui/words-forms.mjs`; the rest follow the rules, so a rare word can come out wrong.

## How it works

- `ui/vendor/wordnet/` is Open English WordNet 2026 (CC BY 4.0, see THIRD_PARTY_NOTICES.md): 127,365 words in 515 packed files, 10 MB together. A look-up reads only the file of the word's first two letters. Nothing is sent or kept.
- `release/build_dictionary.py <unpacked source>` makes those files again, the same bytes each time.
- `ui/words-book.mjs` finds words: forms such as "mice" and "went", hyphens, capitals, and near misses.
- `ui/words-ask.mjs` holds the sentences that ask for one, and writes the answer.
- `ui/word-real.mjs` reads what people say beside that and after an answer, and `ui/word-tells.mjs` answers it. Both are for the app in English.
- `ui/word-others.mjs` has other words for 290 words people ask about most, plain ones first: the big dictionary gave "gravy boat" for "boat". `ui/word-facts.mjs` has words that are no standard words, pairs people mix up, short forms, sayings, terms of grammar, how well-known names are said, and places to spell. They are written for Athena. To add one, add a line.
- `ui/words-more.mjs` holds the questions about rhymes, syllables, forms, spelling and sounds. `ui/words-sound.mjs` works with the sounds, `ui/words-forms.mjs` with plurals and verbs.
- `ui/vendor/cmudict/` is the CMU Pronouncing Dictionary (BSD, see THIRD_PARTY_NOTICES.md), 0.55 MB, read only when a sound is asked for. `release/build_sounds.mjs` makes it again.
- `ui/words-view.mjs` and `ui/words.css` are the page.

## Proofs

- `node --test tests/words.test.mjs tests/word-real.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/words-browser.mjs <folder>`, and the same with `tests/word-real-browser.mjs`
- Not yet tried on a real PC or phone.
