# OLYMPUS-STATE-1: the core shows what Athena is really doing

Issue #110, slices 3 (core states) and 4 (graphics), with the captures for slice 5.

`ui/olympus-state.mjs` is the versioned contract (`OLYMPUS_STATE_CONTRACT = 1`). It is pure: the app passes in what is happening and it returns one state, its words and its buttons. Highest first:

| State | The real event behind it | What the core does |
| --- | --- | --- |
| Aegis | A refusal with its reason, or a tool waiting for approval | Gold honeycomb ward, his shield in front |
| Speaking | Her audio is playing | Ripples outward, sized by the measured loudness |
| Listening | The microphone is open and hears sound | Marble core, ripples inward, sized by loudness |
| Thinking | A model request is running | Circling light; a pulse for each piece of the answer; a beam to the tool in use |
| Error | The model, the last request or her voice failed | Dark, fractured core, with the reason and a next step |
| Standby | None of the above | Slow cyan core |

Silence draws no ripples. With reduced motion the core changes state at once and nothing moves.

The bar at the bottom is the chat composer seen from this view: the same draft, Ask, Stop and Aegis checks. An approval shows the whole request before Allow once.

## Captures

Made by `node tests/olympus-browser.mjs <folder>` in Chromium at 1440 x 810 and 390 x 844. The app's own code decided every state shown. **The native layer was a scripted stand-in:** the answers and the weather are test text, the audio is the app's own `athena-ready.mp3` clip in place of a Kokoro answer, and the microphone is Chromium's test tone.

`standby`, `thinking`, `approval`, `tool-running`, `answer`, `speaking`, `listening`, `aegis-block`, `error`, each for `desktop` and `phone`. Empty and file states are in `../olympus-app-1/`.

## Not proven here

- Windows and Android: real model, real Kokoro audio, real microphone, frame rate on a phone.
- Listening reacts to loudness only. The app has no speech recognition engine, and the screen says so.
