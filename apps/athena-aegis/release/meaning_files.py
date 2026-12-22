"""ATHENA-MEANING-1: the pinned recall by meaning files.

One list, src-tauri/meaning/model.json, is read by the app, by every
packaging script and by scripts/run_pc_app.ps1. The files are optional in a
package: without them Athena matches her notes by words. A folder that is
supplied must match every pin.
"""
import hashlib
import json
from pathlib import Path

MEANING_PREFIX = "meaning/"
MEANING_FILES = {
    entry["name"]: (entry["bytes"], entry["sha256"])
    for entry in json.loads(
        (Path(__file__).resolve().parents[1] / "src-tauri/meaning/model.json").read_text(encoding="utf-8"))["files"]
}


def check_meaning_dir(folder: Path) -> dict:
    """Return {name: Path} after verifying every pinned file."""
    files = {}
    for name, (size, expected) in MEANING_FILES.items():
        path = folder / name
        if not path.is_file():
            raise ValueError(f"Recall by meaning file missing: {name}")
        if path.stat().st_size != size:
            raise ValueError(f"Recall by meaning file size mismatch: {name}")
        with path.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
                raise ValueError(f"Recall by meaning file identity mismatch: {name}")
        files[name] = path
    return files
