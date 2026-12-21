"""CLI-LICENSE-SEED-SECRET-1: license seed paths must not carry a secret.

license-keygen --out used to create the signing seed at whatever path
the seller typed, then print that path on success. Pasting a password
assignment or an sk- token as --out therefore wrote the crown-jewel
seed to a credential-shaped filename and echoed the value. A missing
--key on license-mint likewise reprinted the path through OSError.

write_seed_file now refuses a matching path before the exclusive
create. The CLI withholds the path in keygen and mint errors.
Placeholder paths still write, a clean path still names itself, and
an existing seed whose name carries a credential shape can still mint
because the token is the output and the path is not echoed.
"""
import contextlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena.license import (
    WITHHELD_SEED_PATH, load_seed, write_seed_file,
)


SECRET = "Sup3rS3cretValue99"
TOKEN = "sk-pro" "j-abcd" "efghijklmnop" "qrstuvwxyz0123456789ABCD"
PLACEHOLDER = "password = replace-me-before-deploy"


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


def _run(argv):
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
    return rc, buf.getvalue()


class LicenseSeedPathSecretTests(unittest.TestCase):
    def test_keygen_credential_assignment_path_is_refused_without_echo(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / f"password = {SECRET}"
            rc, out = _run(["license-keygen", "--out", str(path)])
            self.assertEqual(rc, 1, out)
            self.assertIn(WITHHELD_SEED_PATH, out)
            self.assertNotIn(SECRET, out)
            self.assertFalse(path.exists())
            self.assertEqual(list(Path(td).iterdir()), [])

    def test_keygen_sk_token_path_is_refused_without_echo(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / TOKEN
            rc, out = _run(["license-keygen", "--out", str(path)])
            self.assertEqual(rc, 1, out)
            self.assertIn(WITHHELD_SEED_PATH, out)
            self.assertNotIn(TOKEN, out)
            self.assertNotIn("abcdefghijklmnopqrstuvwxyz0123456789ABCD", out)
            self.assertFalse(path.exists())

    def test_keygen_clean_path_still_writes_and_names_itself(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "seed.bin"
            rc, out = _run(["license-keygen", "--out", str(path)])
            self.assertEqual(rc, 0, out)
            self.assertIn(str(path), out)
            self.assertNotIn(WITHHELD_SEED_PATH, out)
            self.assertEqual(len(load_seed(path)), 32)

    def test_keygen_placeholder_path_still_writes(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / PLACEHOLDER
            rc, out = _run(["license-keygen", "--out", str(path)])
            self.assertEqual(rc, 0, out)
            self.assertIn(PLACEHOLDER, out)
            self.assertNotIn(WITHHELD_SEED_PATH, out)
            self.assertEqual(len(load_seed(path)), 32)

    def test_keygen_unwritable_credential_path_is_withheld(self):
        path = f"/no/such/dir/password = {SECRET}"
        rc, out = _run(["license-keygen", "--out", path])
        self.assertEqual(rc, 1, out)
        self.assertIn(WITHHELD_SEED_PATH, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn(path, out)

    def test_mint_missing_credential_key_path_is_withheld(self):
        path = f"password = {SECRET}"
        rc, out = _run(["license-mint", "--key", path,
                        "--email", "buyer@example.com", "--days", "1"])
        self.assertEqual(rc, 1, out)
        self.assertIn(WITHHELD_SEED_PATH, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn(path, out)

    def test_mint_clean_missing_key_path_still_names_itself(self):
        rc, out = _run(["license-mint", "--key", "no-such-seed.bin",
                        "--email", "buyer@example.com", "--days", "1"])
        self.assertEqual(rc, 1, out)
        self.assertIn("no-such-seed.bin", out)
        self.assertNotIn(WITHHELD_SEED_PATH, out)

    def test_mint_existing_credential_shaped_seed_still_mints_without_echo(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / TOKEN
            path.write_bytes(b"\x11" * 32)
            rc, out = _run(["license-mint", "--key", str(path),
                            "--email", "buyer@example.com", "--days", "1"])
            self.assertEqual(rc, 0, out)
            self.assertNotIn(TOKEN, out)
            self.assertNotIn(WITHHELD_SEED_PATH, out)
            self.assertIn(".", out.strip())

    def test_write_seed_file_refuses_credential_shaped_path(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / f"password = {SECRET}"
            with self.assertRaises(ValueError) as raised:
                write_seed_file(path)
            self.assertEqual(str(raised.exception), WITHHELD_SEED_PATH)
            self.assertFalse(path.exists())
            self.assertNotIn(SECRET, str(raised.exception))


if __name__ == "__main__":
    unittest.main()
