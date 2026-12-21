import tempfile
import unittest
from pathlib import Path

from athena.council import Board, leaderboard, log_submission, proposer_name_from_filename


class BoardTests(unittest.TestCase):
    def setUp(self):
        self.board = Board(Path(tempfile.mkdtemp()) / "board.json")
        self.board.add_task("T-1", "Do a thing", "proposer")

    def test_claim_and_complete(self):
        self.board.claim("T-1", "grokbots")
        task = self.board.complete("T-1", "grokbots", "done it")
        self.assertEqual(task["status"], "done")

    def test_double_claim_by_another_ai_fails(self):
        self.board.claim("T-1", "Muse")
        with self.assertRaises(ValueError):
            self.board.claim("T-1", "sol")

    def test_other_ai_cannot_complete_your_task(self):
        self.board.claim("T-1", "local")
        with self.assertRaises(ValueError):
            self.board.complete("T-1", "Muse", "hijacked")


class LeaderboardTests(unittest.TestCase):
    def test_stats_and_name_parsing(self):
        log = Path(tempfile.mkdtemp()) / "submissions.jsonl"
        log_submission(log, "proposals/claude_a.py", True, {}, {})
        log_submission(log, "proposals/claude_b.py", False, {}, {})
        log_submission(log, "proposals/grokbots_a.py", True, {}, {})
        stats = leaderboard(log)
        self.assertEqual(stats["claude"], {"submitted": 2, "adopted": 1, "rate": 0.5})
        self.assertEqual(stats["grokbots"]["rate"], 1.0)
        self.assertEqual(proposer_name_from_filename("proposals/sol_x.py"), "sol")


if __name__ == "__main__":
    unittest.main()
