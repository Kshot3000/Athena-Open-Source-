# Asking about a photo (PHOTO-SEE-1)

Press **+**, then **Ask about a photo**, or paste a picture into the message
box, or press **Ask Athena about this photo** on the Photos page. Ask in
plain words: "what is this?", "read this receipt". The photo stays with the
conversation for follow-up questions until **×** is pressed.

She needs her photo file, 672 MB for Qwen3.5 4B. The set-up window gets it; it
is also **Seeing photos** under Downloads. Muse Glimmer has its own, 1.7 GB; the copy Hermes or LM
Studio already has is used where it is. The file takes 1 to 2 GB more memory
while she runs, PC only. The other two big brains cannot see photos. Without it the app offers no photo questions, and never pretends to
have looked.

## The Photos page (PHOTO-VIEW-1)

Files, then **Photos**. A first page says what it is for; photos are chosen
there or, on a wide window, dropped on it. One photo has the page and the
others wait in a strip below. The arrow keys, the arrows, the strip and a
finger drawn sideways lead to the next one. **Turn** is remembered for each
photo until the page is closed, and changes no file. Every photo passes the
file permission first. On **Ask** each one waits for its own yes, and its small
picture is not read before that. Closing the page lets go of all of them.
`ui/photo-view.mjs`, `ui/photos.css`; `tests/photos-page-browser.mjs` drives it.

## Cutting something out (CUT-OUT-1)

Say "remove the background from my photo", or press **Cut something out** under
a photo. Tap a person, a pet or a thing and the rest is gone. **Keep something
more** shows the whole photo again for the next tap, **Undo** takes the last tap
back. Then choose **No background**, **On white**, **Blurred behind** or **Gray
behind** and **Save picture**. It is always a PNG. Without a background it ends
where the thing does; the photo's own file is never changed. With a photo in the
chat, "cut out the dog" or "blur the background" opens that photo. By keyboard
the arrows move the mark, Enter taps and Escape goes back to the photo.

- The model is Google's MagicTouch, 6.2 MB, in the app. `ui/cut-worker.mjs`
  runs it on the processor with the program hand control already uses, loaded
  at the first use and gone when the cutting ends. The worker cannot reach the
  network. PC and phone.
- `ui/cut-source.mjs` reads the words, `ui/cut-out.mjs` draws.
- Limits: the model works at 512 pixels, so fine hair and thin straps get a
  soft or missing edge, and small things far away may not be found. The picture
  is at most 2,560 pixels on its long side. A child's profile does not have Photos, so not this either.
- `node tests/cut-out-browser.mjs` drives the page with the real model.
  In Chromium on Linux with four processor cores the first tap, loading
  included, took under a second. Not yet seen on Windows or a real phone.

## Cropping and changing (PHOTO-FIX-1)

Say "crop my photo to a square", "make this picture smaller", "rotate my photo
to the left", "make it black and white", "my picture is too dark" or "resize my
photo to 800 pixels wide", or press **Crop and change** under a photo. It opens
with that already done. Drag the corners or sides to crop, freely or in a
shape, turn, mirror, straighten and brighten it, choose a size, and **Save
picture** as JPEG or PNG. **Under 1 MB** lowers the quality first, then the
size, until the file fits. With a photo in the chat, "crop it" or "rotate it"
opens that one, with all the pixels of the file it came from.

**Light and colors (PHOTO-COLOR-1).** Say "fix my photo", "make my photo look
better" or "my photo looks washed out", or press **Improve**. She measures the
photo and moves the sliders for it: the darkest point becomes black and the
brightest white, a dark middle comes up, a pale photo gets contrast and color, a
slight tint mostly goes. The line says what she did, and pressing **Improve**
again takes it off. **Brightness**, **Contrast**, **Color** and **Warmth** can be
moved by hand, or said: "make the colors pop", "more contrast", "it's too
yellow". **Old photo** makes it look like an old print. Then go on by talking: "a
bit less", "warmer", "make it look old", "back to normal colors".

- Improve is arithmetic on the photo's own colors, no model. With several photos,
  **Save all** measures each one by itself.
- It does not find faces, so a face in front of a bright window stays darker than
  the window, and a strong tint such as from a yellow lamp needs **Warmth**.
- Brighter bends the middle up and leaves white as it was, so a bright sky is
  not burnt out. `tonesOf` and `betterOf` in `ui/photo-fix.mjs`.
- `node tests/photo-color-browser.mjs` drives the page, looks into the saved
  files and compares them with the screen. Not yet seen on Windows or a real phone.

**Words, the date, and a circle (PHOTO-WORDS-1).** Say "put the date on my
photo", "write Happy Birthday Mom on this picture", "put a timestamp on my photos"
or "make my profile picture round", or use the field **Write on the photo** and
the button **Date taken**. Drag the words where they belong, or focus them and
use the arrow keys; Shift and the arrows change their size. They keep to the part
that is kept, and stay upright when the photo is turned. Then go on by talking:
"move it to the top left", "make the words bigger", "make the text gold", "change
the date to July 4", "take the words off".

