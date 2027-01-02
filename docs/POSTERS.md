# Posters and flyers

A garage sale, a lost cat, a party, a bicycle for sale, dog walking, a sign for the door, words on a photo. On the PC and on the phone, with no internet. Ask in the chat, by voice or by typing, or open **Posters and flyers** under **Create**.

- "Make a garage sale flyer for Saturday 9 to 3 at 12 Oak Street, furniture and toys"
- "Make a lost cat poster for Milo, last seen near Oak Park, call 555-0123"
- Right after it, several facts in one breath: "her name is Luna, she was last seen on Oak Street on Friday, reward 100 dollars, call 555 0134" (POSTER-SEVERAL-1). "She is home" is news for her and does not go on the poster
- "Make a sign that says please close the door"
- "Make a birthday invitation for my daughter Emma, she turns 7 on Saturday at 2": the name, the age and the time go to their places.
- "Put the words Best day ever on my photo" (with a photo in the chat, it is already there)
- "Make a poster" shows the designs
- "Make the letters red", "make the title blue": the words alone, the paper stays. She says so when nobody could read that color on the background. "Add back Tuesday at 9" goes on the sign, not on the calendar.
- "Make a red poster for a bake sale", "a yard sale flyer in blue" (LOOSE-ENDS-1): the color is on it from the start. Asked for a color there is no set for, such as purple, she makes the poster and names the six there are. Said before a design is chosen, the color waits for the design.

What was said about when, where, the price and the number is put in its place. That part reads English only. The five other languages of the app open the page with their short forms: "Haz un cartel para mi venta de garaje".

Say the rest in the chat (PAGE-NEXT-1, `ui/page-next.mjs`): "add the address 12 Main Street", "change Saturday to Sunday", "add that we have toys and books", "make the title bigger", "make it green", "make it square", "undo", "save it as a picture". Larger words only take free room: they don't run off the sheet, over their neighbor or out of the color they stand on.

"A poster of a dragon" is still a picture she paints, and "a flyer about volcanoes for school" a text she writes in the Studio.

An address needs no "at": "make a yard sale flyer for Saturday at 8, 12 oak street" has the time and "12 Oak Street" on it.

## On the page

- Nine designs. Words nobody has written yet are shown faintly, as the name of what belongs there. They are not saved or printed.
- Drag anything with the mouse or a finger. It clicks into the middle and in line with the others. The corners resize, the handle above turns.
- **Larger**, **Smaller**, **Turn**, **To the front**, **One more** and **Remove** do the same without dragging. With the keyboard: Page Down chooses, the arrows move, + and - resize, Delete removes, Ctrl+Z undoes.
- Long words make themselves smaller to fit, or get a larger box.
- Four kinds of letters, six sets of colors or any color, ten drawings, photos.
- **Another design** keeps the owner's words and photo. An upright or wide page (Letter or A4, by country), a square, or a phone screen.
- **Save as PDF** makes one page to print. **Save picture** makes a JPG to send.

## What is kept

The poster that is being made, with copies of its photos, on this device only ([KEEP-WORK-1](GUI_BASE_DESIGN.md)); another poster takes its place. It stands on the Privacy page. Nothing is sent. A child's profile may use the page.

## How it works

- `ui/poster-source.mjs` reads the sentences.
- `ui/poster-logic.mjs` holds the designs, sets the words and paints. The small pictures, the screen and the saved file are painted by the same `paintPoster()`.
- `ui/poster-light.mjs`: the light on the drawings (`ui/assets/print`, made by `release/abilities/signs.mjs`), on the sheet and its bands, and what lies behind a party, a sale or a concert.
- `ui/poster-view.mjs` and `ui/poster.css` are the page. [Konva](https://github.com/konvajs/konva) 10.14.0 (MIT) finds what is pressed, and moves, resizes and turns it. It is loaded when the page first opens. `scripts/build-konva.mjs` is the only way its file changes.

## Limits

- In the PDF the poster is a picture of about 300 points to the inch, so its words can't be selected.
- A saved poster can't be opened again to change it.

"Change the time to 10" leaves the day where it is, and "change the date to Sunday" the time (POSTER-PART-1).


## Proofs

- `node --test tests/poster.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/poster-browser.mjs <folder>`
- Not yet tried on a real PC or phone, on paper, or with a real voice.

## What it hangs on (WALL-3D-1)

A poster hangs from a gold rail by two clips, and each design by one (`rail` and
`clip` in `release/abilities/pieces.py`, `.ps-stage::before` and `::after`). The
clips hold only the edge, take no presses, and are not in the PDF or the picture.
On a small sheet they get smaller with it.

## Talked to as people do (MAKE-REAL-1)

- The first wish needs no "make a poster": "I lost my cat, can you make a flyer", "no smoking sign", "birthday invitation for my son", "certificate for best reader", "wedding invitation". `ui/make-first.mjs` turns each into a sentence the page already knows.
- Over the page every line goes where it belongs: "saturday 8 to 2", "it's at 55 maple drive", "we're also selling furniture", "the kids are Emma and Jack", "there's a 100 dollar reward", "what's missing", "make it brighter", "add a lemon". The readers are `posterReal`, `cardReal`, `qrReal`, `calendarReal` and `collageReal` in `ui/make-real.mjs`, and `ui/make-does.mjs` does it. Read in English.
- A danger told while a poster or a card is open ("there is carbon monoxide in my house") gets the emergency answer, and nothing of it is written on the page.
- After an answer about something else, "in celsius" or "at 3" belongs to that, and not to the page that still lies open.
- Proofs: `tests/make-real.test.mjs`, and `tests/make-real-browser.mjs` with 52 sentences on a PC and on a phone.
