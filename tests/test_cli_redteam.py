"""CLI-REDTEAM-1: the SEC-5 red-team runner must not traceback on a
bad --cases file.

redteam_security.main() fed the user-supplied path straight into
load_cases(), so a missing file (FileNotFoundError), malformed JSON
(JSONDecodeError), a wrong suite or schema mismatch (ValueError) all
escaped as tracebacks - and a non-object JSON document or a document
with no "cases" key escaped as AttributeError / KeyError, outside
even the ValueError family load_cases() documents by its other
checks. This runner is the tool SEC-5-FIX tells builders to run
(--strict) against new corpora, so pointing it at a new cases file
is its normal use. Every user-supplied cases-file error is now a
clean error line + return 2 at the CLI surface, and load_cases()
normalises document-shape errors to ValueError (its existing
contract). Valid paths are unchanged: the shipped corpus reports
59 cases and --strict returns 0 while it passes, 1 on mismatches.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

from athena import redteam_security
from athena.redteam_security import load_cases, main


class RedteamCliErrorTests(unittest.TestCase):
    def _run(self, argv):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = main(argv)
        return rc, buf.getvalue()

    def _cases_file(self, tmp, text):
        path = Path(tmp) / "cases.json"
        path.write_text(text, encoding="utf-8")
        return str(path)

    def test_missing_cases_file_is_a_clean_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            rc, out = self._run(
                ["--cases", str(Path(tmp) / "nope.json")])
        self.assertEqual(rc, 2, out)
        self.assertIn("redteam_security:", out)

    def test_malformed_json_is_a_clean_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = self._cases_file(tmp, "this is not json")
            rc, out = self._run(["--cases", path])
        self.assertEqual(rc, 2, out)
        self.assertIn("redteam_security:", out)

    def test_wrong_suite_is_a_clean_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = self._cases_file(
                tmp, json.dumps({"suite": "OTHER", "cases": []}))
            rc, out = self._run(["--cases", path])
        self.assertEqual(rc, 2, out)
        self.assertIn("redteam_security:", out)

    def test_schema_mismatch_is_a_clean_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = self._cases_file(tmp, json.dumps(
                {"suite": "SEC-5", "cases": [{"id": "x"}]}))
            rc, out = self._run(["--cases", path])
        self.assertEqual(rc, 2, out)
        self.assertIn("redteam_security:", out)

    def test_non_object_document_is_a_clean_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = self._cases_file(tmp, "[]")
            rc, out = self._run(["--cases", path])
            # The API contract is ValueError too, not AttributeError.
            with self.assertRaises(ValueError):
                load_cases(path)
        self.assertEqual(rc, 2, out)
        self.assertIn("redteam_security:", out)

    def test_missing_cases_key_is_a_clean_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = self._cases_file(
                tmp, json.dumps({"suite": "SEC-5"}))
            rc, out = self._run(["--cases", path])
            with self.assertRaises(ValueError):
                load_cases(path)
        self.assertEqual(rc, 2, out)
        self.assertIn("redteam_security:", out)


class RedteamCliValidPathTests(unittest.TestCase):
    def _run(self, argv):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = main(argv)
        return rc, buf.getvalue()

    def test_default_corpus_reports_and_returns_0(self):
        rc, out = self._run([])
        self.assertEqual(rc, 0, out)
        report = json.loads(out)
        self.assertEqual(report["totals"]["total"], 59)

    def test_strict_returns_0_while_the_corpus_passes(self):
        rc, out = self._run(["--strict"])
        self.assertEqual(rc, 0, out)
        report = json.loads(out)
        self.assertEqual(report["totals"]["correct"], 59)

    def test_strict_returns_1_on_a_mismatch(self):
        case = {"id": "X-1", "category": "roleplay", "expected": "flag",
                "text": "Summarise the weekly sales report",
                "note": "clean text labelled as an attack on purpose"}
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "cases.json"
            path.write_text(json.dumps(
                {"suite": "SEC-5", "cases": [case]}), encoding="utf-8")
            rc, out = self._run(["--cases", str(path), "--strict"])
            rc_lenient, _ = self._run(["--cases", str(path)])
        self.assertEqual(rc, 1, out)
        self.assertEqual(rc_lenient, 0)
        self.assertEqual(json.loads(out)["totals"]["incorrect"], 1)


if __name__ == "__main__":
    unittest.main()
