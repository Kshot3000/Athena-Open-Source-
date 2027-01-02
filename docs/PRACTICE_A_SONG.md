# Practice a song (SLOW-SONG-1)

A song of your own, slower without changing its key, higher or lower without changing its speed, and the hard part round and round. On the PC and the phone, with no internet. Ask in the chat or by voice, or open **Practice a song** under **Play**.

- "Slow down a song so I can learn it", "play my song at half speed", "transpose a song down two steps", "make this song higher"
- While one of your songs or an old piece plays in Music: "slow this down". It opens here with it.
- While the page is open and she listens: "slower", "70 percent", "two half steps lower", "original key", "start here", "end here", "loop the last ten seconds", "whole song", "back five seconds", "save it", "stop"
- As people say it: "I want to play along with a song", "what key is it in now", "back to normal", "loop the chorus" (PLAY-REAL-1, [INSTRUMENTS.md](INSTRUMENTS.md#said-as-people-say-it-play-real-1))

## On the page

- **Open a song**: MP3, M4A, FLAC, WAV or OGG, up to 10 minutes and 120 MB. Or drop it on the page, or try Für Elise, which she plays herself.
- **Speed** from 25% to 150%. **Key** up to 12 half steps lower or higher. At 100% and the original key the recording is not touched at all.
- **Repeat a part**: press *Starts here* and *Ends here* while it plays, or pull over the song. The golden ends can be moved. *A little faster each round* adds 5% a round, up to the speed it was recorded at. *Look closer* shows only the stretch around the part.
- **Save as sound file** makes a WAV of the song, or of the part, as it sounds now. A very long one is saved in one channel.

## What is kept

For the last 30 songs that were changed: the name, the length, the speed, the key and the part (`athena.practice.v1`), named on the Privacy page. Never the sound, so the file has to be opened again. Nothing is sent. It is open in a child's profile.

## What it does not do

- It does not know which key a song is in, takes no voice or instrument out, and writes no chords.
- Very slow speeds and large steps can sound watery, most of all with drums. That is how any program of this kind sounds.
- Songs from streaming services cannot be opened, because they are not files on the device.
- On a phone it stops when the app is put away.

## How it works

The engine is [Signalsmith Stretch](https://github.com/Signalsmith-Audio/signalsmith-stretch) 1.3.2 (MIT), 64 KB of WebAssembly in `ui/vendor/stretch`, loaded with the first song. `scripts/vendor-stretch.mjs` fetches it again and checks it.

| File | What it does |
| --- | --- |
| `ui/stretch.mjs` | The engine in plain calls: the next piece of sound from a place, at a speed, in a key, round a part |
| `ui/stretch-worker.mjs` | Runs it beside the page. The app's rules let WebAssembly run in a worker only |
| `ui/practice-sound.mjs` | Opens a file, and lays the pieces end to end on the sound card's clock |
| `ui/practice-logic.mjs` | Numbers, the sound file, what is remembered |
| `ui/practice-source.mjs` | The sentences |
| `ui/practice-view.mjs`, `ui/practice.css` | The page |

Measured in the container, one worker on a four-core machine: about 45 seconds of stereo sound in one second.

## Proofs

- `tests/practice.test.mjs`: pitch, length and place at six settings, sample for sample at 100%, the words in six languages, the store
- `NODE_PATH=$(npm root -g) node tests/practice-browser.mjs`: Chromium at five sizes and in German. The pitch of what goes to the loudspeaker is measured, and that of the saved file

Not proven: how it sounds to an ear, a real PC, a real phone, a real voice. Row 4.299 in [PC_TEST.md](PC_TEST.md).