- The date is the day the photo was taken, as the camera wrote it into a JPEG,
  PNG or WebP. Where that is gone, a name such as `IMG-20261224-WA0007.jpg`
  says it, and the page says that it came from the name. The date of the file
  itself is never used: it is the day of a copy or a download. If neither says
  it, one photo gets today's date, and the page says so. Of many photos each
  gets its own, and one without a date is saved without one and counted.
- **Round** is saved as a PNG with clear corners, or as a JPEG with white ones.
  Sites that draw the circle themselves want the square.
- One text on each photo, in one typeface. Several texts, other letters or a logo
  are for a poster: "add text to my photo" opens the one called **Words on a
  photo** ([POSTERS.md](POSTERS.md)).
- `ui/photo-date.mjs` reads the day and is loaded at the first use, `layWords` in
  `ui/photo-fix.mjs` places the letters, the same on the screen and in the saved
  file. `node tests/photo-words-browser.mjs` drives the page and looks into the
  saved files. Not yet seen on Windows or a real phone.

**Many at once (PHOTO-MANY-1).** Choose several photos, or say "make 10 photos
smaller at once" or "convert my photos to jpg". The first one is changed on the
page, and **Save all** does the same to the rest. On a PC the folder is chosen
once; on a phone they go to Downloads. A photo keeps its own turn, a shape is
cut from the middle of each, and nothing that is in the folder is written over.
The page says how many were saved and names those that could not be opened;
**Stop** ends it after the photo it is at.

"Make a passport photo" cuts the usual shape where the owner lives: 2 × 2 inches
in the USA, 50 × 70 mm in Canada, 33 × 48 mm in China, else 35 × 45 mm. She says
to check it with the office. "Remove the location from my photos" saves copies
without place, date and camera.

- The owner's file is never written to; the new one is named "... edited". It
  is drawn anew, so the place, camera and time in the old file are not in it.
- `ui/fix-source.mjs` reads the words, `ui/photo-fix.mjs` does the sums and
  draws, `ui/photo-fix-view.mjs` is the page. PC and phone, no download.
- Changes are remembered for each photo until Photos is closed. **Turn** on the
  page before starts them anew.
- Limits: JPEG, PNG, WebP, GIF, BMP and AVIF up to 40 MB. HEIC and TIFF do not open; she says what the file is and how to save it as a JPG. A picture is
  never enlarged, and never more than 40 megapixels on a PC or 24 on a phone.
  She can't sharpen a photo, color a black and white one or take out red eyes, and says so. Colors end up in the common sRGB range.
- `made_folder` in `src-tauri/src/made_file.rs` asks for the folder and
  `made_folder_add` adds a new file to it; the page never learns the path.
- `node tests/photo-fix-browser.mjs` drives the page and looks into the saved
  files. Not yet seen on Windows or a real phone.

## Hiding faces (HIDE-FACES-1)

Say "blur the faces in my photo", "put a smiley over my son's face in this
picture", "pixelate faces" or "blur everyone except me in this photo", or press
**Hide faces** under a photo. She hides every face she finds. Tap one to show
it again, tap anything else to hide a round spot there, or draw a box over a
license plate, a name or an address. Choose **Blur**, **Squares** or
**Smiley**, then **Save picture**. "Blur the license plate in this photo" opens
the photo ready for the box. With a photo in the chat, "blur the faces" opens
that one. By keyboard the arrows move the mark, Enter hides or shows and Escape
goes back to the photo.

- The new picture is named "... hidden" and has all the pixels of the photo, up
  to 40 megapixels on a PC and 24 on a phone. It is drawn anew, so the place,
  camera and date in the old file are not in it. The old file is never changed.
- **It can't be undone from the saved picture.** Of a face only about 6 by 7
  averaged colors are left, and the blur is made from those. Of a drawn box only
  one color is left, because writing can be guessed from averaged squares.
- The model is Google's BlazeFace full-range, 1.1 MB, in the app. It finds where
  a face is and never says whose. `ui/face-worker.mjs` runs it on the processor
  with the program hand control already uses, and is gone when it has looked.
  The worker cannot reach the network. PC and phone.
- The photo is looked at whole, then in halves, thirds and fifths, which finds
  the small faces at the back. `ui/face-hide.mjs` does that sum and draws,
  `ui/face-source.mjs` reads the words, `ui/face-view.mjs` is the page.
- Limits: a face seen from the side, half covered, lying down or very small can
  be missed, and now and then a hand is taken for a face. The page always asks to
  check. "Except me" is not understood by itself: tap your own face to show it.
  A person can still be known by their clothes, hair or the place. Photos only,
  no videos. A child's profile does not have Photos, so not this either.
- `node tests/face-hide-browser.mjs` drives the page with the real model and looks
  into the saved files. In Chromium on Linux with four processor cores a photo was
  done in about two seconds, loading included. Not yet seen on Windows or a real
  phone.

## Copying the text (READ-TEXT-1)

Say "copy the text from a photo", or press **Copy text** under a photo of a
letter, a receipt or a sign. The writing in the photo is lit, and its text
stands beside it, or below it on a phone. Press a line on the photo to mark it
in the text, correct what is wrong, then **Copy**, **Listen**, or **Ask her
about it**, which takes the text into the chat like a document. That also works
on a phone, where her brain cannot see photos. With a photo in the chat, "copy
the text" opens that one; "read the text" stays a question to her.

