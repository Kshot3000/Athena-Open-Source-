"""CLI-SEAL-ROUND-1: `athena seal` must be able to name its round.

Observed 2026-11-19: sealed.py's create_manifest takes a round_id
(default "GROW-2"), but cli.py's seal branch called it without one
and - since CLI-UNKNOWN-1 - rejects any fifth argument at exit 2.
So every CLI-sealed manifest was stamped "GROW-2" whatever the
actual round, and `seal ... --round <id>` created nothing. Both
real manifests in the repo bypassed the CLI through the Python
API for exactly this reason: council/sealed/round1.manifest.json
says round "round-1" and council/sealed/sec5-r1.manifest.json says
round "sec5-r1" - neither is producible from the CLI.

The fix is at the CLI surface only (sealed.py's API and its
"GROW-2" default are unchanged): seal gains an optional trailing
[--round <id>] pair, validated before any work runs like the other
commands' flags (CLI-FLAGS-1 / CLI-UNKNOWN-1 rules - a flag
present without a value, an empty value, or an unknown token is a
usage line + return 2, and no manifest is written). Omitting the
flag keeps the historical default, so existing callers and the
CLI-IO-1 valid-path pin are unaffected.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena.sealed import verify_reveal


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


class SealRoundTests(unittest.TestCase):
    def _seal(self, td, *extra):
        holdout = Path(td) / "holdout.json"
        holdout.write_text('[{"task": "secret", "expected_route": "ops"}]')
        manifest = Path(td) / "manifest.json"
        rc, out = _run(["seal", str(holdout), "alice", "1",
                        str(manifest), *extra])
        return rc, out, holdout, manifest

    def test_round_flag_is_stamped_in_manifest(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, holdout, manifest = self._seal(
                td, "--round", "sec5-r2")
            self.assertEqual(rc, 0, out)
            data = json.loads(manifest.read_text())
            self.assertEqual(data["round"], "sec5-r2")
            self.assertEqual(data["author"], "alice")
            self.assertEqual(data["holdout_case_count"], 1)
            self.assertIn("sec5-r2", out)
            # A CLI-sealed manifest still verifies its reveal.
            self.assertTrue(verify_reveal(manifest, holdout))

    def test_no_round_flag_keeps_historical_default(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, _holdout, manifest = self._seal(td)
            self.assertEqual(rc, 0, out)
            data = json.loads(manifest.read_text())
            self.assertEqual(data["round"], "GROW-2")

    def test_round_missing_value_is_usage_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, _holdout, manifest = self._seal(td, "--round")
            self.assertEqual(rc, 2, out)
            self.assertIn("usage:", out)
            self.assertFalse(manifest.exists())

    def test_round_empty_value_is_usage_error_and_writes_nothing(self):
        for value in ("", "   "):
            with self.subTest(value=value):
                with tempfile.TemporaryDirectory() as td:
                    rc, out, _holdout, manifest = self._seal(
                        td, "--round", value)
                    self.assertEqual(rc, 2, out)
                    self.assertIn("usage:", out)
                    self.assertFalse(manifest.exists())

    def test_unknown_flag_is_usage_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, _holdout, manifest = self._seal(td, "--bogus")
            self.assertEqual(rc, 2, out)
            self.assertIn("usage:", out)
            self.assertFalse(manifest.exists())

    def test_round_before_positionals_is_not_a_shape(self):
        # The documented shape is the flag pair AFTER the four
        # positionals; a leading --round shifts the positionals and
        # must not be silently reinterpreted as a seal of a file
        # literally named by the flag's value.
        with tempfile.TemporaryDirectory() as td:
            holdout = Path(td) / "holdout.json"
            holdout.write_text("[]")
            manifest = Path(td) / "manifest.json"
            rc, out = _run(["seal", "--round", "x", str(holdout),
                            "alice", "1", str(manifest)])
            self.assertEqual(rc, 2, out)
            self.assertIn("usage:", out)
            self.assertFalse(manifest.exists())


if __name__ == "__main__":
    unittest.main()
