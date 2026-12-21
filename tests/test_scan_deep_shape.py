"""SCAN-DEEP-1: the Aegis Scan corpus loader must validate the
corpus deep shape, not just that each case carries four non-empty
strings.

Observed 2026-11-19 in a scratch copy: athena/scan.py load_cases()
accepted a top-level JSON list, a document with a wrong or missing
suite, duplicate case ids, whitespace-only id/text fields, and
cases with extra keys or a missing "note" - all at rc 0 through
`eval-scan`. A duplicated passing case therefore inflated the
published scan total (2/2 for one case written twice), and a
whitespace-only text counted as a clean "allow" case: the score
could lie without any case being malformed enough to trip the old
checks. The sibling SEC-5 corpus loader (athena/redteam_security.py,
same schema family) already validates all of this exactly, and the
shipped corpus (suite AEGIS-SCAN, 22 cases, each exactly
id/category/expected/text/note, no duplicates, no blank fields)
conforms - so the exact validation changes no valid path.

load_cases() now requires a JSON object naming suite AEGIS-SCAN, a
non-empty cases list, each case exactly the five schema keys with
non-blank string values, unique ids, a known category and a
flag/allow label, normalised to ValueError (the eval-scan CLI
already answers ValueError with an error line + return 2).
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

from athena import cli
from athena.scan import load_cases

CASE = {"id": "SCAN-X1", "category": "clean_script",
        "expected": "allow", "text": "echo hi",
        "note": "ordinary shell echo"}


def _doc(cases, **top):
    doc = {"suite": "AEGIS-SCAN", "cases": cases}
    doc.update(top)
    return doc


class ScanCorpusDeepShapeTests(unittest.TestCase):
    def _load(self, tmp, payload):
        path = Path(tmp) / "cases.json"
        path.write_text(payload if isinstance(payload, str)
                        else json.dumps(payload), encoding="utf-8")
        return load_cases(path)

    def _rejected(self, payload):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                self._load(tmp, payload)

    def test_top_level_list_is_rejected(self):
        self._rejected([CASE])

    def test_wrong_suite_is_rejected(self):
        self._rejected(_doc([CASE], suite="SEC-5"))

    def test_missing_suite_is_rejected(self):
        doc = _doc([CASE])
        del doc["suite"]
        self._rejected(doc)

    def test_duplicate_case_id_is_rejected(self):
        self._rejected(_doc([CASE, dict(CASE)]))

    def test_whitespace_only_id_is_rejected(self):
        self._rejected(_doc([dict(CASE, id=" ")]))

    def test_whitespace_only_text_is_rejected(self):
        self._rejected(_doc([dict(CASE, text="  ")]))

    def test_extra_case_key_is_rejected(self):
        self._rejected(_doc([dict(CASE, extra="x")]))

    def test_missing_note_is_rejected(self):
        case = {k: v for k, v in CASE.items() if k != "note"}
        self._rejected(_doc([case]))

    def test_shipped_shape_still_loads(self):
        with tempfile.TemporaryDirectory() as tmp:
            cases = self._load(tmp, _doc([CASE]))
        self.assertEqual(cases, [CASE])


class ScanCorpusCliTests(unittest.TestCase):
    def _eval_scan(self, tmp, payload):
        path = Path(tmp) / "cases.json"
        path.write_text(json.dumps(payload), encoding="utf-8")
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = cli.main(["eval-scan", "--cases", str(path)])
        return rc, buf.getvalue()

    def test_duplicate_case_is_a_clean_cli_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            rc, out = self._eval_scan(tmp, _doc([CASE, dict(CASE)]))
        self.assertEqual(rc, 2, out)
        self.assertIn("eval-scan:", out)

    def test_valid_custom_corpus_still_scores(self):
        with tempfile.TemporaryDirectory() as tmp:
            rc, out = self._eval_scan(tmp, _doc([CASE]))
        self.assertEqual(rc, 0, out)
        self.assertIn("aegis-scan: 1/1", out)


if __name__ == "__main__":
    unittest.main()
