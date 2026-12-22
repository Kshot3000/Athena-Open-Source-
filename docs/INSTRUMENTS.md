# Instruments

Say "open the piano", "let's play a duet", "teach me Ode to Joy" or "play Happy
Birthday on the harp". It also opens from the menu and from its own orb. It works
offline and does not use the language model.

## Using it

- **Free play:** touch, the mouse, or the letter keys A to K, which lie like piano
  keys. Z and X move by an octave. Slide along the keys, or across the harp strings.
- **Duet:** play a few notes and pause. Athena answers with notes of her own in the
  same key. Play again and she stops to listen.
- **Easy keys:** eight colored buttons, or the number keys 1 to 8. Any order sounds
  like a piano player, because a model picks the keys.
- **Teach me:** light comes down to the next key and waits until you press it.
- **Play for me:** she plays the tune with soft chords under it.
- There are six instruments and 15 tunes, all in the public domain. On the harp,
  tunes that need black keys are played on the piano instead.
- **MIDI keyboard** connects a real one on a PC, if Windows allows it.

## How it works

`ui/instrument-sound.mjs` plays recordings of real instruments; each note starts
from the nearest recording. `ui/instrument-minds.mjs` runs two small open models by
Google Magenta in plain JavaScript: a melody model for the duet and Piano Genie for
the easy keys. `ui/instrument-scene.mjs` draws. `ui/instrument-source.mjs` holds the
tunes and reads requests. Nothing you play is kept or sent.

`scripts/build-instruments.py` and `scripts/build-melody.py` rebuild the files.
Browser proof: `tests/instruments-browser.mjs`, which also measures that A4 leaves
the app at 440 Hz. Nobody has listened to it on a speaker, measured the delay on a
real phone, or connected a real MIDI keyboard yet.
