#!/usr/bin/env python3
"""INSTALL-1: build the small one-click Windows installer.

The installer carries the app and the llama.cpp engine, installs for the
current user (no administrator prompt) and leaves Athena's brain, voice and
hearing to the app's own checked downloads (src-tauri/packs.json). An update is
the same small file, so it never downloads the large ones again.

  python release/build_easy_installer.py
  python release/build_easy_installer.py --public-key release/athena-update.key.pub --sign-later

With a public key the build can update itself. Its signature for the update
feed comes either from Tauri during the build, when TAURI_SIGNING_PRIVATE_KEY
(or TAURI_SIGNING_PRIVATE_KEY_PATH) is set, or afterwards with --sign-later:
the owner then runs update_key.ps1, and whoever builds never sees the private
key. Without a public key the app says it does not update itself. This script
publishes nothing and creates no key.

Every engine file is pinned in src-tauri/runtime.json; the app checks the same
list before it starts the engine. Windows' own publisher signature
(Authenticode) is a separate, later step and the owner's decision.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import urllib.request
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_pc_installer import app_version  # noqa: E402
from prepare_signed_updater import ENDPOINT  # noqa: E402
from update_keys import public_key  # noqa: E402

APP = Path(__file__).resolve().parents[1]
REPO = APP.parents[1]
STAGE = APP / "src-tauri/resources"
CONFIG = APP / "src-tauri/tauri.easy.conf.json"
CACHE = APP / "release/private/cache"
OUTPUT = APP / "release/staged/easy"
NOTICES = ("LICENSE", "NOTICE", "THIRD_PARTY_NOTICES.md")
# NSIS cannot build an installer near 2 GB, and an update should stay small.
MAX_INSTALLER = 300 * 1024 * 1024


def digest(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def sources() -> list[dict]:
    return json.loads((APP / "src-tauri/runtime.json").read_text(encoding="utf-8"))["sources"]


def archive(source: dict, cache: Path) -> Path:
    """The pinned archive, from the cache or its official address."""
    path = cache / source["url"].rsplit("/", 1)[1]
    if not path.is_file():
        cache.mkdir(parents=True, exist_ok=True)
        part = path.with_suffix(".part")
        with urllib.request.urlopen(source["url"], timeout=120) as answer, part.open("wb") as out:
            shutil.copyfileobj(answer, out, 1024 * 1024)
        part.replace(path)
    if digest(path) != source["sha256"]:
        raise ValueError(f"{path.name} is not the pinned archive. Delete it and run again.")
    return path


def stage_engine(stage: Path = STAGE, cache: Path = CACHE) -> list[str]:
    """Unpack exactly the pinned engine files; return their names."""
    folder = stage / "runtime"
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    names = []
    for source in sources():
        with zipfile.ZipFile(archive(source, cache)) as package:
            for item in source["files"]:
                target = folder / item["name"]
                with package.open(source["prefix"] + item["name"]) as src, target.open("xb") as dst:
                    shutil.copyfileobj(src, dst)
                if target.stat().st_size != item["bytes"] or digest(target) != item["sha256"]:
                    raise ValueError(f"Engine file does not match its pin: {item['name']}")
                names.append(item["name"])
    return names


def stage_notices(stage: Path = STAGE) -> list[str]:
    folder = stage / "notices"
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    kept = [name for name in NOTICES if (REPO / name).is_file()]
    if "LICENSE" not in kept or "THIRD_PARTY_NOTICES.md" not in kept:
        raise ValueError("LICENSE and THIRD_PARTY_NOTICES.md must travel with the installer")
    for name in kept:
        shutil.copyfile(REPO / name, folder / name)
    return kept


def private_folders() -> list[tuple[str, str]]:
    """Folders of the PC that builds, and what the program says instead.

    Rust writes the full path of every library's source file into the program,
    so the builder's Windows user name would travel to everyone who downloads
    it. The last match wins in rustc, so the widest folder comes first.
    """
    cargo = Path(os.environ.get("CARGO_HOME") or Path.home() / ".cargo")
    return [(str(Path.home()), "home"), (str(cargo), "cargo"), (str(REPO), "athena")]


def rust_flags(env: dict[str, str]) -> str:
    """CARGO_ENCODED_RUSTFLAGS: any flags already set, then the renamed folders."""
    given = env.get("CARGO_ENCODED_RUSTFLAGS")
    flags = given.split("\x1f") if given else env.get("RUSTFLAGS", "").split()
    return "\x1f".join(flags + [f"--remap-path-prefix={folder}={name}" for folder, name in private_folders()])


def names_the_builder(program: Path) -> bool:
    """Is the builder's home folder still written anywhere in the program?"""
    content = program.read_bytes().lower()
    home = str(Path.home()).lower().rstrip("\\/")
    for text in {home, home.replace("\\", "/"), home.replace("\\", "\\\\")}:
        for end in ("\\", "/"):
            if any((text + end).encode(code) in content for code in ("utf-8", "utf-16-le")):
                return True
    return False


