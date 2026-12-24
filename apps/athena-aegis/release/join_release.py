#!/usr/bin/env python3
"""One release page for Windows and Android together (RELEASE-BOTH-1). Publishes nothing.

  python release/join_release.py --windows <folder of prepare_release.py> \\
      --android <folder of prepare_android.py release> --news "What is new" --output <folder>
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
from pathlib import Path


def digest(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def part(title: str, page: str) -> str:
    """One system's page, folded, with its headings one step down."""
    return f"<details>\n<summary><b>{title}</b></summary>\n\n{re.sub(r'^(#+ )', r'#\1', page, flags=re.M).strip()}\n\n</details>\n"


def join(windows: Path, android: Path, output: Path, news: str) -> list[str]:
    pc, phone = (json.loads((folder / name).read_text(encoding="utf-8")) for folder, name in ((windows, "latest.json"), (android, "android.json")))
    version = pc["version"]
    if phone["version"] != version:
        raise ValueError(f"Windows is {version}, Android {phone['version']}")
    setup, apk = f"Athena-{version}-windows-x64-setup.exe", f"Athena-{version}-android.apk"
    page = f"/releases/download/v{version}/"
    if not pc["platforms"]["windows-x86_64"]["url"].endswith(page + setup) or not phone["url"].endswith(page + apk):
        raise ValueError("A feed does not point at the files of this release")
    hash_ = digest(android / apk)
    if phone["sha256"] != hash_:
        raise ValueError("android.json describes another file")
    for folder, name in ((windows, setup), (android, apk)):
        if (folder / f"{name}.sha256").read_text(encoding="utf-8").split()[0] != digest(folder / name):
            raise ValueError(f"{name} is not the file its SHA-256 describes")
    if output.exists():
        raise ValueError("Choose a new folder")
    output.mkdir(parents=True)
    for folder, name in ((windows, setup), (windows, setup + ".sha256"), (windows, "latest.json"),
                         (android, apk), (android, apk + ".sha256"), (android, "android.json")):
        shutil.copyfile(folder / name, output / name)
    text = "\n".join([
        "Athena is an AI companion that runs on your own PC or phone. This is an **early test build** for people who want to try her.\n",
        f"**New in this version:** {news.strip()}\n",
        f"- **Windows:** download **{setup}** below.\n- **Android:** download **{apk}** below.\n",
        "Already have her? She finds this version herself within a day, or press **Updates** in the app. On a phone you install it over the old one.\n",
        part("Windows: what you need, how to install, good to know", (windows / "notes.md").read_text(encoding="utf-8")),
        part("Android: what you need, how to install, good to know", (android / "notes.md").read_text(encoding="utf-8"))])
    (output / "notes.md").write_text(text, encoding="utf-8", newline="\n")
    return sorted(item.name for item in output.iterdir())


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Windows and Android on one release page; publishes nothing")
    for name in ("windows", "android", "output"):
        parser.add_argument("--" + name, type=Path, required=True)
    parser.add_argument("--news", required=True, help="What is new, in a sentence or two")
    args = parser.parse_args(argv)
    try:
        print("\n".join(join(**vars(args))))
    except (OSError, KeyError, ValueError) as exc:
        parser.exit(2, f"Not joined: {exc}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
