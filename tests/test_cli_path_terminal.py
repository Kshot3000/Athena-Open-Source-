"""CLI-PATH-TERMINAL-1 (#296): candidate paths, unknown arguments
and seal paths must not print raw control characters.

_candidate_shown (#247), _unknown_arg_shown (#251) and
_seal_path_shown (#258) screened their values for credential
shapes only. A filename or stray token carrying ESC[31m plus a
newline printed raw on the candidate not-found / success lines,
the shared usage-error lines, and the seal success and error
lines - it could forge a standalone output line. The three
helpers now escape control/format characters in place via
_terminal_escaped after the credential withhold, the treatment
sibling helpers got in #276/#280/#288/#290/#292/#294: clean
values print byte-identical, credential-shaped values are still
withheld whole, and the files themselves are still read or
written under their real names (data at rest untouched).

_seal_file_error distinguishes the two non-clean cases: a
withheld path keeps the #247 treatment (raw exception dropped,
strerror only), while an escaped-but-not-withheld path escapes
the exception text in place so the failing filename still names
itself, in escaped form, and is not mislabelled as withheld.
_candidate_read_error already dropped the raw exception whenever
the shown form differed, so the escaped case rides that branch.
"""
import contextlib
import io
import unittest
from unittest import mock

from athena import cli

SECRET = "DB_PASSWORD=" + "probe296fakevalue"
BAD = "TASK\x1b[31m\nFORGED"
BAD_SHOWN = "TASK\\x1b[31m\\x0aFORGED"


class ShownHelperTests(unittest.TestCase):
    def test_candidate_shown_escapes_controls(self):
        self.assertEqual(cli._candidate_shown(BAD), BAD_SHOWN)
        self.assertEqual(cli._candidate_shown("TASK\u202eX"),
                         "TASK\\u202eX")
        self.assertEqual(cli._candidate_shown("cand.py"), "cand.py")

    def test_candidate_shown_still_withholds_credential(self):
        from athena.council import WITHHELD_CANDIDATE_PATH
        self.assertEqual(cli._candidate_shown(SECRET),
                         WITHHELD_CANDIDATE_PATH)

    def test_unknown_arg_shown_escapes_controls(self):
        self.assertEqual(cli._unknown_arg_shown(BAD), BAD_SHOWN)
        self.assertEqual(cli._unknown_arg_shown("TASK\u202eX"),
                         "TASK\\u202eX")
        self.assertEqual(cli._unknown_arg_shown("--bogus"), "--bogus")

    def test_unknown_arg_shown_still_withholds_credential(self):
        self.assertEqual(cli._unknown_arg_shown(SECRET),
                         cli.WITHHELD_UNKNOWN_ARGUMENT)

    def test_seal_path_shown_escapes_controls(self):
        self.assertEqual(cli._seal_path_shown(BAD), BAD_SHOWN)
        self.assertEqual(cli._seal_path_shown("TASK\u202eX"),
                         "TASK\\u202eX")
        self.assertEqual(cli._seal_path_shown("seal.json"), "seal.json")

    def test_seal_path_shown_still_withholds_credential(self):
        self.assertEqual(cli._seal_path_shown(SECRET),
                         cli.WITHHELD_SEAL_PATH)


class ErrorLineTests(unittest.TestCase):
    def test_candidate_read_error_escapes_and_drops_raw_exception(self):
        err = OSError(2, "No such file or directory", BAD)
        line = cli._candidate_read_error(BAD, err)
        self.assertNotIn("\x1b", line)
        self.assertNotIn("\nFORGED", line)
        self.assertIn(BAD_SHOWN, line)
        self.assertIn("No such file or directory", line)

    def test_candidate_read_error_clean_path_keeps_raw_exception(self):
        err = OSError(2, "No such file or directory", "cand.py")
        self.assertEqual(
            cli._candidate_read_error("cand.py", err),
            f"candidate file could not be read: cand.py: {err}")

    def test_seal_file_error_escaped_path_escapes_exception(self):
        # A loader-style error interpolating the path raw: the
        # finished line escapes it in place.
        err = ValueError(f"bad file {BAD}")
        line = cli._seal_file_error("seal", [BAD], err)
        self.assertNotIn("\x1b", line)
        self.assertNotIn("\nFORGED", line)
        self.assertIn(BAD_SHOWN, line)
        self.assertNotIn(cli.WITHHELD_SEAL_PATH, line)

    def test_seal_file_error_oserror_filename_stays_repr_safe(self):
        # An OSError's own string reprs the filename, so the ESC
        # and newline arrive as literal backslash text; the line
        # must keep that safe form and not the withheld label.
        err = OSError(2, "No such file or directory", BAD)
        line = cli._seal_file_error("seal", [BAD], err)
        self.assertNotIn("\x1b", line)
        self.assertNotIn("\nFORGED", line)
        self.assertIn("TASK\\x1b[31m\\nFORGED", line)
        self.assertNotIn(cli.WITHHELD_SEAL_PATH, line)

    def test_seal_file_error_withheld_path_keeps_withheld_treatment(self):
        err = OSError(2, "No such file or directory", SECRET)
        line = cli._seal_file_error("seal", [SECRET], err)
        self.assertIn(cli.WITHHELD_SEAL_PATH, line)
        self.assertIn("No such file or directory", line)
        self.assertNotIn("probe296fakevalue", line)

    def test_seal_file_error_clean_path_keeps_raw_exception(self):
        err = OSError(2, "No such file or directory", "seal.json")
        self.assertEqual(cli._seal_file_error("seal", ["seal.json"], err),
                         f"seal: {err}")


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


class CliSurfaceTests(unittest.TestCase):
    def _run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()

    def test_unknown_argument_line_escapes_controls(self):
        rc, out = self._run(["eval", BAD])
        self.assertEqual(rc, 2, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nFORGED", out)
        self.assertIn(BAD_SHOWN, out)

    def test_candidate_not_found_line_escapes_controls(self):
        rc, out = self._run(["lab", "--candidate", BAD])
        self.assertEqual(rc, 2, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nFORGED", out)
        self.assertIn(BAD_SHOWN, out)


if __name__ == "__main__":
    unittest.main()
