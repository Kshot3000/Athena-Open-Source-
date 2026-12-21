"""CLI-COUNCIL-1: council CLI silent failures must be usage errors.

The council branch dispatched on the subcommand with an else that
printed the board, so ANY unknown subcommand - including a typo'd
`claim` - silently "succeeded" (board printed, exit 0) while doing
nothing the user asked. `complete` and `add` checked only that the
task id and name/seat were present, so `council complete <id> <name>`
with no result text completed the task with an EMPTY result, and
`council add <id> <seat>` with no title added a title-less task -
both exit 0, both corrupting the board that COUNCIL.md calls the
single source of who is doing what.

These tests pin the CLI-ARGS-1 shape for the council branch: a
usage/error line and return 2, with the board file untouched. The
Board API is unchanged. Every run works on a temp copy of the real
board (cli.ROOT patched), so a pre-fix failure can never mutate the
live board.

TEST-FIXTURE-1: the claimable fixture is a synthetic open task
(TEST-OPEN-1) injected into the temp copy in setUp - never a live
board task. These tests originally borrowed TEST-OPEN-1's
predecessor slot on the real board (an open, unclaimed task); the
moment a council member legitimately claimed that task in
production (91de040), six tests across three files failed on a
healthy tree. A fixture whose state the real world controls is
not a fixture.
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


class CouncilCliTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        (self.root / "council").mkdir(parents=True)
        shutil.copy(REAL_ROOT / "council" / "board.json",
                    self.root / "council" / "board.json")
        (self.root / "council" / "submissions.jsonl").write_text("")
        self.board_path = self.root / "council" / "board.json"
        # TEST-FIXTURE-1: inject the synthetic claimable task into
        # the TEMP copy only; the live board is never a fixture.
        data = json.loads(self.board_path.read_text())
        data["tasks"].append({
            "id": "TEST-OPEN-1", "title": "Synthetic open task",
            "seat": "builder", "detail": "", "status": "open",
            "claimed_by": "", "result": ""})
        self.board_path.write_text(json.dumps(data))
        self.board_before = self.board_path.read_bytes()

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

    def assert_usage_error_no_mutation(self, argv):
        rc, out = self._run(argv)
        self.assertEqual(rc, 2, out)
        self.assertIn("usage:", out)
        self.assertEqual(self.board_path.read_bytes(), self.board_before)

    # --- the three silent failures ---

    def test_unknown_subcommand_is_a_usage_error(self):
        self.assert_usage_error_no_mutation(["council", "bogus"])

    def test_typoed_claim_is_a_usage_error(self):
        # The consequential typo: "cliam" used to print the board and
        # return 0 while claiming nothing.
        self.assert_usage_error_no_mutation(
            ["council", "cliam", "TEST-OPEN-1", "Muse"])

    def test_complete_without_result_text_is_a_usage_error(self):
        self.assert_usage_error_no_mutation(
            ["council", "complete", "TEST-OPEN-1", "Muse"])

    def test_add_without_title_is_a_usage_error(self):
        self.assert_usage_error_no_mutation(
            ["council", "add", "NEW-1", "builder"])

    # --- CLI-COUNCIL-3: claim is exact-arity ---

    def test_claim_with_extra_argument_is_a_usage_error(self):
        # Claim's trailing tokens are not free text (complete/add
        # legitimately join theirs), so an extra token was the one
        # council path still silently dropping user input at rc 0
        # while the claim itself proceeded and mutated the board.
        self.assert_usage_error_no_mutation(
            ["council", "claim", "TEST-OPEN-1", "Muse",
             "extra"])

    def test_claim_with_multiple_extra_arguments_is_a_usage_error(self):
        self.assert_usage_error_no_mutation(
            ["council", "claim", "TEST-OPEN-1", "Muse",
             "extra", "tokens"])

    # --- CLI-COUNCIL-6: blank values are usage errors ---

    def test_claim_with_blank_name_is_a_usage_error(self):
        # An empty or whitespace-only claimant claimed the task at
        # rc 0: the board recorded a blank claimed_by who blocks
        # every other member while naming nobody. CLI-COUNCIL-1
        # fixed the MISSING-argument forms and CLI-SEAL-VALUES-1
        # fixed seal's empty author; council's own value arguments
        # were never blank-checked.
        for name in ("", "   "):
            self.assert_usage_error_no_mutation(
                ["council", "claim", "TEST-OPEN-1", name])

    def test_claim_with_blank_task_id_is_a_usage_error(self):
        self.assert_usage_error_no_mutation(
            ["council", "claim", "   ", "Muse"])

    def test_add_with_blank_values_is_a_usage_error(self):
        # Blank task-id, seat and title each added a task at rc 0 -
        # a title of spaces is the no-title task CLI-COUNCIL-1
        # banned, spelled with whitespace.
        self.assert_usage_error_no_mutation(
            ["council", "add", "", "builder", "A real title"])
        self.assert_usage_error_no_mutation(
            ["council", "add", "NEW-1", "   ", "A real title"])
        self.assert_usage_error_no_mutation(
            ["council", "add", "NEW-1", "builder", "   "])
        self.assert_usage_error_no_mutation(
            ["council", "add", "NEW-1", "builder", " ", "  "])

    def test_complete_with_blank_result_is_a_usage_error(self):
        rc, out = self._run(
            ["council", "claim", "TEST-OPEN-1", "Muse"])
        self.assertEqual(rc, 0, out)
        self.board_before = self.board_path.read_bytes()
        # A whitespace result is the empty result CLI-COUNCIL-1
        # banned: the task completes and its teach-back record
        # says nothing.
        for result in ("", "   "):
            self.assert_usage_error_no_mutation(
                ["council", "complete", "TEST-OPEN-1",
                 "Muse", result])
        self.assertEqual(self._task("TEST-OPEN-1")["status"],
                         "claimed")

    def test_complete_with_blank_name_is_a_usage_error(self):
        rc, out = self._run(
            ["council", "claim", "TEST-OPEN-1", "Muse"])
        self.assertEqual(rc, 0, out)
        self.board_before = self.board_path.read_bytes()
        self.assert_usage_error_no_mutation(
            ["council", "complete", "TEST-OPEN-1", "   ",
             "A real result"])

    # --- valid paths still work ---

    def test_show_is_default_and_explicit(self):
        for argv in (["council"], ["council", "show"]):
            rc, out = self._run(argv)
            self.assertEqual(rc, 0, out)
            self.assertIn("BOARD", out)

    # --- CLI-COUNCIL-2: a hand-edited entry must not crash show ---

    def test_show_tolerates_entry_missing_seat_and_detail(self):
        # VOICE-1 was hand-added in 2d498a5 bypassing Board.add_task,
        # so it carried no seat/detail; `council show` indexed
        # t['seat'] and died with KeyError part-way through the board.
        data = json.loads(self.board_path.read_text())
        task = next(t for t in data["tasks"] if t["id"] == "VOICE-1")
        task.pop("seat", None)
        task.pop("detail", None)
        self.board_path.write_text(json.dumps(data))
        rc, out = self._run(["council", "show"])
        self.assertEqual(rc, 0, out)
        self.assertIn("VOICE-1", out)
        self.assertIn("unknown", out)

    def test_real_board_entries_carry_all_board_fields(self):
        # The data half of CLI-COUNCIL-2: every entry on the real
        # board must carry the fields Board.add_task always sets, so
        # a future hand edit that drops one fails here, not live.
        data = json.loads(
            (REAL_ROOT / "council" / "board.json").read_text())
        required = {"id", "title", "seat", "detail", "status",
                    "claimed_by", "result"}
        for task in data["tasks"]:
            self.assertTrue(
                required <= set(task),
                f"{task.get('id')} missing {required - set(task)}")

    def test_claim_complete_add_with_text_still_work(self):
        rc, out = self._run(
            ["council", "claim", "TEST-OPEN-1", "Muse"])
        self.assertEqual(rc, 0, out)
        self.assertEqual(self._task("TEST-OPEN-1")["status"],
                         "claimed")
        rc, out = self._run(
            ["council", "complete", "TEST-OPEN-1", "Muse",
             "done", "with", "evidence"])
        self.assertEqual(rc, 0, out)
        task = self._task("TEST-OPEN-1")
        self.assertEqual(task["status"], "done")
        self.assertEqual(task["result"], "done with evidence")
        rc, out = self._run(
            ["council", "add", "NEW-1", "builder", "A", "real", "title"])
        self.assertEqual(rc, 0, out)
        self.assertEqual(self._task("NEW-1")["title"], "A real title")


if __name__ == "__main__":
    unittest.main()
