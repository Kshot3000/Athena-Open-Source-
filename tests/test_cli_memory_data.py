"""CLI-MEMORY-1: malformed lessons data must not traceback the CLI.

data/lessons.jsonl is an append-only journal written by several
local agents; hand edits and partial writes bypass Memory.add, so
its shape cannot be assumed. Before this fix, Memory._read_all fed
each line straight into Lesson(**json.loads(line)), so:

- a non-object JSON line, a missing Lesson field, or an extra field
  crashed `athena lessons` and `athena demo` (Agent.handle recalls
  lessons before work) with an uncaught TypeError at rc 1;
- a non-string field value crashed the same paths with an
  AttributeError from Lesson.__post_init__ (evidence.strip()).

Every other Athena journal was already normalised - the board and
submission log in CLI-COUNCIL-4, the outcomes ledger in
CLI-OUTCOMES-1 - but the memory journal was not. The fix normalises
malformed entries to ValueError in memory.py (_read_all validates
the entry shape and converts construction TypeError/AttributeError)
and adds the established belt-and-braces defence at the CLI surface:
the lessons and demo branches catch (ValueError, KeyError,
TypeError) and answer with an error line + return 2. Valid paths
are unchanged.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena.memory import Memory

VALID = {"text": "server logs lesson", "evidence": "eval 12/12",
         "source": "eval", "status": "verified", "tags": [],
         "ts": 1, "supersedes": ""}


class _StubAgent:
    """Mirrors the real Agent's memory touchpoints: lessons reads
    memory.active(), demo recalls before work (Agent.handle step 1).
    The path is injected per-test via the class attribute."""

    path = None

    def __init__(self, root=None):
        self.memory = Memory(self.path)
        self.playbook = object()

    def handle(self, task):
        lessons = self.memory.recall(task)
        return {"lessons_applied": [lesson.text for lesson in lessons]}


class MemoryDataTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.path = Path(self._tmp.name) / "lessons.jsonl"

    def tearDown(self):
        self._tmp.cleanup()

    def _write(self, *lines):
        self.path.write_text("\n".join(lines) + "\n", encoding="utf-8")

    def assert_value_error(self, *lines):
        self._write(*lines)
        with self.assertRaises(ValueError):
            Memory(self.path).active()

    def test_non_json_line_is_value_error(self):
        self.assert_value_error("not json at all")

    def test_non_object_line_is_value_error_not_type_error(self):
        self.assert_value_error("[1, 2, 3]")

    def test_missing_field_is_value_error_not_type_error(self):
        self.assert_value_error(json.dumps({"text": "x"}))

    def test_extra_field_is_value_error_not_type_error(self):
        self.assert_value_error(json.dumps(dict(VALID, bogus=1)))

    def test_non_string_evidence_is_value_error_not_attribute_error(self):
        self.assert_value_error(json.dumps(dict(VALID, evidence=123)))

    def test_unknown_status_stays_value_error(self):
        self.assert_value_error(json.dumps(dict(VALID, status="bogus")))

    def test_valid_journal_reads_back(self):
        self._write(json.dumps(VALID))
        active = Memory(self.path).active()
        self.assertEqual([lesson.text for lesson in active],
                         ["server logs lesson"])


class MemoryCliTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.path = Path(self._tmp.name) / "lessons.jsonl"
        _StubAgent.path = self.path

    def tearDown(self):
        _StubAgent.path = None
        self._tmp.cleanup()

    def _run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()

    def assert_cli_error(self, argv, prefix):
        rc, out = self._run(argv)
        self.assertEqual(rc, 2, out)
        self.assertIn(prefix, out)
        self.assertNotIn("Traceback", out)

    def test_lessons_non_object_line_is_an_error_line(self):
        self.path.write_text("[1, 2, 3]\n")
        self.assert_cli_error(["lessons"], "lessons:")

    def test_lessons_missing_field_is_an_error_line(self):
        self.path.write_text(json.dumps({"text": "x"}) + "\n")
        self.assert_cli_error(["lessons"], "lessons:")

    def test_lessons_valid_journal_still_lists(self):
        self.path.write_text(json.dumps(VALID) + "\n")
        rc, out = self._run(["lessons"])
        self.assertEqual(rc, 0, out)
        self.assertIn("server logs lesson", out)

    def test_demo_malformed_journal_is_an_error_line(self):
        self.path.write_text(json.dumps(dict(VALID, bogus=1)) + "\n")
        self.assert_cli_error(["demo", "check the server logs"], "demo:")

    def test_demo_valid_journal_still_runs(self):
        self.path.write_text(json.dumps(VALID) + "\n")
        rc, out = self._run(["demo", "check the server logs"])
        self.assertEqual(rc, 0, out)
        self.assertIn("server logs lesson", out)


if __name__ == "__main__":
    unittest.main()
