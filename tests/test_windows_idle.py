"""Regression tests for the scheduled self-improvement idle guard."""
import contextlib
import importlib.util
import io
from pathlib import Path
import unittest
from unittest.mock import patch

SCRIPT = Path(__file__).resolve().parents[1] / "scripts/check_windows_idle.py"
SPEC = importlib.util.spec_from_file_location("check_windows_idle", SCRIPT)
idle = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(idle)


class WindowsIdleTests(unittest.TestCase):
    def test_requires_the_full_ten_minutes(self):
        for duration, expected in ((0, 1), (599_999, 1), (600_000, 0), (900_000, 0)):
            with self.subTest(duration=duration):
                with patch.object(idle, "session_idle_milliseconds", return_value=duration):
                    self.assertEqual(idle.main(), expected)

    def test_tick_wrap_does_not_look_like_recent_input(self):
        self.assertEqual(idle.idle_milliseconds(idle.TICK_PERIOD + 12, idle.TICK_PERIOD - 10), 22)
        self.assertEqual(idle.idle_milliseconds(2 * idle.TICK_PERIOD + 17, 12), 5)

    def test_future_sample_cannot_start_a_cycle(self):
        with self.assertRaises(ValueError):
            idle.idle_milliseconds(100, 101)

    def test_unavailable_check_requires_the_scheduler_to_stand_down(self):
        with (patch.object(idle, "session_idle_milliseconds", side_effect=OSError("unavailable")),
              contextlib.redirect_stderr(io.StringIO())):
            self.assertEqual(idle.main(), 2)

    def test_rejects_non_windows(self):
        with patch.object(idle.sys, "platform", "linux"):
            with self.assertRaises(OSError):
                idle.session_idle_milliseconds()
