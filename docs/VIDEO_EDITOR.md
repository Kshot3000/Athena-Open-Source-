# Edit videos (MOVIE-1)

"Trim my video", "join two videos together", "add music to my video", **Edit
videos** in Create, or **Cut it, add music** on a video or 3D film in the Studio.
The owner chooses videos, sets where each begins and ends, puts them in order,
and adds a song, a piece Athena plays, or words she speaks. Each clip can be turned and
made slower or faster, and the file can be kept under a size. The result is saved
as an MP4, or only its sound as an MP3. The files chosen are never changed.
What is finished stands right under the clips, above everything else, until
something is changed.

Windows only. It needs one optional download, **Editing video and sound** under
Downloads, 169 MB, about 300 MB more once unpacked.

## How it works

1. `parseMovieRequest` in `ui/movie-source.mjs` recognises the request.
   "Make a video of ..." is not one of them: that is [the Studio's](VIDEOS.md).
2. The page (`ui/movie-view.mjs`, `ui/movie-logic.mjs`) sends numbers and ids.
   It never sees a path and never writes a command.
3. `src-tauri/src/movie.rs` checks every number, builds the FFmpeg command from
   fixed parts, and runs FFmpeg as a program of its own. One film at a time;
   **Stop** ends it.
4. Clips of other shapes stand on a soft copy of themselves. Every film has 30
   pictures a second. HDR video from a phone is brought to normal colors.
5. Music goes round until the film ends, steps back while Athena speaks, and
   ends softly.
6. On Windows the video is written as H.264 by Windows itself (`h264_mf`). Where
   Windows has none, it is VP9 in an MP4, which some older players cannot open.

## Going on by talking (MOVIE-TALK-1)

"Cut the first 10 seconds", "keep only the first 30 seconds", "start at 0:12", "mute
it", "add music", "make the music quieter", "say: welcome to our home", "make it
tall", "how long is it", "undo that", "save it". A GIF, subtitles, titles and
effects are not there. She says so and names Kdenlive, which has them.

## Turned, slower, faster, smaller (MOVIE-TURN-1)

"My video is sideways", "slow it down", "make it twice as fast", "put my video in
slow motion", "make a timelapse from my video", "this video is too big to email",
"make it under 10 MB", "cut out 0:10 to 0:20", "cut the first 5 seconds and turn it".

- What is asked before there is a video is kept, and happens when one is chosen.
  "My video" is the one on the page, when there is one.
- **Turn it** is a quarter to the right. The two pictures of the clip turn too. The
  first clip takes the shape of the video along, unless a shape was chosen.
- Speed goes from a tenth to twenty times. Voices keep their pitch. Slow motion
  uses every picture the phone took; nothing is invented between them, so a
  video filmed at 30 pictures a second moves in small steps.
- A size is a promise. `weight` in `movie.rs` works out what each second may
  weigh, and makes the picture smaller before it gets blocky. The finished file is
  then weighed. If it is too heavy it is made again, up to five times, and if it
  never fits, no file is given. What cannot fit is refused before the work begins,
  with the length that would fit. MB here is a million bytes.
- "Smaller" without a number means under 20 MB, which the large mail services
  take. Asked again, it goes to the next smaller size.

## As people really say it (MOVIE-REAL-1)

"My video is too quiet", "trim the end" and then "about 3 seconds", "mute the second
clip", "make them all louder", "swap them", "put the last one first", "play that
twice", "make it half as long", "fade in and out", "start talking at 5 seconds",
"undo", "undo", "redo", "is it done", "where did it go", "did you change my
original", "looks good".

- `ui/movie-real.mjs` reads a sentence and only says what it means.
  `ui/movie-does.mjs` asks back, remembers what it asked beside that answer, and
  answers questions from what stands on the page. `ui/movie-view.mjs` does it.
- What is missing is asked for, never guessed: how much, which end, which clip.
- Each clip has a sound of its own strength, by talking or with the choice beside
  its speed: from a tenth to eight times as loud. A limiter at the end keeps loud
  parts from crackling. Quiet noise gets louder with the voices.
- Undo goes back step by step, and redo forward, until the page is started over.
- What she cannot do is said at once, with what comes nearest: blur a face, take
  out only the wind, split into several files, make a film from photos.
- On a phone she says that editing works on the PC, and that the phone's own photo
  app can cut, turn and mute.

## Rules

- Nothing goes online except the one download.
- Files come only from the Windows file window, from Athena's own films, or from
  sound the page made itself. FFmpeg may open local files and nothing else.
- Place and time a phone wrote into a video are not carried over.
- The finished film stays in `made-movies` until the next one, **Start over**, or
  the next start of Athena. Saving copies it where the owner says.
- At most 30 clips and three hours.
- A child's profile does not have it.

## Which FFmpeg

FFmpeg 9.0 from the FFmpeg-Builds project, the build named `win64-lgpl`, without
the GPL parts. Address, size and SHA-256 are pinned in `src-tauri/packs.json`;
the hash was compared with the one in Microsoft's winget list on 2026-12-28.
Filters that exist only in GPL builds (`eq`, for one) cannot be used. That
project says it keeps the last build of a month for two years: **renew the pin
before October 2028.**

## Proof

- `cargo test movie` with `ATHENA_FFMPEG=<folder with ffmpeg and ffprobe>` cuts,
  joins and mixes real files, stops, and refuses a disguised playlist.
  `ATHENA_FFMPEG_PACK=<folder with the Windows zip>` checks the unpacking.
  The turned picture, the pitch and the weight of pure noise are checked there too.
- `node --test tests/movie.test.mjs`; `node tests/movie-browser.mjs` for the page
  (`ONLY=turn` and `ONLY=real` for the sentences above; `TALK=1` prints the talk).
- `node --test tests/movie-real.test.mjs` for what each sentence means. The real
  FFmpeg check measures the loudest moment at half, one, three and eight times.
- Not yet tried on a real Windows PC: `h264_mf`, the file and save windows, and a
  video straight from an iPhone. Rows 4.324 and 4.428 of [PC_TEST.md](PC_TEST.md).
