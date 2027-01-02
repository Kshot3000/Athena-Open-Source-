# Instruments

Say "open the piano", "let's play a duet", "teach me Ode to Joy" or "play Happy
Birthday on the harp". It also opens from the menu and from its own orb. It works
offline and does not use the language model.

## Using it

- **Free play:** touch, the mouse, or the letter keys A to K, which lie like piano
  keys. Z and X move by an octave. Slide along the keys, or across the harp strings.
  The note or the chord that sounds is named above the keys, and **Hear it back**
  plays what you just played. After six quiet seconds it starts a new take.
- **Duet:** play a few notes and pause. Athena answers with notes of her own in the
  same key. Play again and she stops to listen.
- **Easy keys:** eight colored buttons, or the number keys 1 to 8. Any order sounds
  like a piano player, because a model picks the keys.
- **Teach me:** light comes down to the next key and waits until you press it.
- **Play for me:** she plays the tune with soft chords under it.
- "How do I play a C chord?", "what notes are in an A flat minor chord?": she names the notes, and the shape on a guitar for the everyday chords.
- There are six instruments and 15 tunes, all in the public domain. On the harp,
  tunes that need black keys are played on the piano instead.
- **MIDI keyboard** connects a real one on a PC, if Windows allows it.

## Said as people say it (PLAY-REAL-1)

In English, in the chat or by voice, for the instruments, [tuner](TUNER.md), [metronome](METRONOME.md), [beat maker](BEAT_MAKER.md), [practice page](PRACTICE_A_SONG.md), [voice recorder](VOICE_RECORDER.md) and [sheet music](SHEET_MUSIC.md). No model is asked.

- **While she plays:** "slower", "too fast", "back to normal speed", "another one", "on the guitar", "teach me that one", "start over", "stop".
- **About music itself:** the notes of a scale, the chords of a key, what 3/4 or allegro means, the strings and tunings, how high a note is in hertz. Everything is worked out from rules in `ui/music-facts.mjs`.
- **Chord shapes** for guitar and ukulele, written from the thickest string to the thinnest: "how do I play an F chord on guitar", then "is there an easier one", "and on the ukulele". A test works out the notes of every shape.
- **What she cannot play** (violin, trumpet, drums as an instrument) she says, with what comes closest.

`ui/play-real.mjs` reads a sentence, knowing which page is open and what the last answer was about. `ui/play-does.mjs` does it on the page. A word that could mean anything ("stop", "12", "more") counts only right after an answer from that page, not because the page stands open behind another talk. What is only mentioned ("for 10 minutes") is offered, never done unasked.

Proofs: `tests/play-real.test.mjs`, `tests/play-real-browser.mjs`.

## How it works

`ui/instrument-sound.mjs` plays recordings of real instruments; each note starts
from the nearest recording. `ui/instrument-minds.mjs` runs two small open models by
Google Magenta in plain JavaScript: a melody model for the duet and Piano Genie for
the easy keys. `ui/instrument-scene.mjs` draws: a lacquered piano whose board mirrors
its ivory keys, a harp in a gold frame, a xylophone of rosewood bars, and keys of
maple, silver and dark cherry for the guitar, the flute and the cello (`FINISH`). `ui/instrument-source.mjs` holds the
tunes, reads requests and names chords. What you play stays in memory only until you
leave the view or change what you do there, and is never sent.

`scripts/build-instruments.py` and `scripts/build-melody.py` rebuild the files.
Browser proof: `tests/instruments-browser.mjs`, which also measures that A4 leaves
the app at 440 Hz. Nobody has listened to it on a speaker, measured the delay on a
real phone, or connected a real MIDI keyboard yet.

Behind it lies a marble stage by the sea (STAGE-3D-1): `concert` in
`release/abilities/halls.py`, one picture for wide windows and one for phones
held upright. Its lamps burn a little brighter with every note. Each kind of
instrument has a case of its own color (`box` in `FINISH`).
