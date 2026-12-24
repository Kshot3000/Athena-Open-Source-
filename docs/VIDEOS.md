# Videos (VIDEO-1)

"Make a video of waves breaking on a lighthouse", **Video** in the Studio, or
**Film this scene** on a picture she painted ("make it move" works too). Athena
describes the shot, then a program on the PC makes five silent seconds of it.
Every version stays until it is removed, and is saved as a WebM file.

Windows only. It needs one optional download, **Making videos** under
Downloads, 10.5 GB, and is made for a PC with a graphics card.

## How it works

The same way as [pictures](PICTURES.md), with the same program:

1. `parseVideoRequest` and `asksToMove` in `ui/picture-source.mjs` recognise the
   request, and the chat model writes the description. The owner can change it.
2. `make_video` in `src-tauri/src/pictures.rs` runs stable-diffusion.cpp (MIT)
   once with FastWan2.2 TI2V 5B (Apache-2.0): three steps at the noise levels it
   was taught, 121 frames at 24 a second. Then it ends. One picture or video is
   made at a time.
3. Quick is 832 x 480, Large 1280 x 704; tall and square have their own sizes.
4. **Film this scene** makes a new video from the words of a painted picture. It
   does not begin with the picture itself: see "Tried on a real PC".
5. Videos lie beside the pictures in `made-pictures`. The page plays them from
   memory, so the content policy allows `blob:` for media and nothing else.

## Rules

- Nothing goes online.
- She refuses what she refuses for pictures: nothing sexual, and no real, named
  people. No video is made from the owner's own photos.
- Each saved file keeps the program's own note of how it was made.
- A child's profile has neither pictures nor videos.

## Why this model

Looked at on 2026-12-24. FastWan2.2 is free for any
use, runs in the program Athena already has, and needs three steps where Wan 2.2
needs dozens. MiniMax-H3 looks better, but its licence leaves out the US and the
EU. LTX-2.5 makes sound too, but is reported to ask larger companies to pay (its
licence file needs a sign-in, so this one was not read at the source). HunyuanVideo 1.5
leaves out the EU, the UK and South Korea. Kandinsky 6.0 Lite has sound and an
MIT licence, but does not run in this program and would bring Python with it.

## What was checked

`node tests/video-browser.mjs` drives the page with a drawn test clip.
`ATHENA_VIDEOS=<folder of the finished download> cargo test the_real_film_maker`
makes one real small clip (`ATHENA_WORDS`, `ATHENA_LARGE=1`).

## Tried on a real PC

2026-12-24, Windows, one RTX 3090, the same program, files and options as the app,
started by hand. Each clip has 121 frames.

| Clip | Time | Of which developing | Peak graphics memory |
| --- | --- | --- | --- |
| Lighthouse, 832 x 480 | 94 to 114 s | 72 s | 7.1 GB |
| Lighthouse, 1280 x 704 | 313 s | 264 s | 9.6 GB |
| Fox, 832 x 480 | 96 s | 73 s | 7.0 GB |

- Edge played all three without a dropped frame, and showed the moving preview.
- Judged from still frames: the lighthouse and its waves are good, better in
  Large, but the beam does not clearly turn. The fox is good until the last half
  second, when its tail and a front leg go wrong. No flicker and no seams.
- A video given a picture to begin with (`-i`) kept it for only a few frames:
  the marble owl grew feathers and the colors jumped. Another sampler did not
  help. So the app makes a new video from the picture's words instead.

Not yet proven: a video made inside the installed app from start to end, other
graphics cards, and a PC without one, which will need far longer.
