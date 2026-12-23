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

    def test_the_owner_can_sign_afterwards(self):
        later = self.easy.configuration([], [], b64(PLAIN_KEY), sign_now=False)
        self.assertFalse(later["bundle"]["createUpdaterArtifacts"])
        self.assertEqual(later["plugins"]["updater"]["pubkey"], b64(PLAIN_KEY))
        with self.assertRaises(SystemExit), mock.patch("sys.stderr"):
            self.easy.main(["--sign-later"])

    def test_the_builders_user_name_stays_at_home(self):
        flags = self.easy.rust_flags({"RUSTFLAGS": "-C debuginfo=0"}).split("\x1f")
        self.assertEqual(flags[:2], ["-C", "debuginfo=0"])
        self.assertEqual(flags[-1], f"--remap-path-prefix={self.easy.REPO}=athena")
        self.assertEqual(self.easy.rust_flags({"CARGO_ENCODED_RUSTFLAGS": "a b\x1fc"}).split("\x1f")[:2], ["a b", "c"])
        with tempfile.TemporaryDirectory() as tmp:
            program = Path(tmp) / "a.exe"
            with mock.patch.object(self.easy.Path, "home", return_value=r"C:\Users\Some One"):
                for text in (r"x C:\Users\some one\.cargo\a.rs", "C:/Users/Some One/a", r'"C:\\Users\\Some One\\a"'):
                    for code in ("utf-8", "utf-16-le"):
                        program.write_bytes(b"MZ\0" + text.encode(code))
                        self.assertTrue(self.easy.names_the_builder(program), text)
                program.write_bytes(rb"cargo\registry\src\a.rs C:\Users\Someone\a")
                self.assertFalse(self.easy.names_the_builder(program))

    def test_a_silent_athena_is_never_built_for_people(self):
        with self.assertRaises(SystemExit) as stop, mock.patch("sys.stderr"):
            self.easy.main(["--without-voice-engine"])
        self.assertEqual(stop.exception.code, 2)


class Release(unittest.TestCase):
    """prepare_release.py: the files of one release, checked against each other."""
    def setUp(self):
        self.release = load("prepare_release")
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        self.version = self.release.app_version(APP)
        self.installer = self.dir / f"Athena-{self.version}-windows-x64-setup.exe"
        self.installer.write_bytes(b"MZ" * 5000)
        self.key = self.dir / "athena-update.key.pub"
        self.key.write_text(b64(PLAIN_KEY), encoding="utf-8")

    def sign(self, number=b"k" * 8):
        line = base64.b64encode(b"ED" + number + b"s" * 64).decode()
        text = signature(self.version).replace("A" * 100, line)
        self.installer.with_name(self.installer.name + ".sig").write_text(b64(text), encoding="utf-8")

    def prepare(self, source="a" * 40):
        return self.release.prepare(self.installer, self.key, source, self.dir / "out", "First one.")

    def test_a_release_carries_its_feed_its_hash_and_its_page(self):
        self.sign()
        self.assertEqual(self.prepare(), sorted([self.installer.name, self.installer.name + ".sha256", "latest.json", "notes.md"]))
        feed = json.loads((self.dir / "out/latest.json").read_text(encoding="utf-8"))
        self.assertEqual(feed["platforms"]["windows-x86_64"]["url"],
                         f"https://github.com/Kshot3000/Athena-Open-Source-/releases/download/v{self.version}/{self.installer.name}")
        page = (self.dir / "out/notes.md").read_text(encoding="utf-8")
        self.assertIn(hashlib.sha256(self.installer.read_bytes()).hexdigest(), page)
        self.assertIn("early test build", page)
        self.assertNotIn("{{", page)
        self.assertNotIn("<!--", page)

    def test_an_unsigned_or_wrongly_signed_installer_is_refused(self):
        with self.assertRaisesRegex(ValueError, "not signed"):
            self.prepare()
        self.sign(b"another!")
        with self.assertRaisesRegex(ValueError, "another key"):
            self.prepare()
        self.sign()
        with self.assertRaisesRegex(ValueError, "full commit"):
            self.prepare("abc123")
        self.assertFalse((self.dir / "out").exists())


if __name__ == "__main__":
    unittest.main()
