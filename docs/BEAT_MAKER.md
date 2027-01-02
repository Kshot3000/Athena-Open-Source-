# Beat maker

A beat of drums, bass, chords and a tune, made of squares. On the PC and on the phone, with no internet. Ask in the chat, by voice or by typing, or open **Beat maker** under **Create**.

- "Make me a beat", "Make a lo-fi beat", "Make me a trap beat at 140 bpm", "Make a sad hip-hop beat", "Make some house music"
- In the app's other languages too: "Mach mir einen Lo-Fi-Beat", "Hazme un beat de trap"
- While the page is open and she listens: "faster", "100 bpm", "more swing", "no hi-hats", "bring the bass back", "add a clap", "make it house", "make it darker", "surprise me", "undo", "save it", "stop"

"Give me a beat at 90 bpm" is still the [metronome](METRONOME.md), and "how do I make a beat" is still an ordinary question for her.

Then in the chat, right after it: "faster", "add a clap", "no bass", "undo", "stop" (VIEW-NEXT-1, `ui/view-next.mjs`).

And as people say it: "more bass", "it's too busy", "I don't like it", "what style is this", "give me something to rap over" (PLAY-REAL-1, [INSTRUMENTS.md](INSTRUMENTS.md#said-as-people-say-it-play-real-1)).

## On the page

- Nine styles to begin with: lo-fi, hip-hop, trap, house, disco, rock, reggaeton, funk, drum and bass. Or an empty beat. She has no others and says so when asked for one, such as jazz.
- Sixteen squares to a bar. Press one, or drag along several. The arrow keys and Enter work too. A sound's name turns it on and off. A phone shows half a bar at a time, so each square is large enough for a finger.
- **Tune** has eight notes. They are the five notes that fit every chord here, so nothing sounds wrong.
- Four bars go around. **Chords** says which chord each bar has; the bass and the chords follow it.
- Four drum kits, the speed (50 to 200), swing, and higher or lower.
- **Surprise me** writes another tune and other chords and moves a few hits, in the same style. **Undo** goes back, step by step.
- **Save as sound file** makes a WAV file of 4 bars, about 30 seconds, 1 minute or 2 minutes. It ends after whole rounds, with the last sound ringing out.

The styles are written by hand and a surprise is chance within rules, not her model. There is no singing, no recording of your own and no longer song with different parts.

## What is kept

Up to 24 beats, on this device only (`athena.beats.v1`), named on the Privacy page. Nothing is sent. It is open in a child's profile.

## How it works

`ui/beats-source.mjs` reads the sentences, `ui/beats-logic.mjs` holds the styles, chords and steps, `ui/beats-sound.mjs` is the band and the file, `ui/beats-view.mjs` and `ui/beats.css` are the page. The sounds come from [Tone.js](https://github.com/Tonejs/Tone.js) 15.1.22 (MIT), in `ui/vendor/tone`, which loads when something is first played. The drums are worked out once for each kit and then played back, to go easy on a phone. For a file, four bars are worked out faster than they would play and laid one after the other.

On the PC the beat goes on while the window is behind another. On a phone it ends when the app is put away.

## Proofs

- `tests/beats.test.mjs`: the words in six languages, every style and 531 surprises in tune, the timing, what is kept, the file
- `NODE_PATH=$(npm root -g) node tests/beats-browser.mjs`: the page in Chromium at five sizes and in German, with the sound measured: something is heard, on the beat, and the saved file is as long and as loud as it should be

Not proven: how it sounds to an ear, a real PC, a real phone, a real voice. Row 4.287 in [PC_TEST.md](PC_TEST.md).
