"""BOARD-FORMAT-2: Board._save must write council/board.json in the
repo's own format, not a different one.

BOARD-FORMAT-1 pinned indent=1, ASCII-escaped, no trailing newline -
the format the board file was committed in then. The committed file
has since settled at indent=2, raw UTF-8, with one trailing newline
(the same format the playbook and sealed-manifest writers use), so
the indent=1 writer again rewrote the whole ~10,000-line file on
every claim / add / complete through the Board API or the council
CLI. A claim should be a minimal diff: only the claimed task's lines
change. Verified byte-exact on the committed board:
json.dumps(data, indent=2, ensure_ascii=False) + "\\n" reproduces it.

These tests pin the saved bytes to the canonical repo format:
json.dumps(data, indent=2, ensure_ascii=False) with one trailing
newline.
"""
import json
import tempfile
import unittest
from pathlib import Path

from athena.council import Board


def _canonical(data) -> bytes:
    return json.dumps(data, indent=2, ensure_ascii=False).encode("utf-8") + b"\n"


class BoardFormatTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "board.json"
        # Seed in canonical repo format, incl. a non-ASCII character
        # that the repo file stores as raw UTF-8.
        seed = {"tasks": [{
            "id": "SEED-1", "title": "café task", "seat": "builder",
            "detail": "", "status": "open", "claimed_by": "", "result": "",
        }]}
        self.path.write_bytes(_canonical(seed))
        self.board = Board(self.path)

    def test_add_task_saves_in_repo_format(self):
        self.board.add_task("NEW-1", "a new task", "builder")
        raw = self.path.read_bytes()
        data = json.loads(raw)
        self.assertEqual(raw, _canonical(data))
        self.assertTrue(raw.endswith(b"\n"))
        self.assertFalse(raw.endswith(b"\n\n"))

    def test_claim_saves_in_repo_format_and_is_minimal(self):
        before = self.path.read_text(encoding="utf-8").splitlines()
        self.board.claim("SEED-1", "Muse")
        raw = self.path.read_bytes()
        data = json.loads(raw)
        self.assertEqual(raw, _canonical(data))
        self.assertTrue(raw.endswith(b"\n"))
        self.assertFalse(raw.endswith(b"\n\n"))
        after = raw.decode("utf-8").splitlines()
        # Same line count; only the claimed task's status/claimed_by
        # lines may differ - no whole-file reformat.
        self.assertEqual(len(before), len(after))
        changed = [i for i, (a, b) in enumerate(zip(before, after)) if a != b]
        self.assertEqual(len(changed), 2)

    def test_complete_saves_in_repo_format(self):
        self.board.claim("SEED-1", "Muse")
        self.board.complete("SEED-1", "Muse", "done result")
        raw = self.path.read_bytes()
        data = json.loads(raw)
        self.assertEqual(raw, _canonical(data))
        self.assertTrue(raw.endswith(b"\n"))
        self.assertFalse(raw.endswith(b"\n\n"))

    def test_non_ascii_stays_raw_utf8_like_the_repo_file(self):
        self.board.claim("SEED-1", "Muse")
        raw = self.path.read_bytes()
        self.assertIn("café".encode("utf-8"), raw)
        self.assertNotIn(b"\\u00e9", raw)


if __name__ == "__main__":
    unittest.main()
