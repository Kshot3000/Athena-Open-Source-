<#
.SYNOPSIS
  Build and launch the PC app from the self-improvement rig's
  VERIFIED tree on Kyle's PC (DEV-COLLAPSE-1).

.DESCRIPTION
  Kyle's ruling (2026-12-07): there is no separate Dev app or dev
  model - just the PC app and the mobile app. The rig (the managed
  clone at %USERPROFILE%\AthenaDev, kept by the self-improvement
  cycle) verifies revisions before they count as the rig's current
  state. This launcher builds THE PC app (the customer identity in
  src-tauri/tauri.conf.json) from that verified tree and launches
  it against the PC model, Qwen3.5-4B, served by the rig's local
  server - so what Hermes tests on the rig is the app customers
  run, with the model customers run.

  It is a launcher, not a second activator: it never pulls, never
  checks out, never writes state, and never installs anything. The
  cycle (scripts/pc_dev_cycle.ps1) remains the one activator; this
  script only READS the rig state the cycle wrote. The rig's state
  and lock files keep their athena-dev-* names: the installed rig
  on the PC references those paths, and renaming them is a rig
  migration, not part of the app collapse.

  Order of operations, each step refusing before the next runs:
    1. Take the shared rig lock (athena-dev.lock) for the checks
       and the build, so a cycle cannot swap the tree mid-build.
       The lock is released before the app launches, so a running
       app never blocks the hourly cycle.
    2. Prove the tree: the managed clone exists, its tree is clean,
       and its HEAD is exactly the state file's current revision.
    3. Prove the state: the state file parses, passes the same
       schema validation the cycle uses (Test-StateValid), is
       verified, and carries no unresolved marker and no in-flight
       transition. An unverified or wedged rig launches nothing.
    4. Prove the model: python -m athena doctor must be green in
       the managed clone (the registry endpoint as committed, the
       API-key env var, the served model). A red doctor is an
       expected skip (exit 2): run doctor in the managed clone for
       the first failing check.
    5. Prove the toolchain: node, npm and cargo on PATH. Close
       any running PC app before rebuilding it.
    5b. Prove her voice (KOKORO-BOTH-APPS-1, Kyle 2026-12-12:
       Kokoro in both apps, never the bland standard PC voice,
       "KOKORO must work"): the five pinned Kokoro files must
       already be staged on this PC - -VoicePath, else the
       ATHENA_KOKORO_DIR environment variable, else the folder
       Kyle's 2026-12-11 voice test extracted to
       (%USERPROFILE%\Downloads\voice\kokoro-multi-lang-v1_0).
       This launcher never downloads or installs anything, so a
       missing or mismatched voice is an expected skip (exit 2)
       naming the exact one-time staging step - never a launch
       without her voice. Size and SHA-256 are checked against
       the repo pins (release/prepare_windows.py) before building.
    6. Build the PC app unbundled (npm run desktop:build:app,
       which now always enables the neural-voice engine), then
       copy the verified voice files to voice\kokoro beside the
       executable - resource_dir/voice/kokoro for an unbundled
       Windows Tauri build, the same shape the MSIX installs and
       Kyle's voice test used - and re-verify the copies. The
       target directory is generated and Git-ignored, so the
       verified tree stays clean. sherpa-onnx-sys links statically
       on Windows; any sherpa/onnxruntime DLL the build produced
       anyway is copied beside the exe.
       The launch environment carries LLM_SERVER_API_KEY and this
       script sets ATHENA_LOCAL_SERVER=1, so the
       app connects to the rig's local Qwen server through the
       checked-in registry; with no key it would use its bundled
       runtime instead. Generated build files do not dirty the
       managed checkout.
    7. Launch the built executable (unless -BuildOnly).

  Exit codes are a contract, matching the cycle's:
    0  built (and launched, unless -BuildOnly)
    2  expected skip: lock held, doctor not green, toolchain missing,
       the PC app still running, the pinned Kokoro voice files not
       staged on this PC (or not at their pins)
    3  refusal or failure: no clone, dirty tree, corrupt /
       unverified / unresolved / mismatched state, build failure,
       built executable missing
