# PC app on the test rig - operator runbook

One-page operator guide for the PC app's self-improvement rig on
the RTX 3090 PC (DEV-COLLAPSE-1: there is no separate Dev app -
the rig builds and runs the PC app itself). The specs stay `docs/DEV_EDITION.md` (the engine) and
`docs/DEV_APP.md` (the GUI). This page does not replace them.

This is the test rig, not a separate edition or channel. Its trust anchor is the test suite
and the eval scoreboard on the real hardware, not the signed
customer update path (AUTO-UPDATE-1B). Improvements are adopted
only against that scoreboard. There is exactly **one activator**:
`scripts/pc_dev_cycle.ps1`. The launcher never pulls, never
checks out, never writes rig state, and never installs anything.

Steps marked **KYLE-ONLY** need the 3090 PC, Kyle's Windows logon,
his accounts, or his judgement. Do not work around them from
another machine. Everything else is reading this page or the
specs.

## 1. Install

**KYLE-ONLY.** From any clone of this repo on the PC:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install_dev_edition.ps1
```

Success looks like all three of these:

- a managed clone at `%USERPROFILE%\AthenaDev`
- a state file `%USERPROFILE%\athena-dev-state.json` with
  `verified` set to false (an unverified baseline — it has not
  passed the rig's gates yet)
- Task Scheduler job **Athena Dev Cycle**, registered
  **Disabled** in the task definition itself

The installer uses one lock (`%USERPROFILE%\athena-dev.lock`) that
it shares with every cycle and with the launcher. Re-running it
over a **verified** rig never moves the checkout and never
rewrites state; it only refreshes the task registration, and only
if HEAD still matches the verified record. A wedged rig
(`unresolved`, or a transition still in flight) is refused.

## 2. First supervised cycle

**KYLE-ONLY.** Do this before enabling the schedule.

```powershell
powershell -ExecutionPolicy Bypass -File $env:USERPROFILE\AthenaDev\scripts\pc_dev_cycle.ps1 -SkipIdleCheck
```

`-SkipIdleCheck` is for this watched first run only. The hourly
schedule still requires 10+ minutes idle.

This first cycle verifies the baseline: the full test suite runs
on the rig, and `verified` becomes true only if it passes. Watch
it, then read `%USERPROFILE%\athena-dev-cycle.log` and the state
file.

- If `verified` is true, there is no `unresolved` key, and
  checkout HEAD equals `current`, go on to enable.
- If it failed, leave the task Disabled. Do not enable it. The
  log is the record.

Only then, still **KYLE-ONLY**:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install_dev_edition.ps1 -EnableOnly
```

`-EnableOnly` is gated: under the cycle lock it checks the task's
identity and will not enable an unverified, unresolved, or
HEAD-mismatched rig. It says why if it refuses.

## 3. Launch the PC app

**KYLE-ONLY.** The GUI is built from the managed clone, and only
from a verified, resolved tree whose HEAD is `current`.

First, in the same PowerShell session that will launch the app,
make sure the local model server is running on the endpoint in
that clone's `athena/models.json`, serving that registry's model
id, with `LLM_SERVER_API_KEY` set in the session. The key value
is never committed. Then:

```powershell
Push-Location (Join-Path $env:USERPROFILE 'AthenaDev')
try { python -m athena doctor } finally { Pop-Location }
```

Doctor must be green (endpoint, key var present, served model,
chat round-trip). Read the first line marked `FAIL` and fix that
before launching. A doctor run on any other machine, or against a
mock endpoint, is not this step.

Then:

```powershell
powershell -ExecutionPolicy Bypass -File $env:USERPROFILE\AthenaDev\scripts\run_pc_app.ps1
```

Kokoro is required (KOKORO-BOTH-APPS-1): the five pinned voice files
must already be on the PC (`-VoicePath`, `ATHENA_KOKORO_DIR`, or
`%USERPROFILE%\Downloads\voice\kokoro-multi-lang-v1_0`); the launcher
verifies their pins before building and exits 2 with the one-time
staging step if they are absent - it never downloads anything and
never launches her in the standard Windows voice. See
`council/handoffs/kokoro_windows_gate_2026-12-12.md` for the first
Windows voice gate.

