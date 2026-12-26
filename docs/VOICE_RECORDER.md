# Voice recorder (VOICE-NOTES-1)

"Record a voice note", "record a voice memo called Shopping", "play my last recording", "transcribe this voice message", or Explore, My day, **Voice recorder**. On the PC and the phone.

## What it does

- **Record**: the microphone opens, the sound is drawn as it comes in, and what was said is written down during the pauses. Pause and go on as often as you like. One recording can be an hour long.
- **Afterwards**: the waveform, play, ten seconds back or on, five speeds, and the words. Pressing a line plays from there, and the line being heard is lit.
- **Cut a part**: drag the ends of the golden part, or press *Starts here* and *Ends here* while it plays, then *Cut it out* or *Keep only this*. Nothing is lost: *Bring it all back* undoes every cut. The words of a cut part go at once, and a line that lost only some of its sound is heard again.
- **Open a sound file**: a voice message or any sound file the window can play, up to 40 MB and one hour. It is kept as it came, and its words are written down.
- **Save the sound** makes a WAV file, which plays everywhere, holding only what was not cut. **Save the words** makes a text file.

## How it works

- `ui/recorder-source.mjs`: cuts, names, and the sentences that ask for it. Pure.
- `ui/recorder-sound.mjs`: one opening of the microphone gives the recording (Opus, about 0.5 MB a minute), 20 heights a second, and the stretches for her hearing (`phraseCollector` in `voice-capture.mjs`, as in dictation).
- `ui/recorder-store.mjs`: the short list is `athena.recordings.v1` in the person's own storage. The sound, heights and words are in the window's database `athena-recordings`, each under its person. The sound is stored in pieces every five seconds, so a recording that is broken off is still there, and its missing words are written when it is opened.
- `ui/recorder-view.mjs`: the page. [wavesurfer.js](https://github.com/katspaugh/wavesurfer.js) 8.1.6 (BSD-3-Clause) draws a recording.

## Privacy

The microphone is open only on this page, from Record to Done. Closing the page closes it and keeps the recording. Nothing is sent anywhere. "Forget" on the Privacy page and "delete everything" remove the sounds too. They are not in a backup, which says so. A child's profile does not have the page.

## Limits

- Words come from her hearing (Whisper base.en in English, Whisper small in other languages), so names can be wrong. Speakers are not told apart. Without her hearing installed, recording works and the words stay empty.
- A saved file over about 27 minutes gets a lower sound quality, so it stays under the 80 MB she may save.
- On Android it pauses when the app is put away, because Android then gives it silence.
- Never tried with a real microphone, on a real PC or phone: row 4.271 in [PC_TEST.md](PC_TEST.md).

Tests: `tests/recorder.test.mjs`; in a real browser `tests/recorder-browser.mjs`.
