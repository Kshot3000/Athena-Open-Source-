# Issue #66 — WINDOWS-TEST-IMPROVE-1 re-proof on main 9b50855

Date: 2026-12-21 (CST) · Seat: local (Hermes, 3090) · Repo: Kshot3000/Athena-Open-Source-
Built / tested exact SHA: `9b508554e2dc1e1158f3e720c8537231248f2f45`
("Merge pull request #71 from Kshot3000/research-collect-npm-1").
Servers at start and end: 18434 `/health` 200 (Hermes brain, untouched),
18436 `/health` 200 (Athena product model, Qwen3.5-4B only).

## (a) Native Windows build — DONE

- Command: `cd apps/athena-aegis && npm install --no-package-lock`
  then `CARGO_TARGET_DIR=C:\Users\kyleb_ypppor6\AthenaDev\apps\athena-aegis\src-tauri\target npm run desktop:build:app`
  (`tauri build --no-bundle --features neural-voice`).
- Observed: `Finished release profile in 1m 59s`, `BUILD_RC=0`,
  exe `C:\Users\kyleb_ypppor6\AthenaDev\apps\athena-aegis\src-tauri\target\release\athena-aegis-app.exe`
  40,625,152 B. Launched with `LLM_SERVER_API_KEY` injected from the
  user registry (value never printed/logged; scratch value file deleted
  after launch); PID 20424 alive, window "Athena Aegis Systems",
  header `Qwen3.5-4B · Default · Ready`. App stopped after the run
  (`APP_STOPPED`).

## (b) Full Windows test baseline — DONE (10 pre-existing, 0 new)

Python (exact tree, `env -u PYTHONPATH python -m unittest discover -s tests`,
105.718s):

```
Ran 1798 tests in 105.718s
FAILED (failures=9, errors=1, skipped=8)
PY_RC=1
```

Failing set (identical families to the PR #6 / PR #57 baseline; count
unchanged at 10):

- ERROR `test_slow_headers_hit_the_read_deadline`
  (test_local_server.LocalApiTests) — slow-headers deadline.
- FAIL `test_unwritable_credential_target_is_withheld`
  (test_cli_known_slot_secret) — unwritable-target family.
- FAIL `test_esc_path_writes_and_prints_escaped` x2 and
  `test_newline_in_path_cannot_forge_a_line`
  (test_cli_license_proof_terminal) — license proof-terminal.
- FAIL `test_missing_clean_cases_path_still_names_itself` x2,
  `test_missing_clean_registry_path_still_names_itself`,
  `test_missing_clean_holdout_path_still_names_itself`,
  `test_missing_clean_paths_still_name_themselves` — missing-clean-path
  echo family.

npm (`npm run check` in `apps/athena-aegis`): `pass 1799 · fail 0`, `NPM_RC=0`.

Eval gate: `snapshot` RC0 (10 splits scored) on the unmodified tree;
after the run `check --baseline` → `eval gate: no regression vs baseline`,
RC0. Working tree clean at end.

## (c) Kokoro first listen — BLOCKED (human listen only)

Engine-side prerequisites are now proven; the human listen is not mine to claim.

- The five pinned Kokoro-82M files were already staged on this PC
  (`%USERPROFILE%\Downloads\voice\kokoro-multi-lang-v1_0`, Dec 12);
  verified against the repo pins with `prepare_windows.check_voice_dir`:
  `VOICE_PINS_OK 5` (model.onnx 325,560,556 B, voices.bin 28,200,960 B,
  tokens.txt 687 B, lexicon-gb-en.txt 6,366,635 B, lexicon-us-en.txt
  5,956,885 B). Copied beside the exe to
  `target\release\voice\kokoro` and re-verified: `STAGED_PINS_OK 5`.
- The build above carries `--features neural-voice` (static sherpa-onnx
  link; no DLLs produced/copied).
- In the real app, Voice was On, sidebar showed "Athena speaks only in
  her Kokoro-82M voice (bf_isabella), generated on this device." A
  long-answer chat turn (303 tokens) entered the speaking state:
  "Stop speaking" / "Stop reading this answer" controls appeared and
  playback completed with no fallback/system-voice notice in the UI tree.
- **BLOCKED:** DONE requires an actual human listen (Listen/Stop/
  Voice-On with a long answer). I am not a human ear. Kyle: launch the
  built exe with the staged `voice\kokoro` beside it, Voice On, send a
  long question, and confirm the voice. Missing piece: none on the
  install side — the listen itself.

## (d) Local-model run, Qwen3.5-4B (18436 only) — DONE

Real chat turn in the app (composer → Ask), Voice On:

- Prompt first line: `ATHENA_18436_VOICE_PROOF: ...` requesting ≥6
  sentences, first line exactly `ATHENA_18436_OK`.
- Reply first line: `ATHENA_18436_OK`, then an 8-sentence answer about
  on-device privacy (verbatim text in the chat capture tree).
- Observed numbers: `66.9 tok/s · 303 tokens · context 1,342 / 4,096
  (33%)`; inspector: `prompt 1039 tokens (475 cached) · prompt 2428
  tok/s · decode 67 tok/s · first token 0.3s`. Header stayed
  `Qwen3.5-4B · Default · Ready` — 4B-slot evidence only.

## (e) Real-app screenshots — DONE

In `issue66/` (this folder), captured from the live Windows app on 9b50855:

- `01_home.png` — home/stage (THE DIGITAL ACROPOLIS, sidebar with
  Voice On, Kokoro note, tool permissions, MODELS panel).
- `02_chat_voice_on.png` — chat with the 18436 answer + 66.9 tok/s
  readout, Voice On.
- `03_model_info.png` — model/privacy dialog: ACTIVE MODEL
  `Qwen3.5-4B · WINDOWS`, inference "On-device only", chat storage
  "Memory only · cleared on exit", "Development preview".

Visual findings (Sol's seat, reported only): sidebar is one long
scrolling column (workspace + preferences + tool permissions + all
model entries); the MODELS entries for non-installed models each show
disabled Use/Unload/Download/Make-default with explanatory labels —
honest, but heavy. No redesign attempted.

## Defects found

None that warrant a fix PR this cycle: the 10 Python failures are the
known pre-existing Windows set (unchanged, not regressions); the build,
chat, and voice-engine paths all behaved as documented. (c) needs a
human listen, not a code change.

Commit identity for this record: pinned noreply
`318831680+Kshot3000@users.noreply.github.com` (set before committing).
