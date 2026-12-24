#!/usr/bin/env python3
"""ANDROID-RELEASE-1: from an unsigned package to the files of one Android release.
Publishes nothing, and never sees the owner's key or password.

  python release/prepare_android.py kit --unsigned Athena-0.1.1-android-unsigned.apk \\
      --java <small Windows Java> --apksigner <build-tools>/lib/apksigner.jar --output <folder>

makes the folder the owner signs in, on their own Windows PC: two files to
double-click, and the tools they need. Then

  python release/prepare_android.py release --signed Athena-0.1.1-android.apk \\
      --unsigned Athena-0.1.1-android-unsigned.apk --windows-feed latest.json \\
      --build-tools <build-tools> --source <commit it was built from> --output <folder>

checks that the signed file is the built one, that it carries the owner's key and
no other, and puts it with its SHA-256, android.json (what installed copies read)
and notes.md. latest.json of the newest Windows version goes along unchanged:
installed copies look at the newest release only, whichever system it is for.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_easy_installer import digest  # noqa: E402
from build_pc_installer import app_version  # noqa: E402
from make_update_manifest import APP, URL_PREFIX  # noqa: E402
from prepare_release import notes  # noqa: E402

APP_ID = "com.kshot.athenaaegissystems"
STEPS = APP / "release/android_signing"
#: SHA-256 of the owner's certificate, public. Written down with the first
#: release; from then on a file signed with any other key is refused, because no
#: installed copy could be updated with it.
SIGNER = APP / "release/athena-android.signer"
NOTES = APP.parents[1] / "docs/EARLY_TEST_ANDROID.md"
SIGNATURE_FILES = re.compile(r"META-INF/(MANIFEST\.MF|.+\.(SF|RSA|EC|DSA))", re.I)
#: A person's folder or address has no place in a public file. The build
#: machines' own folders (/root, /home/user, GitHub's /home/runner) name nobody.
PERSONAL = re.compile(rb"[A-Za-z]:[\\/]{1,2}Users[\\/]{1,2}\w|/Users/\w|/home/(?!user/|runner/)[a-z]\w*/|[\w.+-]{3,}@(?:gmail|outlook|hotmail|yahoo|icloud|proton|protonmail)\.\w+", re.I)
#: Addresses other people put in their open-source licence notices.
NOTICE = re.compile(r"(^|/)(licenses?|notices?|copying|vendor)", re.I)


def contents(apk: Path) -> dict[str, str]:
    """The SHA-256 of every file inside, the signature's own files left out."""
    found: dict[str, str] = {}
    with zipfile.ZipFile(apk) as archive:
        for entry in archive.infolist():
            if SIGNATURE_FILES.fullmatch(entry.filename):
                continue
            if entry.filename in found:
                raise ValueError(f"{apk.name} holds {entry.filename} twice")
            with archive.open(entry) as stream:
                found[entry.filename] = hashlib.file_digest(stream, "sha256").hexdigest()
    return found


def personal(apk: Path) -> list[str]:
    """Where a person's folder name or mail address shows up inside."""
    hits = []
    with zipfile.ZipFile(apk) as archive:
        for entry in archive.infolist():
            if NOTICE.search(entry.filename):
                continue
            for hit in {m.group(0) for m in PERSONAL.finditer(archive.read(entry))}:
                hits.append(f"{entry.filename}: {hit.decode(errors='replace')}")
    return sorted(hits)


def identity(badging: str, version: str) -> None:
    """The public app id, this version, and nothing a debugger could open."""
    found = re.search(r"^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", badging, re.M)
    if not found:
        raise ValueError("This is not a package Android could read")
    if found[1] != APP_ID:
        raise ValueError(f"This is {found[1]}, not the public app {APP_ID}. Stage it without --test-copy")
    major, minor, patch = map(int, version.split("."))
    if found[3] != version or int(found[2]) != major * 1000000 + minor * 1000 + patch:
        raise ValueError(f"The package says version {found[3]} ({found[2]}), the project {version}")
    if "application-debuggable" in badging:
        raise ValueError("This is a debug build")


def signer(certificates: str) -> str:
    found = set(re.findall(r"certificate SHA-256 digest: ([0-9a-f]{64})", certificates))
    if len(found) != 1:
        raise ValueError("Expected one signer")
    return found.pop()


