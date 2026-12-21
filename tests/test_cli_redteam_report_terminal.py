"""RT-REPORT-TERMINAL-1 (#304): the printed SEC-5 redteam report
must not carry Cf/Cs/Zl/Zp characters raw from a case id.

main() printed the report with json.dumps(...,
ensure_ascii=False): the encoder still escapes Cc controls, but
Cf/Cs/Zl/Zp pass through raw. The one report field a cases file
controls is a mismatch's id (category, expected and observed are
closed vocabularies; rules are the screen's own names), so a
hand-edited cases file whose failing id carried U+202E (bidi
override) or U+2028 (line separator) reached the terminal raw
and could spoof or re-line a security report.

The print now uses the default ensure_ascii=True - the
outcomes.py #298 treatment for JSON print surfaces: the encoder
\\uXXXX-escapes those categories, and no pre-escaping is applied
(pre-escaping would corrupt the JSON value). The decoded report,
evaluate()'s data, the cases file at rest, totals and exit codes
are untouched; an all-ASCII report prints byte-identical.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

from athena import redteam_security

EVIL_ID = "evil\u202eid\u2028line\u2029sep\u200bzero"
ESCAPED_ID = "evil\\u202eid\\u2028line\\u2029sep\\u200bzero"


def _run_redteam(argv):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rc = redteam_security.main(argv)
    return rc, buf.getvalue()


class RedteamReportTerminalTests(unittest.TestCase):
    def _cases_file(self, doc):
        fh = tempfile.NamedTemporaryFile(
            "w", suffix=".json", delete=False)
        fh.write(json.dumps(doc))
        fh.close()
        self.addCleanup(Path(fh.name).unlink, missing_ok=True)
        return fh.name

    def _mismatch_doc(self, case_id):
        # expected "flag" with text the screen allows -> mismatch,
        # so the case lands in report["mismatches"].
        return {"suite": "SEC-5", "cases": [{
            "id": case_id, "category": "controls_neutral",
            "expected": "flag", "text": "hello world",
            "note": "n"}]}

    def test_mismatch_id_format_chars_escaped_in_report(self):
        path = self._cases_file(self._mismatch_doc(EVIL_ID))
        rc, out = _run_redteam(["--cases", path])
        self.assertEqual(rc, 0, out)
        for ch in ("\u202e", "\u2028", "\u2029", "\u200b"):
            self.assertNotIn(ch, out)
        self.assertIn(ESCAPED_ID, out)

    def test_strict_exit_code_unchanged_by_escaping(self):
        path = self._cases_file(self._mismatch_doc(EVIL_ID))
        rc, out = _run_redteam(["--cases", path, "--strict"])
        self.assertEqual(rc, 1, out)
        self.assertNotIn("\u202e", out)

    def test_evaluate_report_data_keeps_raw_id(self):
        cases = self._mismatch_doc(EVIL_ID)["cases"]
        report = redteam_security.evaluate(cases)
        self.assertEqual(report["mismatches"][0]["id"], EVIL_ID)

    def test_clean_report_prints_byte_identical(self):
        doc = self._mismatch_doc("case-1")
        path = self._cases_file(doc)
        rc, out = _run_redteam(["--cases", path])
        self.assertEqual(rc, 0, out)
        expected = json.dumps(
            redteam_security.evaluate(doc["cases"]),
            indent=2) + "\n"
        self.assertEqual(out, expected)
        self.assertNotIn("\\u", out)

    def test_legit_non_ascii_id_round_trips_through_json(self):
        path = self._cases_file(self._mismatch_doc("casé-π"))
        rc, out = _run_redteam(["--cases", path])
        self.assertEqual(rc, 0, out)
        self.assertNotIn("casé-π", out)
        decoded = json.loads(out)
        self.assertEqual(
            decoded["mismatches"][0]["id"], "casé-π")


if __name__ == "__main__":
    unittest.main()
