# Voice recorder (VOICE-NOTES-1)

"Record a voice note", "record a voice memo called Shopping", "play my last recording", "transcribe this voice message", "take the noise out of my last recording", or Explore, My day, **Voice recorder**. On the PC and the phone.

Then in the chat, right after it: "stop", "play it back", "save it" (PRESS-NEXT-1, `ui/press-next.mjs`).

And as people say it: "record my son singing", "faster", "one more time", "what have I recorded". A take too short to keep is said to be too short, not kept (PLAY-REAL-1, [INSTRUMENTS.md](INSTRUMENTS.md#said-as-people-say-it-play-real-1)).

## What it does

- **Record**: the microphone opens, the sound is drawn as it comes in, and what was said is written down during the pauses. Pause and go on as often as you like. One recording can be an hour long.
- **Afterwards**: the waveform, play, ten seconds back or on, five speeds, and the words. Pressing a line plays from there, and the line being heard is lit.
- **Cut a part**: drag the ends of the golden part, or press *Starts here* and *Ends here* while it plays, then *Cut it out* or *Keep only this*. Nothing is lost: *Bring it all back* undoes every cut. The words of a cut part go at once, and a line that lost only some of its sound is heard again.
- **Take the noise out** (CLEAN-SOUND-1): fans, traffic, hum and hiss go, and a quiet voice comes up. Afterwards *Hear the original* and *Hear it clean* switch between the two at the same moment. **Save the sound** saves the one being heard. The original is never changed. "Remove the background noise from this voice message" asks for the file and then does it.
- **Open a sound file**: a voice message or any sound file the window can play, up to 40 MB and one hour. It is kept as it came, and its words are written down.
- **Save the sound** makes a WAV file, which plays everywhere, holding only what was not cut. **Save the words** makes a text file.

## Asking for them (RECORDING-TALK-1)

Said or typed in the chat, in English. A recording is meant by when ("my last recording", "yesterday's recording", "the one before that"), by its name, or by what is said in it.

- **Hear and read**: "What did I say in my last recording" puts the words into the chat. "Play the recording from Monday" opens it.
- **Find**: "Which recording mentions the garage code" quotes the line with its time, and "play it" starts there. "How many recordings do I have", "what did I record yesterday".
- **Ask**: "Summarize my last recording", "make a to-do list from it". This is the only part that needs her model. The words are put beside the chat like a document, and the × takes them away.
- **Look after them**: "Call it Piano lesson" ("undo that" takes it back), "save it", "save the words of it", "trim my last recording". "Delete it" always waits for a yes.
- **A set length**: "Record for 5 minutes" ends by itself.

`ui/recorder-talk.mjs` reads these with fixed rules and answers from what is stored. What was not written down yet is said, not guessed: she opens the recording, where it is written down. She cannot make an MP3 or send a sound herself. She saves a WAV file and says so.

## How it works

- `ui/recorder-source.mjs`: cuts, names, and the sentences that ask for it. Pure.
- `ui/recorder-sound.mjs`: one opening of the microphone gives the recording (Opus, about 0.5 MB a minute), 20 heights a second, and the stretches for her hearing (`phraseCollector` in `voice-capture.mjs`, as in dictation).
- `ui/recorder-store.mjs`: the short list is `athena.recordings.v1` in the person's own storage. The sound, heights and words are in the window's database `athena-recordings`, each under its person. The sound is stored in pieces every five seconds, so a recording that is broken off is still there, and its missing words are written when it is opened.
- `ui/recorder-view.mjs`: the page. [wavesurfer.js](https://github.com/katspaugh/wavesurfer.js) 8.1.6 (BSD-3-Clause) draws a recording.
- `ui/recorder-clean.mjs`: cuts a recording into pieces of 15 seconds, has up to four workers (`ui/noise-worker.mjs`) clean them at once, and joins them. `ui/noise.mjs` runs [RNNoise](https://github.com/xiph/rnnoise) (BSD-3-Clause), 3.6 MB in the app, loaded at the first use. The clean sound lies beside the original in `athena-recordings`, about 2.9 MB a minute, and goes with it.

## Privacy

The microphone is open only on this page, from Record to Done. Closing the page closes it and keeps the recording. Nothing is sent anywhere. "Forget" on the Privacy page and "delete everything" remove the sounds too. They are not in a backup, which says so. A child's profile does not have the page.

## Limits

- Taking the noise out keeps voices only, so music in a recording goes too, and other people talking nearby stay. In very loud noise the voice can sound thin. A recording without a voice is left as it was. Her own recordings already pass the device's noise filter, so files from elsewhere gain the most. The written words are not heard again.
- Measured in the container, one worker on a four-core processor: about eight times faster than the recording is long. With white noise as loud as the voice, the result was 12 dB nearer to the clean voice; with a deep rumble 6 dB, with mains hum 8 dB.
- Words come from her hearing (Whisper base.en in English, Whisper small in other languages), so names can be wrong. Speakers are not told apart. Without her hearing installed, recording works and the words stay empty.
- A saved file over about 27 minutes gets a lower sound quality, so it stays under the 80 MB she may save.
- On Android it pauses when the app is put away, because Android then gives it silence.
- Never tried with a real microphone, on a real PC or phone: row 4.271 in [PC_TEST.md](PC_TEST.md).

Tests: `tests/recorder.test.mjs`, `tests/recorder-talk.test.mjs`; in a real browser `tests/recorder-browser.mjs`, `tests/recorder-talk-browser.mjs`.

When the microphone is refused or not there, the chat says so in place of "I'm recording".
