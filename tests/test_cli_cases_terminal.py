"""CLI-CASES-TERMINAL-1 / RT-CASES-TERMINAL-1 (#302): the
cases-file error lines must not print loader exception text raw.

Both lines got the credential screen in #260 (CLI-REMAINING-
SECRET-1): a credential-shaped path is withheld up front and the
finished line is re-scanned. But the credential screen is only one
axis. Most scan-loader errors interpolate values with !r (repr-
escaped), yet its expected-label error embeds the case id plainly,
and the SEC-5 loader interpolates id/category/expected plainly
throughout - so a hand-edited cases file whose failing value
carries an ESC sequence or a newline reached the terminal raw
through the surviving line and could forge a standalone output
line. redteam_security's screened argparse shared the hole on its
stderr echo: non-credential tokens printed raw.

All three surfaces now escape Cc/Cf/Cs/Zl/Zp in place after the
credential withhold/re-scan decides what survives (the
_terminal_escaped treatment). Loaders, scoring, corpora at rest
and exit codes are untouched; clean error lines print
byte-identical.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena import redteam_security

SECRET = "sk-" + "A" * 48
EVIL = "dup\x1b[31m\nFORGED-LINE"


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


def _run_cli(argv):
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
    return rc, buf.getvalue()


def _run_redteam(argv):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rc = redteam_security.main(argv)
    return rc, buf.getvalue()


class _CasesFileMixin:
    def _cases_file(self, doc):
        fh = tempfile.NamedTemporaryFile(
            "w", suffix=".json", delete=False)
        fh.write(json.dumps(doc))
        fh.close()
        self.addCleanup(Path(fh.name).unlink, missing_ok=True)
        return fh.name


class EvalScanCasesTerminalTests(_CasesFileMixin, unittest.TestCase):
    def _doc(self, case_id, expected="bogus"):
        return {"suite": "AEGIS-SCAN", "cases": [{
            "id": case_id, "category": "clean_script",
            "expected": expected, "text": "hello", "note": "n"}]}

    def test_expected_label_error_escapes_case_id_controls(self):
        path = self._cases_file(self._doc(EVIL))
        rc, out = _run_cli(["eval-scan", "--cases", path])
        self.assertEqual(rc, 2, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nFORGED-LINE", out)
        self.assertIn("dup\\x1b[31m\\x0aFORGED-LINE", out)

    def test_clean_error_line_prints_unchanged(self):
        path = self._cases_file(self._doc("case-1"))
        rc, out = _run_cli(["eval-scan", "--cases", path])
        self.assertEqual(rc, 2, out)
        self.assertIn("eval-scan: scan corpus: case case-1: "
                      "expected must be 'flag' or 'allow'", out)
        self.assertNotIn("\\x", out)

    def test_credential_case_id_still_withheld(self):
        path = self._cases_file(self._doc(SECRET))
        rc, out = _run_cli(["eval-scan", "--cases", path])
        self.assertEqual(rc, 2, out)
        self.assertIn(cli.WITHHELD_CASES_PATH, out)
        self.assertNotIn(SECRET, out)


class RedteamCasesTerminalTests(_CasesFileMixin, unittest.TestCase):
    def _doc(self, case_id, category="controls_quoted",
             expected="allow"):
        case = {"id": case_id, "category": category,
                "expected": expected, "text": "hello", "note": "n"}
        return {"suite": "SEC-5", "cases": [case, dict(case)]}

    def test_duplicate_id_error_escapes_controls(self):
        path = self._cases_file(self._doc(EVIL))
        rc, out = _run_redteam(["--cases", path])
        self.assertEqual(rc, 2, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nFORGED-LINE", out)
        self.assertIn("dup\\x1b[31m\\x0aFORGED-LINE", out)

    def test_invalid_category_error_escapes_controls(self):
        doc = self._doc("case-1", category=EVIL)
        doc["cases"] = doc["cases"][:1]
        path = self._cases_file(doc)
        rc, out = _run_redteam(["--cases", path])
        self.assertEqual(rc, 2, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nFORGED-LINE", out)
        self.assertIn("dup\\x1b[31m\\x0aFORGED-LINE", out)

    def test_clean_error_line_prints_unchanged(self):
        path = self._cases_file(self._doc("dup123"))
        rc, out = _run_redteam(["--cases", path])
        self.assertEqual(rc, 2, out)
        self.assertEqual(
            out, "redteam_security: duplicate SEC-5 case: dup123\n")

    def test_credential_case_id_still_withheld(self):
        path = self._cases_file(self._doc(SECRET))
        rc, out = _run_redteam(["--cases", path])
        self.assertEqual(rc, 2, out)
        self.assertIn(redteam_security.WITHHELD_CASES_PATH, out)
        self.assertNotIn(SECRET, out)


class RedteamParserTerminalTests(unittest.TestCase):
    def test_stray_token_controls_escaped_on_stderr(self):
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            with self.assertRaises(SystemExit) as cm:
                redteam_security.main(["--bogus\x1b[31m\nFORGED"])
        self.assertEqual(cm.exception.code, 2)
        out = err.getvalue()
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nFORGED", out)
        self.assertIn("--bogus\\x1b[31m\\x0aFORGED", out)

    def test_credential_token_still_withheld_on_stderr(self):
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            with self.assertRaises(SystemExit) as cm:
                redteam_security.main(["--bogus", SECRET])
        self.assertEqual(cm.exception.code, 2)
        out = err.getvalue()
        self.assertIn(redteam_security.WITHHELD_ARGUMENT, out)
        self.assertNotIn(SECRET, out)


if __name__ == "__main__":
    unittest.main()