#>
[CmdletBinding()]
param(
  [string]$RepoPath  = (Join-Path $env:USERPROFILE 'AthenaDev'),
  [string]$LogPath   = (Join-Path $env:USERPROFILE 'athena-pc-app.log'),
  [string]$StatePath = (Join-Path $env:USERPROFILE 'athena-dev-state.json'),
  [string]$LockPath  = (Join-Path $env:USERPROFILE 'athena-dev.lock'),
  [string]$VoicePath = '',
  [string]$HearingPath = '',
  [string]$MeaningPath = '',
  [switch]$BuildOnly
)

$ErrorActionPreference = 'Stop'
$script:NativeOut = @()
$script:LockStream = $null
$script:StateCorrupt = $false

function Write-AppLog([string]$Message) {
  $line = '{0} [pc-app] {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
  Add-Content -Path $LogPath -Value $line -Encoding UTF8
  Write-Host $line
}

function Invoke-Native([string]$File, [string[]]$Arguments, [string]$OutputPath) {
  $prev = $ErrorActionPreference
  # Windows PowerShell 5.1 treats redirected native stderr as errors.
  $ErrorActionPreference = 'Continue'
  # A call that never reaches a native process (command not found, a
  # script shim erroring first) leaves $LASTEXITCODE at the previous
  # native call's value; seed a failure so it can never pass stale.
  $global:LASTEXITCODE = 1
  try {
    $script:NativeOut = @(& $File @Arguments 2>&1)
    $exitCode = $LASTEXITCODE
  } finally { $ErrorActionPreference = $prev }
  if ($OutputPath) { $script:NativeOut | Out-File -LiteralPath $OutputPath }
  return $exitCode
}

function Invoke-Git([string]$Root, [string[]]$Arguments) {
  return Invoke-Native 'git' (@('-C', $Root) + $Arguments)
}

function Enter-Lock([string]$Path) {
  $ownerFile = "$Path.owner.json"
  try {
    $script:LockStream = [System.IO.File]::Open($Path, 'OpenOrCreate', 'ReadWrite', 'None')
    @{ pid = $PID; since = (Get-Date -Format o) } |
      ConvertTo-Json | Set-Content -Path $ownerFile -Encoding UTF8
    return 'owner'
  } catch {
    if (Test-Path $ownerFile) {
      try {
        $owner = Get-Content $ownerFile -Raw | ConvertFrom-Json
        if (Get-Process -Id $owner.pid -ErrorAction SilentlyContinue) { return 'guest' }
      } catch { }
    }
    return 'held'
  }
}

function Exit-Lock([string]$Path) {
  if ($script:LockStream) {
    $script:LockStream.Dispose()
    $script:LockStream = $null
    Remove-Item "$Path.owner.json" -ErrorAction SilentlyContinue
  }
}

# The state schema is the dev cycle's contract, copied verbatim in
# behaviour: types are validated, never coerced, and the journal
# must agree with its record. Parseable-but-invalid is corrupt.
function Test-StateValid($State) {
  if ($null -eq $State) { return $false }
  $sha = '^[0-9a-f]{40}$'
  if ($State.current -isnot [string] -or $State.current -notmatch $sha) { return $false }
  if ($State.previous -isnot [string] -or $State.previous -notmatch $sha) { return $false }
  if ($State.verified -isnot [bool]) { return $false }
  if ($null -ne $State.last_failed -and
      ($State.last_failed -isnot [string] -or $State.last_failed -notmatch $sha)) { return $false }
  if ($null -ne $State.unresolved -and $State.unresolved -isnot [string]) { return $false }
  if ($null -ne $State.transition) {
    $t = $State.transition
    if ($t.from -isnot [string] -or $t.from -notmatch $sha) { return $false }
    if ($t.to -isnot [string] -or $t.to -notmatch $sha) { return $false }
    if ($t.from_verified -isnot [bool]) { return $false }
    if ($t.from -ne $State.current) { return $false }
    if ($t.to -eq $t.from) { return $false }
    if ($t.from_verified -ne $State.verified) { return $false }
    if ($null -ne $State.unresolved) { return $false }
  }
  return $true
}

