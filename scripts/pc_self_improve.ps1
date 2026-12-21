<#
.SYNOPSIS
  One Athena self-improvement cycle on Kyle's PC (PC-SELF-IMPROVE-1):
  propose and gate in staging; publish -- or hand the publish to the
  dev cycle that owns the lock.

.DESCRIPTION
  Third rewrite, after Sol's DEV-EDITION-1-REVERIFY-2 review.

  Exit codes are a contract the dev cycle acts on:
    0 = completed (published, handed off, or a gate decision --
        including a gate REJECTING an adoption, which is Athena
        working as designed);
    2 = expected skip (lock held, PC busy, model offline, dirty
        clone -- nothing was attempted);
    3 = failure (a gate command failed, staging/commit/publish
        failed, the gates touched unexpected paths).

  Lock and publication (Sol finding 2): a guest admitted under a
  parent's lock used to keep publishing after the parent died.
  Now the child NEVER publishes as a guest. Run by the dev cycle
  it receives -ParentPid, -StagingPath and -HandoffPath: it
  validates that the lock owner is exactly that live parent,
  stages and gates its work, commits, and writes a handoff file.
  The PARENT -- whose lock handle covers the whole operation --
  performs the push and the staging cleanup. A standalone run
  owns the lock itself and publishes under its own handle.

  Tested-tree identity (Sol finding 3): clean porcelain after a
  commit does not prove the commit holds the tested content. The
  explicit adoption/record paths are staged FIRST, the index tree
  hash is recorded, tests and the eval gate run, and after
  committing, HEAD's tree hash must equal the recorded one before
  anything is published or handed off.
#>
[CmdletBinding()]
param(
  [string]$RepoPath = (Join-Path $env:USERPROFILE 'AthenaDev'),
  [string]$LogPath  = (Join-Path $env:USERPROFILE 'athena-self-improve.log'),
  [string]$LockPath = (Join-Path $env:USERPROFILE 'athena-dev.lock'),
  [int]$ParentPid = 0,
  [string]$StagingPath = '',
  [string]$HandoffPath = '',
  [string]$HandoffToken = '',
  [switch]$SkipIdleCheck
)

$ErrorActionPreference = 'Stop'
if (-not $StagingPath) { $StagingPath = "$RepoPath-staging-$PID" }
$HandoffMode = $ParentPid -gt 0
$script:NativeOut = @()
$script:LockStream = $null

