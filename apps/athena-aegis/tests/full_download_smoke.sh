#!/bin/bash
# BUNDLE-1 proof on Linux with Wine (wine32 and wine64) and 7z; needs 9 GB free:
#   tests/full_download_smoke.sh release/staged/full/Athena-<version>-windows-x64-full.iso
# Unpacks the disc image, installs silently from it and checks that every
# starter file arrived with its pinned hash. It proves the package, not Windows.
[ -n "${ATHENA_CLEAN:-}" ] || exec env -i ATHENA_CLEAN=1 PATH="$PATH" bash "$0" "$@"
set -euo pipefail
image=$(realpath "$1"); here=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d -p "$(dirname "$image")"); trap 'WINEPREFIX=$work/p wineserver -k 2>/dev/null || true; rm -rf "$work"' EXIT
export HOME=$work WINEPREFIX=$work/p WINEDEBUG=-all WINEDLLOVERRIDES="mscoree,mshtml="
7z x -bd -o"$work/disc" "$image" >/dev/null
wineboot -i >/dev/null 2>&1; wineserver -w
# Say WebView2 is there: Microsoft's installer does not run in Wine.
wine reg add 'HKCU\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}' /v pv /t REG_SZ /d 130.0.0.0 /f >/dev/null
local=$(echo "$WINEPREFIX"/drive_c/users/*/AppData/Local | tr ' ' '\n' | grep -v Public | head -1)
wine "$work/disc/Install Athena.exe" /S; wineserver -w
python3 - "$here/src-tauri/packs.json" "$local/com.kshot.athenaaegissystems" <<'P'
import hashlib, json, pathlib, sys
data, count = pathlib.Path(sys.argv[2]), 0
for pack in json.load(open(sys.argv[1]))["packs"]:
    if not pack["starter"]: continue
    for f in pack["files"]:
        with (data / pack["folder"] / f["name"]).open("rb") as stream:
            assert hashlib.file_digest(stream, "sha256").hexdigest() == f["sha256"], f["name"]
        count += 1
assert not list(data.rglob("*.part"))
print(f"{count} files are in place and match their pins; nothing is left to download")
P
# A damaged disc still installs the app, and says so instead of keeping bad files.
rm -rf "$local/com.kshot.athenaaegissystems"; echo broken > "$work/disc/athena-files/voice/kokoro/tokens.txt"
wine "$work/disc/Install Athena.exe" /S; wineserver -w
[ ! -e "$local/com.kshot.athenaaegissystems/voice/kokoro/tokens.txt" ] && [ -e "$local/com.kshot.athenaaegissystems/meaning/tokenizer.json" ] && [ -e "$local/Athena Aegis Systems/athena-aegis-app.exe" ] \
  && echo "a damaged file is left out and the rest still goes in"
