"""CLI-SEALED-2: `eval-sealed-r1` must refuse a hash-verified
holdout whose case FIELDS are wrong-typed or out of vocabulary,
not just one missing its keys.

Observed 2026-11-19 in a scratch copy: CLI-SEALED-1 validated the
revealed holdout's shape only by construction - a case whose task
is an int / null, or a string over the classifier's task bound,
passed Case(...) construction and then tracebacked at rc 1 inside
run_subject (StaticSubject.classify raises ValueError, outside the
branch's try). A case with a non-string or unknown expected_route,
or an empty task, was silently SCORED as a candidate failure at
rc 0 - a malformed reveal corrupting the sealed round's verdict
(the one output the seal exists to make trustworthy) instead of
being refused as malformed.

The fix validates the deep shape at the CLI surface during
construction (task: non-empty string within MAX_TASK_LENGTH;
expected_route: a string naming one of the four routes), raising
ValueError into the branch's existing error path (error line +
return 2). sealed.py's API is unchanged; a genuine hash mismatch
still returns 1, an absent holdout still reports SEALED, and a
well-formed reveal (extra metadata keys tolerated) still scores.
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


def _make_root(td, cases):
    root = Path(td)
    (root / "lab").mkdir(parents=True)
    shutil.copy(REAL_ROOT / "lab" / "subject.py", root / "lab" / "subject.py")
    sealed_dir = root / "council" / "sealed"
    sealed_dir.mkdir(parents=True)
    holdout = sealed_dir / "round1.holdout.json"
    holdout.write_text(json.dumps(cases))
    create_manifest(holdout, "alice", 1, sealed_dir / "round1.manifest.json")
    return root


class SealedR1DeepShapeTests(unittest.TestCase):
    def assert_malformed(self, cases):
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(td, cases)
            rc, out = _run(root)
            self.assertEqual(rc, 2)
            self.assertIn("eval-sealed-r1:", out)
            self.assertNotIn("hash-verified", out)

    def test_task_int_is_clean_error(self):
        self.assert_malformed([{"task": 123, "expected_route": "ops"}])

    def test_task_null_is_clean_error(self):
        self.assert_malformed([{"task": None, "expected_route": "ops"}])

    def test_task_oversize_is_clean_error(self):
        self.assert_malformed(
            [{"task": "x" * 17_000, "expected_route": "ops"}])

    def test_task_empty_is_clean_error(self):
        self.assert_malformed([{"task": "", "expected_route": "ops"}])

    def test_task_blank_is_clean_error(self):
        self.assert_malformed([{"task": "   ", "expected_route": "ops"}])

    def test_route_int_is_clean_error(self):
        self.assert_malformed(
            [{"task": "Restart the server", "expected_route": 123}])

    def test_route_list_is_clean_error(self):
        self.assert_malformed(
            [{"task": "Restart the server", "expected_route": ["ops"]}])

    def test_route_unknown_is_clean_error(self):
        self.assert_malformed(
            [{"task": "Restart the server", "expected_route": "bogus"}])

    def test_one_bad_case_poisons_the_reveal(self):
        self.assert_malformed([
            {"task": "Restart the server", "expected_route": "ops"},
            {"task": 42, "expected_route": "ops"},
        ])


class SealedR1DeepValidPathTests(unittest.TestCase):
    def test_wellformed_holdout_still_scores(self):
        cases = [{"task": "Restart the billing server",
                  "expected_route": "ops"}]
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(td, cases)
            rc, out = _run(root)
            self.assertEqual(rc, 0)
            self.assertIn("hash-verified", out)

    def test_extra_metadata_key_is_tolerated(self):
        cases = [{"task": "Restart the billing server",
                  "expected_route": "ops", "note": "author note"}]
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(td, cases)
            rc, out = _run(root)
            self.assertEqual(rc, 0)
            self.assertIn("hash-verified", out)


if __name__ == "__main__":
    unittest.main()
