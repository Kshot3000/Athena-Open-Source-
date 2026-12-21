"""CLI-ARGS-1: CLI user errors must not crash with tracebacks.

Several cli.py branches indexed argv without checking: `lab
--candidate` with no value (IndexError), `eval-codefix --candidate`
with no `--case` flag (ValueError from argv.index), `seal` with
missing args or a non-integer case count (IndexError/ValueError),
`seal-verify` with a missing arg, and `council claim/complete/add`
with missing args or an unknown/duplicate task id (ValueError from
the board). A nonexistent --candidate file likewise raised
FileNotFoundError. eval-model already shows the intended shape:
print a usage/error line and return a nonzero exit code.

These tests pin that shape for every affected branch: cli.main
returns 2, prints a usage/error line, and raises nothing. Agent is
stubbed (as in test_cli_lab_gate) so no branch reaches the live
playbook, subject, memory, or board.
"""
import contextlib
import io
import unittest
from unittest import mock

from athena import cli


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


def _run(argv):
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
    return rc, buf.getvalue()


class MissingArgumentTests(unittest.TestCase):
    def assert_usage_error(self, argv):
        rc, out = _run(argv)
        self.assertEqual(rc, 2, f"{argv} -> rc {rc}, out: {out!r}")
        self.assertTrue(out.strip(), f"{argv} printed nothing")

    def test_lab_candidate_missing_value(self):
        self.assert_usage_error(["lab", "--candidate"])

    def test_eval_codefix_candidate_missing_value(self):
        self.assert_usage_error(["eval-codefix", "--candidate"])

    def test_eval_codefix_candidate_without_case_flag(self):
        self.assert_usage_error(["eval-codefix", "--candidate", "x.py"])

    def test_eval_codefix_case_missing_value(self):
        self.assert_usage_error(
            ["eval-codefix", "--candidate", "x.py", "--case"])

    def test_seal_missing_args(self):
        self.assert_usage_error(["seal"])
        self.assert_usage_error(["seal", "holdout.json", "local"])

    def test_seal_non_integer_case_count(self):
        self.assert_usage_error(
            ["seal", "holdout.json", "local", "notanint", "m.json"])

    def test_seal_verify_missing_arg(self):
        self.assert_usage_error(["seal-verify"])
        self.assert_usage_error(["seal-verify", "manifest.json"])

    def test_council_claim_missing_name(self):
        self.assert_usage_error(["council", "claim", "SOME-1"])

    def test_council_complete_missing_name(self):
        self.assert_usage_error(["council", "complete", "SOME-1"])

    def test_council_add_missing_seat(self):
        self.assert_usage_error(["council", "add", "SOME-1"])

    def test_council_unknown_task_id(self):
        # Board.claim raises ValueError for an unknown id; the CLI
        # surface converts it to an error line + exit 2 (the board
        # file is only read on this path - the raise precedes any save)
        rc, out = _run(["council", "claim", "NOPE-999", "Muse"])
        self.assertEqual(rc, 2)
        self.assertIn("council:", out)


class CandidateFileTests(unittest.TestCase):
    def test_lab_candidate_file_not_found(self):
        rc, out = _run(["lab", "--candidate", "/nonexistent/cand.py"])
        self.assertEqual(rc, 2)
        self.assertIn("not found", out)

    def test_eval_codefix_candidate_file_not_found(self):
        rc, out = _run(["eval-codefix", "--candidate",
                        "/nonexistent/fix.py", "--case", "discount-permille"])
        self.assertEqual(rc, 2)
        self.assertIn("not found", out)


if __name__ == "__main__":
    unittest.main()
