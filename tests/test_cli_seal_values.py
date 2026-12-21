"""CLI-SEAL-VALUES-1: `athena seal` must not stamp a lying manifest,
and no flag command may silently drop a repeated flag's second value.

Observed 2026-11-19 in a scratch copy: `seal <file> tester -5 <out>`
and `... 0 ...` both sealed at exit 0, stamping a manifest that
claims -5 / 0 holdout cases; `seal <file> "" 3 <out>` sealed a
manifest whose author is the empty string; and
`seal ... --round r1 --round r2` silently used r1. The duplicate
half is not seal-specific: the shared _flag_args_error helper
accepted repeated value flags on lab / eval-model /
eval-model-security / eval-codefix, and every reader below it takes
the FIRST occurrence via argv.index, so the second value a user
typed was dropped while the command proceeded in the first value's
mode - the CLI-UNKNOWN-1 silent-ignore class in flag form.

The fix is at the CLI surface only (sealed.py's API is unchanged -
fixtures in test_cli_fileio.py legitimately build 0-count manifests
through it directly): seal rejects an empty/whitespace author and a
case count below 1 with a usage line + return 2 and writes no
manifest, and _flag_args_error rejects a repeated value flag the
same way, before any work runs. Valid paths are pinned unchanged.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli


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


class SealValueTests(unittest.TestCase):
    def _seal(self, td, author="alice", count="1", *extra):
        holdout = Path(td) / "holdout.json"
        holdout.write_text('[{"task": "secret", "expected_route": "ops"}]')
        manifest = Path(td) / "manifest.json"
        rc, out = _run(["seal", str(holdout), author, count,
                        str(manifest), *extra])
        return rc, out, manifest

    def test_negative_case_count_is_usage_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, manifest = self._seal(td, count="-5")
            self.assertEqual(rc, 2, out)
            self.assertFalse(manifest.exists())

    def test_zero_case_count_is_usage_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, manifest = self._seal(td, count="0")
            self.assertEqual(rc, 2, out)
            self.assertFalse(manifest.exists())

    def test_empty_author_is_usage_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, manifest = self._seal(td, author="")
            self.assertEqual(rc, 2, out)
            self.assertFalse(manifest.exists())

    def test_whitespace_author_is_usage_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, manifest = self._seal(td, author="   ")
            self.assertEqual(rc, 2, out)
            self.assertFalse(manifest.exists())

    def test_duplicate_round_flag_is_usage_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, manifest = self._seal(
                td, "alice", "1", "--round", "r1", "--round", "r2")
            self.assertEqual(rc, 2, out)
            self.assertFalse(manifest.exists())

    def test_valid_seal_still_seals(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, manifest = self._seal(td)
            self.assertEqual(rc, 0, out)
            data = json.loads(manifest.read_text())
            self.assertEqual(data["author"], "alice")
            self.assertEqual(data["holdout_case_count"], 1)


class DuplicateFlagTests(unittest.TestCase):
    """The shared helper guards every flag command, so a repeated
    flag is a usage error on each of them - before any work runs
    (for eval-model, before the provider is even resolved)."""

    def _assert_duplicate(self, argv, flag):
        rc, out = _run(argv)
        self.assertEqual(rc, 2, out)
        # The duplicate line specifically: several of these argv
        # shapes could reach a DIFFERENT rc-2 error pre-fix (e.g. a
        # missing candidate file), so the assertion must name the
        # duplicate-flag error itself.
        self.assertIn(f"duplicate argument: {flag}", out)

    def test_lab_duplicate_candidate(self):
        self._assert_duplicate(
            ["lab", "--candidate", "a.py", "--candidate", "b.py"],
            "--candidate")

    def test_eval_model_duplicate_suite(self):
        self._assert_duplicate(
            ["eval-model", "qwen3.8-27b", "--suite", "main",
             "--suite", "semantic"], "--suite")

    def test_eval_model_security_duplicate_split(self):
        self._assert_duplicate(
            ["eval-model-security", "qwen3.8-27b", "--split", "train",
             "--split", "holdout"], "--split")

    def test_eval_model_security_duplicate_json(self):
        self._assert_duplicate(
            ["eval-model-security", "qwen3.8-27b", "--json", "a.json",
             "--json", "b.json"], "--json")

    def test_eval_codefix_duplicate_candidate(self):
        self._assert_duplicate(
            ["eval-codefix", "--candidate", "a.py", "--case", "x",
             "--candidate", "b.py"], "--candidate")


if __name__ == "__main__":
    unittest.main()