def configuration(engine: list[str], notices: list[str], key: str | None, sign_now: bool = True) -> dict:
    resources = {f"resources/runtime/{name}": f"runtime/{name}" for name in engine}
    resources.update({f"resources/notices/{name}": f"notices/{name}" for name in notices})
    config = {"bundle": {
        "targets": ["nsis"],
        "resources": resources,
        "createUpdaterArtifacts": key is not None and sign_now,
        "windows": {
            # Windows 11 has WebView2; the installer fetches it where it is missing.
            "webviewInstallMode": {"type": "downloadBootstrapper", "silent": True},
            "nsis": {"installMode": "currentUser", "languages": ["English"], "installerIcon": "icons/icon.ico",
                     # SETUP-LOOK-1: her orb over Olympus, from release/installer_pictures.mjs.
                     "sidebarImage": "icons/installer-side.bmp", "headerImage": "icons/installer-head.bmp",
                     "installerHooks": "windows-installer.nsh"},
        },
    }}
    if key is not None:
        config["plugins"] = {"updater": {
            "pubkey": key, "endpoints": [ENDPOINT], "requireSignedVersion": True,
            "windows": {"installMode": "passive"},
        }}
    return config


def features(key: str | None, voice: bool = True) -> str:
    return ",".join((["neural-voice"] if voice else []) + (["signed-updates"] if key else []))


def build(target: str, key: str | None, voice: bool = True, sign_now: bool = True) -> Path:
    if key and sign_now and not (os.environ.get("TAURI_SIGNING_PRIVATE_KEY") or os.environ.get("TAURI_SIGNING_PRIVATE_KEY_PATH")):
        raise ValueError("Set TAURI_SIGNING_PRIVATE_KEY to the owner's update key, add --sign-later, or build without --public-key")
    version = app_version(APP)
    cli = APP / "node_modules/@tauri-apps/cli/tauri.js"
    if not cli.is_file():
        raise ValueError("Run npm install in apps/athena-aegis first")
    CONFIG.write_text(json.dumps(configuration(stage_engine(), stage_notices(), key, sign_now), indent=2) + "\n", encoding="utf-8")
    command = ["node", str(cli), "build", "--target", target, "--bundles", "nsis", "--config", str(CONFIG), "--ci"]
    if features(key, voice):
        command += ["--features", features(key, voice)]
    bundle = APP / "src-tauri/target" / target / "release/bundle/nsis"
    shutil.rmtree(bundle, ignore_errors=True)
    env = {**os.environ, "CARGO_TARGET_DIR": str(APP / "src-tauri/target")}
    env["CARGO_ENCODED_RUSTFLAGS"] = rust_flags(env)
    subprocess.run(command, cwd=APP, env=env, check=True)
    if names_the_builder(APP / "src-tauri/target" / target / "release/athena-aegis-app.exe"):
        raise ValueError("The program still names this PC's user folder; do not hand it out")
    built = list(bundle.glob("*-setup.exe"))
    if len(built) != 1:
        raise ValueError("Tauri did not produce one installer")
    if built[0].stat().st_size > MAX_INSTALLER:
        raise ValueError("The installer is far larger than it should be; check what was packed")
    OUTPUT.mkdir(parents=True, exist_ok=True)
    out = OUTPUT / f"Athena-{version}-windows-x64-setup.exe"
    shutil.copyfile(built[0], out)
    # A signature from an earlier build would not fit this one.
    out.with_name(out.name + ".sig").unlink(missing_ok=True)
    if key and sign_now:
        shutil.copyfile(built[0].with_name(built[0].name + ".sig"), out.with_name(out.name + ".sig"))
    out.with_name(out.name + ".sha256").write_text(f"{digest(out)}  {out.name}\n", encoding="utf-8", newline="\n")
    return out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build the small one-click Windows installer")
    parser.add_argument("--target", default="x86_64-pc-windows-msvc")
    parser.add_argument("--public-key", type=Path, help="The owner's updater public key; without it the app does not update itself")
    parser.add_argument("--sign-later", action="store_true",
                        help="With --public-key: leave the update signature to the owner (release/update_key.ps1)")
    parser.add_argument("--without-voice-engine", action="store_true",
                        help="Packaging test only: skip the speech engine, which has no build for the gnu target")
    args = parser.parse_args(argv)
    try:
        key = public_key(args.public_key.read_text(encoding="utf-8")) if args.public_key else None
        if args.sign_later and not key:
            raise ValueError("--sign-later needs the --public-key that will check the signature")
        if args.without_voice_engine and args.target.endswith("msvc"):
            raise ValueError("An installer for people carries the speech engine; --without-voice-engine is for the gnu packaging test")
        out = build(args.target, key, not args.without_voice_engine, not args.sign_later)
    except (OSError, KeyError, ValueError, zipfile.BadZipFile, subprocess.CalledProcessError) as exc:
        parser.exit(2, f"Installer build failed: {exc}\n")
    print(f"{out}\n{out.stat().st_size / 1e6:.0f} MB, SHA-256 {digest(out)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
