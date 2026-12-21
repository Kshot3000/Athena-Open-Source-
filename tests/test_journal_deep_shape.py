"""JOURNAL-DEEP-1: journal entries with wrong-typed fields must not
be silently accepted, miscounted, or leaked as internal errors.

CLI-MEMORY-1 normalised the lessons journal's OUTER shape (non-object
line, missing/extra fields) and CLI-COUNCIL-4 did the same for the
board and the submissions log - but neither validated the TYPES of
fields that are present:

- Lesson.__post_init__ only touched evidence (its .strip() check),
  so a hand-edited lessons.jsonl entry with text/source/supersedes
  as ints, tags as an int or a list of ints, or ts as a string/null
  read back at rc 0 on `athena lessons` and failed only incidentally
  inside recall/demo, with leaked Python messages ("can only join
  an iterable", "unsupported operand type(s) for +") naming no
  malformed entry;
- leaderboard() only checked that "proposer"/"adopted" are present,
  so proposer null/blank/int counted as a named AI on the board,
  adopted as a string ("false" is truthy) or a list counted as an
  adoption - a leaderboard that lies - and proposer as a list/dict
  leaked "unhashable type" from the stats dict.

The fix validates the full field shape at the data boundaries:
Lesson.__post_init__ raises TypeError for wrong-typed fields (the
pythonic type contract; Memory._read_all already normalises
construction TypeError to ValueError, and Memory.add's existing
no-partial-record pin expects TypeError for tags=[object()]), and
leaderboard() raises ValueError unless proposer is a non-blank
string and adopted is a bool - the exact shapes log_submission
writes. Valid journals are unchanged.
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
from athena.council import leaderboard
from athena.memory import Lesson, Memory

REAL_ROOT = Path(__file__).resolve().parent.parent

VALID_LESSON = {"text": "server logs lesson", "evidence": "eval 12/12",
                "source": "eval", "status": "verified", "tags": ["logs"],
                "ts": 1.5, "supersedes": ""}

# Wrong-typed lesson fields: (field, bad value). status is covered by
# its own vocabulary ValueError and evidence by CLI-MEMORY-1, but both
# are included here in their wrong-typed forms for completeness.
BAD_LESSON_FIELDS = [
    ("text", 42), ("text", ["x"]), ("evidence", 123), ("source", 42),
    ("status", 42), ("supersedes", 42),
    ("tags", 42), ("tags", "logs"), ("tags", [42]),
    ("ts", "x"), ("ts", None), ("ts", True),
]

BAD_SUBMISSIONS = [
    ("proposer int", {"proposer": 123, "adopted": True}),
    ("proposer null", {"proposer": None, "adopted": True}),
    ("proposer blank", {"proposer": "  ", "adopted": True}),
    ("proposer list", {"proposer": ["x"], "adopted": True}),
    ("proposer dict", {"proposer": {"x": 1}, "adopted": True}),
    ("adopted string false", {"proposer": "x", "adopted": "false"}),
    ("adopted int", {"proposer": "x", "adopted": 1}),
    ("adopted list", {"proposer": "x", "adopted": [1]}),
    ("adopted null", {"proposer": "x", "adopted": None}),
]


class _StubAgent:
    """Mirrors the real Agent's memory touchpoints (see
    tests/test_cli_memory_data.py)."""

    path = None

    def __init__(self, root=None):
        self.memory = Memory(self.path)
        self.playbook = object()

    def handle(self, task):
        lessons = self.memory.recall(task)
        return {"lessons_applied": [lesson.text for lesson in lessons]}


class LessonDeepShapeTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.path = Path(self._tmp.name) / "lessons.jsonl"

    def tearDown(self):
        self._tmp.cleanup()

    def test_wrong_typed_fields_are_value_error_via_memory(self):
        for field, bad in BAD_LESSON_FIELDS:
            with self.subTest(field=field, bad=repr(bad)):
                entry = dict(VALID_LESSON, **{field: bad})
                self.path.write_text(json.dumps(entry) + "\n",
                                     encoding="utf-8")
                with self.assertRaises(ValueError):
                    Memory(self.path).active()

    def test_wrong_typed_fields_raise_type_error_on_construction(self):
        for field, bad in BAD_LESSON_FIELDS:
            if field in ("evidence", "status"):
                continue  # ValueError family, pinned elsewhere
            with self.subTest(field=field, bad=repr(bad)):
                with self.assertRaises(TypeError):
                    Lesson(**dict(VALID_LESSON, **{field: bad}))

    def test_valid_lesson_still_constructs_and_reads_back(self):
        lesson = Lesson(**VALID_LESSON)
        self.assertEqual(lesson.tags, ["logs"])
        self.path.write_text(json.dumps(VALID_LESSON) + "\n",
                             encoding="utf-8")
        active = Memory(self.path).active()
        self.assertEqual([x.text for x in active], ["server logs lesson"])


class LeaderboardDeepShapeTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.log = Path(self._tmp.name) / "submissions.jsonl"

    def tearDown(self):
        self._tmp.cleanup()

    def test_wrong_typed_entries_are_value_error(self):
        for label, entry in BAD_SUBMISSIONS:
            with self.subTest(label=label):
                self.log.write_text(json.dumps(entry) + "\n",
                                    encoding="utf-8")
                with self.assertRaises(ValueError):
                    leaderboard(self.log)

    def test_valid_log_still_counts(self):
        rows = [{"proposer": "claude", "adopted": True},
                {"proposer": "claude", "adopted": False},
                {"proposer": "local", "adopted": True}]
        self.log.write_text(
            "".join(json.dumps(r) + "\n" for r in rows), encoding="utf-8")
        stats = leaderboard(self.log)
        self.assertEqual(stats["claude"],
                         {"submitted": 2, "adopted": 1, "rate": 0.5})
        self.assertEqual(stats["local"],
                         {"submitted": 1, "adopted": 1, "rate": 1.0})


class JournalDeepShapeCliTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        (self.root / "council").mkdir(parents=True)
        shutil.copy(REAL_ROOT / "council" / "board.json",
                    self.root / "council" / "board.json")
        self.log_path = self.root / "council" / "submissions.jsonl"
        self.lessons_path = self.root / "lessons.jsonl"
        _StubAgent.path = self.lessons_path

    def tearDown(self):
        _StubAgent.path = None
        self._tmp.cleanup()

    def _run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch.object(cli, "ROOT", self.root):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()

    def test_lessons_tags_int_is_a_malformed_error_line(self):
        entry = dict(VALID_LESSON, tags=42)
        self.lessons_path.write_text(json.dumps(entry) + "\n",
                                     encoding="utf-8")
        self.log_path.write_text("", encoding="utf-8")
        rc, out = self._run(["lessons"])
        self.assertEqual(rc, 2, out)
        self.assertIn("lessons:", out)
        self.assertIn("malformed", out)

    def test_demo_text_int_is_a_malformed_error_line(self):
        entry = dict(VALID_LESSON, text=42)
        self.lessons_path.write_text(json.dumps(entry) + "\n",
                                     encoding="utf-8")
        self.log_path.write_text("", encoding="utf-8")
        rc, out = self._run(["demo", "check the server logs"])
        self.assertEqual(rc, 2, out)
        self.assertIn("demo:", out)
        self.assertIn("malformed", out)
        self.assertNotIn("unsupported operand", out)

    def test_council_show_adopted_string_is_an_error_line_only(self):
        self.lessons_path.write_text(json.dumps(VALID_LESSON) + "\n",
                                     encoding="utf-8")
        self.log_path.write_text(
            json.dumps({"proposer": "x", "adopted": "false"}) + "\n",
            encoding="utf-8")
        rc, out = self._run(["council"])
        self.assertEqual(rc, 2, out)
        self.assertIn("council:", out)
        self.assertIn("malformed", out)
        self.assertNotIn("BOARD", out)

    def test_council_show_valid_log_still_prints(self):
        self.lessons_path.write_text(json.dumps(VALID_LESSON) + "\n",
                                     encoding="utf-8")
        self.log_path.write_text(
            json.dumps({"proposer": "claude", "adopted": True}) + "\n",
            encoding="utf-8")
        rc, out = self._run(["council"])
        self.assertEqual(rc, 0, out)
        self.assertIn("claude: 1/1 adopted", out)


if __name__ == "__main__":
    unittest.main()
