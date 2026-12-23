# The PC app on the test rig (DEV-APP-1, collapsed by DEV-COLLAPSE-1)

Kyle's ruling (2026-12-07): there is **no separate Dev app** and
no dev model. There is the PC app and the mobile app. What Hermes
runs and tests on Kyle's PC is the PC app itself, with the
shipping model (Qwen3.5-4B) and the PC app's own defaults. This
document is how that PC app gets built from the rig's verified
tree and launched on the rig.

The self-improvement rig (`docs/DEV_EDITION.md`) is the engine: a
managed clone (`%USERPROFILE%\AthenaDev`) whose hourly idle cycle
improves the repo through the eval gates and activates only
revisions that pass the full test suite on the rig. The rig's
script, state, lock, and clone names keep their `dev` spellings
because the installed rig references those paths; renaming them
is a rig migration, not part of the app collapse.

## Pieces

- The PC app itself: `apps/athena-aegis`, built with its customer
  identity from `src-tauri/tauri.conf.json` — productName
  **Athena Aegis Systems**, identifier
  `com.kshot.athenaaegissystems`, binary `athena-aegis-app.exe`.
  There is no second config, no second binary name, and no
  separate install identity. The rig build is unbundled
  (`npm run desktop:build:app` =
  `tauri build --no-bundle --features neural-voice`), so it
  produces no installer and never touches a customer install. The
  Kokoro engine is in every build (KOKORO-BOTH-APPS-1, Kyle
  2026-12-12: never the bland standard PC voice); the first voice
  build downloads the sherpa-onnx native libraries.
- `scripts/run_pc_app.ps1` — the launcher. It is deliberately
  **not a second activator**: it never pulls, never checks out,
  never writes the rig state, and never installs anything. The
  rig cycle remains the one activator; the launcher only reads
  the state the cycle wrote.
- The local-server connection: the PC app reads the same checked-in
  product registry (`athena/models.json`) as `athena doctor`. When
  the launch environment says `ATHENA_LOCAL_SERVER=1` (the launcher
  sets it) and provides the registry's API key
  (`LLM_SERVER_API_KEY`), the app connects to the local Qwen server
  at the registry's loopback endpoint and confirms the served model
  before chatting. That is how the rig serves the PC model: the
  rig's server is already running the shipping Qwen3.5-4B. Without
  both, which is every customer install, the app uses its bundled
  runtime instead. The key alone is not enough, because other
  programs set a variable of that name too. The endpoint is loopback
  only, comes from the checked-in registry, and the served model
  must match the registry entry.

## What a launch does

```powershell
powershell -ExecutionPolicy Bypass -File $env:USERPROFILE\AthenaDev\scripts\run_pc_app.ps1
# or, to build without launching:
powershell -ExecutionPolicy Bypass -File $env:USERPROFILE\AthenaDev\scripts\run_pc_app.ps1 -BuildOnly
```

1. Takes the shared rig lock (`athena-dev.lock`, owner file and
   all) for the checks and the build, so a cycle cannot swap the
   tree mid-build; releases it **before** launching, so a running
   app never blocks the hourly cycle.
2. Proves the tree: the managed clone exists, is clean, and its
   HEAD is exactly the state file's `current` revision.
3. Proves the state: the state file parses and passes the same
   schema validation the rig cycle uses (`Test-StateValid` —
   types validated, journal consistent with its record), is
   **verified**, and carries no `unresolved` marker and no
   in-flight transition. An unverified or wedged rig launches
   nothing.
4. Proves the model: `python -m athena doctor` must be green in
   the managed clone — the registry endpoint as committed, the
   API-key environment variable, the served Qwen3.5-4B, and a chat
   round trip. If Doctor fails, the launcher exits with code 2.
   The app likewise verifies that the loopback server advertises
   the registry's Qwen model before using the connection, and
   reads the API-key environment variable in the native process.