The launcher holds the shared lock for its checks and the build,
then releases it before `Start-Process`, so a running window
never blocks the hourly cycle. Close a running PC app window
before rebuilding. Confirm the window title is **Athena Aegis
Systems** and the binary is `athena-aegis-app.exe`.

Toolchain: Python >= 3.11, Node.js with npm, Rust with the MSVC
toolchain, Visual Studio C++ Build Tools with a Windows SDK, and
WebView2. Missing tools are an expected skip (exit 2), not a
launch.

Build without launching: add `-BuildOnly`. Outcomes go to
`%USERPROFILE%\athena-pc-app.log` (build details in
`athena-pc-app.log.build.log`). Exit codes: 0 built (and
launched), 2 expected skip, 3 refusal or failure.

A short synthetic chat in Athena and in Aegis through that local
server is also **KYLE-ONLY**, if you want the issue #43 proof
under `council/reviews/dev_app_1_build/`.

## 4. Watching the cycle

Once enabled, the task runs hourly under the interactive logon,
but only after 10+ minutes idle. After each run, read:

- `%USERPROFILE%\athena-dev-cycle.log` — the activator
- `%USERPROFILE%\athena-self-improve.log` — the publish-only
  improvement child
- `%USERPROFILE%\athena-dev-state.json` — the outcome

In the state file: `current` is the active sha, `verified` says
whether that sha passed the rig's gates here, `last_failed` is
the most recent refused or rolled-back candidate (if any), and
`previous` is informational only. A `transition` key means a swap
is in flight (or was interrupted). An `unresolved` key means a
rollback could not be proven and the next cycle will refuse until
a human reconciles.

The improvement child may skip quietly if the model server is
down; the update half still runs, because its gates are tests and
scores, not a live model. A swap that changes `apps/athena-aegis/**`
updates source and logs that an app rebuild is due; v1 does not
rebuild the Tauri bundle unattended. To pick up a newly verified
revision in the GUI, close the PC app and run the launcher again.

## 5. Rolling back to the last verified revision

There is no separate rollback command, and `previous` is not a
rollback target. The cycle is the rollback mechanism.

- If a candidate fails its gates **before** the swap, the live
  checkout is left alone. The rig stays on the revision that was
  already current (and stays verified if it already was).
- If a swap lands and then fails its post-swap checks, the cycle
  restores the **actual pre-swap HEAD**. A restore counts only
  when HEAD matches that sha **and** the tree is clean. On
  success, that restored revision is again the live tree.
- If restoration cannot be proven, the log says `ROLLBACK FAILED`
  in plain words, state is marked `unresolved` with `verified`
  false, and the cycle exits non-zero.

**KYLE-ONLY** if `ROLLBACK FAILED` or `unresolved` appears: do
not enable the schedule, do not launch the PC app, and do not
re-run the installer hoping it will move a wedged rig (it will
refuse). Read the log, then reconcile so the checkout and the
state file tell the same story. The next cycle will not run until
that is done.

## 6. Stopping it

To pause the hourly job:

```powershell
Disable-ScheduledTask -TaskName 'Athena Dev Cycle'
```

To resume it, prefer the gated path, which re-checks that the
rig is still verified, resolved, and HEAD-matched:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install_dev_edition.ps1 -EnableOnly
```

To remove the job but leave the managed clone:

```powershell
Unregister-ScheduledTask -TaskName 'Athena Dev Cycle' -Confirm:$false
```

**KYLE-ONLY** to remove the rig entirely: after unregistering,
delete `%USERPROFILE%\AthenaDev` and the state, log, and lock
files under `%USERPROFILE%` (`athena-dev-state.json`,
`athena-dev.lock`, `athena-dev-cycle.log`,
`athena-self-improve.log`, `athena-pc-app.log`, and
`athena-pc-app.log.build.log`).

## Honest limits

- Aegis guards only Athena's own operation. It is not device or
  OS security.
- Models are swappable registry entries, never hard-coded. The
  committed default is whatever `athena/models.json` says; no
  API key belongs in the repo.
- This runbook cannot certify a Windows install, a green doctor
  on the 3090, a Tauri build, or an end-to-end self-improvement
  adoption. Those remain the **KYLE-ONLY** steps above.
