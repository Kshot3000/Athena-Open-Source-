# Dictionary

What a word means, other words for it, and its opposite. On the PC and on the phone, with no internet. Ask in the chat, by voice or by typing, or open **Dictionary** under **Learn**.

- "Define ubiquitous", "What does ephemeral mean?"
- "Another word for happy", "Give me synonyms for angry"
- "What's the opposite of generous?"
- "Open the dictionary"

A small language model gets rare words wrong and sounds sure of it. These answers are put together from a dictionary people made, so they are the same every time, and come at once. **Dictionary · on this device** above the answer opens the page at that word.

## The page

The word stands in the middle and its neighbours around it: what is alike in blue, its opposite in gold, what it is a kind of above. A press on any of them goes there, and **Back to** returns. Beside it are all its meanings with examples. **Hear it** says the word and its first meaning in Athena's voice. A misspelled word gets "Did you mean". The first page has a word for each day.

## What goes to her model instead

- A word that is not in the book, such as a brand or a new word.
- Short words that are also abbreviations ("What does AI mean?").
- "What does slay mean?" and some 90 other words whose everyday meaning today is newer than the book. "Define slay" opens the book.
- Anything about "that", "the song", "my dream", and words asked for in another language.

## Limits

- English words, explained in English, in every language of the app. The buttons are translated.
- The meanings are written for exactness and are sometimes stiff. The first one is the most usual in the source, not always today.
- The book also holds rude words. They are marked, and other words do not lead to those marked as obscene or as ethnic slurs. It is closed in a child's profile.

## How it works

- `ui/vendor/wordnet/` is Open English WordNet 2026 (CC BY 4.0, see THIRD_PARTY_NOTICES.md): 127,365 words in 515 packed files, 10 MB together. A look-up reads only the file of the word's first two letters. Nothing is sent or kept.
- `release/build_dictionary.py <unpacked source>` makes those files again, the same bytes each time.
- `ui/words-book.mjs` finds words: forms such as "mice" and "went", hyphens, capitals, and near misses.
- `ui/words-ask.mjs` holds the sentences that ask for one, and writes the answer.
- `ui/words-view.mjs` and `ui/words.css` are the page.

## Proofs

- `node --test tests/words.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/words-browser.mjs <folder>`
- Not yet tried on a real PC or phone.
