# HANDS-FREE-1: say "Athena", and talk over her

Issue #194. How it works: `docs/VOICE.md`.

## The wake word

sherpa-onnx's open keyword spotters, all int8, tried on 108 short clips ("Athena.", "Hey Athena.", "Athena, what is the weather in Chicago?", "Athena, stop.") spoken by 27 Kokoro voices that are not hers.

| Model | Clean, of 108 |
| --- | --- |
| **zipformer-zh-en-3M-2025-12-20, chunk 16** | **99** |
| zipformer-gigaspeech-3.3M-2024-01-01 | 84 at best |

- **Real people:** the four LibriSpeech training recordings that contain the word "Athena" were all caught by both models. The spotter may have been trained on similar audiobooks.
- **False alarms:** 1 in 3.4 hours of LibriSpeech, which is people talking without a pause. After a false alarm she shows that she is listening and sends nothing.
- **Noise:** weak. An early setting caught 51 of 108 with other people talking 10 dB below the speaker. So near misses are passed to Whisper, and count only if it finds her name. The browser also removes noise first, which these figures leave out.
- **Near misses crowd out the real name** in a single pass, so they run as a second pass. **Earlier talk makes it miss a name**, so each stretch of speech starts afresh: 28 or fewer of 36 before when the talk was close, 34 to 36 after.

The false alarm and noise figures were measured before those last two changes, with the same words and limits.

## Proven, on Linux

`tests/hands-free-browser.mjs` drives the real app page with the real wake word, Whisper and Kokoro models (`eval/speech_server.py`). The language model's replies and the microphone are scripted. It covers waking in one breath, other talk in the room, talking over her, stopping her while she thinks, refusing approval by voice, and switching it off.

- Her voice dropped about half a second after the owner began to speak over her, and stopped after 2.2 to 3.3 seconds, near the end of the sentence. She takes that long to be sure the words are not her own. The machine had four shared cores and no graphics card.
- With her own voice fed back into the microphone at a fifth of its level and no echo removal, 9 seconds of it did not stop her. Her name did, though in 2 of the last 5 runs it had to be said again. A real device removes most of that echo.

The Rust spotter heard her name in her own Kokoro voice and ignored another sentence (`wake_word.rs`).

## Not proven

A Windows PC or phone with a real microphone, a real room, accents, battery use, and whether Windows keeps the microphone going behind other windows.
