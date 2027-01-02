# Law

United States law in plain words, with the real laws and court cases behind it. Open **Law** in Learn, or ask. On the PC and on the phone. Athena is not a lawyer, and the page says so at all times.

- "Can my landlord keep my deposit?", "Is it legal to record a phone call?"
- "Roe v. Wade", "Tell me about the Miranda case", "Look up 347 U.S. 483"
- "Find court cases about school searches"
- "What does 15 USC 1692g say", "Explain the fourth amendment"
- "Check my lease", with the file in the chat or pasted on the page
- "Write a demand letter for my security deposit"

## What is on the page

- **A question** gets a short answer in her words, what is certain, what to do now, what depends on the state, and the laws and cases it rests on. Press a number to read the source. Where there is room, the sources stand beside the answer.
- **A case** opens with the court's own words. **Explain this case** gives five parts: what happened, the question, the decision, why, and what it means. A known case that was overruled says so.
- **A contract** is read on the device. She finds 16 kinds of clause that often cost money or rights, shows each in the contract's own words with the ones that matter marked, and says what to ask. What is worth a question before signing comes first. She also answers questions about it, with the line she used.
- **Letters:** eight fixed letters with your facts in them, to copy or save as a Word file. What is still missing is gold in the letter. A fact filled in later still goes to its place in a letter you have changed by hand. She sends nothing.

## What people say next (LAW-TALK-1)

After an answer about the law she goes on with it: "how long does he have to give it back", "what if he doesn't", "write him a
letter", "I live in Illinois", "do I need a lawyer for that", "what do I need to bring".

- What is the same nearly everywhere is told at once, in words written in the app (`ui/law-talk.mjs`, its sources and the day
  they were read stand at its top). It says where states differ. Nothing is looked up for it.
- Where the state has a rule of its own, she asks for the state, or opens the page and looks when she knows it.
- Everything else becomes a whole question again and goes to the Law page. As before, only the search words on the page go out.
- Only sentences made of words that belong to such a talk count. "How do I make chili" after a question about a deposit is for
  the kitchen, and no law source ever hears of it.
- Not in a child's profile, and in English only.

## How she is kept from making law up

Small models invent cases and laws. So:

- Nineteen everyday topics, 43 well-known cases and the meaning of the clauses are written in the app (`ui/law-guide.mjs`, `ui/law-papers.mjs`). They are not her model's words.
- Her model gets those notes and the sources, and only puts them in plain words. A sentence that names a law or case that is not on the page is taken out before it is shown or read aloud, and the page says that one was left out (`keepSourced` in `ui/law-source.mjs`).
- With no source at all, her model is not asked. She says that she found nothing.
- A quote from a contract shows only if it stands in the contract word for word.
- Two cases can start on the same page of a law report. The name must fit before a case is shown.

This does not make her words right in every detail. That is why the source is always one press away.

## Where it comes from

| What | Source | Note |
| --- | --- | --- |
| United States Code | Cornell Legal Information Institute | No key. |
| Federal rules | eCFR | No key. |
| Finding Supreme Court cases | Library of Congress | No key. Can take half a minute. |
| The words of a case | Caselaw Access Project, Harvard | No key. Ends between 2011 and 2014 for the Supreme Court. |
| The eight newest known cases | Cornell Legal Information Institute | With the summary by the Court's reporter. |
| State and federal cases | CourtListener | Needs your own free token since October 2026. Without it, the rest works. |
| A state's own pages | Internet search | Only government, court, law school and legal aid sites count. |

What goes out are the section, the citation or a few general words, such as "landlord security deposit". For a question outside the 18 topics, up to six words of it go out. The question itself, contracts and letters stay on the device. Only your state is kept, and the CourtListener token, sealed on the device.

A profile for a child does not have this page.

## Tests

`node --test tests/law.test.mjs`, `node tests/law-browser.mjs <folder>` and `cargo test law_feeds`. The first two use short copies of real answers (`tests/law-fixtures.mjs`).

Not proved yet: the real Windows and Android apps, and a real CourtListener token. The topics, cases and clauses themselves are in English only; the buttons and labels are in all six languages.

## The letters to pick from (LETTERS-3D-1)
Each of the eight letters is its own small sheet of paper with its real words on it, its gaps in gold, and the thing
it is about in front: a key and a house, a wrench, a magnifier, a stop sign, coins, a shopping bag, a card, a gavel.
The things are `letter_*` scenes in `release/abilities/scenes.py`, kept as `ui/assets/shelves/letter-<id>.webp`. A new
letter needs its own. Screen readers hear only the name and the line; the small sheet is hidden from them.
