"""DOCS-LINEUP-2B-1: the current-direction docs name the phone's real brain.

PHONE-2B-1 (PR #543, Kyle 2026-12-23) made Qwen3.5-2B the Android
standard. SITE-LINEUP-2B-1 (#582) fixed the website, but the
current-direction sections of docs/MODEL_POLICY.md and
docs/ATHENA_JARVIS_MODE.md still named the 4B as the Android
standard. These pins keep the corrected wording from drifting back.
Historical/dated sections (the Fold7 4B Hexagon evidence, the
PHONE-LINEUP-1 record) are history and stay untouched — only the
stale current-direction strings are banned.
"""

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class ModelLineupDocsTest(unittest.TestCase):
    def test_model_policy_current_direction_names_2b_standard(self):
        policy = (ROOT / "docs" / "MODEL_POLICY.md").read_text(encoding="utf-8")
        self.assertIn("Android standard = Qwen3.5-2B", policy)
        self.assertIn("Phone standard = Qwen3.5-2B Q4_K_M", policy)
        self.assertIn("Phone optional = Qwen3.5-4B Q4_K_M", policy)
        # The stale current-direction claims must not return.
        self.assertNotIn("Android = Qwen3.5-4B", policy)
        self.assertNotIn("Phone standard = Qwen3.5-4B", policy)
        # The 2B pin stated in the policy matches phone_variant.rs.
        self.assertIn(
            "aaf42c8b7c3cab2bf3d69c355048d4a0ee9973d48f16c731c0520ee914699223",
            policy,
        )
        self.assertIn("1,280,835,840 bytes", policy)

    def test_jarvis_mode_names_2b_phone(self):
        jarvis = (ROOT / "docs" / "ATHENA_JARVIS_MODE.md").read_text(
            encoding="utf-8"
        )
        self.assertIn("Android: Qwen3.5-2B", jarvis)
        self.assertNotIn("Android: Qwen3.5-4B", jarvis)
        self.assertNotIn("stays Qwen3.5-4B on Hexagon", jarvis)


if __name__ == "__main__":
    unittest.main()
