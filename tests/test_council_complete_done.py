"""COUNCIL-COMPLETE-1: completing a done task must not overwrite it.

Board.claim refuses a done task outright ("already done"), but
Board.complete never checked the status at all: `council complete`
on a done task succeeded at rc 0 and silently replaced the task's
result - the teach-back record COUNCIL.md treats as the board's
single source of who did what - with whatever the second caller
typed. Observed 2026-11-19 in a scratch copy: completing the
long-done SEC-1 with a probe string overwrote its historical
result and the CLI printed it as a success.

Done is terminal. complete() now raises ValueError for a done
task (its existing API contract - claim raises the same way, and
the CLI council surface already answers Board ValueErrors with an
error line + return 2, board untouched). Completing open and
claimed tasks is unchanged, including completing an unclaimed
task, which the board has always allowed.

TEST-FIXTURE-1: the CLI tests' claimable fixture is a synthetic
open task (TEST-OPEN-1) injected into the temp board copy in
setUp, never a live board task - a live task's open status is
the council's to change, and did (91de040). The done fixture
stays SEC-1: done is terminal by the rule this file pins, so
its status cannot move under the test.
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
from athena.council import Board

REAL_ROOT = Path(__file__).resolve().parent.parent


class BoardCompleteDoneTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.path = Path(self._tmp.name) / "board.json"
        self.board = Board(self.path)
        self.board.add_task("T-1", "Do a thing", "proposer")

    def tearDown(self):
        self._tmp.cleanup()

    def _task(self, task_id="T-1"):
        data = json.loads(self.path.read_text(encoding="utf-8"))
        return next(t for t in data["tasks"] if t["id"] == task_id)

    def test_recomplete_by_same_claimant_is_refused(self):
        self.board.claim("T-1", "Muse")
        self.board.complete("T-1", "Muse", "the real result")
        before = self.path.read_bytes()
        with self.assertRaises(ValueError):
            self.board.complete("T-1", "Muse", "overwritten")
        self.assertEqual(self.path.read_bytes(), before)
        self.assertEqual(self._task()["result"], "the real result")
        self.assertEqual(self._task()["status"], "done")

    def test_recomplete_by_another_ai_is_refused(self):
        self.board.claim("T-1", "Muse")
        self.board.complete("T-1", "Muse", "the real result")
        with self.assertRaises(ValueError):
            self.board.complete("T-1", "local", "hijacked")
        self.assertEqual(self._task()["result"], "the real result")

    def test_claimed_task_still_completes(self):
        self.board.claim("T-1", "Muse")
        task = self.board.complete("T-1", "Muse", "done it")
        self.assertEqual(task["status"], "done")
        self.assertEqual(task["result"], "done it")

    def test_open_task_still_completes(self):
        # Completing an unclaimed task is long-standing board
        # behaviour (claimed_by "" passes the ownership check);
        # only the done state becomes terminal in this task.
        task = self.board.complete("T-1", "Muse", "done unclaimed")
        self.assertEqual(task["status"], "done")


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


class CouncilCompleteDoneCliTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        (self.root / "council").mkdir(parents=True)
        shutil.copy(REAL_ROOT / "council" / "board.json",
                    self.root / "council" / "board.json")
        (self.root / "council" / "submissions.jsonl").write_text("")
        self.board_path = self.root / "council" / "board.json"
        data = json.loads(self.board_path.read_text())
        data["tasks"].append({
            "id": "TEST-OPEN-1", "title": "Synthetic open task",
            "seat": "builder", "detail": "", "status": "open",
            "claimed_by": "", "result": ""})
        self.board_path.write_text(json.dumps(data))

    def tearDown(self):
        self._tmp.cleanup()

    def _run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch.object(cli, "ROOT", self.root):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()

    def _task(self, task_id):
        data = json.loads(self.board_path.read_text())
        return next(t for t in data["tasks"] if t["id"] == task_id)

    def test_complete_done_task_is_an_error_and_board_untouched(self):
        # SEC-1 has been done since 2026-11-17; its result is a
        # historical record, not a field a later caller may rewrite.
        before = self.board_path.read_bytes()
        original = self._task("SEC-1")["result"]
        rc, out = self._run(
            ["council", "complete", "SEC-1", "Muse", "overwritten"])
        self.assertEqual(rc, 2, out)
        self.assertIn("council:", out)
        self.assertEqual(self.board_path.read_bytes(), before)
        self.assertEqual(self._task("SEC-1")["result"], original)

    def test_second_complete_after_valid_complete_is_an_error(self):
        rc, out = self._run(
            ["council", "claim", "TEST-OPEN-1", "Muse"])
        self.assertEqual(rc, 0, out)
        rc, out = self._run(
            ["council", "complete", "TEST-OPEN-1", "Muse",
             "first result"])
        self.assertEqual(rc, 0, out)
        before = self.board_path.read_bytes()
        rc, out = self._run(
            ["council", "complete", "TEST-OPEN-1", "Muse",
             "second result"])
        self.assertEqual(rc, 2, out)
        self.assertIn("council:", out)
        self.assertEqual(self.board_path.read_bytes(), before)
        self.assertEqual(
            self._task("TEST-OPEN-1")["result"], "first result")


if __name__ == "__main__":
    unittest.main()
