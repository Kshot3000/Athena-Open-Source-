# Pictures (MAKE-2)

"Paint me a lighthouse in a storm", "make a logo for my bakery", or **Picture**
in the Studio. Athena turns the wish into one clear description, then a painter
on the PC paints it. **Change it** paints the same picture again with a change,
**Paint a new one** starts over, and every version stays until it is removed.
A slide with points or one idea can carry a picture, and it goes into the
PowerPoint file.

Windows only. It needs one optional download, **Painting pictures** under
Downloads, 5.2 GB.

## How it works

1. `ui/picture-source.mjs` recognises the request and asks the chat model for a
   description. The owner can read and change it: the painter gets those words.
2. `src-tauri/src/pictures.rs` runs stable-diffusion.cpp (MIT) once with FLUX.2
   klein 4B (Apache-2.0), four steps, then it ends. Nothing stays loaded.
3. The program and models come from `packs.json` at pinned addresses and
   hashes. The program is unpacked from its checked archive in each session.
4. The screen may send words, a shape, a size and the id of an earlier picture.
   It can never name a path, a model or an option.
5. Pictures are kept in Athena's data folder (`made-pictures`) and deleted with
   the last work that uses them.

## Going on by talking

"Make it more purple", "add a boat", "make it wide", "another one" paint a new
version beside the one that is there. "Save it" is the gold button.

## Rules

- Nothing goes online. Painting works without a connection.
- She does not make sexual pictures or pictures of real, named people. The
  first is checked in the code, on the wish and on the description. The second
  rests on the chat model's judgement, so it can miss.
- Only pictures she painted can be changed. Photos cannot.
- Each saved file keeps the painter's own note: the words, the model and the
  settings. That tells it from a photograph, and it also means the words travel
  with the file.

## What was checked

On 2026-12-22 the pinned models and the Linux build of the same release painted
one 512 x 512 picture correctly, run by hand with the options the app uses. It
took 10 minutes on four processor cores that were partly busy.
`node tests/picture-browser.mjs` drives the page with drawn test pictures.

Tried on 2026-12-24 on Windows with an RTX 3090, the same program, files and
options started by hand: 672 x 384 in 22 s (3.0 GB of graphics memory), 1344 x 768
in 18 s with the files already read once (10.7 GB). Both were clean and close to
the words.

Not yet proven: painting inside the installed app on Windows, changing a picture
with the real painter, and how often the refusals miss.
