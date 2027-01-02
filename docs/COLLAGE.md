# Photo collage

Up to 12 of your own photos in one picture, to send or to print. Ask for it in the chat, by voice or by typing, or open **Photo collage** under **Create**. On the PC and on the phone, with no internet.

- "Make a collage of my photos", "Put my photos together in one picture", "Combine these pictures"
- "Make a collage for my Instagram story", "Make a square collage", "Make a before and after photo"
- With a photo in the chat, that one is the first
- In the app's other languages too: "Haz un collage con mis fotos", "Mach eine Collage aus meinen Fotos"

## Making one

- **Choose photos**, or on a PC drop or paste them on the page. A file that is no photo is told apart, and the others stay.
- The first two layouts are worked out from the shapes of the photos, so that little is cut off. The others are plain rows, columns, or one large photo with small ones beside it.
- Drag a photo to show another part of it. Drag it onto another one to swap them. The wheel, or two fingers, brings it closer.
- Press a photo for **Closer**, **Farther**, **Turn**, **Swap** and **Remove**.
- Shape, space between, round corners, what lies behind the photos, and a line of words under them.
- **Undo** takes back up to 40 steps, **Start over** too.
- On a keyboard: the arrows choose a photo, + and - bring it closer or farther, Shift with the arrows moves it, Delete removes it, Ctrl+Z is Undo.
- **Save picture** makes a JPG, 3200 points on its longer side on a PC and 2400 on a phone.

## Going on by talking (PAPER-TALK-1)

"Make it square", "a thicker border", "a white border", "round the corners", "make
the background black", "write Summer 2026 under it", "shuffle them", "another
layout", "undo that", "save it".

## What is kept

The collage that is being made, with copies of its photos, on this device only ([KEEP-WORK-1](GUI_BASE_DESIGN.md)), so nothing is lost when a phone closes Athena. **Start over** ends it. It stands on the Privacy page. The files themselves are never changed, and nothing is sent.

## How it is built

- `ui/collage-logic.mjs`: layouts, cropping and painting, with no page. The screen and the saved picture are painted by the same function.
- `ui/collage-source.mjs`: the sentences that ask for it.
- `ui/collage-view.mjs` and `ui/collage.css`: the page.

## Checking it

- `node --test tests/collage.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/collage-browser.mjs <folder>` makes one with a mouse, with real touch events and with the keys.

Not yet seen on a real PC or a real phone. HEIC photos open only where the system's web view can read them; otherwise the page says so.

## Talked to as people do (MAKE-REAL-1)

"Put my photos on one page", "side by side", "title it Summer 2026", "take off the first one", "swap the first and second", "make the background white". What is said before there are photos waits for them. See docs/POSTERS.md, MAKE-REAL-1.