5. Checks the Windows build prerequisites. Use Python 3.11 or
   newer, Node.js with npm, Rust with the MSVC toolchain, Visual
   Studio C++ Build Tools with a Windows SDK, and the WebView2
   runtime. The launcher checks `node`, `npm` and `cargo` on
   PATH before building.
6. Proves her voice: the five pinned Kokoro files must already be
   staged on the PC — `-VoicePath <folder>`, else
   `ATHENA_KOKORO_DIR`, else
   `%USERPROFILE%\Downloads\voice\kokoro-multi-lang-v1_0` (where
   Kyle's 2026-12-11 voice test extracted them). Size and SHA-256
   are checked against the repo pins. The launcher never downloads
   anything, so a missing or mismatched voice is exit 2 with the
   exact one-time staging step — never a launch without her voice.
7. Builds with `npm install --no-package-lock` and
   `npm run desktop:build:app` into `src-tauri/target/rig`, then
   copies the verified voice files to `voice/kokoro` beside the
   executable (`resource_dir/voice/kokoro` for an unbundled Windows
   build, the same shape the MSIX installs) and re-verifies the
   copies. The generated Cargo lockfile, npm dependencies, Cargo
   output and staged voice are ignored by Git, so the verified tree
   stays clean.
8. Launches `src-tauri/target/rig/release/athena-aegis-app.exe`
   unless `-BuildOnly` is set. Open the PC app through the
   launcher to build the latest verified revision. Close a
   running PC app window before rebuilding.

## Exit codes

Exit codes match the rig cycle's contract: **0** built (and
launched), **2** expected skip (lock held, doctor not green,
toolchain missing, the PC app is running, or the pinned Kokoro
voice files are not staged on this PC), **3** refusal or
failure (no clone, dirty tree, corrupt / unverified / unresolved
/ mismatched state, build failure, executable missing). Every
outcome is logged to `%USERPROFILE%\athena-pc-app.log`. Build
details go in `%USERPROFILE%\athena-pc-app.log.build.log`.

## Check the local model connection

Run `athena doctor` in the managed checkout from the PowerShell
session that launches the PC app. Read the first line marked
`FAIL` and resolve that check before relaunching.

```powershell
Push-Location (Join-Path $env:USERPROFILE 'AthenaDev')
try {
  python -m athena doctor
} finally {
  Pop-Location
}
```

The verified checkout's `athena/models.json` supplies the default
model, the loopback endpoint, the exact served model ID, and the
name of the API-key environment variable. The RTX 3090 rig serves
the PC model itself through Hermes's local runtime; use the
server and model named by that revision. If the key was set as a
Windows user environment variable, confirm the launch session can
see it and open a fresh session if needed. Doctor checks for its
presence without printing the value.

For the Windows proof in
[issue #43](https://github.com/Kshot3000/Athena/issues/43),
record the verified commit, the **Athena Aegis Systems** window
title and the `athena-aegis-app.exe` path, Doctor's result, and
the served model ID. Use a short synthetic chat to confirm a
reply from Qwen and capture both the Athena water and Aegis fire
scenes with the sidebar visible. Put the result and screenshots
in `council/reviews/dev_app_1_build/`.

## Rig updates

When the cycle verifies a new revision, it moves the managed
checkout and records the verified commit in `current`. The next
launcher run checks both and rebuilds the PC app from that
commit. Compilation uses the same checkout as the cycle. Use the
launcher again after closing the PC app to pick up a verified
update. Customer installer upgrades follow the signed release
process in AUTO-UPDATE-1B.

## Honest scope

- The launcher builds on Windows PowerShell 5.1 assumptions like
  the rest of the rig: the script is pure ASCII (pinned by
  contract test, the RIGFIX-1 lesson) and every native call goes
  through the guarded `Invoke-Native` wrapper.
- The first supervised run on Kyle's PC covers both personas
  answering through the real local Qwen and a rebuild from a new
  verified revision.
- Android is out of scope here: the phone app already has its own
  on-device pass (PHONE-2). This is the PC app only.
