<#
.SYNOPSIS
  One Developer Edition cycle on Kyle's PC (DEV-EDITION-1): the ONE
  activator. Improve (publish via parent handoff), then update
  under a test + score gate, with a journaled transition and
  verified rollback.

.DESCRIPTION
  Fourth revision, after Sol's DEV-EDITION-1-REVERIFY-2 review.
  What changed in this revision:

  * Startup routes a journaled transition BEFORE the ordinary
    state/HEAD mismatch refusal (the refusal made landed-swap
    recovery unreachable). The idle guard runs before any
    recovery work. A corrupt state file is distinguished from a
    missing one and refuses the cycle -- a reader that returns
    null for corruption can silently discard a journal.
  * Recovery of a landed swap is judged by the PRE-SWAP tree's
    gate: the from-tree is staged first and its eval_gate.py is
    the copy that scores both sides.
  * The improve child never publishes as a guest (Sol finding
    2). It validates that the lock owner is its actual invoking
    parent (-ParentPid), commits in a parent-named staging
    worktree, and writes a handoff file; THIS script -- whose
    lock handle covers the whole operation -- verifies the staged
    commit's tree, pushes it, verifies the remote, and cleans
    staging up. Child exit codes are a contract: 0 completed,
    2 expected skip (the update half continues), 3 failure (the
    cycle aborts).
  * Tested-tree identity (Sol finding 3): the candidate's HEAD
    and tree hash are recorded before its tests and re-verified
    after; the post-swap verified record is written only after a
    final HEAD + clean-tree check; the no-move branch clears the
    journal only over a clean tree; the first-run baseline check
    re-reads HEAD after the suite.
  * State writes inside the exception handler are themselves
    guarded: if persistence fails, the on-disk journal remains
    the pre-attempt record and the next start retries from it.

  The trust boundary, stated plainly (docs/DEV_EDITION.md): the
  gate freezes the scoreboard's shape and compares scores, but
  the scoring code is the tree's own `athena` package -- the same
  trust model as CI running a repo's tests. The rig defends
  against accidental regression; `main` itself is trusted
  because every commit to it passed council review.
#>
[CmdletBinding()]
param(
  [string]$RepoPath  = (Join-Path $env:USERPROFILE 'AthenaDev'),
  [string]$LogPath   = (Join-Path $env:USERPROFILE 'athena-dev-cycle.log'),
  [string]$StatePath = (Join-Path $env:USERPROFILE 'athena-dev-state.json'),
  [string]$LockPath  = (Join-Path $env:USERPROFILE 'athena-dev.lock'),
  [switch]$SkipIdleCheck,
  [switch]$SkipImprove
)

$ErrorActionPreference = 'Stop'
$CandidatePath = "$RepoPath-candidate-$PID"
$script:NativeOut = @()
$script:LockStream = $null
$script:StateCorrupt = $false
$swapFrom = $null
$swapTo = $null
$finalStateWritten = $false

