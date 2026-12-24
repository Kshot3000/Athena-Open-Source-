# ATHENA-JARVIS-1 — Jarvis Mode, the Athena Way

Direction set 2026-12-21: Athena should look and function like a
voice-first Jarvis-style assistant — the reference is a voice
assistant that watches a full video/sales call and answers questions
about it with exact timestamps, coaches the speaker, condenses a
long call into a short pitch, learns a repetitive computer task by
being shown once and then does the next one itself, and switches its
brain out loud by voice — rebuilt here with Athena's own twist:
Greek-goddess presence, Aegis screening on everything, and approval
before action. Home stays the close-up portrait; the God's-Eye globe
view (ATHENA-WORLD-1) is the companion surface this mode builds on.
The World view itself is built on the open-source God's Eye View
project (https://github.com/bilawalsidhu/gods-eye-view, MIT,
CesiumJS) — see `docs/ATHENA_WORLD.md` and
`THIRD_PARTY_NOTICES.md`.

## Model lineup (owner decision, 2026-12-21)

- **Windows strong PC: Muse Glimmer 1.5 30B** — replaces
  Qwen4-35B-A3B in the strong-PC slot; the PC brain below.
- **Windows weak PC: Qwen3.5-4B.**
- **Android: Qwen3.5-2B** (PHONE-2B-1, Kyle, 2026-12-23: the 4B is
  "way to slow" on a phone) — a new phone starts with the 2B, on
  Hexagon or on the CPU runner where Hexagon does not start; the
  4B stays a selectable phone model and the 0.8B is Lite. This
  supersedes the 2026-12-21 "Android lineup is unchanged" line.

## Brain: Muse Glimmer 1.5 30B (PC edition)

- Athena's PC-edition brain target is **Muse Glimmer 1.5 30B**
  (INT4 Q4_K GGUF, dflash speculative-decoding draft, mmproj vision
  projector — the same model files already proven running a local
  agent seat on a 2× RTX 3090 desktop, Apache-2.0 family per the
  model registry).
- It enters through the **model registry as a selectable entry**
  (registry id `glimmer-30b` in `athena/models.json`, updated to the
  1.5 30B Q4_K build in this export; its scores are `null` —
  battery pending) and must pass Athena's own eval battery
  (train/holdout, proposer ≠ verifier) before any promotion to
  default — models are swappable registry config, never hard-coded
  (see `docs/MODEL_POLICY.md`).
- **Honest tier note:** 30B is PC/desktop-class. The phone edition
  starts with Qwen3.5-2B (Hexagon, or the CPU runner where Hexagon
  does not start); Glimmer does not run on the phone.
- Voice model switching: "Athena, use <model>" swaps the registry
  entry for the session and she confirms out loud which brain she is
  on — never a silent swap.

## Staying current: last-30-days research

Research is part of how a Jarvis-mode agent stays current. Athena
gets a Last30Days-style research capability (ATHENA-RESEARCH-1,
built on the open-source last30days-skill project —
https://github.com/mvanhorn/last30days-skill, MIT — see
`docs/ATHENA_WORLD.md` and `THIRD_PARTY_NOTICES.md`): asked what's
been happening on a topic, she researches the last 30 days across
public sources, synthesises it, and — in World view — flies the
globe to the stories as she briefs them in Kokoro, post-Aegis, with
sources and dates shown, engagement scores shown, and modeled or
unverified claims labelled honestly. Source keys are the owner's
own, environment-only, never committed; the keyless sources
(Reddit, Hacker News, Polymarket, GitHub) work out of the box.

## Watch & understand

Athena watches a video or call recording the owner gives her
(Glimmer mmproj vision + audio track) and can:

- answer questions about what was said and shown,
- find topics and moments **by exact timestamp**,
- give coaching-style feedback on the call,
- condense a long call into a short pitch or summary.

All spoken output is Kokoro-only, and only post-Aegis text may
render or speak.

## Teach-once, then do — with the Athena twist

1. The owner shows Athena a repetitive computer task once; she
   records it as a **versioned, reviewable playbook entry** — the
   same evidence-gated playbook Athena already versions today.
2. After that, she can run the task herself — **but** every
   computer-control run first passes Aegis screening and shows an
   **approval card with the full steps** before acting.
3. She **stops on any step that differs** from what was shown and
   asks. No silent takeovers, ever.

## Honest gaps (build targets, not claims)

- **Voice-in / local speech-to-text is not yet proven in Athena.**
  The Jarvis reference is voice-driven; Athena's mic path must be
  proven on real hardware before any voice-command claim.
- **Video-watch is partly built.** The transcript half exists
  (JARVIS-WATCH-1, `athena/watch.py`, `python -m athena watch`):
  WebVTT / SubRip (SRT) / JSON / plain timestamped transcripts are indexed with
  every segment Aegis-screened at the door, moments are findable by
  exact timestamp, and a deterministic extractive condense returns
  lines that were actually said. The app reads the same shapes
  (JARVIS-WATCH-APP-1, `ui/transcript-watch.mjs`): **Add text**
  recognises a timed transcript, and the owner asks a question or
  gives a time, reviews the screened lines with their timestamps,
  and adds them to the draft. In chat the owner just asks
  (JARVIS-WATCH-CHAT-1, `ui/recording-moments.mjs`): the
  `watch_recording` tool opens a transcript in a shared folder, only
  the screened lines that bear on the question reach the model, and
  the answer carries a timeline of the recording with those moments
  lit. Times she gives are checked against the lines she was given,
  and one she did not read is called out. That checks the time, not
  whether her sentence says the same thing as the line. Choosing lines is word matching, not a
  model; whether the local model cites the times well is not yet
  measured. Decoding a video/call recording
  into such a transcript (vision + audio transcription) does not
  exist yet, and no coaching claim is made on top of the index.
- **Teach-once works for Athena's own tools only** (TEACH-ONCE-APP-1,
  `ui/taught-tasks.mjs`). The owner asks, she does it, and "learn that
  as morning check" keeps the exact steps that finished as a numbered
  version on the device. "Run morning check", or its orb in the
  Constellation, shows every step on one approval card, gates each step
  again, and stops at the first one that is refused, fails or is
  withheld. The local model writes the answer from the results and is
  offered no further step. A task is up to four look-ups (folders,
  files, transcripts, web pages, weather); one that creates a file is
  refused, because the file would already be there next time. Shared
  folders last one session, so a task that reads files needs the folder
  shared again after a restart. **Still unbuilt:** learning by watching
  the screen, and clicking or typing in other programs.
- PC Kokoro first listen is still owed — spoken output is not
  claimed proven on PC until a human hears a long answer in the
  real app.

## Guardrails (unchanged)

Free and open source (Apache-2.0), no billing, no personal
information in this repo, design seat is Sol's, proposer ≠ verifier,
tests green on the exact tree before merge.
