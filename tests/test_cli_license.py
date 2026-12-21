"""LICENSE-CLI-1: the license CLI must not silently accept a repeated
flag or a blank value.

Observed 2026-11-19 in a scratch copy: license-keygen and
license-mint parse their flags with a private _pairs helper that
stores each flag as it goes, so a repeated flag's LAST value wins
silently - `license-keygen --out A --out B` wrote the seed to B at
exit 0, and `license-mint ... --days 30 --days 3650` minted a
ten-year token at exit 0 when the seller typed thirty days first.
That is the duplicate-flag hole CLI-SEAL-VALUES-1 closed in the
shared _flag_args_error helper, reintroduced by a newer surface
with its own parser. The same helper accepted blank values:
`--email " "` minted a license bound to the hash of whitespace
and `--plan " "` stamped a blank plan (the CLI-COUNCIL-6 blank
class).

The fix is at the CLI surface only (athena/license.py's API is
unchanged): _pairs rejects a repeated flag and an empty or
whitespace-only value, so keygen/mint answer with a usage line +
return 2 and write/mint nothing. Valid keygen/mint/verify paths
are pinned unchanged.
"""
import contextlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena.license import load_seed, public_key_b64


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


def _seed(td):
    path = Path(td) / "seed.bin"
    rc, out = _run(["license-keygen", "--out", str(path)])
    assert rc == 0, out
    return path


class LicenseKeygenTests(unittest.TestCase):
    def test_valid_keygen_writes_seed(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "seed.bin"
            rc, out = _run(["license-keygen", "--out", str(path)])
            self.assertEqual(rc, 0, out)
            self.assertEqual(len(load_seed(path)), 32)

    def test_duplicate_out_is_usage_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            a, b = Path(td) / "a.bin", Path(td) / "b.bin"
            rc, out = _run(["license-keygen", "--out", str(a),
                            "--out", str(b)])
            self.assertEqual(rc, 2, out)
            self.assertFalse(a.exists())
            self.assertFalse(b.exists())

    def test_blank_out_is_usage_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out = _run(["license-keygen", "--out", "  "])
            self.assertEqual(rc, 2, out)
            self.assertEqual(list(Path(td).iterdir()), [])


class LicenseMintTests(unittest.TestCase):
    def _mint(self, td, *extra, email="buyer@example.com", days="30"):
        return _run(["license-mint", "--key", str(_seed(td)),
                     "--email", email, "--days", days, *extra])

    def test_valid_mint_then_verify_roundtrip(self):
        with tempfile.TemporaryDirectory() as td:
            seed = _seed(td)
            rc, out = _run(["license-mint", "--key", str(seed),
                            "--email", "buyer@example.com",
                            "--days", "30"])
            self.assertEqual(rc, 0, out)
            token = out.strip()
            rc, out = _run(["license-verify", token, "--pubkey",
                            public_key_b64(load_seed(seed))])
            self.assertEqual(rc, 0, out)
            self.assertIn("VALID", out)

    def test_duplicate_days_is_usage_error(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out = _run(["license-mint", "--key", str(_seed(td)),
                            "--email", "buyer@example.com",
                            "--days", "30", "--days", "3650"])
            self.assertEqual(rc, 2, out)

    def test_duplicate_email_is_usage_error(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out = _run(["license-mint", "--key", str(_seed(td)),
                            "--email", "a@example.com",
                            "--email", "b@example.com",
                            "--days", "30"])
            self.assertEqual(rc, 2, out)

    def test_blank_email_is_usage_error(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out = self._mint(td, email=" ")
            self.assertEqual(rc, 2, out)

    def test_blank_plan_is_usage_error(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out = self._mint(td, "--plan", " ")
            self.assertEqual(rc, 2, out)

    def test_blank_days_is_usage_error(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out = self._mint(td, days="")
            self.assertEqual(rc, 2, out)


if __name__ == "__main__":
    unittest.main()
