#!/usr/bin/env python3
"""Prepare a fail-closed Tauri signed-update configuration for a staged release.

The Tauri public key is supplied by the release operator. Never generate a
production key inside CI, commit its private half, or use a placeholder key.
This script refuses to configure signed updates until the separately approved
Qwen model and llama.cpp runtime are present and hash-verified.
KOKORO-BOTH-APPS-1: the five pinned Kokoro voice files must also be
staged and mapped in the release config - a stale voiceless staging
can never become a signed release.
"""
from __future__ import annotations
import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "src-tauri"
MANIFEST = ROOT / "release" / "model-manifest.json"
ENDPOINT = "https://athenaaegissystems.com/updates/windows/stable/latest.json"
# Same pins as prepare_windows.py / build_pc_installer.py /
# build_android.py; tests/test_pc_voice.py pins every copy equal.
VOICE_FILES = {
    "model.onnx": (325560556, "b40f62b166ac8164b0627ef48a0b358eda0985e272fb03ef5252e7206305da11"),
    "voices.bin": (28200960, "1c5a5b983d3d50d8586d437a51f3faa2da7919ce76a013c081e65671a3447c29"),
    "tokens.txt": (687, "6ebb6bb288f20f3ae8d004d3c2ca27697da27c037d75e81a60e2a6a663f95425"),
    "lexicon-gb-en.txt": (6366635, "c4cbb37316f62210dff52718a7afcaae24f50c032cc75ab47ae67b831d1049e7"),
    "lexicon-us-en.txt": (5956885, "7daaab53a181be9885b853a8582bf1838186317e5dadacbcef9c426d6fa0da14"),
}

def _sha(value: object) -> bool:
    return isinstance(value, str) and re.fullmatch(r"[0-9a-fA-F]{64}", value) is not None

def prepare(public_key: Path, output: Path | None = None) -> dict:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    # A structurally malformed manifest (a non-object document, a
    # wrong-typed "platforms"/"windows") is a refusal in the same
    # ValueError family as missing hashes - never a raw AttributeError
    # from .get chains on a non-object (CLI-RELEASE-2; main's refusal
    # does not catch AttributeError). Malformed JSON already lands
    # here as ValueError (JSONDecodeError).
    windows = None
    if isinstance(manifest, dict):
        platforms = manifest.get("platforms")
        if isinstance(platforms, dict):
            candidate = platforms.get("windows")
            if isinstance(candidate, dict):
                windows = candidate
    if windows is None:
        raise ValueError(
            "model manifest is malformed: expected an object with "
            "platforms.windows")
    if not _sha(windows.get("model_sha256")) or not _sha(windows.get("runtime_sha256")):
        raise ValueError("Stage approved Qwen model and runtime hashes before configuring updates")
    for relative, expected in (
        ("src-tauri/resources/models/athena.gguf", windows["model_sha256"]),
        ("src-tauri/resources/runtime/llama-server.exe", windows["runtime_sha256"]),
    ):
        path = ROOT / relative
        if not path.is_file():
            raise ValueError(f"Missing staged installer resource: {relative}")
        from hashlib import sha256
        digest = sha256()
        with path.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(chunk)
        if digest.hexdigest() != expected.lower():
            raise ValueError(f"Staged resource no longer matches approved digest: {relative}")
    from hashlib import sha256 as _sha256
    for name, (size, expected) in VOICE_FILES.items():
        path = ROOT / "src-tauri/resources/voice/kokoro" / name
        if not path.is_file() or path.stat().st_size != size:
            raise ValueError(f"Kokoro voice is required: staged voice file missing or wrong size: {name} (re-run prepare_windows.py --voice)")
        digest = _sha256()
        with path.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(chunk)
        if digest.hexdigest() != expected:
            raise ValueError(f"Staged voice file is not at its pinned SHA-256: {name}")
    key = public_key.read_text(encoding="utf-8").strip()
    # Minisign/Tauri publickey.pem includes an untrusted comment followed by
    # the actual public key text. Reject placeholders and malformed key files.
    lines = key.splitlines()
    if (len(lines) != 2 or not lines[0].startswith("untrusted comment:")
            or not re.fullmatch(r"[A-Za-z0-9+/=]{40,}", lines[1])):
        raise ValueError("Supply a genuine Tauri updater publickey.pem, not a placeholder or private key")
    if "PRIVATE" in key.upper():
        raise ValueError("Private signing key must never be used as the updater public key")
    config_path = output or (BASE / "tauri.release.conf.json")
    if not config_path.is_file():
        raise ValueError("First stage the Qwen release with prepare_windows.py")
    config = json.loads(config_path.read_text(encoding="utf-8"))
    # Same normalisation for the release config (CLI-RELEASE-2): a
    # non-object document, a wrong-typed "bundle" or a wrong-typed
    # existing "plugins" must refuse as ValueError, not traceback
    # with AttributeError/TypeError from indexing into them.
    if not isinstance(config, dict) \
            or not isinstance(config.get("bundle"), dict):
        raise ValueError(
            "release config is malformed: expected an object with "
            "a bundle object")
    if config["bundle"].get("targets") != ["nsis"]:
        raise ValueError("Signed release currently supports only Windows NSIS")
    resources = config["bundle"].get("resources")
    if not isinstance(resources, dict) or any(
            resources.get(f"resources/voice/kokoro/{name}") != f"voice/kokoro/{name}"
            for name in VOICE_FILES):
        raise ValueError("Kokoro voice is required: the release config does not bundle voice/kokoro (re-run prepare_windows.py --voice)")
    if "plugins" in config and not isinstance(config["plugins"], dict):
        raise ValueError(
            "release config is malformed: plugins must be an object")
    config["bundle"]["createUpdaterArtifacts"] = True
    config.setdefault("plugins", {})["updater"] = {
        "pubkey": key,
        "endpoints": [ENDPOINT],
        "requireSignedVersion": True,
        "windows": {"installMode": "basicUi"},
    }
    config_path.write_text(json.dumps(config, indent=2) + "\n", encoding="utf-8")
    return {"configured": True, "endpoint": ENDPOINT, "artifact_signing": "required",
            "public_key_embedded": True, "private_key_embedded": False}

def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Configure signed updater for a fully staged Windows release")
    parser.add_argument("--public-key", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        print(json.dumps(prepare(args.public_key), indent=2))
    except (ValueError, OSError, KeyError, TypeError) as exc:
        parser.exit(2, f"Refusing signed updater configuration: {exc}\n")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
