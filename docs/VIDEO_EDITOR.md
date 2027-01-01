# Edit videos (MOVIE-1)

"Trim my video", "join two videos together", "add music to my video", **Edit
videos** in Create, or **Cut it, add music** on a video or 3D film in the Studio.
The owner chooses videos, sets where each begins and ends, puts them in order,
and adds a song, a piece Athena plays, or words she speaks. The result is saved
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
tall", "how long is it", "undo that", "save it". Slower, faster, a GIF, subtitles and
effects are not there, and she says so.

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
- `node --test tests/movie.test.mjs`; `node tests/movie-browser.mjs` for the page.
- Not yet tried on a real Windows PC: `h264_mf`, the file and save windows, and a
  video straight from an iPhone. Row 4.324 of [PC_TEST.md](PC_TEST.md).
