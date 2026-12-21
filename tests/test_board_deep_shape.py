"""BOARD-DEEP-1: board entries with wrong-typed fields must not be
silently accepted, miscounted, or leaked as internal errors.

CLI-COUNCIL-4 normalised the board's OUTER shape (a non-object
document, a missing/non-list "tasks", a non-object entry) to
ValueError in Board._load - but the TYPES of an entry's fields were
never validated, and the board was the last Athena journal in that
state (lessons, submissions, outcomes, the model registry and the
playbook all deep-validate at their boundaries - JOURNAL-DEEP-1,
OUTCOMES-DEEP-1, CLI-REGISTRY-1, CLI-PLAYBOOK-1):

- "status" as a list raises a raw TypeError ("unhashable type")
  inside Board.claim's status-membership test - the CLI surface
  catches TypeError as belt-and-braces and answers rc 2, but with
  the leaked internal message and no hint the board is malformed;
- "claimed_by" as an int/dict/list counts as a named owner: claim
  and complete refuse everyone else ("already claimed by 123"),
  so a corrupt entry blocks the task it sits on while naming
  nobody real;
- "title"/"seat"/"result" wrong types are carried and displayed
  as Python reprs by council show.

The fix validates field types in Board._load: every field Board
itself writes (id, title, seat, detail, status, claimed_by,
result) must be a string WHEN PRESENT, normalised to ValueError
like the document shape. Missing fields stay tolerated - a
hand-edited entry that lacks seat/detail (VOICE-1, CLI-COUNCIL-2)
must still load, display with placeholders, and be claimable.
Valid boards are unchanged.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

from athena import cli
from athena.council import Board

REAL_ROOT = Path(__file__).resolve().parent.parent

VALID_TASK = {"id": "T-1", "title": "a task", "seat": "builder",
              "detail": "", "status": "open", "claimed_by": "",
              "result": ""}

# Every field Board.add_task writes, in wrong-typed forms. bool and
# None are included: JSON true/null are the shapes a hand edit or a
# careless writer most plausibly produces.
STRING_FIELDS = ("id", "title", "seat", "detail", "status",
                 "claimed_by", "result")
BAD_VALUES = (42, 1.5, True, None, ["x"], {"x": 1})


def _board_in(td, tasks):
    path = Path(td) / "board.json"
    path.write_text(json.dumps({"tasks": tasks}), encoding="utf-8")
    return Board(path), path


class BoardDeepShapeTests(unittest.TestCase):
    def test_wrong_typed_fields_are_value_error(self):
        for field in STRING_FIELDS:
            for bad in BAD_VALUES:
                task = dict(VALID_TASK, **{field: bad})
                with tempfile.TemporaryDirectory() as td:
                    board, _ = _board_in(td, [task])
                    with self.assertRaises(
                            ValueError,
                            msg=f"{field}={bad!r} must be ValueError"):
                        board.tasks()

    def test_status_list_claim_is_value_error_not_type_error(self):
        # Pre-fix this raised TypeError ("unhashable type: 'list'")
        # from the status-membership test inside claim.
        task = dict(VALID_TASK, status=["claimed"])
        with tempfile.TemporaryDirectory() as td:
            board, _ = _board_in(td, [task])
            with self.assertRaises(ValueError):
                board.claim("T-1", "Muse")

    def test_non_string_claimant_blocks_nobody(self):
        # Pre-fix an int/dict/list claimed_by counted as a named
        # owner and refused every other claimant.
        for bad in BAD_VALUES:
            task = dict(VALID_TASK, status="claimed", claimed_by=bad)
            with tempfile.TemporaryDirectory() as td:
                board, _ = _board_in(td, [task])
                with self.assertRaises(ValueError,
                                       msg=f"claimed_by={bad!r}"):
                    board.claim("T-1", "Muse")

    def test_mutators_refuse_and_leave_board_untouched(self):
        task = dict(VALID_TASK, title=42)
        with tempfile.TemporaryDirectory() as td:
            board, path = _board_in(td, [task])
            before = path.read_bytes()
            for mutate in (
                    lambda: board.claim("T-1", "Muse"),
                    lambda: board.complete("T-1", "Muse", "done"),
                    lambda: board.add_task("T-2", "x", "builder")):
                with self.assertRaises(ValueError):
                    mutate()
            self.assertEqual(path.read_bytes(), before)

    def test_missing_fields_stay_tolerated(self):
        # The VOICE-1 shape (CLI-COUNCIL-2): an entry that bypassed
        # Board.add_task and lacks seat/detail still loads, and an
        # entry missing status/claimed_by is still claimable.
        task = {"id": "T-1", "title": "hand edited"}
        with tempfile.TemporaryDirectory() as td:
            board, _ = _board_in(td, [task])
            self.assertEqual(board.tasks(), [task])
            claimed = board.claim("T-1", "Muse")
            self.assertEqual(claimed["status"], "claimed")
            done = board.complete("T-1", "Muse", "shipped")
            self.assertEqual(done["result"], "shipped")

    def test_valid_board_round_trips(self):
        with tempfile.TemporaryDirectory() as td:
            board, _ = _board_in(td, [])
            board.add_task("T-1", "a task", "builder")
            board.claim("T-1", "Muse")
            done = board.complete("T-1", "Muse", "shipped")
            self.assertEqual(done["status"], "done")
            self.assertEqual(board.tasks()[0]["title"], "a task")

    def test_shipped_board_loads(self):
        board = Board(REAL_ROOT / "council" / "board.json")
        tasks = board.tasks()
        self.assertTrue(tasks)
        for task in tasks:
            for field in STRING_FIELDS:
                if field in task:
                    self.assertIsInstance(task[field], str)


class BoardDeepShapeCliTests(unittest.TestCase):
    """The CLI surface: a deep-malformed board answers with one
    council error line + return 2 (never a leaked TypeError phrase),
    and nothing else."""

    def _run_cli(self, board_path, argv):
        import athena.cli as cli_mod
        real_root = cli_mod.ROOT
        # Point the council branch at the scratch board by way of a
        # scratch root holding council/board.json + submissions.
        try:
            root = board_path.parent.parent
            (root / "council" / "submissions.jsonl").write_text(
                "", encoding="utf-8")
            cli_mod.ROOT = root
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                rc = cli.main(argv)
            return rc, out.getvalue()
        finally:
            cli_mod.ROOT = real_root

    def test_show_on_status_list_board_is_single_error_line(self):
        task = dict(VALID_TASK, status=["claimed"])
        with tempfile.TemporaryDirectory() as td:
            board_path = Path(td) / "council" / "board.json"
            board_path.parent.mkdir(parents=True)
            board_path.write_text(json.dumps({"tasks": [task]}),
                                  encoding="utf-8")
            rc, out = self._run_cli(board_path, ["council"])
            self.assertEqual(rc, 2)
            lines = [l for l in out.splitlines() if l.strip()]
            self.assertEqual(len(lines), 1)
            self.assertTrue(lines[0].startswith("council:"))
            self.assertNotIn("unhashable", lines[0])
            self.assertNotIn("BOARD", out)

    def test_claim_on_claimedby_int_board_is_error_line(self):
        task = dict(VALID_TASK, status="claimed", claimed_by=123)
        with tempfile.TemporaryDirectory() as td:
            board_path = Path(td) / "council" / "board.json"
            board_path.parent.mkdir(parents=True)
            board_path.write_text(json.dumps({"tasks": [task]}),
                                  encoding="utf-8")
            before = board_path.read_bytes()
            rc, out = self._run_cli(
                board_path, ["council", "claim", "T-1", "Muse"])
            self.assertEqual(rc, 2)
            self.assertTrue(out.strip().startswith("council:"))
            self.assertEqual(board_path.read_bytes(), before)


if __name__ == "__main__":
    unittest.main()
