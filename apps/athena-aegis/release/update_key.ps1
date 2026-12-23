# The owner's two steps with Athena's update key (FRIENDS-1). ASCII only: Windows
# PowerShell 5.1 reads this file in the PC's own code page.
#
#   update_key.ps1 -Step make    once, before the first installer that people get
#   update_key.ps1 -Step sign    for every version, after it is built and tried
#
# The private key stays in -Folder, outside the repository. Only the public half
# leaves it (-PublicTo). The password is typed by the owner, never saved, and
# never written on a command line.
param(
    [Parameter(Mandatory)][ValidateSet('make', 'sign')][string]$Step,
    [string]$Folder = (Join-Path $env:USERPROFILE 'Athena update key'),
    [string]$PublicTo,
    [string]$Installer
)
$ErrorActionPreference = 'Stop'
$app = Split-Path $PSScriptRoot
$key = Join-Path $Folder 'athena-update.key'
$tauri = Join-Path $app 'node_modules\@tauri-apps\cli\tauri.js'
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { $node = Join-Path $env:ProgramFiles 'nodejs\node.exe' }
foreach ($needed in $node, $tauri) { if (-not (Test-Path $needed)) { Write-Host "This is missing: $needed"; exit 2 } }

function Share-PublicHalf {
    if (-not $PublicTo) { return }
    Copy-Item "$key.pub" $PublicTo -Force
    Write-Host "The public half was copied to $PublicTo. It is safe to share."
}

if ($Step -eq 'make') {
    if (Test-Path $key) {
        Write-Host "You already have an update key in $Folder. Nothing was changed."
        Share-PublicHalf
        exit 0
    }
    Write-Host "This makes the key that lets your friends' Athena update herself."
    Write-Host ''
    Write-Host 'Choose a password for it and keep it in your password manager. You type it'
    Write-Host 'again for every new version. Nothing shows while you type: that is normal.'
    Write-Host 'It asks for the same password twice.'
    Write-Host ''
    New-Item -ItemType Directory -Force $Folder | Out-Null
    # Tauri asks for the password itself. Its own closing text is for programmers.
    & $node $tauri signer generate -w $key | Out-Null
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $key) -or -not (Test-Path "$key.pub")) {
        Write-Host 'No key was made. Close this window and start again.'
        exit 1
    }
    Write-Host ''
    Write-Host "Done. Your key is in $Folder"
    Share-PublicHalf
    Write-Host ''
    Write-Host 'Now copy that folder to a USB stick and keep it somewhere safe.'
    Write-Host 'If the key or its password is lost, Athena on your friends'' PCs can never'
    Write-Host 'update herself again. Never send anyone the file athena-update.key.'
    exit 0
}

if (-not (Test-Path $key)) { Write-Host "There is no update key in $Folder yet. Make it first."; exit 2 }
if (-not $Installer) {
    $found = @(Get-ChildItem (Join-Path $app 'release\staged\easy') -Filter '*-setup.exe' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending)
    if (-not $found) { Write-Host 'There is no installer to sign. Build it first.'; exit 2 }
    $Installer = $found[0].FullName
}
$version = (Get-Content (Join-Path $app 'src-tauri\tauri.conf.json') -Raw | ConvertFrom-Json).version
if ((Split-Path $Installer -Leaf) -notlike "*-$version-*") { Write-Host "$Installer is not version $version."; exit 2 }
$file = Get-Item $Installer
Write-Host "You are about to sign Athena $version."
Write-Host "Built $($file.LastWriteTime), $([math]::Round($file.Length / 1MB)) MB"
Write-Host "SHA-256 $((Get-FileHash $Installer -Algorithm SHA256).Hash.ToLower())"
Write-Host ''
Write-Host "Your signature lets your friends' Athena accept this version. Nothing is published by it."
Write-Host ''
$signature = "$Installer.sig"
Remove-Item $signature -ErrorAction SilentlyContinue
try {
    foreach ($try in 1..3) {
        $typed = Read-Host 'Password of the update key' -AsSecureString
        $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = (New-Object Net.NetworkCredential('', $typed)).Password
        # What a program says on its error stream is not an error of this script.
        $ErrorActionPreference = 'Continue'
        & $node $tauri signer sign -f $key --app-version $version $Installer 2>&1 | Out-Null
        $code = $LASTEXITCODE
        $ErrorActionPreference = 'Stop'
        if ($code -eq 0 -and (Test-Path $signature)) {
            Write-Host "Done. Athena $version is signed."
            exit 0
        }
        Write-Host 'That did not work. Most likely it was not the right password.'
    }
} finally { Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD -ErrorAction SilentlyContinue }
Write-Host 'Nothing was signed.'
exit 1
