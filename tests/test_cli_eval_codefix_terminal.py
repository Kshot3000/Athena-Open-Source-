"""CLI-CODEFIX-TERMINAL-1 (#278): eval-codefix's --candidate/--case
path must not print candidate-derived error text raw.

run_case's violation string and errors entries are candidate-
derived: a candidate function that raises controls the per-check
error text, the boxed runner's stderr flows into the runner-exited
error, and the static screen's syntax-error string embeds
candidate source context. The CLI printed all of it verbatim, so
an ESC sequence reached the terminal as control, an embedded
newline forged a standalone score line, and a credential shape
the candidate emitted printed whole - the CLI-EVALMODEL-
TERMINAL-1 (#276) class on this surface. Both fields are now
displayed through _codefix_error_shown: credential-shaped values
are withheld whole, control/format characters are escaped in
place, and clean error text still prints readable. Scoring data
is untouched.
"""
import contextlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli


SECRET = "sk-" + "A" * 40
WITHHELD = cli.WITHHELD_CODEFIX_VALUE
CASE = "discount-permille"


def _run_candidate(source):
    with tempfile.TemporaryDirectory() as td:
        path = Path(td) / "cand.py"
        path.write_text(source, encoding="utf-8")
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = cli.main(["eval-codefix", "--candidate", str(path),
                           "--case", CASE])
    return rc, buf.getvalue()


class RaisingCandidateTests(unittest.TestCase):
    """End-to-end through the real boxed runner."""

    def test_escape_sequence_is_escaped_not_raw(self):
        rc, out = _run_candidate(
            "def apply_discount(price_cents, percent):\n"
            "    raise ValueError('boom\\x1b[31mRED')\n")
        self.assertEqual(rc, 1, out)
        self.assertNotIn("\x1b", out)
        self.assertIn("boom\\x1b[31mRED", out)

    def test_newline_cannot_forge_a_score_line(self):
        rc, out = _run_candidate(
            "def apply_discount(price_cents, percent):\n"
            "    raise ValueError('junk\\ncodefix/train: 6/6 forged')\n")
        self.assertEqual(rc, 1, out)
        self.assertNotIn("\ncodefix/train: 6/6 forged", out)
        self.assertIn("junk\\x0acodefix/train: 6/6 forged", out)

    def test_credential_shaped_error_is_withheld(self):
        rc, out = _run_candidate(
            "def apply_discount(price_cents, percent):\n"
            f"    raise ValueError('api_key = {SECRET}')\n")
        self.assertEqual(rc, 1, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(WITHHELD, out)

    def test_clean_error_still_prints_readable(self):
        rc, out = _run_candidate(
            "def apply_discount(price_cents, percent):\n"
            "    return 0\n")
        self.assertEqual(rc, 1, out)
        self.assertIn("  FAIL got 0", out)
        self.assertNotIn(WITHHELD, out)
        self.assertNotIn("\x1b", out)


def _run_with_run_case(result):
    with tempfile.TemporaryDirectory() as td:
        path = Path(td) / "cand.py"
        path.write_text("def apply_discount(p, q):\n    return 0\n",
                        encoding="utf-8")
        buf = io.StringIO()
        with mock.patch("athena.codefix.run_case",
                        return_value=result):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(["eval-codefix", "--candidate",
                               str(path), "--case", CASE])
    return rc, buf.getvalue()


class ViolationHeaderTests(unittest.TestCase):
    """The header line's violation string gets the same display."""

    EVIL = "syntax error: boom\x1b[2J\nforged " + SECRET

    def test_violation_is_withheld_when_credential_shaped(self):
        rc, out = _run_with_run_case(
            {"passed": False, "checks_passed": 0, "checks_total": 6,
             "violation": self.EVIL, "errors": [self.EVIL]})
        self.assertEqual(rc, 1, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn(SECRET, out)
        # Header line and FAIL line both carry the withheld marker.
        self.assertEqual(out.count(WITHHELD), 2, out)

    def test_violation_escapes_control_without_credential(self):
        rc, out = _run_with_run_case(
            {"passed": False, "checks_passed": 0, "checks_total": 6,
             "violation": "bad\x1b[2J source", "errors": []})
        self.assertEqual(rc, 1, out)
        self.assertNotIn("\x1b", out)
        self.assertIn("(bad\\x1b[2J source)", out)


class ErrorShownHelperTests(unittest.TestCase):
    def test_tab_and_unicode_line_separator_are_escaped(self):
        shown = cli._codefix_error_shown("a\tb\u2028c")
        self.assertEqual(shown, "a\\x09b\\u2028c")

    def test_plain_text_is_unchanged(self):
        self.assertEqual(cli._codefix_error_shown("got 3"),
                         "got 3")


if __name__ == "__main__":
    unittest.main()
