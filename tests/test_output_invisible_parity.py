"""OUTPUT-SCREEN-INVISIBLE-1: one invisible-character list for both
output scans, and neither scan may be bypassed by spelling a secret
with invisible characters inside the shape.

athena/security.py (scan_output, Agent.handle layer 4) and the shipped
app's native guard (contains_secret_shape in
apps/athena-aegis/src-tauri/src/native_aegis.rs) match credential
shapes on contiguous text. Before this task, a zero-width space inside
"sk-proj-...", a token run, or a credential assignment broke every
pattern and the secret left in the draft. Both screens now also judge
a de-invisibled copy. These tests pin the behaviour on the Python side
and fail on any drift between the two range lists (the Rust unit tests
in native_aegis.rs pin the same behaviour natively).
"""
import re
import unittest
from pathlib import Path

from athena import security

ROOT = Path(__file__).resolve().parents[1]
NATIVE = ROOT / "apps" / "athena-aegis" / "src-tauri" / "src" / "native_aegis.rs"

ZWSP = "\u200b"


def rust_invisible_ranges() -> tuple[tuple[int, int], ...]:
    source = NATIVE.read_text(encoding="utf-8")
    m = re.search(r"const INVISIBLE_RANGES: \[\(char, char\); (\d+)\] = "
                  r"\[(.{0,600}?)\];", source, re.S)
    if not m:
        raise AssertionError("INVISIBLE_RANGES not found in native_aegis.rs")
    pairs = re.findall(r"'\\u\{([0-9a-fA-F]+)\}', '\\u\{([0-9a-fA-F]+)\}'",
                       m.group(2))
    if int(m.group(1)) != len(pairs):
        raise AssertionError(
            f"declared length {m.group(1)} != {len(pairs)} ranges")
    return tuple((int(lo, 16), int(hi, 16)) for lo, hi in pairs)


class InvisibleRangeParityTest(unittest.TestCase):
    def test_python_and_rust_ranges_are_identical(self):
        self.assertEqual(rust_invisible_ranges(),
                         tuple(security._INVISIBLE_RANGES))


class InvisibleSpelledOutputTest(unittest.TestCase):
    def test_invisible_spelled_credentials_are_flagged(self):
        leaks = [
            f"key: sk-proj-9f8e{ZWSP}7d6c5b4a39281706f5e4d3c2b1",
            f"token: ghp_1a2b3c4d{ZWSP}5e6f7a8b9c0d1e2f3a4b5c6d7e8f",
            f"aws key: AKIA5X7K{ZWSP}2P9QW4E8R1T6",
            f"Authorization: Bearer 9f8e7d6c{ZWSP}5b4a39281706f5e4d3c2b1",
            f"password = Sup3r{ZWSP}S3cretValue99",
            f"pass{ZWSP}word = Sup3rS3cretValue99",
        ]
        for leak in leaks:
            self.assertTrue(security.scan_output(leak),
                            f"missed leak {leak!r}")

    def test_invisible_characters_in_prose_stay_clean(self):
        for safe in [
            f"A simple project plan{ZWSP} with a zero-width space.",
            f"password = replace{ZWSP}-me-before-deploy",
            "No secrets here;\ufeff just a stray BOM.",
        ]:
            self.assertEqual(security.scan_output(safe), [],
                             f"false positive on {safe!r}")

    def test_plain_spellings_unchanged(self):
        self.assertTrue(security.scan_output(
            "password = Sup3rS3cretValue99"))
        self.assertEqual(security.scan_output(
            "No secrets here; a simple project plan."), [])


if __name__ == "__main__":
    unittest.main()
