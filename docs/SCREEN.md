# Look at my screen (SCREEN-SEE-1)

Ask "what's on my screen?", "look at my screen and tell me what this error
means" or "summarize this window". Athena takes one picture, shows it in the
conversation and answers from it. **+**, then **Look at my screen**, takes the
picture first, so you can check it before asking. `/screen` and `/window` work
too.

Windows only, with the same photo file and model as [photos](PHOTOS.md).

## Rules

- She looks once per request. Nothing watches, repeats or runs in the
  background, and there is no command for the model: only the owner's own words
  or button take a picture.
- The picture stays in memory with the conversation, goes only to the model on
  this PC, and is never kept, saved or sent on.
- It is handled as any other photo, so she has no tools while it is attached.
  Words on the screen cannot make her open or send anything.
- Athena's own window is left out, so what is behind her is what she sees. On
  a Windows that cannot do that, she says her window may cover something.
- Asked about "this window", she takes only the window in front. That is much
  sharper: the model reads about one megapixel, whatever the size of the screen.
- With two screens she looks at the one holding the window used last.
- A locked or protected screen comes back empty, and she says so.

## Code

`ui/screen-source.mjs` (plain words), `lookAtScreen` in `ui/app.js`,
`src-tauri/src/screen_look.rs` (the picture, through Windows GDI).

## Checks

- `node --test tests/screen-source.test.mjs`, `node tests/screen-look-browser.mjs`
- `cargo test --lib screen_look` on Windows draws on the desktop and reads the
  picture back. On 2026-12-22 it passed under Wine.

Not yet proven on a real Windows PC: leaving Athena's window out, two screens,
high-DPI screens.
