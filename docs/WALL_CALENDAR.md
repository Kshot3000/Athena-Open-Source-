# Wall calendar

A calendar on paper, for a whole year or for one month, with your own photos, birthdays and holidays. On the PC and on the phone, with no internet. Ask in the chat, by voice or by typing, or open **Wall calendar** under **Create**.

Then in the chat, right after it: "start on Monday", "only January", "print it" (PRESS-NEXT-1, `ui/press-next.mjs`).

- "Make me a calendar for next year", "Make a 2027 calendar"
- "Print a calendar for January", "Print a blank calendar for next month"
- "Make a photo calendar", "Make a calendar with this photo" with a photo in the chat
- In the app's other languages too: "Haz un calendario de 2027", "Mach mir einen Kalender für 2027"

"What's on my calendar" and "open my calendar" still mean the owner's own calendar.

## On the page

- **Pictures** has a picture above each month, **Big squares** is a sheet on its side with room to write, **One page** is the whole year at once.
- Without photos each month has Athena's own picture: one 3D valley with a lake, a cottage and an old tree, seen in twelve seasons, turned by half a year south of the equator. **Add photos** puts one on the month that is shown, several on the months after it. A photo is dragged to show another part of it.
- **Your days**, one to a line: "March 3 Mom's birthday", "July 10-17 Vacation", "May 5, 2027 Dentist". Without a year a day comes back every year. Pressing a day on the sheet writes its date. February 29 stands on the 28th in shorter years.
- **Days from my calendar and family** are the whole days of the Calendar, birthdays Athena was told, and birthdays of the living in the family tree. It is there only when she knows some.
- **Holidays** are the federal ones of the United States and a few days everybody knows. The switch is there only on a device set to the United States.

**Save as PDF** makes one page for each month, Letter or A4 by the country. **Save picture** saves the page that is shown.

## What is kept

The days that were written, the look and the switches, on this device only (`athena.wallcal.v1`), named on the Privacy page. Photos stay until Athena closes and are never stored. Nothing is sent. It is closed in a child's profile, like the Calendar and the family tree it reads.

## How it works

`ui/wallcal-source.mjs` reads the sentences, `ui/wallcal-logic.mjs` holds the days, the layout and the painting of a sheet, `ui/wallcal-art.mjs` names the twelve pictures in `ui/assets/months` (built by `release/abilities/months.py`) and their colors, `ui/wallcal-view.mjs` and `ui/wallcal.css` are the page. The screen and the file are painted by the same code. The PDF holds each page as one picture of about 280 dots to the inch (210 from a phone), so its words can't be selected.

## Proofs

- `node --test tests/wallcal.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/wallcal-browser.mjs <folder>` asks for it, writes on it, puts photos in, and reads the saved PDF back.
- Not yet printed on paper, nor tried on a real PC or phone, nor with a real voice.

## What it hangs on (WALL-3D-1)

- The calendar hangs on a wire binding with a bow and a nail (`wire` and `hook`
  in `release/abilities/pieces.py`, `.wc-stage::after` and `::before`). The view
  tells the page where the sheet is (`--sheet-top`, `--sheet-w`), and the room
  above it is the padding of `.wc-stage`. Nothing of it is in the PDF or the
  picture.
- A month turns over the binding in 0.46 seconds (`turn` in
  `ui/wallcal-view.mjs`): a picture of the old page lifts off the new one, and
  comes down again on the way back. With reduced motion the page just changes.

## Talked to as people do (MAKE-REAL-1)

"March calendar", "school year calendar", "mom's birthday is March 3", "I made a mistake, dad's is July 23", "no holidays", "one page", "what's on it". "Clear it" asks first and names the days that would go. See docs/POSTERS.md, MAKE-REAL-1.
