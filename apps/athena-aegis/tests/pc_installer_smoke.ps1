# Run only on a disposable Windows runner. All signing material is local to
# this test and the package contains a synthetic GGUF, never a release.
# KOKORO-BOTH-APPS-1: the voice cannot be synthetic - the installer
# admits voice/kokoro only at the real pinned SHA-256 values - so this
# smoke uses the real Kokoro files: ATHENA_KOKORO_DIR if set, else the
# upstream archive downloaded into the temp folder (the per-file pins
# in build_pc_installer.py are the trust, never the URL). That also
# makes this smoke compile the neural-voice engine on Windows.
$ErrorActionPreference = 'Stop'
$app = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$tmp = Join-Path $env:RUNNER_TEMP ('athena-msix-' + [Guid]::NewGuid())
$cert = Get-Item "Cert:\CurrentUser\My\$env:PC_TEST_SIGNER"
$manifestPath = Join-Path $app 'release/model-manifest.json'
$originalManifest = [IO.File]::ReadAllBytes($manifestPath)
New-Item -ItemType Directory $tmp | Out-Null
Push-Location $app
try {
    $model = Join-Path $app 'src-tauri/resources/models/athena.gguf'
    $runtime = Join-Path $app 'src-tauri/resources/runtime/llama-server.exe'
    New-Item -ItemType Directory (Split-Path $model),(Split-Path $runtime) -Force | Out-Null
    New-Item -ItemType File $model | Out-Null
    fsutil sparse setflag $model
    if ($LASTEXITCODE) { throw 'Could not create a sparse test model' }
    $stream = [IO.File]::OpenWrite($model)
    try {
        $header = [Text.Encoding]::ASCII.GetBytes('GGUF')
        $stream.Write($header, 0, $header.Length)
        $stream.SetLength(4294967296L + 4096L)
    } finally { $stream.Dispose() }
    Copy-Item "$env:SystemRoot/System32/where.exe" $runtime
    $modelHash = (Get-FileHash $model).Hash.ToLowerInvariant()
    $manifest = Get-Content $manifestPath -Raw | ConvertFrom-Json
    $manifest.platforms.windows.model_sha256 = $modelHash
    $manifest.platforms.windows.runtime_sha256 = (Get-FileHash $runtime).Hash.ToLowerInvariant()
    $manifest.platforms.windows.license_review = 'approved by release operator'
    $manifest | ConvertTo-Json -Depth 20 | Set-Content $manifestPath -Encoding utf8NoBOM

    $voiceDir = $env:ATHENA_KOKORO_DIR
    if (-not $voiceDir) {
        $archive = Join-Path $tmp 'kokoro-multi-lang-v1_0.tar.bz2'
        & curl.exe -fL --retry 2 -o $archive 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2'
        if ($LASTEXITCODE) { throw 'Could not download the Kokoro voice archive' }
        & tar.exe -xf $archive -C $tmp
        if ($LASTEXITCODE) { throw 'Could not extract the Kokoro voice archive' }
        $voiceDir = Join-Path $tmp 'kokoro-multi-lang-v1_0'
    }
    $voiceEntries = @('model.onnx','voices.bin','tokens.txt','lexicon-gb-en.txt','lexicon-us-en.txt') |
        ForEach-Object {
            $file = Join-Path $voiceDir $_
            if (!(Test-Path $file -PathType Leaf)) { throw "Kokoro voice file missing: $file" }
            @{source=$file; destination="voice/kokoro/$_"; sha256=(Get-FileHash $file).Hash}
        }

    $notice = Join-Path $tmp 'NOTICE.txt'
    Set-Content $notice 'Fixture data only. This payload cannot run inference.'
    $dll = "$env:SystemRoot/System32/version.dll"
    $inventory = Join-Path $tmp 'inventory.json'
    @{files=@(
        @{source=$notice; destination='notices/NOTICE.txt'; sha256=(Get-FileHash $notice).Hash},
        @{source=$dll; destination='runtime/version.dll'; sha256=(Get-FileHash $dll).Hash}
    ) + $voiceEntries} | ConvertTo-Json -Depth 4 | Set-Content $inventory -Encoding utf8NoBOM

    npm run desktop:build -- --publisher $cert.Subject --certificate $cert.Thumbprint --inventory $inventory
    if ($LASTEXITCODE) { throw 'Standard PC build failed' }
    $out = @(Get-ChildItem 'release/staged/windows/*.msix')
    if ($out.Count -ne 1) { throw 'Expected exactly one Windows installer' }

    $sdk = Get-ChildItem "${env:ProgramFiles(x86)}/Windows Kits/10/bin" -Directory |
        Where-Object { $_.Name -match '^\d+(\.\d+){3}$' -and (Test-Path (Join-Path $_.FullName 'x64/makeappx.exe')) } |
        Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
    $unpacked = Join-Path $tmp 'unpacked'
    & (Join-Path $sdk.FullName 'x64/makeappx.exe') unpack /p $out[0].FullName /d $unpacked
    if ($LASTEXITCODE) { throw 'SDK could not unpack the signed MSIX' }
    $installedModel = Get-Item (Join-Path $unpacked 'models/athena.gguf')
    if ($installedModel.Length -ne 4294971392L -or (Get-FileHash $installedModel.FullName).Hash.ToLowerInvariant() -ne $modelHash) {
        throw 'The full-size-boundary fixture did not survive packaging'
    }
    foreach ($file in 'AthenaAegis.exe','runtime/llama-server.exe','runtime/version.dll','notices/NOTICE.txt',
             'voice/kokoro/model.onnx','voice/kokoro/voices.bin','voice/kokoro/tokens.txt',
             'voice/kokoro/lexicon-gb-en.txt','voice/kokoro/lexicon-us-en.txt') {
        if (!(Test-Path (Join-Path $unpacked $file) -PathType Leaf)) { throw "Missing installed path: $file" }
    }
    Write-Output 'Signed PC package verified and unpacked with 4294971392 model bytes, native app (neural-voice), runtime, dependency, notice and the five pinned Kokoro voice files.'

    # Exercise Windows package registration with the disposable publisher.
    Import-Module Appx -UseWindowsPowerShell
    $packageName = 'AthenaAegisSystems.Desktop'
    $publisher = $cert.Subject
    $identity = ([xml](Get-Content (Join-Path $unpacked 'AppxManifest.xml') -Raw)).Package.Identity
    if (@(Get-AppxPackage -Name $packageName | Where-Object Publisher -eq $publisher).Count) {
        throw 'The disposable fixture publisher already has an installed package'
    }
    try {
        Add-AppxPackage -Path $out[0].FullName
        $registered = @(Get-AppxPackage -Name $packageName | Where-Object Publisher -eq $publisher)
        if ($registered.Count -ne 1 -or $registered[0].Version.ToString() -ne $identity.Version -or
            $registered[0].Architecture.ToString() -ne 'X64') {
            throw 'Windows did not register the expected signed x64 package'
        }
        Write-Output 'Windows installed and registered the signed x64 fixture with the expected publisher and version.'
    } finally {
        Get-AppxPackage -Name $packageName | Where-Object Publisher -eq $publisher |
            ForEach-Object { Remove-AppxPackage -Package $_.PackageFullName }
    }
} finally {
    Pop-Location
    [IO.File]::WriteAllBytes($manifestPath, $originalManifest)
    Remove-Item $tmp -Recurse -Force
}
