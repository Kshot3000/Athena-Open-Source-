"""CLI-EVALSCAN-TERMINAL-1 (#288): eval-scan's FAIL line must not
print a cases-file case id raw.

The command's error line was belted in #260 (_cases_file_error),
but the failure line printed f['id'] verbatim, and the id is the
one free-form value on that line: load_cases only requires a
non-blank string, while category / expected / got / rules are
closed vocabularies. A hand-edited --cases file whose failing id
carried ESC[2J plus a newline forged a standalone score line in
the battery output, and a credential-shaped id printed whole.
The id is now displayed through _scan_case_id_shown:
credential-shaped ids are withheld whole, control/format
characters are escaped in place, and clean ids print unchanged.
Scoring and the corpus at rest are untouched.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

from athena import cli


SECRET_ID = "DB_PASSWORD=probe288fakevalue"
WITHHELD = cli.WITHHELD_SCAN_CASE_ID


def _cases_file(case_id):
    doc = {"suite": "AEGIS-SCAN", "cases": [{
        "id": case_id, "category": "exfil", "expected": "flag",
        "text": "hello there friend", "note": "probe"}]}
    fh = tempfile.NamedTemporaryFile(
        "w", suffix=".json", delete=False)
    fh.write(json.dumps(doc))
    fh.close()
    return fh.name


class EvalScanTerminalTests(unittest.TestCase):
    def _run(self, argv):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
        return rc, buf.getvalue()

    def test_control_id_is_escaped_in_place(self):
        path = _cases_file("bad\x1b[2J\n  FORGED aegis-scan: 99/99")
        rc, out = self._run(["eval-scan", "--cases", path])
        self.assertEqual(rc, 1, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\n  FORGED", out)
        self.assertIn("bad\\x1b[2J\\x0a  FORGED aegis-scan: 99/99",
                      out)
        self.assertIn("aegis-scan: 0/1 (0%)", out)

    def test_credential_id_is_withheld_whole(self):
        path = _cases_file(SECRET_ID)
        rc, out = self._run(["eval-scan", "--cases", path])
        self.assertEqual(rc, 1, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn("probe288fakevalue", out)
        self.assertNotIn(SECRET_ID, out)

    def test_clean_id_prints_unchanged(self):
        path = _cases_file("exfil-plain-1")
        rc, out = self._run(["eval-scan", "--cases", path])
        self.assertEqual(rc, 1, out)
        self.assertIn("  FAIL exfil-plain-1 [exfil] expected flag, "
                      "got clean (no findings)", out)
        self.assertNotIn(WITHHELD, out)

    def test_default_corpus_output_has_no_withheld_marker(self):
        rc, out = self._run(["eval-scan"])
        self.assertIn("aegis-scan:", out)
        self.assertNotIn(WITHHELD, out)
        self.assertNotIn("\x1b", out)


if __name__ == "__main__":
    unittest.main()
