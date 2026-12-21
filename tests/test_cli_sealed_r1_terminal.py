"""CLI-SEALEDR1-TERMINAL-1 (#290): eval-sealed-r1's FAIL lines
must not print a revealed holdout case's task raw.

Every other eval FAIL line prints tasks from in-repo constant
case lists, but the sealed-r1 holdout task comes from the
revealed author-local cases file: its validation requires only
a non-blank string within the task length bound and a known
expected_route. A task carrying ESC[2J plus a newline forged a
standalone score line in the battery output, and a
credential-shaped task printed whole. The task is now displayed
through _sealed_task_shown: credential-shaped tasks are
withheld whole, control/format characters are escaped in
place, and clean tasks print unchanged. The train FAIL line on
the same command shares the treatment; its cases are in-repo
constants, so its clean output is byte-identical. Scoring and
the files at rest are untouched.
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
SECRET_TASK = "DB_PASSWORD=" + "probe290fakevalue"
WITHHELD = cli.WITHHELD_SEALED_TASK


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


def _make_root(td, task):
    root = Path(td)
    (root / "lab").mkdir(parents=True)
    shutil.copy(REAL_ROOT / "lab" / "subject.py",
                root / "lab" / "subject.py")
    sealed_dir = root / "council" / "sealed"
    sealed_dir.mkdir(parents=True)
    holdout = sealed_dir / "round1.holdout.json"
    holdout.write_text(json.dumps(
        [{"task": task, "expected_route": "ops"}]))
    create_manifest(holdout, "alice", 1,
                    sealed_dir / "round1.manifest.json")
    return root


class SealedR1TerminalTests(unittest.TestCase):
    def test_control_task_is_escaped_in_place(self):
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(
                td, "bad\x1b[2J\n  FORGED sealed-r1/holdout: 99/99")
            rc, out = _run(root)
            self.assertEqual(rc, 0, out)
            self.assertNotIn("\x1b", out)
            self.assertNotIn("\n  FORGED", out)
            self.assertIn(
                "bad\\x1b[2J\\x0a  FORGED sealed-r1/holdout: 99/99",
                out)
            self.assertIn(
                "sealed-r1/holdout (hash-verified): 0/1 (0%)", out)

    def test_credential_task_is_withheld_whole(self):
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(td, SECRET_TASK)
            rc, out = _run(root)
            self.assertEqual(rc, 0, out)
            self.assertIn(WITHHELD, out)
            self.assertNotIn("probe290fakevalue", out)
            self.assertNotIn(SECRET_TASK, out)

    def test_clean_task_prints_unchanged(self):
        with tempfile.TemporaryDirectory() as td:
            root = _make_root(td, "hello there friend")
            rc, out = _run(root)
            self.assertEqual(rc, 0, out)
            self.assertIn(
                "  FAIL [ops] hello there friend (got research)",
                out)
            self.assertNotIn(WITHHELD, out)
            # The train FAIL line shares the helper: pin one known
            # train failure printing unchanged, so reverting just
            # that line to the raw f-string is also caught (the
            # control/credential cases above cover the holdout
            # line; a train task cannot carry those shapes, being
            # an in-repo constant).
            self.assertIn(
                "  FAIL [ops] Deploy the billing service "
                "(got finance)", out)


if __name__ == "__main__":
    unittest.main()
