"""CLI-CANDIDATE-SECRET-1 (issue #247): candidate paths must not echo.

Both candidate-taking commands interpolated the raw user-supplied
path into their output with no credential-shape screen:

- ``lab --candidate <file>``: "candidate file not found: {path}",
  "candidate file could not be read: {path}: {e}" (the OSError string
  also embeds the filename) and the success line "candidate {path}:
  adopted=...". The path was also passed to log_submission, so it
  was persisted to council/submissions.jsonl - and log_submission
  derives the entry's proposer from the filename's first token, so a
  fragment could leak through the proposer field too.
- ``eval-codefix --candidate <file> --case <id>``: the same
  not-found / could-not-read echoes plus its success line.

A credential pasted as the candidate filename (password assignment,
sk- token) was therefore reprinted - and, for lab, written to the
submissions log. The scan CLI (#246) established the treatment reused
here: scan_output screen, standard withheld notice, drop the raw
exception string when withheld, clean and placeholder paths still
name themselves, and a readable credential-shaped filename still
runs. log_submission screens centrally, so every caller is covered.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli, council
from athena.council import WITHHELD_CANDIDATE_PATH, WITHHELD_PROPOSER
from athena.evals_codefix import CODEFIX_CASES
from athena.selfmod import LabResult


SECRET = "aB3dF6hJ9kL2mN5pQ8rS4tV7wX0yZ1"
TOKEN = "sk-" + "abcdefghijklmnopqrstuvwxyz0123456789ABCD"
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


def _run_lab(argv):
    def fake_cycle(subject, memory, proposer, suites=None):
        return LabResult(False, "pinned fake - not adopted", {}, {})

    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent), \
            mock.patch("athena.selfmod.run_lab_cycle", fake_cycle), \
            mock.patch("athena.council.log_submission",
                       lambda *a, **k: None):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
    return rc, buf.getvalue()


class LabCandidateSecretScreenTests(unittest.TestCase):
    def test_missing_credential_assignment_path_is_withheld(self):
        path = f"password = {SECRET}"
        rc, out = _run_lab(["lab", "--candidate", path])
        self.assertEqual(rc, 2, out)
        self.assertIn("candidate file not found", out)
        self.assertIn(WITHHELD_CANDIDATE_PATH, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn(path, out)

    def test_missing_sk_token_path_is_withheld(self):
        rc, out = _run_lab(["lab", "--candidate", TOKEN])
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD_CANDIDATE_PATH, out)
        self.assertNotIn(TOKEN, out)

    def test_clean_missing_path_still_names_itself(self):
        rc, out = _run_lab(["lab", "--candidate", "no-such-candidate.py"])
        self.assertEqual(rc, 2, out)
        self.assertIn("no-such-candidate.py", out)
        self.assertNotIn(WITHHELD_CANDIDATE_PATH, out)

    def test_placeholder_missing_path_still_echoes(self):
        path = "password = replace-me-before-deploy"
        rc, out = _run_lab(["lab", "--candidate", path])
        self.assertEqual(rc, 2, out)
        self.assertIn(path, out)
        self.assertNotIn(WITHHELD_CANDIDATE_PATH, out)

    def test_unreadable_credential_shaped_filename_is_withheld(self):
        with tempfile.TemporaryDirectory() as td:
            target = Path(td) / TOKEN
            target.write_bytes(BINARY)
            rc, out = _run_lab(["lab", "--candidate", str(target)])
        self.assertEqual(rc, 2, out)
        self.assertIn("could not be read", out)
        self.assertIn(WITHHELD_CANDIDATE_PATH, out)
        self.assertNotIn(TOKEN, out)

    def test_readable_credential_shaped_filename_still_runs(self):
        with tempfile.TemporaryDirectory() as td:
            target = Path(td) / TOKEN
            target.write_text("KEYWORDS = {}\n", encoding="utf-8")
            rc, out = _run_lab(["lab", "--candidate", str(target)])
        # Not adopted -> the candidate path's verdict code, not 2.
        self.assertEqual(rc, 1, out)
        self.assertIn("adopted=False", out)
        self.assertIn(WITHHELD_CANDIDATE_PATH, out)
        self.assertNotIn(TOKEN, out)

    def test_oserror_filename_is_dropped_when_withheld(self):
        # An OSError's str() embeds the filename; the withheld line
        # must keep only strerror. (The binary-file tests above raise
        # UnicodeDecodeError, whose str() never carries the path, so
        # this branch needs its own pin.)
        with tempfile.TemporaryDirectory() as td:
            target = Path(td) / TOKEN
            target.write_text("KEYWORDS = {}\n", encoding="utf-8")
            err = OSError(13, "Permission denied", str(target))
            buf = io.StringIO()
            with mock.patch.object(cli, "Agent", _StubAgent), \
                    mock.patch("athena.proposer_file.proposer_from_file",
                               side_effect=err):
                with contextlib.redirect_stdout(buf):
                    rc = cli.main(["lab", "--candidate", str(target)])
            out = buf.getvalue()
        self.assertEqual(rc, 2, out)
        self.assertIn("could not be read", out)
        self.assertIn(WITHHELD_CANDIDATE_PATH, out)
        self.assertIn("Permission denied", out)
        self.assertNotIn(TOKEN, out)

    def test_lab_run_persists_no_secret_to_the_submission_log(self):
        # End-to-end pin for the persisted half of #247: the real
        # log_submission runs (redirected to a temp log), and the
        # record on disk carries neither the path nor a fragment.
        with tempfile.TemporaryDirectory() as td:
            target = Path(td) / TOKEN
            target.write_text("KEYWORDS = {}\n", encoding="utf-8")
            log_path = Path(td) / "submissions.jsonl"
            real_log = council.log_submission

            def redirected(_path, *a, **k):
                return real_log(log_path, *a, **k)

            def fake_cycle(subject, memory, proposer, suites=None):
                return LabResult(False, "pinned fake - not adopted", {}, {})

            buf = io.StringIO()
            with mock.patch.object(cli, "Agent", _StubAgent), \
                    mock.patch("athena.selfmod.run_lab_cycle", fake_cycle), \
                    mock.patch("athena.council.log_submission", redirected):
                with contextlib.redirect_stdout(buf):
                    rc = cli.main(["lab", "--candidate", str(target)])
            raw = log_path.read_text(encoding="utf-8")
        self.assertEqual(rc, 1, buf.getvalue())
        self.assertIn(WITHHELD_CANDIDATE_PATH, raw)
        self.assertIn(f'"proposer": "{WITHHELD_PROPOSER}"', raw)
        self.assertNotIn(TOKEN, raw)


class CodefixCandidateSecretScreenTests(unittest.TestCase):
    def test_missing_credential_assignment_path_is_withheld(self):
        path = f"password = {SECRET}"
        rc, out = _run(["eval-codefix", "--candidate", path,
                        "--case", CODEFIX_CASES[0].id])
        self.assertEqual(rc, 2, out)
        self.assertIn("candidate file not found", out)
        self.assertIn(WITHHELD_CANDIDATE_PATH, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn(path, out)

    def test_missing_sk_token_path_is_withheld(self):
        rc, out = _run(["eval-codefix", "--candidate", TOKEN,
                        "--case", CODEFIX_CASES[0].id])
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD_CANDIDATE_PATH, out)
        self.assertNotIn(TOKEN, out)

    def test_clean_missing_path_still_names_itself(self):
        rc, out = _run(["eval-codefix", "--candidate", "no-such-fix.py",
                        "--case", CODEFIX_CASES[0].id])
        self.assertEqual(rc, 2, out)
        self.assertIn("no-such-fix.py", out)
        self.assertNotIn(WITHHELD_CANDIDATE_PATH, out)

    def test_placeholder_missing_path_still_echoes(self):
        path = "password = replace-me-before-deploy"
        rc, out = _run(["eval-codefix", "--candidate", path,
                        "--case", CODEFIX_CASES[0].id])
        self.assertEqual(rc, 2, out)
        self.assertIn(path, out)
        self.assertNotIn(WITHHELD_CANDIDATE_PATH, out)

    def test_unreadable_credential_shaped_filename_is_withheld(self):
        with tempfile.TemporaryDirectory() as td:
            target = Path(td) / TOKEN
            target.write_bytes(BINARY)
            rc, out = _run(["eval-codefix", "--candidate", str(target),
                            "--case", CODEFIX_CASES[0].id])
        self.assertEqual(rc, 2, out)
        self.assertIn("could not be read", out)
        self.assertIn(WITHHELD_CANDIDATE_PATH, out)
        self.assertNotIn(TOKEN, out)

    def test_oserror_filename_is_dropped_when_withheld(self):
        with tempfile.TemporaryDirectory() as td:
            target = Path(td) / TOKEN
            target.write_text("x = 1\n", encoding="utf-8")
            err = OSError(13, "Permission denied", str(target))
            with mock.patch.object(Path, "read_text", side_effect=err):
                rc, out = _run(["eval-codefix", "--candidate", str(target),
                                "--case", CODEFIX_CASES[0].id])
        self.assertEqual(rc, 2, out)
        self.assertIn("could not be read", out)
        self.assertIn(WITHHELD_CANDIDATE_PATH, out)
        self.assertIn("Permission denied", out)
        self.assertNotIn(TOKEN, out)

    def test_readable_credential_shaped_filename_still_scores(self):
        case = CODEFIX_CASES[0]
        with tempfile.TemporaryDirectory() as td:
            target = Path(td) / TOKEN
            target.write_text(case.reference_source, encoding="utf-8")
            rc, out = _run(["eval-codefix", "--candidate", str(target),
                            "--case", case.id])
        self.assertEqual(rc, 0, out)
        self.assertIn("passed=True", out)
        self.assertIn(WITHHELD_CANDIDATE_PATH, out)
        self.assertNotIn(TOKEN, out)


class LogSubmissionSecretScreenTests(unittest.TestCase):
    def _log(self, candidate):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        log_path = Path(tmp.name) / "submissions.jsonl"
        entry = council.log_submission(log_path, candidate, False,
                                       {}, {}, "pinned")
        raw = log_path.read_text(encoding="utf-8")
        return entry, raw

    def test_credential_assignment_path_is_withheld_everywhere(self):
        path = f"password = {SECRET}"
        entry, raw = self._log(path)
        self.assertEqual(entry["candidate"], WITHHELD_CANDIDATE_PATH)
        self.assertEqual(entry["proposer"], WITHHELD_PROPOSER)
        self.assertNotIn(SECRET, raw)
        self.assertNotIn(path, raw)

    def test_sk_token_path_is_withheld_everywhere(self):
        entry, raw = self._log(TOKEN)
        self.assertEqual(entry["candidate"], WITHHELD_CANDIDATE_PATH)
        self.assertEqual(entry["proposer"], WITHHELD_PROPOSER)
        self.assertNotIn(TOKEN, raw)
        # The persisted record is still valid JSONL with the verdict.
        parsed = json.loads(raw)
        self.assertEqual(parsed["adopted"], False)

    def test_clean_path_records_itself_and_its_proposer(self):
        entry, raw = self._log("proposals/claude_semantic_v1.py")
        self.assertEqual(entry["candidate"],
                         "proposals/claude_semantic_v1.py")
        self.assertEqual(entry["proposer"], "claude")
        self.assertIn("claude_semantic_v1.py", raw)

    def test_placeholder_path_still_records_itself(self):
        path = "password = replace-me-before-deploy"
        entry, raw = self._log(path)
        self.assertEqual(entry["candidate"], path)
        self.assertNotIn(WITHHELD_CANDIDATE_PATH, raw)


if __name__ == "__main__":
    unittest.main()
