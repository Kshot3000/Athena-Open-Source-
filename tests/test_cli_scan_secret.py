"""CLI-SCAN-SECRET-1: athena scan must not echo a credential-shaped path.

Aegis Scan audits file content and already prints shape-only finding
excerpts. The CLI error path did not: a missing or unreadable path
was interpolated into "scan: cannot read {path}", so pasting a
password assignment or an sk- token as the filename reprinted the
secret at exit 2. Demo, security-screen and lessons already withhold
the same shapes. The scan CLI now withholds a matching path in that
error; a clean missing path still names itself, placeholder paths
still echo, and a readable file whose name carries a credential
shape is still audited.
"""
import contextlib
import io
import tempfile
import unittest
from pathlib import Path

from athena import cli


SECRET = "Sup3rS3cretValue99"
TOKEN = "sk-pro" "j-abcd" "efghijklmnop" "qrstuvwxyz0123456789ABCD"
WITHHELD = "Aegis withheld this path: it carries a credential-shaped value."


class ScanCliSecretScreenTests(unittest.TestCase):
    def _run(self, argv):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
        return rc, buf.getvalue()

    def test_missing_credential_assignment_path_is_withheld(self):
        path = f"password = {SECRET}"
        rc, out = self._run(["scan", path])
        self.assertEqual(rc, 2, out)
        self.assertIn("scan: cannot read", out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn(path, out)

    def test_missing_sk_token_path_is_withheld(self):
        rc, out = self._run(["scan", TOKEN])
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(TOKEN, out)
        self.assertNotIn("abcdefghijklmnopqrstuvwxyz0123456789ABCD", out)

    def test_clean_missing_path_still_names_itself(self):
        rc, out = self._run(["scan", "no-such-scan-target.txt"])
        self.assertEqual(rc, 2, out)
        self.assertIn("no-such-scan-target.txt", out)
        self.assertNotIn(WITHHELD, out)

    def test_placeholder_missing_path_still_echoes(self):
        path = "password = replace-me-before-deploy"
        rc, out = self._run(["scan", path])
        self.assertEqual(rc, 2, out)
        self.assertIn(path, out)
        self.assertNotIn(WITHHELD, out)

    def test_readable_clean_file_still_scans(self):
        with tempfile.TemporaryDirectory() as td:
            target = Path(td) / "notes.txt"
            target.write_text("backup the documents folder\n", encoding="utf-8")
            rc, out = self._run(["scan", str(target)])
        self.assertEqual(rc, 0, out)
        self.assertIn("aegis-scan verdict:", out)
        self.assertNotIn(WITHHELD, out)

    def test_readable_credential_shaped_filename_still_scans(self):
        with tempfile.TemporaryDirectory() as td:
            target = Path(td) / TOKEN
            target.write_text("backup the documents folder\n", encoding="utf-8")
            rc, out = self._run(["scan", str(target)])
        self.assertEqual(rc, 0, out)
        self.assertIn("aegis-scan verdict:", out)
        self.assertNotIn(TOKEN, out)


if __name__ == "__main__":
    unittest.main()
