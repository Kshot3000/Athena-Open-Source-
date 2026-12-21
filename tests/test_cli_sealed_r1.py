"""CLI-SEALED-1: `eval-sealed-r1` must answer a bad sealed-round
file state with a clean error line, never a traceback.

Observed 2026-11-18 in a scratch copy: when the revealed holdout
file (council/sealed/round1.holdout.json, git-ignored and
author-local) is present, the branch calls verify_reveal and then
parses the holdout with no error handling at all - a missing
manifest raised FileNotFoundError, a malformed manifest a
JSONDecodeError, a manifest without the sealed hash a KeyError,
and a hash-verified but malformed holdout (bad JSON, entries
missing keys, a non-list document) JSONDecodeError / KeyError /
TypeError. The branch never runs in a normal checkout (no holdout
file), which is how the CLI-ARGS-1 / CLI-IO-1 sweeps missed it.

The fix converts at the CLI surface only (the CLI-IO-1 rule):
athena/sealed.py's raising API is unchanged, a genuine hash
mismatch still prints REFUSING and returns 1, an absent holdout
still reports SEALED with exit 0, and a hash-verified well-formed
reveal still scores.
"""
import contextlib
import io
import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena.sealed import create_manifest

REAL_ROOT = Path(__file__).resolve().parent.parent


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


def _run(root):
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent):
        with mock.patch.object(cli, "ROOT", root):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(["eval-sealed-r1"])
    return rc, buf.getvalue()


def _make_root(td, holdout_text=None, manifest="seal"):
    """A minimal repo tree: the real lab subject + a sealed dir.

    manifest: "seal" (create_manifest over the holdout), "absent",
    or a literal string written as the manifest file.
    """
    root = Path(td)
    (root / "lab").mkdir(parents=True)
    shutil.copy(REAL_ROOT / "lab" / "subject.py", root / "lab" / "subject.py")
    sealed_dir = root / "council" / "sealed"
    sealed_dir.mkdir(parents=True)
    holdout = sealed_dir / "round1.holdout.json"
    if holdout_text is not None:
        holdout.write_text(holdout_text)
    manifest_path = sealed_dir / "round1.manifest.json"
    if manifest == "seal":
        create_manifest(holdout, "alice", 1, manifest_path)
    elif manifest != "absent":
        manifest_path.write_text(manifest)
    return root


class SealedR1FileErrorTests(unittest.TestCase):
    def test_missing_manifest_is_clean_error(self):
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(td, holdout_text="[]", manifest="absent")
            rc, out = _run(root)
            self.assertEqual(rc, 2)
            self.assertIn("eval-sealed-r1:", out)

    def test_malformed_manifest_is_clean_error(self):
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(td, holdout_text="[]", manifest="not json")
            rc, out = _run(root)
            self.assertEqual(rc, 2)
            self.assertIn("eval-sealed-r1:", out)

    def test_manifest_without_hash_is_clean_error(self):
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(td, holdout_text="[]",
                              manifest=json.dumps({"round": "X"}))
            rc, out = _run(root)
            self.assertEqual(rc, 2)
            self.assertIn("eval-sealed-r1:", out)

    def test_verified_but_malformed_holdout_is_clean_error(self):
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(td, holdout_text="not json")
            rc, out = _run(root)
            self.assertEqual(rc, 2)
            self.assertIn("eval-sealed-r1:", out)

    def test_verified_holdout_missing_keys_is_clean_error(self):
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(td, holdout_text='[{"task": "x"}]')
            rc, out = _run(root)
            self.assertEqual(rc, 2)
            self.assertIn("eval-sealed-r1:", out)

    def test_verified_holdout_not_a_list_is_clean_error(self):
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(
                td, holdout_text='{"task": "x", "expected_route": "ops"}')
            rc, out = _run(root)
            self.assertEqual(rc, 2)
            self.assertIn("eval-sealed-r1:", out)


class SealedR1ValidPathTests(unittest.TestCase):
    def test_absent_holdout_still_reports_sealed(self):
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(td, holdout_text=None, manifest="absent")
            rc, out = _run(root)
            self.assertEqual(rc, 0)
            self.assertIn("SEALED", out)

    def test_hash_mismatch_still_refused_with_1(self):
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(td, holdout_text="[]")
            # Change the holdout after sealing: hash no longer matches.
            (root / "council" / "sealed"
             / "round1.holdout.json").write_text("[1]")
            rc, out = _run(root)
            self.assertEqual(rc, 1)
            self.assertIn("REFUSING TO SCORE", out)

    def test_verified_wellformed_holdout_still_scores(self):
        cases = [{"task": "Restart the billing server",
                  "expected_route": "ops"}]
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(td, holdout_text=json.dumps(cases))
            rc, out = _run(root)
            self.assertEqual(rc, 0)
            self.assertIn("hash-verified", out)


if __name__ == "__main__":
    unittest.main()