function Read-State {
  $script:StateCorrupt = $false
  if (-not (Test-Path $StatePath)) { return $null }
  try {
    $parsed = Get-Content $StatePath -Raw | ConvertFrom-Json
  } catch {
    $script:StateCorrupt = $true
    return $null
  }
  if (-not (Test-StateValid $parsed)) {
    $script:StateCorrupt = $true
    return $null
  }
  return $parsed
}

function Test-TreeClean([string]$Root) {
  if ((Invoke-Git $Root @('status', '--porcelain')) -ne 0) { return $false }
  return (-not $script:NativeOut)
}

function Get-Head([string]$Root) {
  if ((Invoke-Git $Root @('rev-parse', 'HEAD')) -ne 0) { return $null }
  return "$($script:NativeOut)".Trim()
}

function Fail([string]$Message) {
  Write-AppLog "REFUSED: $Message"
  Exit-Lock $LockPath
  exit 3
}

function Skip([string]$Message) {
  Write-AppLog "SKIP: $Message"
  Exit-Lock $LockPath
  exit 2
}

# KOKORO-BOTH-APPS-1: the five pinned Kokoro files. Same pins as
# apps/athena-aegis/release/prepare_windows.py; tests/test_pc_voice.py
# pins every copy equal. The per-file pins are the trust, never a URL.
$script:VoicePins = @(
  @{ Name = 'model.onnx';        Bytes = 325560556; Sha = 'b40f62b166ac8164b0627ef48a0b358eda0985e272fb03ef5252e7206305da11' },
  @{ Name = 'voices.bin';        Bytes = 28200960;  Sha = '1c5a5b983d3d50d8586d437a51f3faa2da7919ce76a013c081e65671a3447c29' },
  @{ Name = 'tokens.txt';        Bytes = 687;       Sha = '6ebb6bb288f20f3ae8d004d3c2ca27697da27c037d75e81a60e2a6a663f95425' },
  @{ Name = 'lexicon-gb-en.txt'; Bytes = 6366635;   Sha = 'c4cbb37316f62210dff52718a7afcaae24f50c032cc75ab47ae67b831d1049e7' },
  @{ Name = 'lexicon-us-en.txt'; Bytes = 5956885;   Sha = '7daaab53a181be9885b853a8582bf1838186317e5dadacbcef9c426d6fa0da14' }
)

function Resolve-VoicePath {
  if ($VoicePath) { return $VoicePath }
  if ($env:ATHENA_KOKORO_DIR) { return $env:ATHENA_KOKORO_DIR }
  return (Join-Path $env:USERPROFILE 'Downloads\voice\kokoro-multi-lang-v1_0')
}

function Test-VoiceDir([string]$Dir, $Pins = $script:VoicePins) {
  foreach ($pin in $Pins) {
    $file = Join-Path $Dir $pin.Name
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { return "missing $($pin.Name)" }
    if ((Get-Item -LiteralPath $file).Length -ne $pin.Bytes) { return "wrong size: $($pin.Name)" }
    $got = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($got -ne $pin.Sha) { return "hash mismatch: $($pin.Name)" }
  }
  return $null
}

# --- main ------------------------------------------------------------

if ((Enter-Lock $LockPath) -ne 'owner') {
  Write-AppLog 'SKIP: the rig lock is held by a cycle or the installer; standing down.'
  exit 2
}

