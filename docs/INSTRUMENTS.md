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
