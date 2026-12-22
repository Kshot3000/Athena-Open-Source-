"""INSTALL-1: the small one-click installer's build script and key handling."""
import base64
import hashlib
import importlib.util
import json
import os
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest import mock

APP = Path(__file__).resolve().parents[1] / "apps/athena-aegis"
sys.path.insert(0, str(APP / "release"))


def load(name):
    spec = importlib.util.spec_from_file_location(name + "_under_test", APP / "release" / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def b64(text):
    return base64.b64encode(text.encode()).decode()


PLAIN_KEY = "untrusted comment: minisign public key: TEST\n" + base64.b64encode(b"Ed" + b"k" * 40).decode() + "\n"


def signature(version="1.2.3"):
    return (f"untrusted comment: signature from tauri secret key\n{'A' * 100}\n"
            f"trusted comment: timestamp:1\tfile:a.exe\tversion:{version}\n{'B' * 88}\n")


class Keys(unittest.TestCase):
    def setUp(self):
        self.keys = load("update_keys")

    def test_the_line_tauri_writes_is_kept_as_it_is(self):
        self.assertEqual(self.keys.public_key(b64(PLAIN_KEY) + "\n"), b64(PLAIN_KEY))
        self.assertEqual(self.keys.public_key(PLAIN_KEY), b64(PLAIN_KEY))
        self.assertEqual(self.keys.signature(b64(signature()), "1.2.3"), b64(signature()))

    def test_anything_else_is_refused(self):
        for text in ("", "not a key", b64("hello"), PLAIN_KEY.replace("public", "secret"), signature()):
            with self.assertRaises(ValueError):
                self.keys.public_key(text)
        with self.assertRaisesRegex(ValueError, "bind the exact"):
            self.keys.signature(b64(signature("1.2.2")), "1.2.3")
        with self.assertRaises(ValueError):
            self.keys.signature("", "1.2.3")


class Builder(unittest.TestCase):
    def setUp(self):
        self.easy = load("build_easy_installer")

    def test_every_engine_file_is_pinned(self):
        files = [f for s in self.easy.sources() for f in s["files"]]
        names = [f["name"] for f in files]
        self.assertEqual(len(names), len(set(names)))
        for needed in ("llama-server.exe", "ggml-vulkan.dll", "ggml-cpu-x64.dll", "msvcp140.dll", "vcruntime140.dll"):
            self.assertIn(needed, names)
        for f in files:
            self.assertRegex(f["sha256"], r"^[0-9a-f]{64}$")
            self.assertNotRegex(f["name"], r"[/\\]|\.\.")
        for s in self.easy.sources():
            self.assertTrue(s["url"].startswith("https://"))

    def rig(self, folder, body=b"engine"):
        cache = Path(folder) / "cache"
        cache.mkdir()
        with zipfile.ZipFile(cache / "a.zip", "w") as z:
            z.writestr("in/llama-server.exe", body)
            z.writestr("in/llama-cli.exe", b"not wanted")
        return cache, [{"url": "https://example.com/a.zip", "sha256": self.easy.digest(cache / "a.zip"), "prefix": "in/",
                        "files": [{"name": "llama-server.exe", "bytes": 6, "sha256": hashlib.sha256(b"engine").hexdigest()}]}]

    def test_only_pinned_files_are_staged(self):
        with tempfile.TemporaryDirectory() as tmp:
            cache, sources = self.rig(tmp)
            with mock.patch.object(self.easy, "sources", return_value=sources):
                self.assertEqual(self.easy.stage_engine(Path(tmp) / "stage", cache), ["llama-server.exe"])
            self.assertEqual([p.name for p in (Path(tmp) / "stage/runtime").iterdir()], ["llama-server.exe"])

    def test_a_changed_archive_or_file_stops_the_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            cache, sources = self.rig(tmp, b"tamper")
            with mock.patch.object(self.easy, "sources", return_value=sources):
                with self.assertRaisesRegex(ValueError, "does not match its pin"):
                    self.easy.stage_engine(Path(tmp) / "stage", cache)
                sources[0]["sha256"] = "0" * 64
                with self.assertRaisesRegex(ValueError, "not the pinned archive"):
                    self.easy.stage_engine(Path(tmp) / "stage", cache)

    def test_configuration_needs_no_administrator_and_updates_only_with_a_key(self):
        plain = self.easy.configuration(["llama-server.exe"], ["LICENSE"], None)
        self.assertEqual(plain["bundle"]["windows"]["nsis"]["installMode"], "currentUser")
        self.assertFalse(plain["bundle"]["createUpdaterArtifacts"])
        self.assertNotIn("plugins", plain)
        self.assertEqual(plain["bundle"]["resources"]["resources/runtime/llama-server.exe"], "runtime/llama-server.exe")
        self.assertNotIn(".gguf", json.dumps(plain))
        updater = self.easy.configuration([], [], b64(PLAIN_KEY))["plugins"]["updater"]
        self.assertTrue(updater["requireSignedVersion"])
        self.assertEqual(updater["pubkey"], b64(PLAIN_KEY))
        self.assertEqual(updater["endpoints"], ["https://github.com/Kshot3000/Athena-Open-Source-/releases/latest/download/latest.json"])
        self.assertEqual(self.easy.features(None), "neural-voice")
        self.assertEqual(self.easy.features("k"), "neural-voice,signed-updates")

    def test_a_key_without_its_private_half_is_refused_before_building(self):
        with mock.patch.dict(os.environ, clear=True), self.assertRaisesRegex(ValueError, "TAURI_SIGNING_PRIVATE_KEY"):
            self.easy.build("x86_64-pc-windows-msvc", b64(PLAIN_KEY))

    def test_a_silent_athena_is_never_built_for_people(self):
        with self.assertRaises(SystemExit) as stop, mock.patch("sys.stderr"):
            self.easy.main(["--without-voice-engine"])
        self.assertEqual(stop.exception.code, 2)


if __name__ == "__main__":
    unittest.main()
