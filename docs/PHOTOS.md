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
