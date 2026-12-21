"""CLI-SEAL-COUNT-1: `athena seal` must not stamp a count the
holdout file does not hold.

Observed 2026-11-19 in a scratch copy: CLI-SEAL-VALUES-1 validated
the count only as an integer >= 1, never against the file being
hashed - `seal` with count 99 over a 1-case list, count 5 over a
2-case corpus object, and count 3 over a non-JSON file all sealed
at exit 0, stamping manifests whose holdout_case_count is false.
Both real rounds' tests pin count == actual cases at reveal
(test_sealed_r1 / test_sec5_r1_round), so the lie surfaces only
after candidates have frozen, when the round's integrity record
contradicts the revealed file.

The fix is at the CLI surface only (sealed.py's API is unchanged -
fixtures legitimately build manifests through it directly): the
seal branch counts the holdout's cases before sealing - a JSON
list counts its entries, a corpus object counts its "cases" list -
and a mismatched count, malformed JSON, or a document with no
countable cases is an error line + return 2 with no manifest
written. Valid seals with true counts (list and corpus shapes,
with and without --round) are pinned unchanged.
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


class SealCountTests(unittest.TestCase):
    def _seal(self, td, holdout_text, count, *extra):
        holdout = Path(td) / "holdout.json"
        holdout.write_text(holdout_text)
        manifest = Path(td) / "manifest.json"
        rc, out = _run(["seal", str(holdout), "alice", count,
                        str(manifest), *extra])
        return rc, out, manifest

    def test_count_above_actual_is_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, manifest = self._seal(
                td, '[{"task": "x", "expected_route": "ops"}]', "99")
            self.assertEqual(rc, 2, out)
            self.assertIn("99", out)
            self.assertIn("1", out)
            self.assertFalse(manifest.exists())

    def test_count_below_actual_is_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, manifest = self._seal(
                td,
                '[{"task": "x", "expected_route": "ops"},'
                ' {"task": "y", "expected_route": "code"}]',
                "1")
            self.assertEqual(rc, 2, out)
            self.assertFalse(manifest.exists())

    def test_corpus_object_count_mismatch_is_error(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, manifest = self._seal(
                td,
                '{"suite": "SEC5", "cases": [{"id": "a"}, {"id": "b"}]}',
                "5")
            self.assertEqual(rc, 2, out)
            self.assertFalse(manifest.exists())

    def test_non_json_holdout_is_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, manifest = self._seal(td, "not json at all", "3")
            self.assertEqual(rc, 2, out)
            self.assertIn("seal:", out)
            self.assertFalse(manifest.exists())

    def test_uncountable_documents_are_errors(self):
        for text in ('{"suite": "SEC5"}',
                     '{"cases": "notalist"}',
                     '"just a string"',
                     '42'):
            with self.subTest(text=text):
                with tempfile.TemporaryDirectory() as td:
                    rc, out, manifest = self._seal(td, text, "1")
                    self.assertEqual(rc, 2, out)
                    self.assertFalse(manifest.exists())

    def test_binary_holdout_is_error_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            holdout = Path(td) / "holdout.json"
            holdout.write_bytes(b"\xff\xfe\x00binary")
            manifest = Path(td) / "manifest.json"
            rc, out = _run(["seal", str(holdout), "alice", "1",
                            str(manifest)])
            self.assertEqual(rc, 2, out)
            self.assertFalse(manifest.exists())

    def test_valid_list_seal_with_true_count_unchanged(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, manifest = self._seal(
                td, '[{"task": "x", "expected_route": "ops"}]', "1")
            self.assertEqual(rc, 0, out)
            data = json.loads(manifest.read_text())
            self.assertEqual(data["holdout_case_count"], 1)

    def test_valid_corpus_seal_with_true_count_unchanged(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, manifest = self._seal(
                td,
                '{"suite": "SEC5", "cases": [{"id": "a"}, {"id": "b"}]}',
                "2")
            self.assertEqual(rc, 0, out)
            data = json.loads(manifest.read_text())
            self.assertEqual(data["holdout_case_count"], 2)

    def test_valid_seal_with_round_and_true_count_unchanged(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out, manifest = self._seal(
                td, '[{"task": "x", "expected_route": "ops"}]', "1",
                "--round", "sec5-r2")
            self.assertEqual(rc, 0, out)
            data = json.loads(manifest.read_text())
            self.assertEqual(data["round"], "sec5-r2")
            self.assertEqual(data["holdout_case_count"], 1)


if __name__ == "__main__":
    unittest.main()