try {
  if (-not (Test-Path $RepoPath)) {
    Fail "no managed clone at $RepoPath; run scripts/install_dev_edition.ps1 first."
  }
  $state = Read-State
  if ($script:StateCorrupt) {
    Fail 'the state file exists but cannot be read or fails schema validation; a human reconciles the rig before the PC app launches.'
  }
  if (-not $state) {
    Fail 'no state file exists; the rig has never run a cycle. Run one supervised rig cycle first.'
  }
  if ($state.unresolved) {
    Fail 'state is marked UNRESOLVED; a human must reconcile the rig before the PC app launches.'
  }
  if ($state.transition) {
    Fail 'a swap transition is still recorded; run a rig cycle to recover it before launching the PC app.'
  }
  if (-not $state.verified) {
    Fail 'the active revision is not verified yet. Run a rig cycle (it verifies the baseline or a gated update), then launch.'
  }
  $head = Get-Head $RepoPath
  if (-not $head -or $head -ne $state.current) {
    Fail 'the checkout HEAD does not match the verified state record; a human reconciles the rig before the PC app launches.'
  }
  if (-not (Test-TreeClean $RepoPath)) {
    Fail 'the managed tree is not clean; the PC app builds only from the exact verified tree.'
  }
  Write-AppLog "verified tree: $head"

  Push-Location $RepoPath
  try {
    $doctorExit = Invoke-Native 'python' @('-m', 'athena', 'doctor')
  } finally { Pop-Location }
  if ($doctorExit -ne 0) {
    Skip "athena doctor is not green. In the same PowerShell session, run python -m athena doctor from the managed clone ($RepoPath) and resolve its first FAIL check, then relaunch."
  }

  foreach ($tool in @('node', 'npm', 'cargo')) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
      Skip "toolchain missing: $tool is not on PATH. Install the Windows build prerequisites in docs/DEV_APP.md and relaunch."
    }
  }

  $appDir = (Resolve-Path -LiteralPath (Join-Path $RepoPath 'apps/athena-aegis')).Path
  if (Get-Process -Name 'athena-aegis-app' -ErrorAction SilentlyContinue) {
    Skip 'the PC app is still running. Close it first to build from the latest verified tree.'
  }
  $voiceDir = Resolve-VoicePath
  $voiceProblem = Test-VoiceDir $voiceDir
  if ($voiceProblem) {
    Skip "Athena's Kokoro voice is not staged at its pins ($voiceProblem in $voiceDir). One-time step, outside this launcher: download kokoro-multi-lang-v1_0.tar.bz2 from the sherpa-onnx tts-models GitHub release, extract it, then re-run with -VoicePath <extracted kokoro-multi-lang-v1_0 folder> (or set ATHENA_KOKORO_DIR). The PC app never launches in the standard Windows voice."
  }
  Write-AppLog "Kokoro voice verified at its pins: $voiceDir"

  # ATHENA-HEARS-1: speech recognition is optional. Files that are present
  # must match the pins in src-tauri/voice/hearing.json, or they are left out.
  $hearingDir = $HearingPath
  if (-not $hearingDir) { $hearingDir = $env:ATHENA_HEARING_DIR }
  $hearingPins = @((Get-Content -Raw (Join-Path $appDir 'src-tauri/voice/hearing.json') | ConvertFrom-Json).files |
    ForEach-Object { @{ Name = $_.name; Bytes = $_.bytes; Sha = $_.sha256 } })
  if (-not $hearingDir) {
    Write-AppLog 'No speech recognition folder given (-HearingPath or ATHENA_HEARING_DIR). The app will have no Talk button.'
  } else {
    $hearingProblem = Test-VoiceDir $hearingDir $hearingPins
    if ($hearingProblem) {
      Write-AppLog "Speech recognition left out: $hearingProblem in $hearingDir"
      $hearingDir = ''
    }
  }

  # ATHENA-MEANING-1: recall by meaning is optional in the same way, pinned
  # in src-tauri/meaning/model.json.
  $meaningDir = $MeaningPath
  if (-not $meaningDir) { $meaningDir = $env:ATHENA_MEANING_DIR }
  $meaningPins = @((Get-Content -Raw (Join-Path $appDir 'src-tauri/meaning/model.json') | ConvertFrom-Json).files |
    ForEach-Object { @{ Name = $_.name; Bytes = $_.bytes; Sha = $_.sha256 } })
  if (-not $meaningDir) {
    Write-AppLog 'No recall by meaning folder given (-MeaningPath or ATHENA_MEANING_DIR). Athena will match her notes by words.'
  } else {
    $meaningProblem = Test-VoiceDir $meaningDir $meaningPins
    if ($meaningProblem) {
      Write-AppLog "Recall by meaning left out: $meaningProblem in $meaningDir"
      $meaningDir = ''
    }
  }

  $targetDir = Join-Path $appDir 'src-tauri/target/rig'
  $previousTarget = $env:CARGO_TARGET_DIR
  Push-Location $appDir
  try {
    $env:CARGO_TARGET_DIR = $targetDir
    $buildLog = "$LogPath.build.log"
    $installExit = Invoke-Native 'npm' @('install', '--no-package-lock', '--no-audit', '--no-fund', '--ignore-scripts') $buildLog
    if ($installExit -ne 0) { Fail "npm install failed (exit $installExit). See $buildLog." }
    $buildExit = Invoke-Native 'npm' @('run', 'desktop:build:app') $buildLog
    if ($buildExit -ne 0) { Fail "the PC app build failed (exit $buildExit). See $buildLog." }
  } finally {
    $env:CARGO_TARGET_DIR = $previousTarget
    Pop-Location
  }

  $exe = Join-Path $targetDir 'release/athena-aegis-app.exe'
  if (-not (Test-Path $exe)) {
    Fail "the build reported success but the executable is missing: $exe"
  }
  $releaseDir = Split-Path $exe
  $voiceInstall = Join-Path $releaseDir 'voice/kokoro'
  New-Item -ItemType Directory -Force -Path $voiceInstall | Out-Null
  foreach ($pin in $script:VoicePins) {
    Copy-Item -LiteralPath (Join-Path $voiceDir $pin.Name) -Destination $voiceInstall -Force
  }
  $copyProblem = Test-VoiceDir $voiceInstall
  if ($copyProblem) {
    Fail "the staged Kokoro voice beside the executable failed verification ($copyProblem in $voiceInstall)."
  }
  $hearingInstall = Join-Path $releaseDir 'voice/hearing'
  if (Test-Path $hearingInstall) { Remove-Item -LiteralPath $hearingInstall -Recurse -Force }
  if ($hearingDir) {
    New-Item -ItemType Directory -Force -Path $hearingInstall | Out-Null
    foreach ($pin in $hearingPins) {
      Copy-Item -LiteralPath (Join-Path $hearingDir $pin.Name) -Destination $hearingInstall -Force
    }
    $hearingProblem = Test-VoiceDir $hearingInstall $hearingPins
    if ($hearingProblem) { Fail "the staged speech recognition files failed verification ($hearingProblem)." }
    Write-AppLog "Speech recognition staged beside the executable: $hearingInstall"
  }
  $meaningInstall = Join-Path $releaseDir 'meaning'
  if (Test-Path $meaningInstall) { Remove-Item -LiteralPath $meaningInstall -Recurse -Force }
  if ($meaningDir) {
    New-Item -ItemType Directory -Force -Path $meaningInstall | Out-Null
    foreach ($pin in $meaningPins) {
      Copy-Item -LiteralPath (Join-Path $meaningDir $pin.Name) -Destination $meaningInstall -Force
    }
    $meaningProblem = Test-VoiceDir $meaningInstall $meaningPins
    if ($meaningProblem) { Fail "the staged recall by meaning files failed verification ($meaningProblem)." }
    Write-AppLog "Recall by meaning staged beside the executable: $meaningInstall"
  }
  # Static linking is expected; ship any voice DLL the build made anyway.
  Get-ChildItem -LiteralPath $releaseDir -Recurse -Filter '*.dll' -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -match 'sherpa|onnxruntime' -and $_.DirectoryName -ne $releaseDir } |
    ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $releaseDir -Force }
  Write-AppLog "Kokoro voice staged beside the executable: $voiceInstall"
  Write-AppLog "PC app build ready: $exe (from verified $head)"
} catch {
  Write-AppLog "FAILURE: $($_.Exception.Message)"
  Exit-Lock $LockPath
  exit 3
}

Exit-Lock $LockPath

if ($BuildOnly) {
  Write-AppLog 'build-only: not launching.'
  exit 0
}
# The app uses the rig's server only when asked by name.
$env:ATHENA_LOCAL_SERVER = '1'
Start-Process -FilePath $exe
Write-AppLog "PC app launched from the verified tree $head (local Qwen via the registry endpoint; doctor was green)."
exit 0
