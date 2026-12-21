"""CLI-COUNCIL-5: council show must not print partial output on error.

CLI-COUNCIL-4 made malformed board/submissions data answer with a
clean error line + return 2 instead of a traceback - but the show
branch STREAMED its output: it printed "BOARD", then each task line
as it went, then the "LEADERBOARD" header, and only then called
leaderboard(). A malformed submissions entry therefore answered with
the entire board listing followed by one error line (and a malformed
board answered with a stray "BOARD" header before the error) - a
script reading the output cannot tell where the listing ends and the
error begins, and the error path carries a misleading partial success.

The lessons command already follows the right pattern (CLI-MEMORY-1:
materialise first, so a data error is the only output). Show now does
the same: every line (board rows + leaderboard rows) is built before
anything is printed, so a data error is the ONLY line printed. Valid
paths are unchanged. Every run works on a temp copy of the real
board (cli.ROOT patched).
"""
import contextlib
import io
import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli

REAL_ROOT = Path(__file__).resolve().parent.parent


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


class CouncilShowPartialOutputTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        (self.root / "council").mkdir(parents=True)
        shutil.copy(REAL_ROOT / "council" / "board.json",
                    self.root / "council" / "board.json")
        self.board_path = self.root / "council" / "board.json"
        self.log_path = self.root / "council" / "submissions.jsonl"
        self.log_path.write_text(
            (REAL_ROOT / "council" / "submissions.jsonl").read_text())

    def tearDown(self):
        self._tmp.cleanup()

    def _run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch.object(cli, "ROOT", self.root):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()

    def assert_error_is_only_output(self, out):
        lines = [ln for ln in out.splitlines() if ln.strip()]
        self.assertEqual(len(lines), 1, out)
        self.assertTrue(lines[0].startswith("council:"), out)
        self.assertNotIn("BOARD", out)
        self.assertNotIn("LEADERBOARD", out)
        self.assertNotIn("Traceback", out)

    # --- malformed submissions: no board listing before the error ---

    def test_submission_missing_proposer_prints_no_partial_board(self):
        with self.log_path.open("a") as f:
            f.write(json.dumps({"candidate": "x.py", "adopted": True})
                    + "\n")
        rc, out = self._run(["council", "show"])
        self.assertEqual(rc, 2, out)
        self.assert_error_is_only_output(out)

    def test_submission_non_object_prints_no_partial_board(self):
        with self.log_path.open("a") as f:
            f.write(json.dumps(["not", "an", "object"]) + "\n")
        rc, out = self._run(["council", "show"])
        self.assertEqual(rc, 2, out)
        self.assert_error_is_only_output(out)

    # --- malformed board: no stray BOARD header before the error ---

    def test_board_missing_tasks_key_prints_no_board_header(self):
        self.board_path.write_text(json.dumps({"nope": []}))
        rc, out = self._run(["council", "show"])
        self.assertEqual(rc, 2, out)
        self.assert_error_is_only_output(out)

    def test_board_non_object_document_prints_no_board_header(self):
        self.board_path.write_text("[1, 2, 3]")
        rc, out = self._run(["council", "show"])
        self.assertEqual(rc, 2, out)
        self.assert_error_is_only_output(out)

    def test_board_non_object_entry_prints_no_board_header(self):
        data = json.loads(self.board_path.read_text())
        data["tasks"].insert(0, "a stray string, not a task")
        self.board_path.write_text(json.dumps(data))
        rc, out = self._run(["council", "show"])
        self.assertEqual(rc, 2, out)
        self.assert_error_is_only_output(out)

    # --- valid paths unchanged ---

    def test_valid_show_prints_board_then_leaderboard(self):
        rc, out = self._run(["council", "show"])
        self.assertEqual(rc, 0, out)
        self.assertTrue(out.startswith("BOARD\n"), out)
        self.assertIn("LEADERBOARD (council submissions)", out)
        self.assertIn("claude:", out)
        # Board section precedes the leaderboard section.
        self.assertLess(out.index("BOARD"), out.index("LEADERBOARD"))

    def test_valid_show_tolerates_idless_entry(self):
        data = json.loads(self.board_path.read_text())
        data["tasks"].insert(0, {"title": "hand edit, no id",
                                 "seat": "builder", "detail": "",
                                 "status": "open", "claimed_by": "",
                                 "result": ""})
        self.board_path.write_text(json.dumps(data))
        rc, out = self._run(["council", "show"])
        self.assertEqual(rc, 0, out)
        self.assertIn("hand edit, no id", out)
        self.assertIn("LEADERBOARD", out)


if __name__ == "__main__":
    unittest.main()