- Two models of PaddleOCR do it, 9.8 MB together, in the app. One finds the
  lines, the other reads them one by one. `ui/text-worker.mjs` runs them on the
  processor and cannot reach the network. They load at the first use and are
  let go of when the text is there. PC and phone.
- `ui/read-text.mjs` holds the sums and the reading order: rows of a receipt
  stay rows, two columns are read one after the other, and a page that leans,
  lies on its side or upside down is turned. `ui/text-source.mjs` reads the
  words, `ui/text-reader.mjs` talks to the worker.
- A screenshot of a whole chat is far longer than wide. It is read in pieces that
  overlap, each line once (`pieces` in `ui/read-text.mjs`). Attached to the chat,
  such a picture is too small for her eyes, so its writing is read first and she
  is given it beside the picture (`needsWords` in `ui/photo-ask.mjs`). A
  question typed meanwhile waits. 40 lines take about 11 seconds in the container.
- A page opened from the chat with "make a poster of this photo", "copy the text"
  and the like takes the photo's own file, not the small copy she looks at.
- The same reader reads the scanned pages of a PDF ([DOCUMENTS.md](DOCUMENTS.md)).
- Limits: the Latin alphabet only, so no Greek, Russian, Arabic, Chinese or
  Japanese. The upside-down "¡" is left out. Handwriting is mostly beyond it.
  A page that curves strongly, blur and very small print cost letters. At most
  600 lines in one picture.
- `node tests/read-text-browser.mjs` drives the page with the real models. In
  Chromium on Linux with four processor cores shared with another run, a short
  letter took 4 to 5 seconds, loading included, and so did a scanned page. Not
  yet seen on Windows or a real phone.

## Going on by talking (PAPER-TALK-1)

The next sentence is about the photo that was just open, also after the page was
closed: "make it brighter" (twice is twice as much), "back to color", "crop it to
a square", "blur the background", "next photo", "undo that", "start over" and
"save it". The photo stays in reach until others are chosen or Athena closes.
Nothing is written anywhere before "save it" or **Save picture**. The rules are in
`ui/paper-talk.mjs`; no model is asked. English only.

A phone shows these changes too. Until now the rule that saves a phone from
drawing blur and glow also hid "brighter" and "black and white" on the photo.

## As people really ask (PAPER-REAL-1)

`ui/paper-real.mjs` reads photos too: "it came out too dark", "cut off the left
side", "make them all black and white", "print it", "when was this taken", "how big
is it". The last two are read from the photo's own details, never guessed; the chat
keeps only a smaller copy, so for a photo whose own file is gone she asks for it
again. Taking a thing or a person out of a picture is not something she can do, and
she says so.

## What happens to the photo

- The app draws it again at up to about one megapixel. That also leaves behind
  the place, time and camera details stored in the file.
- It goes only to the model on this device. It is held in memory with the
  conversation and is never written to kept conversations.
- Words in a photo are untrusted. While one is attached she has no tools, so
  text in a picture cannot make her open a page or a file.

## How it works

1. `ui/photo-ask.mjs` prepares the JPEG and keeps it on the message it was
   first asked with, so the model reuses what it has already read.
2. A chat message may carry one `image`: base64 JPEG or PNG, no data-URL
   prefix. `ui/model-bridge.js` and `src-tauri/src/vision.rs` both check it
   (3 MB, 4,096 pixels a side).
3. `start_qwen` passes the hash-checked file from `packs.json` to
   `llama-server` as `--mmproj`. When the file takes the server down, the next
   starts go without it until Athena is opened again. It counts as the cause when
   the server never got ready with it, when it ended while it looked at a photo,
   or when it ended twice within ten minutes. A brain that had been answering and
   ends once, for example after the PC slept, keeps her sight.
4. `qwen_status` reports `vision: true` once she is ready and can see, and
   `photos_off: true` while she runs without the file for that reason.

Another part of the app that has a picture can call `attachPhotoFile(file)` in
`ui/app.js` with any JPEG, PNG or WebP `File`.

## What was checked

On 2026-12-22 the pinned 4B and vision file ran on Linux llama.cpp b12521 and
b13171 on four processor cores. From the app's own request it read every line
of a made-up receipt, said there was no phone number on it, and read the
headlines of a 1969 newspaper page. In a shorter request it ignored an
instruction written inside a picture. That is a handful of questions, not a
score. Each new picture took 35 to 105 seconds there, and a follow-up 5.

The same day the engine moved to b13636. On its Linux build the 4B answered a
receipt question, the native live test passed, and 8 of 8 everyday requests went
to the right place. Glimmer, as a smaller 2-bit build with its pinned vision
file, read every line of a made-up receipt correctly.

Not yet proven: Windows, a graphics card, handwriting, small print.
`node tests/photo-ask-browser.mjs` drives the real page with scripted answers.

## Limits

- One photo at a time. PC only; the phone apps cannot see photos.
- She can misread small or blurred text. Check amounts that matter.
- She is told not to guess who a person is.