def kit(unsigned: Path, java: Path, apksigner: Path, output: Path) -> None:
    version = app_version(APP)
    if unsigned.name != f"Athena-{version}-android-unsigned.apk":
        raise ValueError(f"Expected Athena-{version}-android-unsigned.apk")
    if not (java / "bin/keytool.exe").is_file():
        raise ValueError("--java needs a Windows Java with bin/keytool.exe")
    if output.exists():
        raise ValueError("Choose a new folder")
    tools = output / "tools"
    tools.mkdir(parents=True)
    shutil.copytree(java, tools / "java")
    shutil.copyfile(apksigner, tools / "apksigner.jar")
    shutil.copyfile(unsigned, tools / unsigned.name)
    for step in sorted(STEPS.glob("*.cmd")):
        text = step.read_text(encoding="ascii").replace("@VERSION@", version)
        (output / step.name).write_text(text, encoding="ascii", newline="\r\n")


def windows_line(newest: str, version: str) -> str:
    if newest == version:
        return "The Windows version is on this page too."
    return f"The Windows version has not changed: it is [{newest}](https://github.com/Kshot3000/Athena-Open-Source-/releases/tag/v{newest})."


def release(signed: Path, unsigned: Path, windows_feed: Path, build_tools: Path, source: str, output: Path, news: str = "") -> list[str]:
    version = app_version(APP)
    if signed.name != f"Athena-{version}-android.apk":
        raise ValueError(f"Expected Athena-{version}-android.apk, the file the owner signed")
    if not re.fullmatch(r"[0-9a-f]{40}", source):
        raise ValueError("--source must be the full commit the package was built from")
    windows = json.loads(windows_feed.read_text(encoding="utf-8"))
    if "windows-x86_64" not in windows.get("platforms", {}):
        raise ValueError("--windows-feed is not the latest.json installed Windows copies read")
    if contents(signed) != contents(unsigned):
        raise ValueError("The signed file does not hold the same files as the one that was built")
    if hits := personal(signed):
        raise ValueError("Personal details inside: " + "; ".join(hits[:5]))

    def run(tool: str, *words: object) -> str:
        return subprocess.run([str(build_tools / tool), *map(str, words)], check=True, capture_output=True, text=True).stdout
    identity(run("aapt2", "dump", "badging", signed), version)
    key = signer(run("apksigner", "verify", "--print-certs", signed))
    if SIGNER.exists() and SIGNER.read_text(encoding="ascii").strip() != key:
        raise ValueError("Signed with another key than earlier versions: no installed copy could be updated")
    hash_ = digest(signed)
    address = f"{URL_PREFIX}v{version}/{signed.name}"
    page = notes(NOTES.read_text(encoding="utf-8"), {
        "WINDOWS": windows_line(windows["version"], version),
        "FILE": signed.name, "SHA256": hash_, "SOURCE": source, "SIGNER": key,
        "MEGABYTES": f"{signed.stat().st_size / 1e6:.0f}"})
    output.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(signed, output / signed.name)
    shutil.copyfile(windows_feed, output / "latest.json")
    for name, text in ((signed.name + ".sha256", f"{hash_}  {signed.name}\n"), ("notes.md", page),
                       ("android.json", json.dumps({"version": version, "url": address, "sha256": hash_, "notes": news}, indent=2) + "\n")):
        (output / name).write_text(text, encoding="utf-8", newline="\n")
    if not SIGNER.exists():
        SIGNER.write_text(key + "\n", encoding="ascii", newline="\n")
    return sorted(p.name for p in output.iterdir())


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="The files of one Android release; publishes nothing")
    steps = parser.add_subparsers(dest="step", required=True)
    one = steps.add_parser("kit", help="The folder the owner signs in")
    two = steps.add_parser("release", help="Check the signed file and put the release together")
    for part, names in ((one, ("unsigned", "java", "apksigner", "output")),
                        (two, ("signed", "unsigned", "windows-feed", "build-tools", "output"))):
        for name in names:
            part.add_argument("--" + name, type=Path, required=True)
    two.add_argument("--source", required=True)
    two.add_argument("--news", default="", help="What is new, shown in the app's Updates window")
    args = vars(parser.parse_args(argv))
    step = args.pop("step")
    try:
        done = (kit if step == "kit" else release)(**args)
    except (OSError, KeyError, ValueError, subprocess.CalledProcessError) as exc:
        parser.exit(2, f"Not prepared: {exc}\n")
    print("\n".join(done or ["The folder is ready"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
