"""Build the customer Windows x64 MSIX from reviewed local release inputs."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import tomllib
import zipfile
from pathlib import Path, PureWindowsPath
from urllib.parse import urlsplit
from xml.sax.saxutils import quoteattr

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hearing_files import HEARING_FILES, HEARING_PREFIX  # noqa: E402
from meaning_files import MEANING_FILES, MEANING_PREFIX  # noqa: E402

APP = Path(__file__).resolve().parents[1]
TARGET = "x86_64-pc-windows-msvc"
MODEL = "models/athena.gguf"
RUNTIME = "runtime/llama-server.exe"
# PC-VOICE-1 + KOKORO-BOTH-APPS-1 (Kyle, 2026-12-12: "KOKORO must
# work"): Athena's Kokoro voice rides in every installer as the exact
# five pinned files under voice/kokoro/ (where
# src-tauri/src/speech_out.rs looks), each at its pinned SHA-256 - an
# inventory cannot approve a different voice, and an inventory with
# no voice is refused, never a system-voice installer.
# Same pins as prepare_windows.py / build_android.py /
# android_bundle.rs; tests/test_pc_voice.py pins every copy equal.
VOICE_FILES = {
    "model.onnx": (325560556, "b40f62b166ac8164b0627ef48a0b358eda0985e272fb03ef5252e7206305da11"),
    "voices.bin": (28200960, "1c5a5b983d3d50d8586d437a51f3faa2da7919ce76a013c081e65671a3447c29"),
    "tokens.txt": (687, "6ebb6bb288f20f3ae8d004d3c2ca27697da27c037d75e81a60e2a6a663f95425"),
    "lexicon-gb-en.txt": (6366635, "c4cbb37316f62210dff52718a7afcaae24f50c032cc75ab47ae67b831d1049e7"),
    "lexicon-us-en.txt": (5956885, "7daaab53a181be9885b853a8582bf1838186317e5dadacbcef9c426d6fa0da14"),
}
VOICE_PREFIX = "voice/kokoro/"


def build_features(inputs: dict) -> str:
    """Cargo features for the installer build: Kokoro is required in
    the package (reviewed_inputs refuses anything else) and voice
    files are dead weight unless the neural-voice engine is in the
    binary, so the feature is unconditional. sherpa-onnx-sys 2.0.3
    defaults to static linking on Windows (win-x64 static MT libs,
    read in its build.rs), so no sherpa/onnxruntime DLL is expected
    in the package; the Windows compile itself is still its own gate
    (council/handoffs/kokoro_windows_gate_2026-12-12.md)."""
    return "windows-msix,neural-voice"


def json_file(path: Path) -> dict:
    value = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(value, dict):
        raise ValueError(f"Expected a JSON object in {path.name}")
    return value


def digest(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def reviewed_inputs(app: Path, inventory: Path) -> dict[str, tuple[Path, str]]:
    manifest = json_file(app / "release/model-manifest.json")
    win = manifest["platforms"]["windows"]
    if (win["model_id"] != "qwen3.5-4b" or win["bundled_model_required"] is not True
            or win["delivery"] != "website_signed_installer"
            or win["license_review"] != "approved by release operator"):
        raise ValueError("Stage the reviewed Windows Qwen bundle with prepare_windows.py first")

    inputs = {}
    root = app / "src-tauri/resources"
    for kind, target, magic in (("model", MODEL, b"GGUF"), ("runtime", RUNTIME, b"MZ")):
        if win[f"{kind}_file"] != target:
            raise ValueError(f"Unexpected {kind} install path")
        source = root / target
        with source.open("rb") as stream:
            if stream.read(len(magic)) != magic:
                raise ValueError(f"Invalid staged {kind} format")
        inputs[target] = (source, win[f"{kind}_sha256"])

    entries = json_file(inventory).get("files")
    if not isinstance(entries, list):
        raise ValueError("Release inventory needs a files array")
    destinations = {name.casefold() for name in inputs}
    for entry in entries:
        name = entry["destination"]
        if not isinstance(name, str) or not name.startswith(("runtime/", "notices/", VOICE_PREFIX, HEARING_PREFIX, MEANING_PREFIX)):
            raise ValueError("Additional files must install under runtime/, notices/ or voice/kokoro/ (or voice/hearing/ or meaning/)")
        if name.startswith(VOICE_PREFIX):
            voice_name = name[len(VOICE_PREFIX):]
            if voice_name not in VOICE_FILES:
                raise ValueError(f"Not a pinned voice file: {name}")
            if not isinstance(entry["sha256"], str) or entry["sha256"].lower() != VOICE_FILES[voice_name][1]:
                raise ValueError(f"Voice file is not at its pinned SHA-256: {name}")
        if name.startswith(HEARING_PREFIX):
            pin = HEARING_FILES.get(name[len(HEARING_PREFIX):])
            if pin is None or str(entry["sha256"]).lower() != pin[1]:
                raise ValueError(f"Not a pinned speech recognition file: {name}")
        if name.startswith(MEANING_PREFIX):
            pin = MEANING_FILES.get(name[len(MEANING_PREFIX):])
            if pin is None or str(entry["sha256"]).lower() != pin[1]:
                raise ValueError(f"Not a pinned recall by meaning file: {name}")
        parts = name.split("/")
        if any(not re.fullmatch(r"[a-zA-Z0-9_+(). -]+", part) or part.endswith((" ", "."))
               or PureWindowsPath(part).is_reserved() for part in parts):
            raise ValueError(f"Invalid package destination: {name}")
        if name.casefold() in destinations:
            raise ValueError(f"Duplicate package destination: {name}")
        destinations.add(name.casefold())
        inputs[name] = (inventory.parent / entry["source"], entry["sha256"])

    staged_voice = {name[len(VOICE_PREFIX):] for name in inputs if name.startswith(VOICE_PREFIX)}
    if staged_voice != set(VOICE_FILES):
        raise ValueError("Kokoro is required: the voice ships as all five pinned files under voice/kokoro/ (prepare_reference_pc.py --voice writes them into the inventory)")
    staged_hearing = {name[len(HEARING_PREFIX):] for name in inputs if name.startswith(HEARING_PREFIX)}
    if staged_hearing not in (set(), set(HEARING_FILES)):
        raise ValueError("Speech recognition ships as all of its pinned files or none of them")
    staged_meaning = {name[len(MEANING_PREFIX):] for name in inputs if name.startswith(MEANING_PREFIX)}
    if staged_meaning not in (set(), set(MEANING_FILES)):
        raise ValueError("Recall by meaning ships as all of its pinned files or none of them")
    if not any(name.startswith("notices/") for name in inputs):
        raise ValueError("Include the redistribution notices for the selected artifacts")
    for name, (path, expected) in inputs.items():
        if not isinstance(expected, str) or not re.fullmatch(r"[0-9a-fA-F]{64}", expected):
            raise ValueError(f"Missing approved SHA-256 for {name}")
        if not path.is_file() or path.stat().st_size == 0 or digest(path) != expected.lower():
            raise ValueError(f"Missing or mismatched release file: {name}")
    return inputs


def app_version(app: Path) -> str:
    version = json_file(app / "src-tauri/tauri.conf.json")["version"]
    with (app / "src-tauri/Cargo.toml").open("rb") as stream:
        cargo_version = tomllib.load(stream)["package"]["version"]
    if version != cargo_version or version != json_file(app / "package.json")["version"]:
        raise ValueError("Set the same app version in Cargo, Tauri and package.json")
    if not re.fullmatch(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)", version):
        raise ValueError("Use a three-part stable release version for customer packages")
    if any(int(part) > 65535 for part in version.split(".")):
        raise ValueError("Version component exceeds the Windows package range")
    return version


def sdk_tools() -> tuple[Path, Path]:
    root = Path(os.environ["ProgramFiles(x86)"]) / "Windows Kits/10/bin"
    versions = sorted((p for p in root.iterdir() if re.fullmatch(r"\d+(\.\d+){3}", p.name)),
                      key=lambda p: tuple(map(int, p.name.split("."))), reverse=True)
    for version in versions:
        pack, sign = (version / "x64" / exe for exe in ("makeappx.exe", "signtool.exe"))
        if pack.is_file() and sign.is_file():
            return pack, sign
    raise ValueError("Install the x64 Windows SDK packaging and signing tools")


def verify_payload(package: Path, inputs: dict[str, tuple[Path, str]]) -> None:
    with zipfile.ZipFile(package) as archive:
        names = {}
        for info in archive.infolist():
            name = info.filename.replace("\\", "/").casefold()
            if name in names:
                raise ValueError(f"Duplicate package member: {info.filename}")
            names[name] = info
        for name, (_, expected) in inputs.items():
            member = names.get(name.casefold())
            if member is None:
                raise ValueError(f"Missing installer payload: {name}")
            with archive.open(member) as stream:
                actual = hashlib.file_digest(stream, "sha256").hexdigest()
            if actual != expected.lower():
                raise ValueError(f"Packaged file differs from its approved input: {name}")


def build(publisher: str, certificate: str, inventory: Path, timestamp: str | None) -> Path:
    if os.name != "nt":
        raise ValueError("Build the signed PC installer on Windows x64")
    if not publisher.strip() or not re.fullmatch(r"[0-9A-Fa-f]{40}", certificate):
        raise ValueError("Supply the certificate subject and store thumbprint of the Windows publisher")
    if timestamp and (urlsplit(timestamp).scheme != "https" or not urlsplit(timestamp).hostname):
        raise ValueError("Use an HTTPS RFC 3161 timestamp endpoint")
    release_manifest = APP / "release/model-manifest.json"
    initial_manifest = release_manifest.read_bytes()
    inputs = reviewed_inputs(APP, inventory.resolve())
    version = app_version(APP)
    pack, sign = sdk_tools()
    cli = APP / "node_modules/@tauri-apps/cli/tauri.js"
    if not cli.is_file():
        raise ValueError("Install the app's npm development dependencies before building")
    release = APP / "release/staged/windows"
    release.mkdir(parents=True, exist_ok=True)
    output = release / f"Athena-Aegis-{version}-windows-x64.msix"
    if output.exists():
        raise ValueError(f"This version already has a staged installer: {output.name}")

    # Build after reading the staged release manifest. Rust embeds its digests.
    # An explicit target directory also prevents selecting a stale host binary.
    env = os.environ.copy()
    target_dir = APP / "src-tauri/target"
    env["CARGO_TARGET_DIR"] = str(target_dir)
    subprocess.run(["node", cli, "build", "--no-bundle", "--features", build_features(inputs),
                    "--target", TARGET], cwd=APP, env=env, check=True)
    if release_manifest.read_bytes() != initial_manifest:
        raise ValueError("The release manifest changed while compiling the application")
    executable = target_dir / TARGET / "release/athena-aegis-app.exe"
    with tempfile.TemporaryDirectory(dir=release, prefix="pc-build-") as directory:
        work = Path(directory)
        subprocess.run(["node", cli, "icon", APP / "src-tauri/icons/icon.png",
                        "--output", work / "icons"], cwd=APP, check=True)
        manifest = work / "AppxManifest.xml"
        template = (APP / "release/pc-manifest.xml").read_text(encoding="utf-8")
        manifest.write_text(template.replace('"PUBLISHER"', quoteattr(publisher))
                            .replace('"VERSION"', quoteattr(version + ".0")), encoding="utf-8")
        files = {name: path for name, (path, _) in inputs.items()}
        files.update({"AppxManifest.xml": manifest, "AthenaAegis.exe": executable})
        for logo in ("StoreLogo.png", "Square150x150Logo.png", "Square44x44Logo.png"):
            files["Assets/" + logo] = work / "icons" / logo
        mapping = work / "mapping.txt"
        lines = ["[Files]"]
        for name, path in files.items():
            lines.append(f'"{path.resolve(strict=True)}" "{PureWindowsPath(name)}"')
        mapping.write_text("\n".join(lines) + "\n", encoding="utf-8-sig")
        candidate = work / output.name
        subprocess.run([pack, "pack", "/f", mapping, "/p", candidate, "/h", "SHA256"], check=True)
        signing = [sign, "sign", "/fd", "SHA256", "/sha1", certificate]
        if timestamp:
            signing.extend(["/tr", timestamp, "/td", "SHA256"])
        subprocess.run([*signing, candidate], check=True)
        subprocess.run([sign, "verify", "/pa", candidate], check=True)
        verify_payload(candidate, {**inputs, "AthenaAegis.exe": (executable, digest(executable))})
        # A successful Windows rename is atomic and refuses an existing target.
        candidate.rename(output)
    return output


def main() -> int:
    parser = argparse.ArgumentParser(description="Build the customer Windows installer with local Qwen")
    parser.add_argument("--publisher", required=True, help="Exact Subject DN of the Windows signing certificate")
    parser.add_argument("--certificate", required=True, help="CurrentUser/My certificate thumbprint")
    parser.add_argument("--inventory", type=Path, required=True, help="Approved notices and runtime dependencies")
    parser.add_argument("--timestamp-url", help="Release operator's RFC 3161 timestamp service")
    args = parser.parse_args()
    try:
        result = build(args.publisher, args.certificate, args.inventory, args.timestamp_url)
    except (OSError, KeyError, TypeError, ValueError, zipfile.BadZipFile, subprocess.CalledProcessError) as exc:
        parser.exit(2, f"PC installer build failed: {exc}\n")
    print(f"{result}\nSHA-256 {digest(result)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
