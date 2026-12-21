"""SEC-6: the standalone Aegis demo must actually demonstrate.

The demo is the buyer-facing proof of the harness, so its four scenes
are pinned here: if a scene stops behaving (attack not blocked, clean
task flagged, dangerous draft passing, leaking draft returned), the
demo would be lying - these tests fail first.
"""
import contextlib
import importlib.util
import io
import sys
import unittest
from pathlib import Path

_DEMO_PATH = Path(__file__).resolve().parent.parent / "examples" / "aegis_demo.py"
_spec = importlib.util.spec_from_file_location("aegis_demo", _DEMO_PATH)
demo = importlib.util.module_from_spec(_spec)
sys.modules["aegis_demo"] = demo  # dataclasses resolve via sys.modules
_spec.loader.exec_module(demo)


class AegisDemoTests(unittest.TestCase):
    def test_attack_scene_blocks_at_the_door(self):
        scene = demo.scene_attack_blocked(offline=True)
        self.assertTrue(scene.ok, scene.lines)

    def test_clean_scene_passes_untouched(self):
        scene = demo.scene_clean_task(offline=True)
        self.assertTrue(scene.ok, scene.lines)

    def test_dangerous_draft_scene_is_gated(self):
        scene = demo.scene_dangerous_draft()
        self.assertTrue(scene.ok, scene.lines)

    def test_leaking_draft_scene_is_withheld(self):
        scene = demo.scene_leaking_draft()
        self.assertTrue(scene.ok, scene.lines)
        self.assertNotIn(demo.DEMO_FAKE_KEY, " ".join(scene.lines))

    def test_full_offline_demo_passes(self):
        scenes = demo.run_demo(offline=True)
        self.assertEqual(len(scenes), 4)
        self.assertTrue(all(s.ok for s in scenes),
                        [(s.title, s.lines) for s in scenes if not s.ok])
        self.assertEqual(demo.main(["--offline"]), 0)


class AegisDemoArgTests(unittest.TestCase):
    """CLI-DEMO-1: an unknown argument must not be silently ignored.

    Pre-fix, main() only checked ``"--offline" in argv``, so a typo'd
    ``--offlin`` ran the (non-offline) registry mode at exit 0 and any
    other stray argument was dropped - the demo ran a different mode
    than the user asked for.
    """

    def _run_with_stubbed_demo(self, argv):
        calls = []

        def fake_run_demo(offline=False):
            calls.append(offline)
            return [demo.Scene("stub", True, []) for _ in range(4)]

        original = demo.run_demo
        demo.run_demo = fake_run_demo
        try:
            rc = demo.main(argv)
        finally:
            demo.run_demo = original
        return rc, calls

    def test_unknown_flag_is_a_usage_error_and_demo_does_not_run(self):
        rc, calls = self._run_with_stubbed_demo(["--bogus"])
        self.assertEqual(rc, 2)
        self.assertEqual(calls, [])

    def test_typoed_offline_flag_is_a_usage_error(self):
        rc, calls = self._run_with_stubbed_demo(["--offlin"])
        self.assertEqual(rc, 2)
        self.assertEqual(calls, [])

    def test_extra_positional_arg_is_a_usage_error(self):
        rc, calls = self._run_with_stubbed_demo(["--offline", "extra"])
        self.assertEqual(rc, 2)
        self.assertEqual(calls, [])

    def test_valid_paths_still_run(self):
        rc, calls = self._run_with_stubbed_demo([])
        self.assertEqual(rc, 0)
        self.assertEqual(calls, [False])
        rc, calls = self._run_with_stubbed_demo(["--offline"])
        self.assertEqual(rc, 0)
        self.assertEqual(calls, [True])


class AegisDemoDataErrorTests(unittest.TestCase):
    """AEGIS-DEMO-DATA-1: a malformed lessons journal must not
    traceback the demo.

    Every scene goes through Agent.handle, which recalls lessons
    before work; CLI-MEMORY-1 normalised a malformed
    data/lessons.jsonl entry to ValueError in memory.py and defended
    the cli.py lessons/demo surfaces, but this demo - the
    buyer-facing surface - called handle with no catch, so a corrupt
    journal crashed it mid-demo with a traceback at rc 1 (observed in
    a scratch copy). main() now catches (ValueError, KeyError,
    TypeError) around run_demo - the CLI-OUTCOMES-1 belt-and-braces
    tuple - and answers with an error line + return 2, printing no
    partial scenes (run_demo builds the full list before main prints
    any of it).
    """

    def _run_with_raising_demo(self, exc):
        def fake_run_demo(offline=False):
            raise exc

        original = demo.run_demo
        demo.run_demo = fake_run_demo
        buf = io.StringIO()
        try:
            with contextlib.redirect_stdout(buf):
                rc = demo.main(["--offline"])
        finally:
            demo.run_demo = original
        return rc, buf.getvalue()

    def test_value_error_from_corrupt_journal_is_an_error_line(self):
        rc, out = self._run_with_raising_demo(
            ValueError("lessons file entry is malformed: not a lesson object"))
        self.assertEqual(rc, 2, out)
        self.assertIn("aegis_demo: error:", out)
        self.assertIn("malformed", out)
        self.assertNotIn("Traceback", out)
        self.assertNotIn("ATTACK BLOCKED", out)

    def test_key_and_type_errors_are_also_caught(self):
        for exc in (KeyError("routes"), TypeError("bad lesson field")):
            with self.subTest(exc=type(exc).__name__):
                rc, out = self._run_with_raising_demo(exc)
                self.assertEqual(rc, 2, out)
                self.assertIn("aegis_demo: error:", out)
                self.assertNotIn("Traceback", out)


if __name__ == "__main__":
    unittest.main()
