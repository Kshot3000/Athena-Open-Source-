"""CLI-CANDIDATE-1: candidate files that exist but cannot be read as
text must not traceback.

Both candidate-taking commands checked only ``Path.is_file()`` and
then read the file unguarded:

- ``lab --candidate <file>`` constructs ``proposer_from_file(path)``,
  whose ``read_text()`` raised an uncaught UnicodeDecodeError on a
  binary/garbled candidate (rc 1 traceback);
- ``eval-codefix --candidate <file> --case <id>`` did
  ``run_case(Path(path).read_text(), case)`` with the same hole.

An unreadable or vanished file (OSError) lands in the same place.
Existence is not readability: a read failure is a user error at the
CLI surface - one error line, return 2 - while the proposer_file /
codefix APIs stay unchanged. Valid candidate paths are pinned
unchanged (lab reaches the gate and returns its verdict code;
eval-codefix scores a reference fix at rc 0).
"""
import contextlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena.evals_codefix import CODEFIX_CASES
from athena.selfmod import LabResult

BINARY = b"\xff\xfe\x00not-a-python-file"


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


def _run(argv):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rc = cli.main(argv)
    return rc, buf.getvalue()


def _binary_candidate(testcase):
    tmp = tempfile.TemporaryDirectory()
    testcase.addCleanup(tmp.cleanup)
    path = Path(tmp.name) / "candidate.py"
    path.write_bytes(BINARY)
    return str(path)


class LabCandidateReadTests(unittest.TestCase):
    def _run_lab(self, argv):
        calls = []

        def fake_cycle(subject, memory, proposer, suites=None):
            calls.append(proposer)
            return LabResult(False, "pinned fake - not adopted", {}, {})

        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch("athena.selfmod.run_lab_cycle", fake_cycle), \
                mock.patch("athena.council.log_submission",
                           lambda *a, **k: None):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, calls, buf.getvalue()

    def test_binary_candidate_is_a_usage_error_not_a_traceback(self):
        rc, calls, out = self._run_lab(
            ["lab", "--candidate", _binary_candidate(self)])
        self.assertEqual(rc, 2)
        self.assertIn("could not be read", out)
        self.assertNotIn("Traceback", out)
        self.assertEqual(calls, [])  # the gate never ran

    def test_valid_candidate_still_reaches_the_gate(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        path = Path(tmp.name) / "candidate.py"
        path.write_text("KEYWORDS = {}\n", encoding="utf-8")
        rc, calls, out = self._run_lab(["lab", "--candidate", str(path)])
        # Not adopted -> the candidate path's verdict code, not 2.
        self.assertEqual(rc, 1)
        self.assertEqual(len(calls), 1)
        # The proposer the gate received yields the file's text.
        self.assertEqual(calls[0]("ignored", []), "KEYWORDS = {}\n")
        self.assertIn("adopted=False", out)


class CodefixCandidateReadTests(unittest.TestCase):
    def test_binary_candidate_is_a_usage_error_not_a_traceback(self):
        rc, out = _run(["eval-codefix", "--candidate",
                        _binary_candidate(self),
                        "--case", CODEFIX_CASES[0].id])
        self.assertEqual(rc, 2)
        self.assertIn("could not be read", out)
        self.assertNotIn("Traceback", out)

    def test_valid_candidate_still_scores(self):
        case = CODEFIX_CASES[0]
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        path = Path(tmp.name) / "fix.py"
        path.write_text(case.reference_source, encoding="utf-8")
        rc, out = _run(["eval-codefix", "--candidate", str(path),
                        "--case", case.id])
        self.assertEqual(rc, 0)
        self.assertIn("passed=True", out)


if __name__ == "__main__":
    unittest.main()
