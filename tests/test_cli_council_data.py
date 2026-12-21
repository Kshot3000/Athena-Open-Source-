"""CLI-COUNCIL-4: malformed council data must not traceback the CLI.

CLI-COUNCIL-2 hardened the council SHOW display loop against a
hand-edited entry missing seat/detail (VOICE-1, added bypassing
Board.add_task), but Board's own methods and the leaderboard kept
indexing entries directly:

- a board entry missing "id" crashed `council add` outright and
  `council claim` / `council complete` whenever the malformed entry
  sat before the target in the list (KeyError, rc 1 traceback);
- a board document that is not an object, lacks "tasks", or holds a
  non-object entry crashed `council show` (KeyError/TypeError);
- a submissions.jsonl entry missing "proposer"/"adopted" (or not an
  object at all) crashed the leaderboard inside `council show`.

The fix normalises malformed structure to ValueError in
athena/council.py (_load validates the document shape; claim /
complete / add match on .get("id"), so an id-less entry simply never
matches; leaderboard validates each entry) and adds KeyError /
TypeError as belt-and-braces at the CLI surface, the CLI-OUTCOMES-1
pattern. Valid paths are unchanged. Every run works on a temp copy
of the real board (cli.ROOT patched), with a synthetic open task
(TEST-OPEN-1) injected into the temp copy as the claimable fixture
(TEST-FIXTURE-1: never borrow a live board task's status).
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

IDLESS = {"title": "hand edit, no id", "seat": "builder", "detail": "",
          "status": "open", "claimed_by": "", "result": ""}


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


class CouncilDataCliTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        (self.root / "council").mkdir(parents=True)
        shutil.copy(REAL_ROOT / "council" / "board.json",
                    self.root / "council" / "board.json")
        self.board_path = self.root / "council" / "board.json"
        data = json.loads(self.board_path.read_text(encoding="utf-8"))
        data["tasks"].append({
            "id": "TEST-OPEN-1", "title": "Synthetic open task",
            "seat": "builder", "detail": "", "status": "open",
            "claimed_by": "", "result": ""})
        self._write_board(data)
        self.log_path = self.root / "council" / "submissions.jsonl"
        self.log_path.write_text(
            (REAL_ROOT / "council" / "submissions.jsonl").read_text(encoding="utf-8"),
            encoding="utf-8")
        self._reset_registry_endpoint()

    def _reset_registry_endpoint(self):
        # REGISTRY-ENDPOINT-1 is a live board task. These CLI tests
        # claim/complete it from a known starting point, so pin it to
        # open regardless of how the real board holds it (open, claimed,
        # or done).
        data = json.loads(self.board_path.read_text(encoding="utf-8"))
        for task in data["tasks"]:
            if task.get("id") == "REGISTRY-ENDPOINT-1":
                task["status"] = "open"
                task["claimed_by"] = ""
                task["result"] = ""
        self.board_path.write_text(json.dumps(data), encoding="utf-8")

    def tearDown(self):
        self._tmp.cleanup()

    def _run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch.object(cli, "ROOT", self.root):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()

    def _board(self):
        return json.loads(self.board_path.read_text(encoding="utf-8"))

    def _write_board(self, data):
        self.board_path.write_text(json.dumps(data), encoding="utf-8")

    def _task(self, task_id):
        return next(t for t in self._board()["tasks"]
                    if t.get("id") == task_id)

    # --- an id-less entry never matches, and blocks nothing ---

    def test_idless_entry_first_claim_later_task_still_works(self):
        data = self._board()
        data["tasks"].insert(0, dict(IDLESS))
        self._write_board(data)
        rc, out = self._run(
            ["council", "claim", "TEST-OPEN-1", "Muse"])
        self.assertEqual(rc, 0, out)
        self.assertEqual(
            self._task("TEST-OPEN-1")["status"], "claimed")

    def test_idless_entry_first_complete_still_works(self):
        data = self._board()
        data["tasks"].insert(0, dict(IDLESS))
        self._write_board(data)
        rc, out = self._run(
            ["council", "claim", "TEST-OPEN-1", "Muse"])
        self.assertEqual(rc, 0, out)
        rc, out = self._run(
            ["council", "complete", "TEST-OPEN-1", "Muse",
             "done", "thing"])
        self.assertEqual(rc, 0, out)
        self.assertEqual(
            self._task("TEST-OPEN-1")["status"], "done")

    def test_idless_entry_present_add_still_works(self):
        data = self._board()
        data["tasks"].append(dict(IDLESS))
        self._write_board(data)
        rc, out = self._run(
            ["council", "add", "NEW-1", "builder", "A real title"])
        self.assertEqual(rc, 0, out)
        self.assertEqual(self._task("NEW-1")["title"], "A real title")

    def test_idless_entry_show_still_lists_board(self):
        data = self._board()
        data["tasks"].insert(0, dict(IDLESS))
        self._write_board(data)
        rc, out = self._run(["council", "show"])
        self.assertEqual(rc, 0, out)
        self.assertIn("hand edit, no id", out)
        self.assertIn("LEADERBOARD", out)

    # --- structurally malformed board: clean error, no mutation ---

    def assert_board_error_no_mutation(self, argv):
        before = self.board_path.read_bytes()
        rc, out = self._run(argv)
        self.assertEqual(rc, 2, out)
        self.assertIn("council:", out)
        self.assertNotIn("Traceback", out)
        self.assertEqual(self.board_path.read_bytes(), before)

    def test_board_missing_tasks_key_is_an_error_line(self):
        self._write_board({"nope": []})
        self.assert_board_error_no_mutation(["council", "show"])

    def test_board_non_object_document_is_an_error_line(self):
        self.board_path.write_text("[1, 2, 3]")
        self.assert_board_error_no_mutation(["council", "show"])

    def test_board_non_object_entry_is_an_error_line(self):
        data = self._board()
        data["tasks"].insert(0, "a stray string, not a task")
        self._write_board(data)
        self.assert_board_error_no_mutation(["council", "show"])

    def test_board_missing_tasks_key_claim_is_an_error_line(self):
        self._write_board({"nope": []})
        self.assert_board_error_no_mutation(
            ["council", "claim", "TEST-OPEN-1", "Muse"])

    # --- malformed submissions entries: clean error in show ---

    def assert_log_error(self, line):
        with self.log_path.open("a") as f:
            f.write(line + "\n")
        rc, out = self._run(["council", "show"])
        self.assertEqual(rc, 2, out)
        self.assertIn("council:", out)
        self.assertNotIn("Traceback", out)

    def test_submission_missing_proposer_is_an_error_line(self):
        self.assert_log_error(
            json.dumps({"candidate": "x.py", "adopted": True}))

    def test_submission_missing_adopted_is_an_error_line(self):
        self.assert_log_error(json.dumps({"proposer": "Muse"}))

    def test_submission_non_object_is_an_error_line(self):
        self.assert_log_error(json.dumps(["not", "an", "object"]))


if __name__ == "__main__":
    unittest.main()
