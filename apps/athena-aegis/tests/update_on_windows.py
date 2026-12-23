#!/usr/bin/env python3
"""FRIENDS-1: a real automatic update on a real Windows PC, start to finish.

  python tests/update_on_windows.py

Builds two versions of a stand-in called "Athena Update Test" (the same code as
the release, with its own name, folders and a throwaway key), installs the older
one, and serves the newer one from this PC. Then it looks at what the app does:

1. an update signed with another key is not installed
2. the right one is downloaded quietly and goes in when the window is closed
3. the files in the app's own folder are still there afterwards

The owner's Athena, her chats and her downloads are not touched, and the
stand-in is removed at the end. Its window opens twice for about a minute.
"""
from __future__ import annotations

import functools
import http.server
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(APP / "release"))
import build_easy_installer as easy  # noqa: E402

NAME, PROGRAM, IDENTIFIER = "Athena Update Test", "athena-update-test", "com.kshot.athena.updatetest"
OLD, NEW = "0.0.1", "0.0.2"
TAURI = ["node", str(APP / "node_modules/@tauri-apps/cli/tauri.js")]


def key(folder: Path, name: str) -> Path:
    path = folder / name
    subprocess.run([*TAURI, "signer", "generate", "--ci", "-p", "", "-w", str(path)], check=True, stdout=subprocess.DEVNULL)
    return path


def build(version: str, private: Path, port: int, folder: Path) -> Path:
    plain = easy.configuration

    def stand_in(*args, **kwargs) -> dict:
        config = plain(*args, **kwargs)
        config.update(productName=NAME, mainBinaryName=PROGRAM, identifier=IDENTIFIER, version=version)
        config["plugins"]["updater"].update(endpoints=[f"http://127.0.0.1:{port}/latest.json"],
                                            dangerousInsecureTransportProtocol=True)
        return config

    os.environ.update(TAURI_SIGNING_PRIVATE_KEY=str(private), TAURI_SIGNING_PRIVATE_KEY_PASSWORD="")
    easy.configuration, easy.app_version = stand_in, lambda app: version
    easy.names_the_builder = lambda program: False  # the stand-in never leaves this PC
    easy.OUTPUT = folder
    try:
        return easy.build("x86_64-pc-windows-msvc", private.with_name(private.name + ".pub").read_text().strip())
    finally:
        easy.configuration = plain


class Quiet(http.server.SimpleHTTPRequestHandler):
    asked: list[str] = []

    def log_message(self, *args) -> None: pass

    def copyfile(self, source, outputfile) -> None:
        super().copyfile(source, outputfile)
        self.asked.append(self.path)


def powershell(command: str) -> str:
    return subprocess.run(["powershell", "-NoProfile", "-Command", command], capture_output=True, text=True).stdout.strip()


def wait(what, seconds: int) -> bool:
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        if what():
            return True
        time.sleep(0.5)
    return False


def main() -> int:
    if os.name != "nt":
        raise SystemExit("This one needs Windows")
    installed = Path(os.environ["LOCALAPPDATA"]) / NAME
    program = installed / f"{PROGRAM}.exe"
    own = [Path(os.environ[name]) / IDENTIFIER for name in ("LOCALAPPDATA", "APPDATA")]
    if installed.exists() or any(folder.exists() for folder in own):
        raise SystemExit(f"Something is left from an earlier run: look at {installed} and {own}, then remove them")
    work = Path(tempfile.mkdtemp(prefix="athena-update-test-"))
    feed = work / "feed"
    feed.mkdir()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(feed)))
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    version = lambda: powershell(f"(Get-Item '{program}').VersionInfo.ProductVersion")
    # The installer replaces the program first and the engine files after it.
    settled = lambda: powershell(f"@(Get-Process | Where-Object Path -like '*{NAME}*').Count") == "0"

    def offer(signature: str) -> None:
        (feed / "latest.json").write_text(json.dumps({"version": NEW, "notes": "A test.", "platforms": {"windows-x86_64": {
            "url": f"http://127.0.0.1:{port}/new.exe", "signature": signature}}}))

    def open_and_close() -> None:
        """Open the app, let it fetch what is offered, close its window like a person."""
        Quiet.asked.clear()
        running = subprocess.Popen([str(program)])
        if not wait(lambda: "/new.exe" in Quiet.asked, 90):
            raise AssertionError(f"The app did not fetch the update; it asked for {Quiet.asked}")
        time.sleep(5)  # it checks the signature, then holds the file
        powershell(f"(Get-Process -Id {running.pid}).CloseMainWindow()")
        if not wait(lambda: running.poll() is not None, 60):
            raise AssertionError("The app did not close")

    try:
        right, other = key(work, "right.key"), key(work, "other.key")
        old = build(OLD, right, port, work / "old")
        new = build(NEW, right, port, work / "new")
        shutil.copyfile(new, feed / "new.exe")
        subprocess.run([str(old), "/S"], check=True)
        assert version() == OLD, f"installed {version()!r}, expected {OLD}"
        print(f"installed {OLD}")

        forged = work / "forged.exe"
        shutil.copyfile(new, forged)
        subprocess.run([*TAURI, "signer", "sign", "-f", str(other), "-p", "", "--app-version", NEW, str(forged)],
                       check=True, stdout=subprocess.DEVNULL, env={k: v for k, v in os.environ.items() if not k.startswith("TAURI_SIGNING")})
        offer(forged.with_name("forged.exe.sig").read_text())
        open_and_close()
        time.sleep(15)
        assert version() == OLD, "an update signed with another key went in"
        print("1. an update signed with another key was not installed")

        keep = own[0] / "models" / "keep.txt"
        keep.parent.mkdir(parents=True, exist_ok=True)
        keep.write_text("keep")
        offer(new.with_name(new.name + ".sig").read_text())
        open_and_close()
        assert wait(lambda: version() == NEW, 120), f"still {version()!r} after closing"
        assert wait(settled, 120), "the installer is still running"
        print(f"2. {NEW} came down quietly and went in when the window was closed")
        assert keep.read_text() == "keep"
        print("3. the files in the app's own folder are still there")
        return 0
    finally:
        server.shutdown()
        wait(settled, 120)
        if (installed / "uninstall.exe").exists():
            subprocess.run([str(installed / "uninstall.exe"), "/S"])
            if not wait(lambda: not installed.exists(), 60):
                print(f"NOT CLEAN: {installed} is still there")
        for folder in own:
            shutil.rmtree(folder, ignore_errors=True)
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
