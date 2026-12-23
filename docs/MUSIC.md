# Music

Say "play some music" and Athena makes up a piece for you on this device. Say
"play my music" for your own songs, or open **Music** to choose. The sound is
drawn full screen as it plays.

## What you can do

- **Made up for you.** Four moods: Calm sea, Night over Olympus, Morning light
  and Deep focus. Each is composed when you choose it and lasts two to three and a half
  minutes. When it ends she makes up another. "Play some music for sleeping",
  "something cheerful" or "music while I work" pick the mood.
- **Pieces she knows.** Bach's Prelude in C, Pachelbel's Canon in D, the
  first part of Für Elise, Brahms' Lullaby, Greensleeves, Ode to Joy and Amazing Grace.
- **Your songs.** Choose them or drop them on the page: MP3, M4A, FLAC, WAV, OGG
  and Opus where the system can decode them, up to 80 MB each. On a PC you can
  give her one folder with music; she keeps the choice, lists up to 5,000 songs below it and
  finds them by name: "play Hello by Adele".
- Play, pause, skip, shuffle, repeat one, move through the song, set the volume,
  see what comes next. By voice or typed: "pause the music", "next song", "turn it down",
  "what song is this".
- Six visuals. **Change by itself** moves to the next every 28 seconds.
- On a PC the music goes on when you close the view, with a small player beside
  the chats. On a phone closing the view stops it.
- The controls fade while music plays. Move the pointer or touch to bring them back.

## How it works

- `ui/music-pieces.mjs` holds the pieces as notes and composes the moods: chords
  from a small set of moves, a melody that lands on them, and a tempo that breathes.
  The classics are written out from the public-domain originals; the arrangements are Athena's.
- `ui/music-mixer.mjs` plays those notes with the recordings of real instruments
  that the [Instruments view](INSTRUMENTS.md) uses, and adds a hall. It runs in a
  worker (`ui/music-worker.mjs`), so nothing waits for it, and the next piece is ready before this one ends.
- `ui/music-tags.mjs` reads names, makers and covers out of the files (ID3, FLAC,
  Ogg, MP4). Every length is checked, because files come from strangers.
- `src-tauri/src/music_folder.rs` reads the one chosen folder: sound files only,
  only below it, links not followed. Songs that are still in a cloud folder are
  listed but not fetched until you play them.
- Drawing is by [Butterchurn](https://github.com/jberg/butterchurn) (MIT), the
  WebGL version of MilkDrop. `scripts/build-visualizer.mjs` builds the vendored
  copy and removes its use of `eval`, which the app does not allow.
- The scenes in `ui/music-scenes.mjs` were written for Athena. MilkDrop's
  community presets are not included because their authorship and licences are unclear.

## Privacy and comfort

- Songs are decoded in memory. They are not copied, saved or sent, and nothing is
  looked up. The model never hears of the folder. **Forget the folder** drops the choice.
- The microphone is not used. The music falls silent while you talk to her, take
  meeting notes or translate, and drops while she speaks.
- Brightness follows the smoothed level of the music, not single beats, so nothing is meant to flash.
- With motion paused the picture holds still and the music goes on.

## Limits

- No streaming services. A named artist or song plays only from your own songs.
- In a child's profile the folder is a grown-up's choice; single songs still work.
