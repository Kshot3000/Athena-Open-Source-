"""DOCTOR-TERMINAL-1: server-supplied /models ids are display-safe.

Demonstrated on main 69c064a with a mock listing: an ESC/OSC
hyperlink plus an injected newline survived raw into both doctor
details, and 501 ids made the mismatch detail 103,060 chars.
Matching must still use the exact served ids.
"""
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import doctor


def _checks(ids, model="want"):
    reg = {"version": 1, "default": "x", "models": [
        {"id": "x", "endpoint": "http://127.0.0.1:8080/v1",
         "model": model}]}
    with tempfile.TemporaryDirectory() as d:
        path = Path(d) / "models.json"
        path.write_text(json.dumps(reg))
        listing = {"data": [{"id": i} for i in ids]}
        provider = mock.Mock()
        provider.complete.return_value = "ready"
        with mock.patch.object(doctor, "_get_json", return_value=listing), \
                mock.patch.object(doctor, "build_provider",
                                  return_value=provider):
            return doctor.check_local_readiness(path)


class DoctorTerminal(unittest.TestCase):
    def test_control_and_format_characters_are_escaped(self):
        evil = "\x1b[2J\x1b]8;;https://example.invalid\x07FAKE\nPASS‮"
        for check in _checks([evil]):
            self.assertNotIn("\x1b", check["detail"])
            self.assertNotIn("\x07", check["detail"])
            self.assertNotIn("\n", check["detail"])
            self.assertNotIn("‮", check["detail"])
        details = " ".join(c["detail"] for c in _checks([evil]))
        self.assertIn("\\x1b", details)  # shown, not silently dropped

    def test_listing_display_is_bounded_and_counts_the_rest(self):
        ids = [f"m{i}" + "y" * 200 for i in range(501)]
        checks = _checks(ids)
        for check in checks:
            self.assertLess(len(check["detail"]), 600)
        joined = " ".join(c["detail"] for c in checks)
        self.assertIn("and 497 more", joined)
        self.assertIn("serves 501 model(s)", joined)

    def test_empty_listing_still_says_none(self):
        checks = _checks([])
        self.assertIn("offers none;", checks[-1]["detail"])
        self.assertFalse(checks[-1]["ok"])

    def test_normal_ids_unchanged_and_exact_match_still_works(self):
        self.assertEqual(doctor._display_ids(
            ["Qwen3.5-4B-Q4_K_M.gguf", "other"]),
            "Qwen3.5-4B-Q4_K_M.gguf, other")
        # A long exact id past the display cap still matches: the
        # chat round-trip is reached, proving matching used the exact id, not the truncated one.
        long_id = "m" * 200
        checks = _checks([long_id], model=long_id)
        served = [c for c in checks if c["name"] == "model served"]
        self.assertTrue(served and served[0]["ok"])


if __name__ == "__main__":
    unittest.main()
