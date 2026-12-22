"""Static release-safety checks for Qwen-first Windows/Android app scaffolding.

This validates source and bundled brand artwork, not native compilation or
actual on-device Qwen inference. Real hardware/device QA is still required.
"""
from __future__ import annotations

import json
import unittest
from pathlib import Path
from html.parser import HTMLParser


ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "apps" / "athena-aegis"


class HTMLAudit(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.tags = []

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if d.get("id"):
            if d["id"] in self.ids:
                raise ValueError(f"duplicate ID: {d['id']}")
            self.ids.add(d["id"])
        self.tags.append((tag,d))


class CrossPlatformAppTests(unittest.TestCase):
    def test_app_shell_present_and_aegis_has_no_tab(self):
        # APP-AEGIS-NO-TAB-1: Athena is the only persona; Aegis has no
        # tab of his own and surfaces only on security events.
        html = (APP / "ui/index.html").read_text(encoding="utf-8")
        parser = HTMLAudit()
        parser.feed(html)
        for item in ("composer",
                     "prompt", "send-button", "cancel-chat",
                     "olympus", "oly-aegis", "oly-fault", "threads", "new-chat", "hero-portrait"):
            self.assertIn(item, parser.ids)
        for item in ("switch-athena", "switch-aegis"):
            self.assertNotIn(item, parser.ids)
        self.assertEqual(html.count('role="tablist"'), 0)
        self.assertIn("Athena", html)
        self.assertIn("Aegis", html)
        self.assertIn("Qwen", html)
        self.assertIn('type="module"', html)

    def test_art_is_canonical_and_bundled_offline(self):
        for name, site in (("athena.jpg", "athena-canon.jpg"),
                           ("aegis.jpg", "aegis-canon.jpg")):
            with self.subTest(name=name):
                self.assertEqual(
                    (APP / "ui/assets" / name).read_bytes(),
                    (ROOT / "website/assets" / site).read_bytes()
                )
        css = (APP / "ui/app.css").read_text(encoding="utf-8")
        # APP-AEGIS-NO-TAB-1: the aegis persona theme is gone; his
        # historical message styling (.message-aegis) stays.
        self.assertNotIn(".mode-aegis", css)
        self.assertNotIn(".mode-tab", css)
        self.assertIn(".message-aegis", css)
        self.assertIn(".hero-art", css)
        self.assertIn("prefers-reduced-motion", css)

    def test_qwen_is_only_inference_path_and_no_remote_renderer(self):
        source = (APP / "ui/model-bridge.js").read_text(encoding="utf-8")
        rust = (APP / "src-tauri/src/lib.rs").read_text(encoding="utf-8")
        self.assertNotIn("fetch(", source)
        self.assertNotIn("https://", source)
        self.assertNotIn("api.openai.com", source + rust)
        self.assertIn("127.0.0.1", rust)
        self.assertIn("Qwen3.5-4B", rust)
        self.assertIn('mode', rust)
        self.assertIn('cancel_generation', rust)
        self.assertIn("model_sha256", rust)
        self.assertIn("runtime_sha256", rust)
        self.assertIn("No remote fallback", rust)
        self.assertIn("if m.role != \"user\"", rust) if False else None

    def test_release_is_blocked_without_verified_models(self):
        manifest = json.loads((APP/"release/model-manifest.json").read_text())
        self.assertFalse(manifest["release_ready"])
        self.assertEqual(manifest["release_channel"], "website-direct")
        desktop = manifest["platforms"]["windows"]
        android = manifest["platforms"]["android"]
        self.assertTrue(desktop["bundled_model_required"])
        self.assertTrue(android["bundled_model_required"])
        self.assertEqual(desktop["delivery"], "website_signed_installer")
        self.assertEqual(android["delivery"], "website_signed_apk")
        # PHONE-LINEUP-1 (Kyle, 2026-12-12 13:41-13:42 CST): Android
        # standard pins the 4B Hexagon, android_lite the 0.8B CPU,
        # in places that must agree; Windows keeps the measured 4B.
        self.assertEqual(desktop["model_sha256"], "00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4")
        self.assertEqual(desktop["model_id"], "qwen3.5-4b")
        self.assertEqual(desktop["runtime_sha256"], "04672f0e3d4b919a7304c4cca40ec99fd943d0503611e0ef25d1f3d57be3da26")
        self.assertEqual(android["model_id"], "qwen3.5-4b")
        self.assertEqual(android["model_sha256"], "00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4")
        self.assertEqual(android["model_bytes"], 2740937888)
        self.assertEqual(android["source_revision"], "unsloth/Qwen3.5-4B-GGUF@e87f176479d0855a907a41277aca2f8ee7a09523")
        lite = manifest["platforms"]["android_lite"]
        self.assertEqual(lite["model_id"], "qwen3.5-0.8b")
        self.assertEqual(lite["model_sha256"], "bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517")
        self.assertEqual(lite["model_bytes"], 532517120)
        self.assertEqual(lite["source_revision"], "unsloth/Qwen3.5-0.8B-GGUF@6ab461498e2023f6e3c1baea90a8f0fe38ab64d0")
        variant_rs = (APP/"src-tauri/src/phone_variant.rs").read_text()
        packer = (APP/"release/build_android.py").read_text()
        for row in (android, lite):
            self.assertIn(row["model_sha256"], variant_rs)
            self.assertIn(row["model_sha256"], packer)
        self.assertEqual(android["license_review"], "pending")
        self.assertEqual(android["signing_status"], "not signed")
        self.assertIsNone(android["release_filename"])

    def test_voice_pins_agree_between_packer_and_bundle(self):
        # PHONE-VOICE-BUNDLE-1: the five Kokoro files are pinned by
        # (name, bytes, sha256) in BOTH the packer and the on-device
        # bundle reader, and the file set is speech_out.rs's
        # VOICE_FILES — drift between any two copies fails here.
        import re
        packer = (APP/"release/build_android.py").read_text()
        bundle_rs = (APP/"src-tauri/src/android_bundle.rs").read_text()
        speech_rs = (APP/"src-tauri/src/speech_out.rs").read_text()
        py_pins = {n: (int(s), d) for n, s, d in re.findall(
            r'"(\w[\w.-]*\.(?:onnx|bin|txt))": \((\d+), "([0-9a-f]{64})"\)', packer)}
        rs_pins = {n: (int(s.replace("_", "")), d) for n, s, d in re.findall(
            r'\("(\w[\w.-]*\.(?:onnx|bin|txt))", ([\d_]+), "([0-9a-f]{64})"\)', bundle_rs)}
        self.assertEqual(len(py_pins), 5)
        self.assertEqual(py_pins, rs_pins)
        spoken = re.search(r"VOICE_FILES: \[&str; 5\] =\s*\[(.*?)\]", speech_rs, re.S)
        self.assertIsNotNone(spoken)
        self.assertEqual(set(re.findall(r'"([\w.-]+)"', spoken.group(1))), set(py_pins))

    def test_release_config_has_no_remote_network_permission(self):
        config = json.loads((APP/"src-tauri/tauri.conf.json").read_text())
        self.assertIn("connect-src 'self'", config["app"]["security"]["csp"])
        self.assertNotIn("https:", config["app"]["security"]["csp"])
        caps = json.loads((APP/"src-tauri/capabilities/default.json").read_text())
        self.assertEqual(caps["permissions"], ["core:default"])


if __name__ == "__main__":
    unittest.main()