function Write-CycleLog([string]$Message) {
  $line = '{0} [dev-cycle] {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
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

# JS-GATE-1: the app's JS suite gates every path that can mark a
# revision verified -- candidate, install baseline, and interrupted-
# swap recovery. A red JS suite once reached a verified swap (the
# stale pin of #155) because the gates ran Python and evals only.
# `npm run check` needs no install step: the suite is pure node:
# builtins (verified in a clean worktree, 2026-12-12). Fail-closed:
# a missing app directory or npm returns 127 with the reason logged,
# never a throw and never a stale exit code. npm.cmd as an
# Application, not bare npm: a .ps1 shim or alias can error before
# any native process runs.
function Invoke-JsSuite([string]$Root, [string]$OutputPath) {
  $appDir = Join-Path $Root 'apps\athena-aegis'
  if (-not (Test-Path -LiteralPath $appDir -PathType Container)) {
    "app directory missing ($appDir) - the JS suite could not run; refusing" | Out-File -LiteralPath $OutputPath
    return 127
  }
  $npm = Get-Command npm.cmd -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $npm) {
    'npm.cmd not found on PATH - the JS suite could not run; refusing' | Out-File -LiteralPath $OutputPath
    return 127
  }
  Push-Location -LiteralPath $appDir
  try { return Invoke-Native $npm.Source @('run', 'check') $OutputPath }
  finally { Pop-Location }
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

function Save-State([hashtable]$State) {
  $temp = "$StatePath.tmp-$PID"
  $State | ConvertTo-Json | Set-Content -Path $temp -Encoding UTF8
  if (Test-Path $StatePath) {
    # A bare $null can bind as an empty backup filename in PowerShell.
    [System.IO.File]::Replace($temp, $StatePath, [NullString]::Value)
  } else {
    [System.IO.File]::Move($temp, $StatePath)
  }
}

# Missing state is normal (first run). CORRUPT state is not: it
# can carry a journal or an unresolved marker, and treating it as
# missing would discard both. Parseable-but-invalid state is
# corrupt too (Sol, REVERIFY-3): JSON "false" as a STRING is
# truthy in PowerShell, so field types are validated, not assumed.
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
    # Cross-field consistency (Sol, REVERIFY-4): the journal
    # describes the record's own commit and its own verification
    # status. A journal that disagrees with its record could
    # promote an unverified rig during recovery.
    if ($t.from -ne $State.current) { return $false }
    if ($t.to -eq $t.from) { return $false }
    if ($t.from_verified -ne $State.verified) { return $false }
    # Terminal rollback failures write the canonical unresolved
    # shape (no transition -- the swap is over; its facts live in
    # current/previous/last_failed and the reason). A record
    # pairing unresolved with a transition is not a state any
    # writer emits.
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

function Get-Tree([string]$Root) {
  if ((Invoke-Git $Root @('rev-parse', 'HEAD^{tree}')) -ne 0) { return $null }
  return "$($script:NativeOut)".Trim()
}

function Restore-Verified([string]$Target) {
  if ((Invoke-Git $RepoPath @('checkout', '--quiet', $Target)) -ne 0) { return $false }
  if ((Get-Head $RepoPath) -ne $Target) { return $false }
  return (Test-TreeClean $RepoPath)
}

$lockRole = $null
try {
  $lockRole = Enter-Lock $LockPath
  if ($lockRole -ne 'owner') {
    Write-CycleLog "skip: cycle lock not owned (role: $lockRole)"
    exit 0
  }

  if (-not (Test-Path (Join-Path $RepoPath '.git'))) {
    Write-CycleLog "STAND DOWN: no Athena clone at $RepoPath (run install_dev_edition.ps1 first)"
    exit 2
  }

  if (-not (Test-TreeClean $RepoPath)) {
    Write-CycleLog 'STAND DOWN: managed clone is dirty or unreadable; no cycle attempted'
    exit 0
  }
  $liveHead = Get-Head $RepoPath
  if (-not $liveHead) {
    Write-CycleLog 'STAND DOWN: could not read the managed clone HEAD'
    exit 0
  }
  $state = Read-State
  if ($script:StateCorrupt) {
    Write-CycleLog 'REFUSED: the state file exists but cannot be read or fails schema validation -- a human reconciles this rig (an invalid record may carry a journal)'
    exit 3
  }
  if ($state -and $state.unresolved) {
    Write-CycleLog 'REFUSED: state is marked UNRESOLVED from an earlier failure -- a human reconciles this rig before any cycle'
    exit 3
  }

  if (-not $SkipIdleCheck) {
    Push-Location $RepoPath
    try { $idleExit = Invoke-Native 'python' @('scripts/check_windows_idle.py') }
    finally { Pop-Location }
    if ($idleExit -ne 0) {
      Write-CycleLog "skip: PC not idle for 10 minutes (idle check exit $idleExit)"
      exit 0
    }
  }

  # A journaled transition routes BEFORE the ordinary mismatch
  # refusal: mid-swap, state.current legitimately differs from HEAD.
  if ($state -and $state.transition) {
    $t = $state.transition
    if ($liveHead -eq $t.from) {
      Save-State @{ current = $t.from; previous = $state.previous; last_failed = $state.last_failed; verified = [bool]$state.verified }
      $state = Read-State
      Write-CycleLog "recovered an interrupted transition: the swap to $($t.to.Substring(0,7)) never landed; still on $($t.from.Substring(0,7))"
    } elseif ($liveHead -eq $t.to) {
      Write-CycleLog "recovering an interrupted swap: $($t.to.Substring(0,7)) is checked out but was never gated after landing"
      # The trusted judge is the PRE-SWAP tree's gate.
      $fromTree = "$RepoPath-recovery-$PID"
      $null = Invoke-Git $RepoPath @('worktree', 'prune')
      if ((Invoke-Git $RepoPath @('worktree', 'add', '--detach', $fromTree, $t.from, '--quiet')) -ne 0) {
        $null = Invoke-Git $RepoPath @('worktree', 'remove', '--force', $fromTree)
        $null = Invoke-Git $RepoPath @('worktree', 'prune')
        Write-CycleLog 'REFUSED: could not stage the pre-swap tree for recovery scoring -- a human reconciles this rig'
        exit 3
      }
      $recoveryGate = Join-Path $env:TEMP "athena-recovery-gate-$PID.py"
      Copy-Item (Join-Path $fromTree 'scripts/eval_gate.py') $recoveryGate -Force
      $recoveryBaseline = Join-Path $env:TEMP "athena-recovery-baseline-$PID.json"
      try {
        $snapOk = (Invoke-Native 'python' @($recoveryGate, 'snapshot', '--out', $recoveryBaseline, '--repo', $fromTree)) -eq 0
      } finally {
        $null = Invoke-Git $RepoPath @('worktree', 'remove', '--force', $fromTree)
        $null = Invoke-Git $RepoPath @('worktree', 'prune')
      }
      $testLog = Join-Path $env:TEMP "athena-recovery-tests-$PID.txt"
      Push-Location $RepoPath
      try { $recTestsExit = Invoke-Native 'python' @('-m', 'unittest', 'discover', '-s', 'tests') $testLog }
      finally { Pop-Location }
      $recJsExit = 'not run'
      if ($recTestsExit -eq 0) {
        $recJsExit = Invoke-JsSuite $RepoPath (Join-Path $env:TEMP "athena-recovery-js-$PID.txt")
      }
      $recGateExit = 'not run'
      if ($snapOk -and $recTestsExit -eq 0 -and $recJsExit -eq 0) {
        $recGateExit = Invoke-Native 'python' @($recoveryGate, 'check', '--baseline', $recoveryBaseline, '--repo', $RepoPath)
      }
      if ($snapOk -and $recTestsExit -eq 0 -and $recJsExit -eq 0 -and $recGateExit -eq 0) {
        if ((Get-Head $RepoPath) -eq $t.to -and (Test-TreeClean $RepoPath)) {
          Save-State @{ current = $t.to; previous = $t.from; last_failed = $state.last_failed; verified = $true }
          Write-CycleLog "recovery complete: the interrupted swap to $($t.to.Substring(0,7)) passed its gates (Python + JS suites + evals) after the fact and is now the verified revision"
          exit 0
        }
        Write-CycleLog 'REFUSED: the landed tree changed during recovery scoring -- a human reconciles this rig'
        exit 3
      }
      if (Restore-Verified $t.from) {
        Save-State @{ current = $t.from; previous = $state.previous; last_failed = $t.to; verified = [bool]$t.from_verified }
        Write-CycleLog "recovery ROLLBACK: the interrupted swap failed its gates; restored $($t.from.Substring(0,7)) and verified HEAD + clean tree"
        exit 0
      }
      Save-State @{ current = $t.to; previous = $t.from; last_failed = $t.to; verified = $false; unresolved = "interrupted swap from $($t.from.Substring(0,7)) to $($t.to.Substring(0,7)) failed its gates and the rollback could not be verified" }
      Write-CycleLog 'ROLLBACK FAILED during recovery: state marked UNRESOLVED -- a human must reconcile this rig'
      exit 3
    } else {
      Write-CycleLog 'REFUSED: a transition is recorded but HEAD is neither its from nor its to -- a human reconciles this rig'
      exit 3
    }
  }

  if ($state -and $state.current -and $state.current -ne $liveHead) {
    Write-CycleLog 'REFUSED: state/HEAD mismatch (state says the active revision is not what is checked out) -- a human reconciles this rig'
    exit 3
  }

  # The judge for this cycle: gate code snapshotted from the
  # active tree before anything is judged.
  $gateScript = Join-Path $env:TEMP "athena-eval-gate-$PID.py"
  Copy-Item (Join-Path $RepoPath 'scripts/eval_gate.py') $gateScript -Force

  $priorPrevious = if ($state) { $state.previous } else { $liveHead }
  $priorLastFailed = if ($state) { $state.last_failed } else { $null }
  $priorVerified = if ($state) { [bool]$state.verified } else { $false }
  $script:PriorPrevious = $priorPrevious
  $script:PriorVerified = $priorVerified

  $baselineFile = Join-Path $env:TEMP "athena-dev-baseline-$PID.json"
  if ((Invoke-Native 'python' @($gateScript, 'snapshot', '--out', $baselineFile, '--repo', $RepoPath)) -ne 0) {
    Write-CycleLog 'STAND DOWN: could not snapshot the active tree eval baseline'
    exit 0
  }

  # Half 1: self-improvement as a CHILD PROCESS with a publish
  # handoff. Exit contract: 0 completed, 2 expected skip, 3
  # failure. A handoff is consumed ONLY after exit 0, and only
  # when it carries THIS invocation's token (Sol, REVERIFY-3):
  # the filename is per-invocation, its absence at start is
  # proven, and cleanup runs in a finally on every path.
  if (-not $SkipImprove) {
    $child = Join-Path $PSScriptRoot 'pc_self_improve.ps1'
    $childStaging = "$RepoPath-staging-child-$PID"
    $handoffToken = [guid]::NewGuid().ToString('N')
    $handoffFile = Join-Path $env:TEMP "athena-publish-$PID-$handoffToken.json"
    if (Test-Path $handoffFile) {
      Remove-Item $handoffFile -Force -ErrorAction SilentlyContinue
      if (Test-Path $handoffFile) {
        Write-CycleLog 'STAND DOWN: could not prove a fresh handoff path for this invocation'
        exit 0
      }
    }
    $improveAborted = $false
    try {
      $childExit = Invoke-Native 'powershell' @(
        '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $child,
        '-RepoPath', $RepoPath, '-LockPath', $LockPath, '-SkipIdleCheck',
        '-ParentPid', "$PID", '-StagingPath', $childStaging,
        '-HandoffPath', $handoffFile, '-HandoffToken', $handoffToken)
      if ($childExit -eq 3) {
        Write-CycleLog 'STAND DOWN: the improve half reported a FAILURE (exit 3); no update attempted on top of it'
        $improveAborted = $true
      } elseif ($childExit -eq 2) {
        Write-CycleLog 'note: the improve half skipped (expected); continuing to the update check'
        if (Test-Path $handoffFile) {
          Write-CycleLog 'WARNING: the child skipped but left a handoff file; it is NOT consumed'
        }
      } elseif ($childExit -ne 0) {
        Write-CycleLog "STAND DOWN: the improve half exited unexpectedly ($childExit); no update attempted"
        $improveAborted = $true
      } elseif (Test-Path $handoffFile) {
        # Publish the child's verified commit under THIS lock.
        $handoff = $null
        try { $handoff = Get-Content $handoffFile -Raw | ConvertFrom-Json } catch { $handoff = $null }
        $published = $false
        if ($handoff -and $handoff.token -eq $handoffToken -and
            (Get-Head $childStaging) -eq $handoff.commit -and
            (Get-Tree $childStaging) -eq $handoff.tree -and
            (Test-TreeClean $childStaging)) {
          if ((Invoke-Git $RepoPath @('fetch', '--quiet', 'origin', 'main')) -eq 0) {
            $parentOfCommit = $null
            if ((Invoke-Git $childStaging @('rev-parse', 'HEAD~1')) -eq 0) { $parentOfCommit = "$($script:NativeOut)".Trim() }
            $originMain = $null
            if ((Invoke-Git $RepoPath @('rev-parse', 'origin/main')) -eq 0) { $originMain = "$($script:NativeOut)".Trim() }
            if ($parentOfCommit -and $parentOfCommit -eq $originMain) {
              if ((Invoke-Git $childStaging @('push', 'origin', "$($handoff.commit):main")) -eq 0) {
                if ((Invoke-Git $childStaging @('ls-remote', 'origin', 'main')) -eq 0 -and ("$($script:NativeOut)" -split '\s+')[0] -eq $handoff.commit) {
                  $published = $true
                  Write-CycleLog "published the improve half's commit $($handoff.commit.Substring(0,7)) ($($handoff.summary))"
                }
              }
            }
          }
        }
        if (-not $published) {
          Write-CycleLog 'STAND DOWN: the improve handoff could not be published and verified; no update attempted on top of it'
          $improveAborted = $true
        }
      }
    }
    finally {
      if ((Invoke-Git $RepoPath @('worktree', 'remove', '--force', $childStaging)) -ne 0) {
        Write-CycleLog "WARNING: child staging cleanup failed for $childStaging - debris for a human"
      }
      $null = Invoke-Git $RepoPath @('worktree', 'prune')
      Remove-Item $handoffFile -ErrorAction SilentlyContinue
    }
    if ($improveAborted) { exit 0 }
    if (-not (Test-TreeClean $RepoPath) -or (Get-Head $RepoPath) -ne $liveHead) {
      Write-CycleLog 'STAND DOWN: the live tree moved during the improve half (the child must never activate); a human checks the clone'
      exit 0
    }
  }

  # Half 2: self-update under the gate.
  if ((Invoke-Git $RepoPath @('fetch', '--quiet', 'origin', 'main')) -ne 0) {
    Write-CycleLog 'STAND DOWN: git fetch failed'
    exit 0
  }
  if ((Invoke-Git $RepoPath @('rev-parse', 'origin/main')) -ne 0) {
    Write-CycleLog 'STAND DOWN: could not read origin/main'
    exit 0
  }
  $candidateSha = "$($script:NativeOut)".Trim()

  if ($candidateSha -eq $liveHead) {
    if ($priorVerified) {
      Write-CycleLog "up to date at $($liveHead.Substring(0,7)) (verified)"
      exit 0
    }
    $testLog = Join-Path $env:TEMP "athena-dev-baseline-tests-$PID.txt"
    Push-Location $RepoPath
    try { $baseTestsExit = Invoke-Native 'python' @('-m', 'unittest', 'discover', '-s', 'tests') $testLog }
    finally { Pop-Location }
    if ($baseTestsExit -ne 0) {
      Write-CycleLog 'BASELINE FAILED: the install-time revision does not pass its own test suite on this rig; it stays UNVERIFIED and the schedule must stay disabled'
      exit 3
    }
    $baseJsExit = Invoke-JsSuite $RepoPath (Join-Path $env:TEMP "athena-dev-baseline-js-$PID.txt")
    if ($baseJsExit -ne 0) {
      Write-CycleLog "BASELINE FAILED: the install-time revision does not pass the app JS suite on this rig (js suite exit $baseJsExit); it stays UNVERIFIED and the schedule must stay disabled"
      exit 3
    }
    if ((Get-Head $RepoPath) -ne $liveHead -or -not (Test-TreeClean $RepoPath)) {
      Write-CycleLog 'STAND DOWN: the live tree changed during its baseline verification; still UNVERIFIED'
      exit 0
    }
    Save-State @{ current = $liveHead; previous = $priorPrevious; last_failed = $priorLastFailed; verified = $true }
    Write-CycleLog "install baseline verified on this rig at $($liveHead.Substring(0,7)) (Python + JS suites green, HEAD + clean tree re-verified)"
    exit 0
  }

  $null = Invoke-Git $RepoPath @('worktree', 'prune')
  if ((Invoke-Git $RepoPath @('worktree', 'add', '--detach', $CandidatePath, $candidateSha, '--quiet')) -ne 0) {
    $null = Invoke-Git $RepoPath @('worktree', 'remove', '--force', $CandidatePath)
    $null = Invoke-Git $RepoPath @('worktree', 'prune')
    Write-CycleLog 'STAND DOWN: could not create the candidate worktree (creation debris removal attempted)'
    exit 0
  }
  $candidateRefused = $false
  $cleanupFailed = $false
  try {
    $candidateTree = Get-Tree $CandidatePath
    $testLog = Join-Path $env:TEMP "athena-dev-candidate-tests-$PID.txt"
    $jsLog = Join-Path $env:TEMP "athena-dev-candidate-js-$PID.txt"
    Push-Location $CandidatePath
    try {
      $testsExit = Invoke-Native 'python' @('-m', 'unittest', 'discover', '-s', 'tests') $testLog
      $jsExit = 'not run'
      if ($testsExit -eq 0) {
        $jsExit = Invoke-JsSuite $CandidatePath $jsLog
      }
      $gateExit = 'not run'
      if ($testsExit -eq 0 -and $jsExit -eq 0) {
        $gateExit = Invoke-Native 'python' @($gateScript, 'check', '--baseline', $baselineFile, '--repo', $CandidatePath)
      }
    } finally { Pop-Location }
    if ($testsExit -ne 0 -or $jsExit -ne 0 -or $gateExit -ne 0) {
      $candidateRefused = $true
      $gateKind = if ($testsExit -ne 0) { 'the Python suite failed' } elseif ($jsExit -eq 127) { 'the JS suite could not run (reason in the js log)' } elseif ($jsExit -ne 0) { 'the JS suite failed' } elseif ($gateExit -eq 2) { 'the eval gate could not run (infrastructure)' } else { 'score regression' }
      Write-CycleLog "update REFUSED: candidate $($candidateSha.Substring(0,7)) failed its gates (tests exit $testsExit, js suite exit $jsExit, eval gate exit $gateExit -- $gateKind); staying on $($liveHead.Substring(0,7))"
    } elseif ((Get-Head $CandidatePath) -ne $candidateSha -or (Get-Tree $CandidatePath) -ne $candidateTree -or -not (Test-TreeClean $CandidatePath)) {
      $candidateRefused = $true
      Write-CycleLog "update REFUSED: candidate $($candidateSha.Substring(0,7)) changed during its own testing; its tested identity is unproven"
    }
  }
  finally {
    if ((Invoke-Git $RepoPath @('worktree', 'remove', '--force', $CandidatePath)) -ne 0) {
      $cleanupFailed = $true
      Write-CycleLog "WARNING: candidate cleanup failed for $CandidatePath - debris for a human"
    }
    $null = Invoke-Git $RepoPath @('worktree', 'prune')
  }
  if ($candidateRefused) {
    Save-State @{ current = $liveHead; previous = $priorPrevious; last_failed = $candidateSha; verified = $priorVerified }
    exit 0
  }
  if ($cleanupFailed) {
    Write-CycleLog 'STAND DOWN: candidate cleanup failed; the swap is deferred even though the candidate was green'
    exit 0
  }

  # Swap -- re-prove the live tree, persist the journal, arm
  # recovery, THEN move HEAD.
  if (-not (Test-TreeClean $RepoPath) -or (Get-Head $RepoPath) -ne $liveHead) {
    Write-CycleLog 'STAND DOWN: managed clone changed during candidate testing; no swap'
    exit 0
  }
  $preSwapSha = $liveHead
  $swapFrom = $preSwapSha
  $swapTo = $candidateSha
  Save-State @{
    current = $preSwapSha; previous = $priorPrevious; last_failed = $priorLastFailed
    verified = $priorVerified
    transition = @{ from = $preSwapSha; to = $candidateSha; from_verified = $priorVerified }
  }
  $checkoutExit = Invoke-Git $RepoPath @('checkout', '--quiet', $candidateSha)
  $actualHead = Get-Head $RepoPath
  if ($actualHead -eq $preSwapSha -and (Test-TreeClean $RepoPath)) {
    Save-State @{ current = $preSwapSha; previous = $priorPrevious; last_failed = $priorLastFailed; verified = $priorVerified }
    $finalStateWritten = $true
    Write-CycleLog "swap did not take (checkout exit $checkoutExit); still on $($preSwapSha.Substring(0,7)), tree clean, journal cleared"
    exit 0
  }
  if ($actualHead -ne $candidateSha) {
    if (Restore-Verified $preSwapSha) {
      Save-State @{ current = $preSwapSha; previous = $priorPrevious; last_failed = $candidateSha; verified = $priorVerified }
      $finalStateWritten = $true
      Write-CycleLog "ROLLBACK: the swap landed somewhere unexpected; restored $($preSwapSha.Substring(0,7)) and verified HEAD + clean tree"
      exit 0
    }
    Save-State @{ current = $candidateSha; previous = $preSwapSha; last_failed = $candidateSha; verified = $false; unresolved = "swap from $($preSwapSha.Substring(0,7)) to $($candidateSha.Substring(0,7)) landed unexpectedly and the restore could not be verified" }
    $finalStateWritten = $true
    Write-CycleLog 'ROLLBACK FAILED: state marked UNRESOLVED -- a human must reconcile this rig'
    exit 3
  }

  # Post-swap gate against the pre-cycle baseline. Doctor advisory.
  $postGateExit = Invoke-Native 'python' @($gateScript, 'check', '--baseline', $baselineFile, '--repo', $RepoPath)
  Push-Location $RepoPath
  try { $doctorExit = Invoke-Native 'python' @('-m', 'athena', 'doctor') }
  finally { Pop-Location }
  if ($doctorExit -ne 0) {
    Write-CycleLog 'advisory: athena doctor not green after the swap (model offline?) -- the swap stands on its test + eval gates'
  }
  # The verified record is written only over the exact tree that
  # was just gated: re-prove HEAD and cleanliness NOW.
  $finalIdentityOk = ((Get-Head $RepoPath) -eq $candidateSha) -and (Test-TreeClean $RepoPath)

  if ($postGateExit -ne 0 -or -not $finalIdentityOk) {
    if (Restore-Verified $preSwapSha) {
      Save-State @{ current = $preSwapSha; previous = $priorPrevious; last_failed = $candidateSha; verified = $priorVerified }
      $finalStateWritten = $true
      Write-CycleLog "ROLLBACK: swapped tree failed its post-swap checks (gate exit $postGateExit, final identity ok: $finalIdentityOk); restored $($preSwapSha.Substring(0,7)) and verified HEAD + clean tree"
      exit 0
    }
    Save-State @{ current = $candidateSha; previous = $preSwapSha; last_failed = $candidateSha; verified = $false; unresolved = "post-swap checks failed for $($candidateSha.Substring(0,7)) and the rollback to $($preSwapSha.Substring(0,7)) could not be verified" }
    $finalStateWritten = $true
    Write-CycleLog 'ROLLBACK FAILED: state marked UNRESOLVED -- a human must reconcile this rig'
    exit 3
  }

  Save-State @{ current = $candidateSha; previous = $preSwapSha; last_failed = $priorLastFailed; verified = $true }
  $finalStateWritten = $true
  if ((Invoke-Git $RepoPath @('diff', '--name-only', $preSwapSha, $candidateSha, '--', 'apps/athena-aegis')) -eq 0 -and $script:NativeOut) {
    Write-CycleLog 'note: this swap changed apps/athena-aegis source - an app rebuild is due (v1 does not rebuild the bundle unattended)'
  }
  Write-CycleLog "updated: $($preSwapSha.Substring(0,7)) -> $($candidateSha.Substring(0,7)) (candidate tests + JS suite + eval gate green, post-swap gate green, final identity verified)"
  exit 0
}
catch {
  if ($swapTo -and -not $finalStateWritten) {
    $restored = $false
    try { $restored = Restore-Verified $swapFrom } catch { $restored = $false }
    if ($restored) {
      $keptPrevious = if ($script:PriorPrevious) { $script:PriorPrevious } else { $swapFrom }
      $keptVerified = if ($null -ne $script:PriorVerified) { [bool]$script:PriorVerified } else { $false }
      try {
        Save-State @{ current = $swapFrom; previous = $keptPrevious; last_failed = $swapTo; verified = $keptVerified }
        Write-CycleLog "ROLLBACK (exception path): restored $($swapFrom.Substring(0,7)) after an error mid-swap: $($_.Exception.Message)"
      } catch {
        Write-CycleLog 'ROLLBACK (exception path): the restore succeeded but recording it FAILED -- the on-disk journal still shows the swap in flight and the next start will retry recovery from it'
      }
    } else {
      try {
        Save-State @{ current = $swapTo; previous = $swapFrom; last_failed = $swapTo; verified = $false; unresolved = "exception after swap from $($swapFrom.Substring(0,7)) to $($swapTo.Substring(0,7)) and the rollback could not be verified" }
        Write-CycleLog 'ROLLBACK FAILED (exception path): state marked UNRESOLVED -- a human must reconcile this rig'
      } catch {
        Write-CycleLog 'ROLLBACK FAILED (exception path) and recording UNRESOLVED failed too -- the on-disk journal still shows the swap in flight; a human must reconcile this rig before trusting it'
      }
    }
    exit 3
  }
  Write-CycleLog "STAND DOWN: unexpected error: $($_.Exception.Message)"
  exit 0
}
finally {
  if ($lockRole -eq 'owner') { Exit-Lock $LockPath }
}
