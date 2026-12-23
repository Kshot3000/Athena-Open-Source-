#!/usr/bin/env python3
"""Put the files of one early test release together (FRIENDS-1). Publishes nothing.

  python release/prepare_release.py --installer Athena-0.1.0-windows-x64-setup.exe \\
      --public-key release/athena-update.key.pub --source <commit it was built from> --output <folder>

The folder then holds the installer, its SHA-256, latest.json (what installed
copies read to find an update) and notes.md, the page people see. It refuses an
installer without the owner's update signature, or one signed with another key:
copies out there could then never update themselves.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_easy_installer import digest  # noqa: E402
from build_pc_installer import app_version  # noqa: E402
from make_update_manifest import APP, URL_PREFIX, make_manifest  # noqa: E402
from update_keys import same_key  # noqa: E402

NOTES = APP.parents[1] / "docs/EARLY_TEST.md"


def notes(template: str, values: dict[str, str]) -> str:
    template = re.sub(r"\A<!--.*?-->\n", "", template, flags=re.S)
    for name, value in values.items():
        template = template.replace("{{" + name + "}}", value)
    left = re.findall(r"\{\{\w+\}\}", template)
    if left:
        raise ValueError(f"The notes still have gaps: {', '.join(left)}")
    return template


def prepare(installer: Path, key: Path, source: str, output: Path, news: str = "") -> list[str]:
    version = app_version(APP)
    if installer.name != f"Athena-{version}-windows-x64-setup.exe":
        raise ValueError(f"Expected Athena-{version}-windows-x64-setup.exe, the file build_easy_installer.py writes")
    if not re.fullmatch(r"[0-9a-f]{40}", source):
        raise ValueError("--source must be the full commit the installer was built from")
    signature = installer.with_name(installer.name + ".sig")
    if not signature.is_file():
        raise ValueError("The owner has not signed this installer yet (release/update_key.ps1 -Step sign)")
    if not same_key(key.read_text(encoding="utf-8"), signature.read_text(encoding="utf-8")):
        raise ValueError("The signature was made with another key than the one built into the app")
    hash_ = digest(installer)
    feed = make_manifest(installer, signature, f"{URL_PREFIX}v{version}/{installer.name}", version, hash_, news)
    page = notes(NOTES.read_text(encoding="utf-8"), {
        "FILE": installer.name, "SHA256": hash_, "SOURCE": source,
        "MEGABYTES": f"{installer.stat().st_size / 1e6:.0f}"})
    output.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(installer, output / installer.name)
    for name, text in ((installer.name + ".sha256", f"{hash_}  {installer.name}\n"),
                       ("latest.json", json.dumps(feed, indent=2) + "\n"), ("notes.md", page)):
        (output / name).write_text(text, encoding="utf-8", newline="\n")
    return sorted(p.name for p in output.iterdir())


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Put the files of one early test release together; publishes nothing")
    parser.add_argument("--installer", type=Path, required=True)
    parser.add_argument("--public-key", type=Path, required=True)
    parser.add_argument("--source", required=True)
    parser.add_argument("--news", default="", help="What is new, shown in the app's Updates window")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        files = prepare(args.installer, args.public_key, args.source, args.output, args.news)
    except (OSError, KeyError, ValueError) as exc:
        parser.exit(2, f"Release not prepared: {exc}\n")
    print("\n".join(files))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
