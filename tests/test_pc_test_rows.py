"""The PC test plan holds every row and every number once."""

import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("pc_test_rows", ROOT / "scripts" / "pc_test_rows.py")
rows = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rows)


class PcTestRows(unittest.TestCase):
    def test_the_plan_is_tidy(self):
        text = rows.PLAN.read_text(encoding="utf-8")
        self.assertTrue(rows.tidy(text) == text, "docs/PC_TEST.md has a row or a number twice after a merge. Run: python3 scripts/pc_test_rows.py")

    def test_a_double_goes_and_a_number_used_twice_gets_a_new_one(self):
        before = "head\n| 4.1 | Agent | a |\n| 4.2 | Agent | b |\n| 4.1 | Agent | a |\n| 4.2 | Agent | c |\n| 5.1 | Owner | a |\ntail"
        after = "head\n| 4.2 | Agent | b |\n| 4.1 | Agent | a |\n| 4.3 | Agent | c |\n| 5.1 | Owner | a |\ntail"
        self.assertEqual(rows.tidy(before), after)
        self.assertEqual(rows.tidy(after), after)


if __name__ == "__main__":
    unittest.main()
