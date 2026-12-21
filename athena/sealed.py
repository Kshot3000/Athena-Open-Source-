"""Sealed rounds: how a holdout stays hidden from proposers.

Problem: in a shared repo, everyone can read every file - so a
"blind" holdout is normally blind in name only (the PROPOSE-2 caveat).

Protocol (hash commitment, one-shot seal):
  1. The round's author writes the full suite (train + holdout) as a
     cases file and KEEPS the holdout part on their own machine.
  2. The author publishes to the repo: the train cases (public - they
     are the proposers' brief) and a MANIFEST containing the SHA-256
     of the exact holdout file, the case count, and the author's name.
     The hash commits the author to those exact cases: they cannot
     swap in easier or harder ones after seeing the candidates.
  3. Proposers work from train only. Their candidates are frozen
     (committed) before the reveal.
  4. REVEAL: the author publishes the holdout file. Anyone can verify
     its hash matches the manifest - proof it is the same file that
     was sealed before the candidates existed.
  5. The gate runs on the revealed holdout. The seal is then burned:
     those cases are public forever, and the next round needs a new
     author and a new seal.

Trust model, honestly: the hash proves the cases weren't changed
after commitment. It cannot prove the author didn't peek at anything
while writing them - which is why the author of a sealed round may
not also propose in it.
"""
from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path


def file_sha256(path: str | Path) -> str:
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def create_manifest(holdout_path: str | Path, author: str, case_count: int,
                    out_path: str | Path, round_id: str = "GROW-2") -> dict:
    manifest = {
        "round": round_id,
        "author": author,
        "holdout_sha256": file_sha256(holdout_path),
        "holdout_case_count": case_count,
        "sealed_at": time.time(),
        "status": "sealed",
    }
    out = Path(out_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(manifest, indent=2) + "\n")
    return manifest


def verify_reveal(manifest_path: str | Path, revealed_path: str | Path) -> bool:
    """True iff the revealed file is byte-identical to the sealed one."""
    manifest = json.loads(Path(manifest_path).read_text())
    return file_sha256(revealed_path) == manifest["holdout_sha256"]