function Write-CycleLog([string]$Message) {
  $line = '{0} [self-improve] {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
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

# JS-GATE-1, publish half: the dev cycle gates every path that can
# mark a revision verified, but an adoption here still published
# behind Python and evals only, so a JS-red staging tree could be
# committed and pushed to main even though it could no longer be
# activated. This is the dev cycle's helper verbatim -- the scripts
# are standalone, and the contract tests pin the copies identical.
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

function Get-LockOwnerPid([string]$Path) {
  $ownerFile = "$Path.owner.json"
  if (-not (Test-Path $ownerFile)) { return $null }
  try {
    $owner = Get-Content $ownerFile -Raw | ConvertFrom-Json
    return [int]$owner.pid
  } catch { return $null }
}

$lockRole = $null
try {
  if ($HandoffMode) {
    # Guest admission is bound to the ACTUAL invoking parent: the
    # lock owner must be that parent, alive, right now.
    $ownerPid = Get-LockOwnerPid $LockPath
    if ($ownerPid -ne $ParentPid -or -not (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue)) {
      Write-CycleLog 'skip: handoff mode but the lock owner is not the invoking parent'
      exit 2
    }
    $lockRole = 'guest'
  } else {
    $lockRole = Enter-Lock $LockPath
    if ($lockRole -ne 'owner') {
      Write-CycleLog "skip: the cycle lock is not free (role: $lockRole)"
      exit 2
    }
  }

  if (-not (Test-Path (Join-Path $RepoPath '.git'))) {
    Write-CycleLog "FAILURE: no Athena clone at $RepoPath (run install_dev_edition.ps1 first)"
    exit 3
  }

  if (-not $SkipIdleCheck) {
    Push-Location $RepoPath
    try { $idleExit = Invoke-Native 'python' @('scripts/check_windows_idle.py') }
    finally { Pop-Location }
    if ($idleExit -ne 0) {
      Write-CycleLog "skip: PC not idle for 10 minutes (idle check exit $idleExit)"
      exit 2
    }
  }

  if ((Invoke-Git $RepoPath @('status', '--porcelain')) -ne 0 -or $script:NativeOut) {
    Write-CycleLog 'skip: managed clone is dirty or unreadable; leaving it untouched'
    exit 2
  }
  if ((Invoke-Git $RepoPath @('fetch', '--quiet', 'origin', 'main')) -ne 0) {
    Write-CycleLog 'FAILURE: git fetch failed'
    exit 3
  }
  if ((Invoke-Git $RepoPath @('rev-parse', 'origin/main')) -ne 0) {
    Write-CycleLog 'FAILURE: could not read origin/main'
    exit 3
  }
  $baseSha = "$($script:NativeOut)".Trim()

  $null = Invoke-Git $RepoPath @('worktree', 'prune')
  if ((Invoke-Git $RepoPath @('worktree', 'add', '--detach', $StagingPath, $baseSha, '--quiet')) -ne 0) {
    $null = Invoke-Git $RepoPath @('worktree', 'remove', '--force', $StagingPath)
    $null = Invoke-Git $RepoPath @('worktree', 'prune')
    Write-CycleLog 'FAILURE: could not create the staging worktree (creation debris removal attempted)'
    exit 3
  }

  try {
    Push-Location $StagingPath
    try { $doctorExit = Invoke-Native 'python' @('-m', 'athena', 'doctor') }
    finally { Pop-Location }
    if ($doctorExit -ne 0) {
      Write-CycleLog 'skip: athena doctor not green in staging (model offline?)'
      exit 2
    }

    $gateScript = Join-Path $RepoPath 'scripts/eval_gate.py'
    $baselineFile = Join-Path $env:TEMP "athena-eval-baseline-$PID.json"
    if ((Invoke-Native 'python' @($gateScript, 'snapshot', '--out', $baselineFile, '--repo', $StagingPath)) -ne 0) {
      Write-CycleLog 'FAILURE: could not snapshot the eval baseline'
      exit 3
    }

    Push-Location $StagingPath
    try {
      $improveExit = Invoke-Native 'python' @('-m', 'athena', 'improve')
      $labExit = 0
      if ($improveExit -eq 0) { $labExit = Invoke-Native 'python' @('-m', 'athena', 'lab') }
    } finally { Pop-Location }
    if ($improveExit -ne 0 -or $labExit -ne 0) {
      Write-CycleLog "FAILURE: a gate command failed (improve exit $improveExit, lab exit $labExit); partial writes are discarded with staging"
      exit 3
    }

    if ((Invoke-Git $StagingPath @('status', '--porcelain')) -ne 0) {
      Write-CycleLog 'FAILURE: could not read the staging status'
      exit 3
    }
    $changedPaths = @($script:NativeOut | ForEach-Object { "$_".Substring(3).Trim() })
    if (-not $changedPaths) {
      Write-CycleLog 'cycle complete: gates adopted nothing, no records written'
      exit 0
    }
    $adoptionFiles = @('data/playbook.json', 'lab/subject.py')
    $recordFiles = @('data/lessons.jsonl')
    $adopted = @($changedPaths | Where-Object { $adoptionFiles -contains $_ })
    $records = @($changedPaths | Where-Object { $recordFiles -contains $_ })
    $unknown = @($changedPaths | Where-Object { ($adoptionFiles + $recordFiles) -notcontains $_ })
    if ($unknown) {
      Write-CycleLog "FAILURE: gates touched unexpected paths ($($unknown -join ', ')); nothing committed"
      exit 3
    }

    # Stage the explicit paths FIRST, then pin the tested tree:
    # the index tree hash is the identity tests + gate judge, and
    # the commit must reproduce it exactly.
    $toStage = @($adopted) + @($records)
    foreach ($path in $toStage) {
      if ((Invoke-Git $StagingPath @('add', '--', $path)) -ne 0) {
        Write-CycleLog "FAILURE: could not stage $path"
        exit 3
      }
    }
    if ((Invoke-Git $StagingPath @('write-tree')) -ne 0) {
      Write-CycleLog 'FAILURE: could not record the staged tree'
      exit 3
    }
    $testedTree = "$($script:NativeOut)".Trim()

    if ($adopted) {
      $testLog = Join-Path $env:TEMP "athena-self-improve-tests-$PID.txt"
      Push-Location $StagingPath
      try { $testsExit = Invoke-Native 'python' @('-m', 'unittest', 'discover', '-s', 'tests') $testLog }
      finally { Pop-Location }
      if ($testsExit -ne 0) {
        Write-CycleLog "gate decision: adoption REJECTED by the Python suite in staging (tests exit $testsExit)"
        exit 0
      }
      # Same Python -> JS -> eval order as the dev cycle's candidate
      # gate, and all of it before the commit: a red JS suite
      # produces no commit for the handoff or the standalone push.
      $jsLog = Join-Path $env:TEMP "athena-self-improve-js-$PID.txt"
      $jsExit = Invoke-JsSuite $StagingPath $jsLog
      if ($jsExit -eq 127) {
        # Missing npm or app directory is infrastructure, like the
        # eval gate's exit 2 below: a FAILURE, not a rejection.
        Write-CycleLog "FAILURE: the JS suite could not run (exit $jsExit; reason in $jsLog)"
        exit 3
      }
      if ($jsExit -ne 0) {
        Write-CycleLog "gate decision: adoption REJECTED by the app JS suite in staging (js suite exit $jsExit)"
        exit 0
      }
      $gateCheckExit = Invoke-Native 'python' @($gateScript, 'check', '--baseline', $baselineFile, '--repo', $StagingPath)
      if ($gateCheckExit -eq 1) {
        Write-CycleLog 'gate decision: adoption REJECTED by the eval gate (score regression vs staging baseline)'
        exit 0
      }
      if ($gateCheckExit -ne 0) {
        # eval_gate exit 2 = the gate itself could not run
        # (infrastructure), which is a FAILURE, not a rejection.
        Write-CycleLog "FAILURE: the eval gate could not run (exit $gateCheckExit)"
        exit 3
      }
      $summary = 'Python + JS suites green, eval gate clean'
    } else {
      $summary = 'cycle record only (lessons)'
    }

    $message = if ($adopted) { "PC self-improve cycle: gate adoption ($summary)" } else { 'PC self-improve cycle: gate records (lessons only)' }
    if ((Invoke-Git $StagingPath @('commit', '--quiet', '-m', $message)) -ne 0) {
      Write-CycleLog 'FAILURE: commit failed in staging'
      exit 3
    }
    if ((Invoke-Git $StagingPath @('rev-parse', 'HEAD^{tree}')) -ne 0) {
      Write-CycleLog 'FAILURE: could not read the committed tree'
      exit 3
    }
    if ("$($script:NativeOut)".Trim() -ne $testedTree) {
      Write-CycleLog 'FAILURE: the committed tree differs from the tested tree -- not publishing'
      exit 3
    }
    if ((Invoke-Git $StagingPath @('status', '--porcelain')) -ne 0 -or $script:NativeOut) {
      Write-CycleLog 'FAILURE: staging is not clean after commit -- not publishing'
      exit 3
    }
    if ((Invoke-Git $StagingPath @('rev-parse', 'HEAD')) -ne 0) {
      Write-CycleLog 'FAILURE: could not read the staged commit'
      exit 3
    }
    $commitSha = "$($script:NativeOut)".Trim()

    if ($HandoffMode) {
      # The parent publishes under its own lock handle and cleans
      # staging up. A guest never pushes.
      @{ commit = $commitSha; tree = $testedTree; summary = $summary; staging = $StagingPath; token = $HandoffToken } |
        ConvertTo-Json | Set-Content -Path $HandoffPath -Encoding UTF8
      Write-CycleLog "handed off $($commitSha.Substring(0,7)) ($summary) to the dev cycle for publication"
      exit 0
    }

    # Standalone: publish the exact verified commit under our own
    # lock -- never "whatever main holds".
    if ((Invoke-Git $RepoPath @('fetch', '--quiet', 'origin', 'main')) -ne 0) {
      Write-CycleLog 'FAILURE: re-fetch before push failed; commit kept in the object store'
      exit 3
    }
    if ((Invoke-Git $StagingPath @('rev-parse', 'HEAD~1')) -ne 0) {
      Write-CycleLog 'FAILURE: could not read the commit parent'
      exit 3
    }
    $parentSha = "$($script:NativeOut)".Trim()
    if ((Invoke-Git $RepoPath @('rev-parse', 'origin/main')) -ne 0) {
      Write-CycleLog 'FAILURE: could not re-read origin/main'
      exit 3
    }
    if ("$($script:NativeOut)".Trim() -ne $parentSha) {
      Write-CycleLog 'FAILURE: origin/main moved since staging; commit kept in the object store for a human'
      exit 3
    }
    if ((Invoke-Git $StagingPath @('push', 'origin', "${commitSha}:main")) -ne 0) {
      Write-CycleLog 'FAILURE: push failed; commit kept in the object store for a human'
      exit 3
    }
    if ((Invoke-Git $StagingPath @('ls-remote', 'origin', 'main')) -ne 0) {
      Write-CycleLog 'FAILURE: push unverified; could not read the remote ref from the staging checkout'
      exit 3
    }
    $remoteSha = ("$($script:NativeOut)" -split '\s+')[0]
    if ($remoteSha -ne $commitSha) {
      Write-CycleLog 'FAILURE: push unverified; remote main is not the pushed commit'
      exit 3
    }
    Write-CycleLog "published $($commitSha.Substring(0,7)) ($summary) -- activation is the dev cycle's job, gated against the live baseline"
    exit 0
  }
  finally {
    if (-not $HandoffMode) {
      if ((Invoke-Git $RepoPath @('worktree', 'remove', '--force', $StagingPath)) -ne 0) {
        Write-CycleLog "WARNING: staging worktree cleanup failed for $StagingPath - debris for a human"
      }
      $null = Invoke-Git $RepoPath @('worktree', 'prune')
    }
  }
}
catch {
  Write-CycleLog "FAILURE: unexpected error: $($_.Exception.Message)"
  exit 3
}
finally {
  if ($lockRole -eq 'owner') { Exit-Lock $LockPath }
}
