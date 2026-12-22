#!/bin/bash
# INSTALL-1 packaging proof on Linux with Wine (wine32 and wine64) and binutils (objdump):
#   tests/easy_installer_smoke.sh release/staged/easy/Athena-<version>-windows-x64-setup.exe
# Installs silently, checks every engine file against its pin and its libraries,
# updates over a damaged copy and uninstalls. It proves the package, not Windows
# itself: the app window needs WebView2, and the engine does not run in Wine.
# Wine is sensitive to the caller's environment, so it gets a clean one.
[ -n "${ATHENA_CLEAN:-}" ] || exec env -i ATHENA_CLEAN=1 PATH="$PATH" bash "$0" "$@"
set -euo pipefail
setup=$(realpath "$1"); here=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d); trap 'WINEPREFIX=$work/p wineserver -k 2>/dev/null || true; rm -rf "$work"' EXIT
export HOME=$work WINEPREFIX=$work/p WINEDEBUG=-all WINEDLLOVERRIDES="mscoree,mshtml="
wineboot -i >/dev/null 2>&1; wineserver -w
# Say WebView2 is there, so nothing is fetched during the test.
wine reg add 'HKCU\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}' /v pv /t REG_SZ /d 130.0.0.0 /f >/dev/null
local=$(echo "$WINEPREFIX"/drive_c/users/*/AppData/Local | tr ' ' '\n' | grep -v Public | head -1)
app="$local/Athena Aegis Systems"; data="$local/com.kshot.athenaaegissystems"
check() { python3 - "$here/src-tauri/runtime.json" "$app" <<'P'
import hashlib, json, pathlib, sys
app = pathlib.Path(sys.argv[2])
pins = [f for s in json.load(open(sys.argv[1]))["sources"] for f in s["files"]]
bad = [f["name"] for f in pins if hashlib.sha256((app / "runtime" / f["name"]).read_bytes()).hexdigest() != f["sha256"]]
extra = {p.name for p in (app / "runtime").iterdir()} - {f["name"] for f in pins}
large = [p.name for p in app.rglob("*") if p.suffix in (".gguf", ".onnx")]
assert not bad and not extra and not large, (bad, extra, large)
assert (app / "athena-aegis-app.exe").is_file() and (app / "notices/LICENSE").is_file()
print(f"{len(pins)} engine files match their pins")
P
}
wine "$setup" /S; wineserver -w; check
# A clean PC has only Windows' own libraries: the rest must be in the folder.
needs=$(cd "$app/runtime" && objdump -p ./*.dll ./*.exe | sed -n 's/.*DLL Name: //p' | tr A-Z a-z | sort -u \
  | grep -vE '^(api-ms-win-|kernel32|advapi32|crypt32|ws2_32|psapi|user32|shell32|ole32|vulkan-1)' || true)
for dll in $needs; do [ -e "$app/runtime/$dll" ] || { echo "the engine needs $dll, which is not in the package"; exit 1; }; done
echo "the engine needs nothing a clean PC lacks (vulkan-1 only for a graphics card; without it she runs on the processor)"
mkdir -p "$data/models"; echo keep > "$data/models/brain.gguf"
echo old > "$app/runtime/ggml.dll"
wine "$setup" /S /UPDATE; wineserver -w; check
[ "$(cat "$data/models/brain.gguf")" = keep ] && echo "an update replaces the app and leaves the downloads"
wine "$app/uninstall.exe" /S; sleep 3; wineserver -w
[ ! -e "$app/athena-aegis-app.exe" ] && [ -e "$data/models/brain.gguf" ] && echo "a silent uninstall removes the app and leaves the owner's data"
