#!/usr/bin/env python3
"""Stage a verified *Windows* Qwen release bundle (not a download service).

This script never fetches models or executables. A human reviewer must
provide approved SHA256 digests from trusted source downloads, check the
license and inspect runtime compatibility. The model and executable are
copied into local Git-ignored staging and included via a generated Tauri
config. There is no "thin client" or cloud fallback.

Android APK/model packaging remains blocked until the native on-device
Qwen3.5-4B inference runtime has been implemented and tested.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hearing_files import HEARING_FILES, HEARING_PREFIX, check_hearing_dir  # noqa: E402
from meaning_files import MEANING_FILES, MEANING_PREFIX, check_meaning_dir  # noqa: E402

APP = Path(__file__).resolve().parents[1]

# PC-VOICE-1 (Kyle, 2026-12-11: "are we going to integrate her
# voice"): the five Kokoro files (sherpa-onnx
# kokoro-multi-lang-v1_0), pinned by size and SHA-256. The same pins
# live in release/build_android.py, release/build_pc_installer.py and
# src-tauri/src/android_bundle.rs; tests/test_pc_voice.py pins every
# copy equal. Upstream archive (verified reachable 2026-12-11,
# 349,886,476 bytes; the per-file pins below are the trust, never the
# URL): https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2
# Staged under resources/voice/kokoro so the app finds them at
# resource_dir/voice/kokoro (src-tauri/src/speech_out.rs).
# KOKORO-BOTH-APPS-1 (Kyle, 2026-12-12): the voice is REQUIRED, never
# an optional extra - there is no system-voice build - and every app
# build script enables the neural-voice cargo feature, because files
# alone do not give her a voice.
VOICE_FILES = {
    "model.onnx": (325560556, "b40f62b166ac8164b0627ef48a0b358eda0985e272fb03ef5252e7206305da11"),
    "voices.bin": (28200960, "1c5a5b983d3d50d8586d437a51f3faa2da7919ce76a013c081e65671a3447c29"),
    "tokens.txt": (687, "6ebb6bb288f20f3ae8d004d3c2ca27697da27c037d75e81a60e2a6a663f95425"),
    "lexicon-gb-en.txt": (6366635, "c4cbb37316f62210dff52718a7afcaae24f50c032cc75ab47ae67b831d1049e7"),
    "lexicon-us-en.txt": (5956885, "7daaab53a181be9885b853a8582bf1838186317e5dadacbcef9c426d6fa0da14"),
}


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def digest(value: str) -> str:
    if len(value) != 64 or any(c not in "0123456789abcdefABCDEF" for c in value):
        raise argparse.ArgumentTypeError("Expected 64-character hex SHA256")
    return value.lower()


def check_voice_dir(voice_dir: Path) -> dict:
    """Return {name: Path} after verifying every pinned voice file.

    Fail-closed: a missing file, a wrong size or a wrong SHA-256 is a
    refusal, never a partial voice. Extra files in the directory (the
    upstream archive also carries espeak data etc.) are ignored -
    only the five pinned files are ever staged.
    """
    files = {}
    for name, (size, expected) in VOICE_FILES.items():
        path = voice_dir / name
        if not path.is_file():
            raise ValueError(f"Voice file missing: {name}")
        if path.stat().st_size != size:
            raise ValueError(f"Voice file size mismatch: {name}")
        if sha256(path) != expected:
            raise ValueError(f"Voice file identity mismatch: {name}")
        files[name] = path
    return files


def stage_windows(model: Path, runtime: Path, model_sha: str,
                  runtime_sha: str, license_reviewed: bool,
                  voice: Path, hearing: Path | None = None, meaning: Path | None = None) -> dict:
    if not license_reviewed:
        raise ValueError("Commercial Qwen weights, quantization and runtime licenses need human approval")
    for name, file, expected in (("model", model, model_sha), ("runtime", runtime, runtime_sha)):
        if not file.is_file():
            raise ValueError(f"{name} file not found")
        if file.stat().st_size < 2048:
            raise ValueError(f"{name} file is too small to be a valid release artifact")
        if sha256(file) != expected:
            raise ValueError(f"{name} SHA256 does not match approved digest")

    # Verify the voice before copying or mutating anything, so a bad
    # voice directory refuses the whole staging cleanly. Kokoro is a
    # hard launch requirement (KOKORO-BOTH-APPS-1): no voice, no bundle.
    if voice is None:
        raise ValueError("Kokoro voice is required: supply --voice with the five pinned kokoro-multi-lang-v1_0 files")
    voice_files = check_voice_dir(voice)
    hearing_files = check_hearing_dir(hearing) if hearing else {}
    meaning_files = check_meaning_dir(meaning) if meaning else {}

    manifest_path = APP / "release" / "model-manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    # A structurally malformed manifest (missing keys, a non-object
    # document, a wrong-typed "platforms"/"windows") is a refusal in
    # the same ValueError family as a bad digest - never a raw
    # KeyError/TypeError from indexing into it. Malformed JSON
    # already lands here as ValueError (JSONDecodeError).
    windows_section = None
    if isinstance(manifest, dict):
        platforms = manifest.get("platforms")
        if isinstance(platforms, dict):
            candidate = platforms.get("windows")
            if isinstance(candidate, dict):
                windows_section = candidate
    if windows_section is None or "model_id" not in windows_section:
        raise ValueError(
            "model manifest is malformed: expected an object with "
            "platforms.windows.model_id")
    if windows_section["model_id"] != "qwen3.5-4b":
        raise ValueError("Unexpected Windows model identity")
    resources = APP / "src-tauri" / "resources"
    paths = [
        (model, resources / "models" / "athena.gguf"),
        (runtime, resources / "runtime" / "llama-server.exe"),
    ]
    for src, dest in paths:
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dest)
    # Re-check staged copies after transfer, not just the sources.
    if sha256(paths[0][1]) != model_sha or sha256(paths[1][1]) != runtime_sha:
        raise ValueError("Staged artifacts changed during copying")
    for name, src in voice_files.items():
        dest = resources / "voice" / "kokoro" / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dest)
        if sha256(dest) != VOICE_FILES[name][1]:
            raise ValueError(f"Staged voice file changed during copying: {name}")
    # An earlier staging must not leave files this one did not verify.
    shutil.rmtree(resources / HEARING_PREFIX, ignore_errors=True)
    for name, src in hearing_files.items():
        dest = resources / HEARING_PREFIX / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dest)
        if sha256(dest) != HEARING_FILES[name][1]:
            raise ValueError(f"Staged speech recognition file changed during copying: {name}")
    shutil.rmtree(resources / MEANING_PREFIX, ignore_errors=True)
    for name, src in meaning_files.items():
        dest = resources / MEANING_PREFIX / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dest)
        if sha256(dest) != MEANING_FILES[name][1]:
            raise ValueError(f"Staged recall by meaning file changed during copying: {name}")

    windows = manifest["platforms"]["windows"]
    windows["model_sha256"] = model_sha
    windows["runtime_sha256"] = runtime_sha
    windows["model_bytes"] = paths[0][1].stat().st_size
    windows["runtime_bytes"] = paths[1][1].stat().st_size
    windows["license_review"] = "approved by release operator"
    windows["quantization_review"] = "operator must verify exact GGUF compatibility"
    # Do not set global release_ready while Android native runtime is absent.
    manifest["release_ready"] = False
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    bundled = {
        "resources/models/athena.gguf": "models/athena.gguf",
        "resources/runtime/llama-server.exe": "runtime/llama-server.exe",
    }
    for name in voice_files:
        bundled[f"resources/voice/kokoro/{name}"] = f"voice/kokoro/{name}"
    for name in hearing_files:
        bundled[f"resources/{HEARING_PREFIX}{name}"] = HEARING_PREFIX + name
    for name in meaning_files:
        bundled[f"resources/{MEANING_PREFIX}{name}"] = MEANING_PREFIX + name
    config = {
        "bundle": {
            "resources": bundled,
            "targets": ["nsis"],
        },
    }
    config_path = APP / "src-tauri" / "tauri.release.conf.json"
    config_path.write_text(json.dumps(config, indent=2) + "\n", encoding="utf-8")
    return {
        "windows_model_bytes": windows["model_bytes"],
        "windows_runtime_bytes": windows["runtime_bytes"],
        "local_qwen_verified": True,
        "neural_voice_staged": bool(voice_files),
        "neural_voice_bytes": sum(VOICE_FILES[n][0] for n in voice_files),
        "speech_recognition_staged": bool(hearing_files),
        "recall_by_meaning_staged": bool(meaning_files),
        "native_android_ready": False,
        "next": "Build a signed Windows installer, test cold installs offline, and audit license notices",
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Stage local Qwen Windows installer resources")
    parser.add_argument("--model", type=Path, required=True, help="Reviewed Qwen3.8-27B GGUF artifact")
    parser.add_argument("--runtime", type=Path, required=True, help="Reviewed Windows llama-server.exe")
    parser.add_argument("--approved-model-sha256", type=digest, required=True)
    parser.add_argument("--approved-runtime-sha256", type=digest, required=True)
    parser.add_argument("--voice", type=Path, required=True,
                        help="Directory holding the five pinned Kokoro voice files "
                             "(kokoro-multi-lang-v1_0); required - there is no system-voice build")
    parser.add_argument("--hearing", type=Path,
                        help="Directory holding the pinned speech recognition files "
                             "(src-tauri/voice/hearing.json); without it the app has no Talk button")
    parser.add_argument("--meaning", type=Path,
                        help="Directory holding the pinned recall by meaning files "
                             "(src-tauri/meaning/model.json); without it Athena matches notes by words")
    parser.add_argument("--license-reviewed", action="store_true",
                        help="Reviewer has checked license and redistribution requirements")
    args = parser.parse_args(argv)
    try:
        result = stage_windows(args.model, args.runtime,
                               args.approved_model_sha256,
                               args.approved_runtime_sha256,
                               args.license_reviewed, voice=args.voice,
                               hearing=args.hearing, meaning=args.meaning)
    except (ValueError, OSError) as exc:
        parser.exit(2, f"Refusing release staging: {exc}\n")
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
