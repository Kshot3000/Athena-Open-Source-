"""ATHENA-HEARS-1: the pinned speech recognition files.

One list, src-tauri/voice/hearing.json, is read by the app, by every
packaging script and by scripts/run_pc_app.ps1. The files are optional in a
package: without them the app says so and hides the Talk button. A folder
that is supplied must match every pin, so a package never carries half of it
or a different model.
"""
import hashlib
import json
from pathlib import Path

HEARING_PREFIX = "voice/hearing/"
HEARING_FILES = {
    entry["name"]: (entry["bytes"], entry["sha256"])
    for entry in json.loads(
        (Path(__file__).resolve().parents[1] / "src-tauri/voice/hearing.json").read_text(encoding="utf-8"))["files"]
}


def check_hearing_dir(folder: Path) -> dict:
    """Return {name: Path} after verifying every pinned file."""
    files = {}
    for name, (size, expected) in HEARING_FILES.items():
        path = folder / name
        if not path.is_file():
            raise ValueError(f"Speech recognition file missing: {name}")
        if path.stat().st_size != size:
            raise ValueError(f"Speech recognition file size mismatch: {name}")
        with path.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
                raise ValueError(f"Speech recognition file identity mismatch: {name}")
        files[name] = path
    return files
