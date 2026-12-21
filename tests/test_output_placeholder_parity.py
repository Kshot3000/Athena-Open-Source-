"""GROK-PLACEHOLDER-PARITY-1: one placeholder list for both output scans.

athena/security.py (_PLACEHOLDER_MARKERS, Agent.handle layer 4) and the
shipped app's native guard (PLACEHOLDERS in
apps/athena-aegis/src-tauri/src/native_aegis.rs) decide which
credential-assignment values are documentation examples. On main
dd45f2e the lists drifted: Rust exempted "replace", Python did not, so
the harness withheld "password = replace-me-before-deploy" while the app
let it through. These tests read the Rust array and fail on any drift.
"""
import re
import time
import unittest
from pathlib import Path

from athena import security

ROOT = Path(__file__).resolve().parents[1]
NATIVE = ROOT / "apps" / "athena-aegis" / "src-tauri" / "src" / "native_aegis.rs"


def rust_placeholders() -> tuple[str, ...]:
    source = NATIVE.read_text(encoding="utf-8")
    m = re.search(r"const PLACEHOLDERS: \[&str; (\d{1,3})\] = \[(.{0,2000}?)\];",
                  source, re.S)
    if not m:
        raise AssertionError("PLACEHOLDERS array not found in native_aegis.rs")
    items = tuple(re.findall(r'"([^"\\]{1,64})"', m.group(2)))
    if int(m.group(1)) != len(items):
        raise AssertionError(f"declared length {m.group(1)} != {len(items)} items")
    return items


def flagged_assignment(text: str) -> bool:
    return any(f.rule == "credential-assignment" for f in security.scan_output(text))


class PlaceholderParityTest(unittest.TestCase):
    def test_python_and_rust_lists_are_identical(self):
        self.assertEqual(rust_placeholders(), tuple(security._PLACEHOLDER_MARKERS))

    def test_markers_are_lowercase_and_unique(self):
        markers = security._PLACEHOLDER_MARKERS
        self.assertEqual(len(markers), len(set(markers)))
        for marker in markers:
            self.assertEqual(marker, marker.lower(), marker)

    def test_replace_me_values_are_documentation_examples(self):
        for text in ("password = replace-me-before-deploy",
                     "api_key: REPLACE-WITH-REAL-KEY-0001",
                     "secret_key = 'Replace.This.Value.Now'"):
            with self.subTest(text=text):
                self.assertFalse(flagged_assignment(text))

    def test_each_marker_exempts_a_long_value(self):
        # Every marker the value charset can carry must exempt a value
        # that would otherwise be flagged (a dead marker is drift too).
        charset = re.compile(r"[A-Za-z0-9._~+/=-]+")
        live = [m for m in security._PLACEHOLDER_MARKERS if charset.fullmatch(m)]
        self.assertGreaterEqual(len(live), 9)
        for marker in live:
            with self.subTest(marker=marker):
                self.assertTrue(flagged_assignment("password = Q7m2Xr9Lp4Vt8Kd3"))
                self.assertFalse(flagged_assignment(f"password = Q7m2Xr9L{marker}p4Vt8Kd3"))

    def test_real_values_stay_flagged(self):
        for text in ("password = Sup3rS3cretValue99",
                     "Still in the staging config, replace it soon: auth_token = 7Qm2Xr9Lp4Vt8Kd3Ws6N",
                     "api_key = 9f8e7d6c5b4a39281706f5e4"):
            with self.subTest(text=text):
                self.assertTrue(flagged_assignment(text))

    def test_long_input_stays_fast(self):
        text = "password = " + "replace" * 20000 + " " + "api_key=" * 20000
        start = time.process_time()
        security.scan_output(text)
        self.assertLess(time.process_time() - start, 2.0)


if __name__ == "__main__":
    unittest.main()
