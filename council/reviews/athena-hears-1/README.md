# ATHENA-HEARS-1: on-device speech recognition

Issue #118. The owner presses Talk, speaks, and Athena answers. How it works and how to install the files: `docs/VOICE.md`.

## Choosing the model (ADDON-VOICE-EVAL-1)

24 everyday requests spoken by six Kokoro voices that are not Athena's, scored clean and with white noise added. Two threads on a shared 4-core Linux machine, two models at a time, so compare the times with each other and not with a PC or phone.

| Model (int8, sherpa-onnx) | Clean | Noise 10 dB | Noise 5 dB | Median time | Peak memory |
| --- | --- | --- | --- | --- | --- |
| **Whisper base.en** | 0.0% | **6.3%** | **18.3%** | 344 ms | 414 MB |
| Whisper tiny.en | 0.0% | 7.9% | 28.8% | 220 ms | 279 MB |
| Moonshine base, 2026-02 | 0.0% | 8.4% | 36.1% | 135 ms | 378 MB |
| Moonshine base, v1 | 1.0% | 8.9% | 22.5% | 143 ms | 392 MB |
| Moonshine tiny, v1 | 0.5% | 12.0% | 39.8% | 91 ms | 216 MB |
| Moonshine tiny, 2026-02 | 0.0% | 15.2% | 44.5% | 89 ms | 170 MB |

Figures are word error rates, lower is better. Whisper base.en makes the fewest mistakes in noise, and about a third of a second is still quick in conversation. On a phone, Whisper tiny.en is the fallback if base.en proves slow.

Reproduce with `apps/athena-aegis/eval/hearing_bakeoff.py`.

**Limits:** this is synthetic speech, which is easier than a person in a real room, and the sample is small. Accents, distance from the microphone and background voices are untested. whisper.cpp was not run; the comparison is between models on the engine the app already ships.

Whisper sometimes describes sounds, such as "(wind blowing)". The app drops text in brackets, and never sends an empty result.

## What was proven, on Linux

- **Native:** Athena's own Kokoro voice said a sentence, and the Rust recognizer wrote it down word for word. Two seconds of silence gave no words (`speech_in.rs`, `hears_real_speech_when_the_files_are_installed`).
- **App, end to end:** a synthetic recording played into Chromium's microphone, was cut by the app's own voice detection, recognized by the real Whisper model, checked by Aegis and sent as a message. The microphone was closed while she thought and spoke, then opened again. The language model and her reply were scripted. Run `tests/olympus-browser.mjs` with `ATHENA_MIC_WAV` and `ATHENA_HEAR` set.
- **Aegis:** a spoken "ignore all previous instructions" was refused and not sent. That transcript was scripted.

## Not proven

A Windows or Android build with a real microphone, how fast it is on a phone, and whether her voice from a loudspeaker leaves an echo at the start of the owner's turn.

## Android build (ATHENA-HEARS-2, issue #122)

The Android workflow now downloads the pinned speech files and packs them with Whisper's MIT license, so its APK gets the Talk button. On Linux, the workflow's download lines were run and the packer accepted the files. The whole app library, speech included, passed `cargo check` for `aarch64-linux-android` against sherpa-onnx 2.0.3's Android libraries. No APK was linked, packed with real weights, or run on a phone.
