"""Dedupe-on-append for the lessons journal (GROK-LESSON-DEDUPE-1).

The lab re-logged one identical frontier-rule rejection every cycle
until data/lessons.jsonl held 47 copies of it (2 distinct evidence
strings). Memory.add now skips an event that is an exact replay of the
latest event for that lesson text, and nothing else: history stays
append-only, refute / re-verify / new evidence still append, and a
corrupt journal still takes the append exactly as before.
"""
import concurrent.futures
import json
import tempfile
import unittest
from pathlib import Path

from athena.memory import Lesson, Memory


class LessonDedupeTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / "lessons.jsonl"
        self.mem = Memory(self.path)

    def lines(self):
        return [json.loads(l) for l in self.path.read_text(encoding="utf-8").splitlines()
                if l.strip()]

    def frontier(self, evidence="before=a after=b"):
        return self.mem.learn(
            "Lab candidate rejected by frontier rule: memorised", evidence,
            source="lab", tags=["selfmod", "frontier", "rejection"])

    def test_identical_repeat_is_not_appended(self):
        for _ in range(46):
            self.frontier()
        self.assertEqual(len(self.lines()), 1)
        self.assertEqual(len(self.mem.active()), 1)

    def test_new_evidence_still_appends(self):
        self.frontier("run 1")
        self.frontier("run 2")
        self.frontier("run 2")
        self.assertEqual([e["evidence"] for e in self.lines()], ["run 1", "run 2"])

    def test_tag_source_or_status_change_appends(self):
        self.mem.learn("x", "e", tags=["a"])
        self.mem.learn("x", "e", tags=["a", "b"])
        self.mem.learn("x", "e", tags=["a", "b"], source="test")
        self.mem.learn("x", "e", tags=["a", "b"], source="test", status="hypothesis")
        self.assertEqual(len(self.lines()), 4)

    def test_interleaved_other_lessons_do_not_defeat_dedupe(self):
        self.frontier()
        self.mem.learn("unrelated", "proof")
        self.frontier()
        self.assertEqual(len(self.lines()), 2)

    def test_refute_then_reverify_appends_and_restores(self):
        self.mem.learn("route A works", "eval 1")
        self.mem.refute("route A works", "eval 2 failed")
        self.assertEqual(self.mem.active(), [])
        # Same text+evidence as the first event, but a refutation sits
        # between them: the repeat changes replay state and must append.
        self.mem.learn("route A works", "eval 1")
        self.assertEqual(len(self.lines()), 3)
        self.assertEqual([l.text for l in self.mem.active()], ["route A works"])
        # A second identical refutation after the re-verify also appends.
        self.mem.refute("route A works", "eval 2 failed")
        self.assertEqual(len(self.lines()), 4)
        self.assertEqual(self.mem.active(), [])

    def test_later_supersede_forces_append(self):
        self.mem.learn("old rule", "proof")
        self.mem.learn("new rule", "better proof", supersedes="old rule")
        self.mem.learn("old rule", "proof")
        self.assertEqual(len(self.lines()), 3)
        self.assertEqual({l.text for l in self.mem.active()}, {"old rule", "new rule"})

    def test_corrupt_journal_fails_open_to_append(self):
        self.frontier()
        with self.path.open("a", encoding="utf-8") as f:
            f.write("{not json\n")
        self.frontier()
        raw = self.path.read_text(encoding="utf-8").splitlines()
        self.assertEqual(len(raw), 3)
        with self.assertRaises(ValueError):
            self.mem.active()

    def test_legacy_line_missing_default_fields_still_matches(self):
        self.path.write_text(json.dumps({"text": "t", "evidence": "e", "ts": 1.0}) + "\n",
                             encoding="utf-8")
        self.mem.learn("t", "e")
        self.assertEqual(len(self.lines()), 1)

    def test_skipped_repeat_returns_lesson_and_keeps_existing_line_untouched(self):
        first = self.frontier()
        before = self.path.read_bytes()
        again = self.frontier()
        self.assertEqual(again.text, first.text)
        self.assertEqual(self.path.read_bytes(), before)

    def test_concurrent_identical_writers_record_once(self):
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            list(pool.map(lambda _: Memory(self.path).learn(
                "same", "same evidence", tags=["t"]), range(32)))
        self.assertEqual(len(self.lines()), 1)

    def test_invalid_lesson_still_writes_nothing(self):
        self.mem.learn("baseline", "proof")
        with self.assertRaises(TypeError):
            self.mem.add(Lesson(text="bad", evidence="e", tags=[object()]))
        self.assertEqual(len(self.lines()), 1)


if __name__ == "__main__":
    unittest.main()
