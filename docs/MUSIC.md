# Music

Say "play some music" and Athena plays a short lyre piece she makes on the
device. Say "open the visualizer", or use the menu or the orb, to choose your
own songs. Either way the sound is drawn full screen as it plays.

## What you can do

- Choose one or more songs, or drop them on the view. MP3, M4A, FLAC, WAV and
  OGG work where the system can decode them. Up to 80 MB each.
- Play, pause, move through the song, change the volume.
- Pick a scene: Halo, Aegean, Constellation, Laurel, Nebula or Shield. **Change
  by itself** moves to the next every 28 seconds.
- The controls fade while music plays. Move the pointer or touch to bring them back.

## How it works

- Drawing is by [Butterchurn](https://github.com/jberg/butterchurn) (MIT), the
  WebGL version of MilkDrop. `scripts/build-visualizer.mjs` builds the vendored
  copy and removes its use of `eval`, which the app does not allow.
- The scenes in `ui/music-scenes.mjs` were written for Athena. MilkDrop's
  community presets are not included because their authorship and licences are unclear.
- `ui/music-source.mjs` works out the lyre piece note by note with the
  Karplus-Strong plucked string method.

## Privacy and comfort

- Songs are decoded in memory. They are not copied, saved or sent. The microphone is not used.
- Brightness follows the smoothed level of the music, not single beats, so nothing is meant to flash.
- With motion paused the picture holds still and the music goes on.
- The music drops while Athena speaks. Closing the view stops it.

## Limits

- No streaming services, and no searching for songs by name.
