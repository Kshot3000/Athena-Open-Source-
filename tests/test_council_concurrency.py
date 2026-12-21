"""Concurrency regression tests for local multi-agent Council board operations.

Threaded workers use independent Board objects, each with a separate file
descriptor. The production file lock is also an OS-level interprocess lock.
"""
from __future__ import annotations

import concurrent.futures
import json
import subprocess
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from unittest import mock

from athena.council import Board, leaderboard, log_submission


class ConcurrentCouncilTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.path = self.root / "board.json"
        self.board = Board(self.path)

    def test_concurrent_agents_add_distinct_tasks_without_lost_updates(self):
        def add(i):
            return Board(self.path).add_task(f"WORK-{i:02d}", f"Task {i}", "builder")

        with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
            results = list(pool.map(add, range(48)))
        self.assertEqual(len(results), 48)
        self.assertEqual(
            {t["id"] for t in self.board.tasks()},
            {f"WORK-{i:02d}" for i in range(48)},
        )

    def test_separate_processes_do_not_lose_additions(self):
        # Distinct interpreters exercise the OS file lock, not just threads.
        source = (
            "import sys\n"
            "from athena.council import Board\n"
            "path, prefix = sys.argv[1:]\n"
            "board = Board(path)\n"
            "for i in range(6):\n"
            "    board.add_task(f'{prefix}-{i}', 'process addition', 'builder')\n"
        )
        root = Path(__file__).resolve().parents[1]
        procs = [
            subprocess.Popen(
                [sys.executable, "-c", source, str(self.path), f"p{idx}"],
                cwd=root, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                text=True,
            ) for idx in range(4)
        ]
        for p in procs:
            try:
                stdout, stderr = p.communicate(timeout=20)
            except subprocess.TimeoutExpired:
                p.kill()
                p.communicate()
                self.fail("concurrent council process did not finish in time")
            self.assertEqual(p.returncode, 0, f"{stdout}\n{stderr}")
        self.assertEqual(len(self.board.tasks()), 24)

    def test_competing_claims_have_exactly_one_winner(self):
        self.board.add_task("SHARED", "One builder at a time", "builder")
        barrier = threading.Barrier(12)

        def claim(i):
            barrier.wait(timeout=10)
            try:
                Board(self.path).claim("SHARED", f"agent-{i}")
                return True
            except ValueError:
                return False

        with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
            outcomes = list(pool.map(claim, range(12)))
        self.assertEqual(sum(outcomes), 1)
        claimed = next(t for t in self.board.tasks() if t["id"] == "SHARED")
        self.assertEqual(claimed["status"], "claimed")
        self.assertIn(claimed["claimed_by"], {f"agent-{i}" for i in range(12)})

    def test_failed_replace_preserves_previous_board(self):
        self.board.add_task("KEEP", "Existing task", "builder")
        before = self.path.read_bytes()
        with mock.patch("athena.council.os.replace", side_effect=OSError("disk unavailable")):
            with self.assertRaises(OSError):
                self.board.add_task("NOT-SAVED", "Should not appear", "builder")
        self.assertEqual(self.path.read_bytes(), before)
        self.assertFalse(list(self.root.glob(".athena-*.tmp")))
        self.assertEqual(len(self.board.tasks()), 1)
        # The lock must have been released even on failure.
        self.board.add_task("NEXT", "Recovered writer", "builder")
        self.assertEqual(len(self.board.tasks()), 2)

    def test_in_progress_status_preserves_current_owner(self):
        self.board.add_task("IN-PROGRESS", "Owned task", "builder")
        self.board.claim("IN-PROGRESS", "Muse")
        obj = json.loads(self.path.read_text(encoding="utf-8"))
        obj["tasks"][0]["status"] = "in_progress"
        self.path.write_text(json.dumps(obj), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "claimed by Muse"):
            Board(self.path).claim("IN-PROGRESS", "another-agent")
        self.assertEqual(Board(self.path).claim("IN-PROGRESS", "Muse")["claimed_by"], "Muse")

    def test_concurrent_submission_log_has_complete_records(self):
        log_path = self.root / "submissions.jsonl"

        def write(i):
            log_submission(log_path, f"proposals/sol_case_{i}.py",
                           adopted=(i % 2 == 0),
                           before={"trial": i}, after={"trial": i + 1})

        with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
            list(pool.map(write, range(36)))
        lines = log_path.read_text(encoding="utf-8").splitlines()
        self.assertEqual(len(lines), 36)
        entries = [json.loads(line) for line in lines]
        self.assertEqual({x["before"]["trial"] for x in entries}, set(range(36)))
        self.assertEqual(leaderboard(log_path)["sol"], {
            "submitted": 36, "adopted": 18, "rate": 0.5,
        })


if __name__ == "__main__":
    unittest.main()
