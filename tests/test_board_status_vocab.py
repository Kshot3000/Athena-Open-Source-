"""BOARD-STATUS-1: a board entry's status must be one of the
statuses Board itself understands, not just any string.

BOARD-DEEP-1 validated the board's field TYPES at load (status
must be a string), but never its VOCABULARY - while every other
branched-on enum in the repo validates its vocabulary at its
boundary (Lesson.status in memory.py, Outcome.verdict in
outcomes.py, registry tier/status in models.py, CLI-REGISTRY-1).
Board.claim / Board.complete branch on status by exact equality:

- claim refuses {"claimed", "in_progress"} owners and "done";
- complete refuses "done" (COUNCIL-COMPLETE-1, so a done task's
  teach-back result cannot be overwritten).

A hand-edited status outside the vocabulary falls through BOTH
guards (observed in a scratch copy, 2026-11-19):

- "Done" / "DONE" / "done " / "closed" / "complete": the task
  loads, claim succeeds, and complete OVERWRITES the original
  teach-back result - COUNCIL-COMPLETE-1 evaded by spelling;
- "Claimed" / "claimed " with claimed_by naming another AI:
  the ownership check never fires, so the task can be STOLEN.

The fix validates the vocabulary in Board._load: a PRESENT
status must be one of {"open", "claimed", "in_progress", "done"}
(the three Board writes plus the legacy in_progress spelling
claim honours), normalised to ValueError naming the entry and
the bad value. A MISSING status stays tolerated (the VOICE-1 /
BOARD-DEEP-1 rule: missing fields load, display, and claim).
Valid boards are unchanged.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

from athena.council import Board

REAL_ROOT = Path(__file__).resolve().parent.parent

VALID_TASK = {"id": "T-1", "title": "a task", "seat": "builder",
              "detail": "", "status": "open", "claimed_by": "",
              "result": ""}

KNOWN_STATUSES = ("open", "claimed", "in_progress", "done")
# Spellings a hand edit plausibly produces for a real status, plus
# outright inventions - each previously fell through every guard.
BAD_STATUSES = ("Done", "DONE", "done ", " done", "closed",
                "complete", "finished", "Claimed", "CLAIMED",
                "claimed ", "Open", "opem", "bogus", "")


def _board_in(td, tasks):
    path = Path(td) / "board.json"
    path.write_text(json.dumps({"tasks": tasks}), encoding="utf-8")
    return Board(path), path


class BoardStatusVocabTests(unittest.TestCase):
    def test_unknown_status_is_value_error(self):
        for bad in BAD_STATUSES:
            task = dict(VALID_TASK, status=bad)
            with tempfile.TemporaryDirectory() as td:
                board, _ = _board_in(td, [task])
                with self.assertRaises(
                        ValueError, msg=f"status={bad!r} must be ValueError"):
                    board.tasks()

    def test_known_statuses_load(self):
        for good in KNOWN_STATUSES:
            task = dict(VALID_TASK, status=good)
            with tempfile.TemporaryDirectory() as td:
                board, _ = _board_in(td, [task])
                self.assertEqual(board.tasks()[0]["status"], good)

    def test_misspelt_done_cannot_be_reclaimed_or_overwritten(self):
        # Pre-fix: claim + complete both succeeded on a "Done" task
        # and complete replaced its teach-back result.
        for bad in ("Done", "DONE", "done ", "closed"):
            task = dict(VALID_TASK, status=bad,
                        result="original teach-back")
            with tempfile.TemporaryDirectory() as td:
                board, path = _board_in(td, [task])
                before = path.read_bytes()
                with self.assertRaises(ValueError, msg=f"status={bad!r}"):
                    board.claim("T-1", "mallory")
                with self.assertRaises(ValueError, msg=f"status={bad!r}"):
                    board.complete("T-1", "mallory", "overwritten")
                self.assertEqual(path.read_bytes(), before)

    def test_misspelt_claimed_cannot_be_stolen(self):
        # Pre-fix: "Claimed" with claimed_by=alice could be claimed
        # by anyone - the ownership membership test never matched.
        for bad in ("Claimed", "CLAIMED", "claimed "):
            task = dict(VALID_TASK, status=bad, claimed_by="alice")
            with tempfile.TemporaryDirectory() as td:
                board, path = _board_in(td, [task])
                before = path.read_bytes()
                with self.assertRaises(ValueError, msg=f"status={bad!r}"):
                    board.claim("T-1", "mallory")
                self.assertEqual(path.read_bytes(), before)

    def test_missing_status_stays_tolerated(self):
        # The VOICE-1 shape: no status field at all still loads and
        # is claimable/completable (BOARD-DEEP-1 missing-field rule).
        task = {"id": "T-1", "title": "hand edited"}
        with tempfile.TemporaryDirectory() as td:
            board, _ = _board_in(td, [task])
            self.assertEqual(board.tasks(), [task])
            claimed = board.claim("T-1", "Muse")
            self.assertEqual(claimed["status"], "claimed")

    def test_in_progress_ownership_still_protected(self):
        # The legacy spelling claim honours stays in the vocabulary
        # and keeps its owner (test_council_concurrency pins this
        # behaviour at the claim layer too).
        task = dict(VALID_TASK, status="in_progress", claimed_by="alice")
        with tempfile.TemporaryDirectory() as td:
            board, _ = _board_in(td, [task])
            with self.assertRaises(ValueError):
                board.claim("T-1", "mallory")
            claimed = board.claim("T-1", "alice")
            self.assertEqual(claimed["status"], "claimed")

    def test_shipped_board_loads(self):
        board = Board(REAL_ROOT / "council" / "board.json")
        for task in board.tasks():
            if "status" in task:
                self.assertIn(task["status"], KNOWN_STATUSES)


class BoardStatusVocabCliTests(unittest.TestCase):
    """The CLI surface: an unknown-status board answers with one
    council error line + return 2, board untouched."""

    def _run_cli(self, board_path, argv):
        import athena.cli as cli_mod
        real_root = cli_mod.ROOT
        try:
            root = board_path.parent.parent
            (root / "council" / "submissions.jsonl").write_text(
                "", encoding="utf-8")
            cli_mod.ROOT = root
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                rc = cli_mod.main(argv)
            return rc, out.getvalue()
        finally:
            cli_mod.ROOT = real_root

    def test_claim_on_misspelt_done_board_is_error_line(self):
        task = dict(VALID_TASK, status="Done",
                    result="original teach-back")
        with tempfile.TemporaryDirectory() as td:
            board_path = Path(td) / "council" / "board.json"
            board_path.parent.mkdir(parents=True)
            board_path.write_text(json.dumps({"tasks": [task]}),
                                  encoding="utf-8")
            before = board_path.read_bytes()
            rc, out = self._run_cli(
                board_path, ["council", "claim", "T-1", "mallory"])
            self.assertEqual(rc, 2)
            self.assertTrue(out.strip().startswith("council:"))
            self.assertEqual(board_path.read_bytes(), before)


if __name__ == "__main__":
    unittest.main()
