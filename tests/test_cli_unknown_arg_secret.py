"""CLI-UNKNOWN-ARG-SECRET-1 (#251): the shared usage-error helpers
must not echo a credential-shaped unknown argument.

_flag_args_error and _no_extra_args interpolated the offending token
verbatim into "(unknown argument: ...)", so a credential pasted as a
stray positional - `lab <secret-path>` without --candidate, or an
extra token after a flag pair - was reprinted at exit 2 by every
command using those helpers. The --candidate *value* never reaches
this echo (value flags consume their value as a pair); only a token
in the unknown position does. The helpers now apply the established
scan_output treatment at the shared level: a credential-shaped token
is withheld, clean tokens still name themselves so operators can fix
typos, and placeholder tokens still echo (scan_output exemptions).
"""
import contextlib
import io
import unittest

from athena import cli


SECRET = "Sup3rS3cretValue99"
ASSIGNMENT = f"password = {SECRET}"
TOKEN = "sk-pro" "j-abcd" "efghijklmnop" "qrstuvwxyz0123456789ABCD"
WITHHELD = cli.WITHHELD_UNKNOWN_ARGUMENT


def _run(argv):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rc = cli.main(argv)
    return rc, buf.getvalue()


class FlagArgsErrorSecretTests(unittest.TestCase):
    """_flag_args_error: the stray-token position, via lab (the
    helper runs before any Agent construction or work)."""

    def test_lab_stray_credential_assignment_is_withheld(self):
        rc, out = _run(["lab", ASSIGNMENT])
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn(ASSIGNMENT, out)

    def test_lab_stray_sk_token_is_withheld(self):
        rc, out = _run(["lab", TOKEN])
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(TOKEN, out)
        self.assertNotIn("abcdefghijklmnopqrstuvwxyz0123456789ABCD", out)

    def test_lab_extra_token_after_flag_pair_is_withheld(self):
        rc, out = _run(["lab", "--candidate", "cand.py", ASSIGNMENT])
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(SECRET, out)

    def test_lab_clean_typo_flag_still_names_itself(self):
        rc, out = _run(["lab", "--candidat", "cand.py"])
        self.assertEqual(rc, 2, out)
        self.assertIn("unknown argument: --candidat", out)
        self.assertNotIn(WITHHELD, out)

    def test_lab_placeholder_token_still_echoes(self):
        token = "password = replace-me-before-deploy"
        rc, out = _run(["lab", token])
        self.assertEqual(rc, 2, out)
        self.assertIn(token, out)
        self.assertNotIn(WITHHELD, out)

    def test_serve_unknown_credential_token_is_withheld(self):
        rc, out = _run(["serve", ASSIGNMENT])
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(SECRET, out)

    def test_helper_directly(self):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = cli._flag_args_error([TOKEN], {"--candidate"}, "usage: x")
        out = buf.getvalue()
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(TOKEN, out)


class NoExtraArgsSecretTests(unittest.TestCase):
    """_no_extra_args: commands that take no arguments, via eval
    (the helper runs before any Agent construction or work)."""

    def test_eval_extra_credential_assignment_is_withheld(self):
        rc, out = _run(["eval", ASSIGNMENT])
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn(ASSIGNMENT, out)

    def test_eval_extra_sk_token_is_withheld(self):
        rc, out = _run(["eval", TOKEN])
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(TOKEN, out)

    def test_eval_clean_extra_still_names_itself(self):
        rc, out = _run(["eval", "bogus"])
        self.assertEqual(rc, 2, out)
        self.assertIn("unknown argument: bogus", out)
        self.assertNotIn(WITHHELD, out)

    def test_helper_directly(self):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = cli._no_extra_args(["models", TOKEN], "usage: x")
        out = buf.getvalue()
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(TOKEN, out)


if __name__ == "__main__":
    unittest.main()
