"""LAUNCH-PREFLIGHT-TERMINAL-1 (#312): preflight BLOCKED lines are
display-safe.

Demonstrated on main 38d83667: a hand-edited model id, manifest
platform key, or registry score key carrying ESC, a newline, or
U+2028/U+2029 reached the printed failure lines raw - 4 raw-control
lines from one crafted tree - so a data file could inject terminal
controls or forge a standalone BLOCKED line in output that gets
pasted into release evidence. The fix escapes Cc/Cf/Cs/Zl/Zp in
place at those slots; clean values stay byte-identical.
"""
import base64
import json
import tempfile
import unittest
from pathlib import Path

from scripts.launch_preflight import APP, _shown, inspect

BATTERY = ("main", "semantic", "adversarial", "triage", "codefix")
FULL_SCORES = {f"{suite}/{split}": 0.9 for suite in BATTERY
               for split in ("train", "holdout")}

EVIL_ID = "dup\x1b[31m\nFORGED\u2028LINE"
EVIL_PLATFORM = "plat\x1b]8;;https://example.invalid\x07\nFORGED"
EVIL_SCORE = "evil\x1b[2J\nFORGED\u2029"


def _tree(root: Path, registry, manifest):
    (root / APP / "ui").mkdir(parents=True)
    (root / APP / "release").mkdir(parents=True)
    (root / "athena").mkdir()
    key = base64.b64encode(bytes(range(32))).decode()
    (root / "athena" / "models.json").write_text(json.dumps(registry))
    (root / APP / "release" / "model-manifest.json").write_text(
        json.dumps(manifest))
    (root / "athena" / "license.py").write_text(
        f'PRODUCTION_PUBLIC_KEY_B64 = "{key}"\n')
    (root / APP / "ui" / "license.mjs").write_text(
        f'export const PRODUCTION_PUBLIC_KEY_B64 = "{key}";\n')


def _manifest(platforms_extra=None):
    platforms = {
        p: {"model_id": m, "model_sha256": "0123456789abcdef" * 4,
            "runtime_sha256": "0123456789abcdef" * 4,
            "required": True, "bundled_model_required": True,
            "license_review": "approved by release operator",
            "developer_verification": "verified",
            "source_revision": "abc@" + "a" * 40,
            "signing_status": "signed", "release_filename": fn}
        for p, m, fn in (("windows", "qwen3.5-4b", "w.msix"),
                         ("android", "qwen3.5-4b", "a.apk"),
                         ("android_lite", "qwen3.5-0.8b", "l.apk"))}
    if platforms_extra:
        platforms.update(platforms_extra)
    return {"schema": 1, "release_channel": "website-direct",
            "release_ready": True, "platforms": platforms}


class LaunchPreflightTerminal(unittest.TestCase):
    def _failures(self, registry, manifest):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            _tree(root, registry, manifest)
            return inspect(root)

    def test_shown_escapes_controls_and_keeps_clean_values(self):
        self.assertEqual(_shown("qwen3.5-4b"), "qwen3.5-4b")
        shown = _shown(EVIL_ID)
        self.assertNotIn("\x1b", shown)
        self.assertNotIn("\n", shown)
        self.assertNotIn("\u2028", shown)
        self.assertIn("\\x1b", shown)  # shown, not silently dropped

    def test_duplicate_model_id_is_escaped(self):
        registry = {"default": "qwen3.5-4b", "models": [
            {"id": "qwen3.5-4b", "scores": dict(FULL_SCORES)},
            {"id": "qwen3.5-0.8b", "scores": dict(FULL_SCORES)},
            {"id": EVIL_ID, "scores": dict(FULL_SCORES)},
            {"id": EVIL_ID, "scores": dict(FULL_SCORES)}]}
        failures = self._failures(registry, _manifest())
        dup = [f for f in failures if "duplicate model id" in f]
        self.assertEqual(len(dup), 1)
        self.assertNotIn("\x1b", dup[0])
        self.assertNotIn("\n", dup[0])
        self.assertNotIn("\u2028", dup[0])
        self.assertIn("\\x1b", dup[0])

    def test_clean_duplicate_model_id_is_byte_identical(self):
        registry = {"default": "qwen3.5-4b", "models": [
            {"id": "qwen3.5-4b", "scores": dict(FULL_SCORES)},
            {"id": "qwen3.5-0.8b", "scores": dict(FULL_SCORES)},
            {"id": "qwen3.5-4b", "scores": dict(FULL_SCORES)}]}
        failures = self._failures(registry, _manifest())
        self.assertIn("registry: duplicate model id qwen3.5-4b", failures)

    def test_unknown_platform_key_is_escaped(self):
        failures = self._failures(
            {"default": "qwen3.5-4b", "models": [
                {"id": "qwen3.5-4b", "scores": dict(FULL_SCORES)},
                {"id": "qwen3.5-0.8b", "scores": dict(FULL_SCORES)}]},
            _manifest({EVIL_PLATFORM: {}}))
        unk = [f for f in failures if "unknown release entry" in f]
        self.assertEqual(len(unk), 1)
        self.assertNotIn("\x1b", unk[0])
        self.assertNotIn("\x07", unk[0])
        self.assertNotIn("\n", unk[0])
        self.assertTrue(unk[0].endswith(": unknown release entry"))

    def test_extra_score_key_is_escaped(self):
        scores = dict(FULL_SCORES)
        scores[EVIL_SCORE] = 0.5
        registry = {"default": "qwen3.5-4b", "models": [
            {"id": "qwen3.5-4b", "scores": scores},
            {"id": "qwen3.5-0.8b", "scores": dict(FULL_SCORES)}]}
        failures = self._failures(registry, _manifest())
        extra = [f for f in failures if "extra:" in f]
        self.assertTrue(extra)
        for f in extra:
            self.assertNotIn("\x1b", f)
            self.assertNotIn("\n", f)
            self.assertNotIn("\u2029", f)
            self.assertIn("\\x1b", f)


if __name__ == "__main__":
    unittest.main()
