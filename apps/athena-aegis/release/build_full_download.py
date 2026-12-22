#!/usr/bin/env python3
"""BUNDLE-1: the one Windows download with everything inside.

Windows does not run a program of 4 GB or more, and Athena's brain, eyes,
voice, hearing and memory files are about that size together. So the one file
is a disc image: opening it in Windows 10 or 11 shows the installer beside a
folder, "athena-files", with everything she would otherwise fetch. The
installer puts them in place, each checked against its pinned hash.

  python release/build_easy_installer.py            (first: the installer)
  python release/build_full_download.py release/staged/easy/Athena-<version>-windows-x64-setup.exe

What goes in is every starter pack in src-tauri/packs.json plus Microsoft's
WebView2 (release/webview2.json), so a new starter pack is included by itself.
Files come from --cache when they are there and from their pinned address
otherwise. Needs `pip install pycdlib`, and about 10 GB of free space. This script publishes nothing.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sys
import urllib.request
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
CACHE = APP / "release/private/cache"
OUTPUT = APP / "release/staged/full"
SETUP = "Install Athena.exe"
README = """Athena

Open "Install Athena". It installs Athena for you alone, without an
administrator password, and puts her brain, eyes, voice, hearing and memory
in place from this disc. That takes a few minutes, and as much free space as
this download is large. Nothing
is downloaded.

If your PC opened this download with another program, right-click it and
choose Open with, then Windows Explorer.

You can delete the download when Athena is installed.
"""


def digest(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def chosen_packs(extra: tuple[str, ...] = ()) -> list[dict]:
    """The starter packs and any bigger brain asked for by its id."""
    packs = json.loads((APP / "src-tauri/packs.json").read_text(encoding="utf-8"))["packs"]
    unknown = set(extra) - {pack["id"] for pack in packs}
    if unknown:
        raise ValueError(f"packs.json has no pack called {', '.join(sorted(unknown))}")
    return [pack for pack in packs if pack["starter"] or pack["id"] in extra]


def pinned(file: dict, cache: Path) -> Path:
    """The file with this size and hash, kept in the cache under its hash."""
    path = cache / f"packs-{file['sha256']}"
    if not path.is_file():
        cache.mkdir(parents=True, exist_ok=True)
        part = path.with_suffix(".part")
        with urllib.request.urlopen(file["url"], timeout=120) as answer, part.open("wb") as out:
            shutil.copyfileobj(answer, out, 1024 * 1024)
        part.replace(path)
    if path.stat().st_size != file["bytes"] or digest(path) != file["sha256"]:
        raise ValueError(f"{file['name']} is not the pinned file. Delete {path} and run again.")
    return path


def packs_list(packs: list[dict]) -> bytes:
    """Read by src-tauri/windows-installer.nsh: an id line, then a name line."""
    lines = []
    for pack in packs:
        # The installer puts both on a command line or on the screen.
        if not re.fullmatch(r"[a-z0-9][a-z0-9.-]*", pack["id"]) or not re.fullmatch(r"[A-Za-z0-9 ',.()-]+", pack["title"]):
            raise ValueError(f"Pack {pack['id']} has a name the installer cannot show")
        lines += [pack["id"], pack["title"]]
    return "".join(f"{line}\r\n" for line in lines).encode("ascii")


def contents(setup: Path, cache: Path, extra: tuple[str, ...] = ()) -> dict[str, Path | bytes]:
    """Every file of the download, by its path inside."""
    packs = chosen_packs(extra)
    files: dict[str, Path | bytes] = {
        SETUP: setup,
        "Read me.txt": README.replace("\n", "\r\n").encode("ascii"),
        "athena-files/packs.txt": packs_list(packs),
    }
    for pack in packs:
        for file in pack["files"]:
            files[f"athena-files/{pack['folder']}/{file['name']}"] = pinned(file, cache)
    webview2 = json.loads((APP / "release/webview2.json").read_text(encoding="utf-8"))
    files[f"athena-files/webview2/{webview2['name']}"] = pinned(webview2, cache)
    return files


def write_image(files: dict[str, Path | bytes], out: Path) -> None:
    import io
    import pycdlib
    iso = pycdlib.PyCdlib()
    # Windows reads the UDF or Joliet names; the ISO 9660 ones are only for old systems.
    iso.new(interchange_level=3, joliet=3, udf="2.60", vol_ident="ATHENA")
    folders: dict[str, str] = {"": ""}
    streams = []
    try:
        for number, (name, source) in enumerate(files.items()):
            *parents, _ = name.split("/")
            here = ""
            for part in parents:
                above, here = here, f"{here}/{part}"
                if here not in folders:
                    folders[here] = f"{folders[above]}/D{len(folders)}"
                    iso.add_directory(folders[here], joliet_path=here, udf_path=here)
            old = f"{folders[here]}/F{number}.;1"
            if isinstance(source, bytes):
                iso.add_fp(io.BytesIO(source), len(source), old, joliet_path=f"/{name}", udf_path=f"/{name}")
            else:
                stream = source.open("rb")
                streams.append(stream)
                iso.add_fp(stream, source.stat().st_size, old, joliet_path=f"/{name}", udf_path=f"/{name}")
        iso.write(str(out), blocksize=1024 * 1024)
    finally:
        iso.close()
        for stream in streams:
            stream.close()


def build(setup: Path, cache: Path = CACHE, output: Path = OUTPUT, extra: tuple[str, ...] = ()) -> Path:
    match = re.fullmatch(r"(Athena-.+-windows-x64)-setup\.exe", setup.name)
    if not match or not setup.is_file():
        raise ValueError("Give the installer made by build_easy_installer.py")
    output.mkdir(parents=True, exist_ok=True)
    out = output / f"{'-'.join([match[1], 'full', *extra])}.iso"
    part = out.with_name(out.name + ".part")
    write_image(contents(setup, cache, extra), part)
    part.replace(out)
    out.with_name(out.name + ".sha256").write_text(f"{digest(out)}  {out.name}\n", encoding="utf-8", newline="\n")
    return out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build the one Windows download with everything inside")
    parser.add_argument("setup", type=Path)
    parser.add_argument("--cache", type=Path, default=CACHE)
    parser.add_argument("--with-pack", action="append", default=[], metavar="ID",
                        help="Also include this pack from packs.json, such as a bigger brain")
    args = parser.parse_args(argv)
    try:
        out = build(args.setup, args.cache, extra=tuple(args.with_pack))
    except (OSError, KeyError, ValueError, ImportError) as exc:
        parser.exit(2, f"Full download build failed: {exc}\n")
    print(f"{out}\n{out.stat().st_size / 1e9:.2f} GB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
