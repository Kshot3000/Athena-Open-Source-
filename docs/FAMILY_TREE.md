# Family tree

Your family drawn as a tree, with photos, years and notes. Ask for it in the chat, by voice or by typing, or open **Family tree** under **Create**. On the PC and on the phone, with no internet.

- "Open my family tree", "Make a family tree", "Open a GEDCOM file"
- "Add my grandmother Rose Miller, born 1932, to my family tree", "Add my sister's son Ben Miller to my family tree"
- "Who are my cousins?", "How is Zoe related to me?", "When was Rose Miller born?"
- While the page is open, or right after she spoke of the tree, plain talk is enough: "My mom is Linda Cole", "She was born in 1951", "I have two brothers, Tim and Mark", "Tim's wife is Ann", "How old is Emma?", "Who's the oldest?", "Change her last name to Park", "Take Mark out", "Undo that". She says back what went in. At any other time such a sentence is ordinary talk.
- A relative can be placed in one sentence: "my grandmother Rose, my mom's mother", "my uncle Bill on my mom's side", "Tom is married to Lisa". For a cousin she asks whose child they are.
- Two people in one sentence are both added: "my mom is Anna and my dad is Peter", "my brother is Tom and his wife is Sara". Names need no capital letter: "add my mom anna cole to my family tree", then "and my dad peter".
- It may begin with one sentence: "start my family tree, I'm Maria Baker, born 1981". After "make a family tree" the name alone is enough.
- Told as people tell it: "they had three kids: Linda, uncle Steve and aunt Carol" (uncle is no part of his name, and a Linda who is there is not put in twice), "I have a brother named Tom and a sister named Jessica", "my dad's parents were George and Helen Baker", "my mom married Robert Cole in 1979" (the year stands in the note of both), "my son Max was born on March 3, 2012 in Denver", "change Rose's birth year to 1937", "how old is grandma Rose?", "where was George born?".
- One sentence she does not understand does not end the talk: for three answers more she goes on taking what names somebody in the tree.
- "Whose birthday is next?", "When is Ben's birthday?", "Any birthdays coming up?" know the whole days in the tree too, in any chat, of those who live (`familyDays` in `ui/family-tree.mjs`).
- It begins with the first person you tell her about: "add my mom rosa to my family tree" makes the tree, and then she asks for your own name.
- As people talk: "i have two kids, max who is 5 and emma who is 3", "i have a brother and a sister" (she asks for the names), "my moms brother is jose", "add my grandmother rose" (she asks whose mother), "what would emma call jose", "where does my brother live", "who should I add next", "start over" (she asks first), "put my mom in the middle", "save it as a picture", "print it".
- "What is my cousin's son to me?" needs no tree at all.
- In the app's other languages: "Abre mi árbol genealógico", "Öffne meinen Stammbaum"

While the page is open she still hears ordinary talk as what it is: "I ran out of gas", "add a note: buy milk" and "my mom is very sick" go where they always go. Somebody who died a moment ago is answered with care, and nothing is written down. The page stays closed while she asks you something, so the talk stays in sight; "show me my family tree" opens it, and so does "add ... to my family tree" when nothing is left to ask.

The page speaks all six languages. Adding somebody and asking about the family in the chat work in English only.

She answers only what the tree says. Where it holds nothing, the question goes to her model as before. "Make a family tree of the Greek gods" is a diagram, not this page.

## Using it

- "How many people are in my family tree" counts them. When several share a name, she says who they are, with their years.
- In any chat: "How old is my grandmother?", "When was my dad born?", "What's my grandmother's name?", "How many kids did my great-grandfather have?", "Who in my family was born first?". She answers only from what the tree holds (`askFamily` in `ui/family-talk.mjs`).
- Start with your own name, open a file, or look at the example, the family of Queen Victoria.
- Press somebody to see who they are to you, and to add a parent, a partner, a son or daughter, a brother or sister.
- The card of a person names their closest family: parents, partner, children, brothers and sisters, each with their face. Press one to go on to them. In the tree the same people have a fine gold edge.
- With nobody picked, a PC lists the whole family beside the tree, the closest to you first (the first 120; the search finds everybody).
- From far away a card shows only the name, large, and from farther still only the face, so a large tree can still be read. The buttons for the size stand in the bar at the top, never over somebody.
- A day may be whole, a month, a year or a guess: "March 12, 1932", "May 1932", "1932", "about 1932".
- **Put in the middle** draws the tree around somebody else. A large tree does not show every side branch at once, and the page says how many people are shown.
- Parents and children are joined by the boughs of an olive tree (`ui/family-boughs.mjs`), which run exactly where the lines run; the saved picture shows the tree as the page does, under a night sky.
- Everybody of one generation stands on one line where the tree allows it, and a card is only as tall as its words.
- Drag to move, wheel or two fingers for the size. On a keyboard the arrows, plus and minus, and Tab from person to person.
- **Undo** takes back the last changes. Taking out somebody who joins two parts of the family leaves an empty place, so nobody else is lost.

## Files

- Opens and saves GEDCOM, the file nearly every family tree program can write (Ancestry, MyHeritage, Gramps). Read as UTF-8, UTF-16, ANSEL or Windows-1252.
- A GEDCOM file saved here carries names, days, places, notes and who belongs to whom. It carries **no photos**. From somebody else's file only these are read; sources and other events are left out.
- Saves the tree as a picture or a PDF, on white.
- At most 3,000 people.

## What is kept

The tree and its small photos, in `athena.family.v1`, on this device only. It is named on the Privacy page and goes with "forget everything". The page is not in Kids' corner, because a family tree holds private details of grown-ups.

## How it is built

The drawing is [Topola](https://github.com/PeWu/topola) 4.4.1 by Przemek Wiech (Apache-2.0), with parts of D3 (ISC), in `ui/vendor/topola`. It works out where everybody stands and reads GEDCOM; it asks nothing of the internet. `scripts/build-topola.mjs` builds it again from the npm package, whose checksum it checks.

- `ui/family-tree.mjs`: the people, their families, the words for relatives, the store.
- `ui/family-dates.mjs`: days that may be half known. `ui/family-file.mjs`: the letters of old files.
- `ui/family-chart.mjs`: the cards, moving and sizing, and the picture to save.
- `ui/family-source.mjs`: the sentences that name the tree. `ui/family-real.mjs` reads and answers the plain ones after it, clause by clause, one undo for each sentence; `ui/family-kin.mjs` knows what a relative's relative is called; `ui/family-does.mjs` decides when the tree is meant, and loads the reader only then. `ui/family-talk.mjs`: what any chat may ask the tree. `ui/family-view.mjs` and `ui/family.css`: the page.

## Checking it

- `node --test tests/family.test.mjs tests/family-talk.test.mjs tests/family-real.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/family-browser.mjs <folder>`, with `ONLY=pc`, `phone`, `window`, `small`, `tall` or `german` for one part.
- `NODE_PATH=$(npm root -g) node tests/family-talk-browser.mjs <folder>`: the family told in the chat, PC and phone. `tests/home-real-browser.mjs`: as people tell it, with the passwords.

Not yet seen on a real PC or a real phone.
