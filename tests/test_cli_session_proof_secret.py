"""CLI-SESSION-PROOF-SECRET-1: session-proof must not write or echo a
credential-shaped transcript path.

`python -m athena session-proof --out <file>` wrote the readiness
transcript to whatever path was typed, created missing parents, and
printed `transcript at {path}`. Pasting a password assignment or an
sk- token as --out therefore created a credential-shaped file and
echoed the value. Demo, lessons and scan paths already withhold
those shapes.

run_session_proof now refuses a matching path before mkdir/write.
A clean path still writes and names itself, placeholder paths still
write, and the default transcript path is unchanged.
"""
import contextlib
import io
import tempfile
import unittest
from pathlib import Path

from athena import cli
from athena.doctor import WITHHELD_PROOF_PATH, run_session_proof


SECRET = "Sup3rS3cretValue99"
TOKEN = "sk-proj-" + "abcdefghijklmnopqrstuvwxyz0123456789ABCD"
PLACEHOLDER = "password = replace-me-before-deploy"


def _run(argv):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rc = cli.main(argv)
    return rc, buf.getvalue()


class SessionProofPathSecretTests(unittest.TestCase):
    def test_credential_assignment_out_is_refused_without_echo(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / f"password = {SECRET}"
            rc, out = _run(["session-proof", "--out", str(path)])
            self.assertEqual(rc, 1, out)
            self.assertIn(WITHHELD_PROOF_PATH, out)
            self.assertNotIn(SECRET, out)
            self.assertNotIn(str(path), out)
            self.assertFalse(path.exists())
            self.assertEqual(list(Path(td).iterdir()), [])

    def test_sk_token_out_is_refused_without_echo(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / TOKEN
            rc, out = _run(["session-proof", "--out", str(path)])
            self.assertEqual(rc, 1, out)
            self.assertIn(WITHHELD_PROOF_PATH, out)
            self.assertNotIn(TOKEN, out)
            self.assertNotIn("abcdefghijklmnopqrstuvwxyz0123456789ABCD", out)
            self.assertFalse(path.exists())

    def test_credential_shaped_parent_is_not_created(self):
        with tempfile.TemporaryDirectory() as td:
            parent = Path(td) / f"password = {SECRET}"
            path = parent / "proof.md"
            rc, out = _run(["session-proof", "--out", str(path)])
            self.assertEqual(rc, 1, out)
            self.assertIn(WITHHELD_PROOF_PATH, out)
            self.assertNotIn(SECRET, out)
            self.assertFalse(parent.exists())
            self.assertFalse(path.exists())

    def test_clean_out_still_writes_and_names_itself(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "proof.md"
            rc, out = _run(["session-proof", "--out", str(path)])
            self.assertIn(rc, (0, 1), out)
            self.assertIn(str(path), out)
            self.assertNotIn(WITHHELD_PROOF_PATH, out)
            self.assertTrue(path.is_file())
            self.assertIn("Local session proof", path.read_text(encoding="utf-8"))

    def test_placeholder_out_still_writes(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / PLACEHOLDER
            rc, out = _run(["session-proof", "--out", str(path)])
            self.assertIn(rc, (0, 1), out)
            self.assertIn(PLACEHOLDER, out)
            self.assertNotIn(WITHHELD_PROOF_PATH, out)
            self.assertTrue(path.is_file())

    def test_library_refuses_before_write(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / f"password = {SECRET}"
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                rc = run_session_proof(path)
            text = buf.getvalue()
            self.assertEqual(rc, 1, text)
            self.assertIn(WITHHELD_PROOF_PATH, text)
            self.assertNotIn(SECRET, text)
            self.assertFalse(path.exists())
            self.assertEqual(list(Path(td).iterdir()), [])


if __name__ == "__main__":
    unittest.main()
