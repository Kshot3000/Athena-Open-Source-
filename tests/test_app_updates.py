"""Release pipeline guards for signed lifetime application updates.

Positive fixtures are STRUCTURAL samples, never cryptographic signing tests.
Production Tauri verifies Minisign signatures against the pinned public key.
"""
from __future__ import annotations
import base64
import hashlib
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "apps" / "athena-aegis" / "release"


VOICE_NAMES = ("model.onnx", "voices.bin", "tokens.txt",
               "lexicon-gb-en.txt", "lexicon-us-en.txt")
VOICE_RESOURCES = {f"resources/voice/kokoro/{n}": f"voice/kokoro/{n}"
                   for n in VOICE_NAMES}


def _fake_voice(directory: Path) -> dict:
    """KOKORO-BOTH-APPS-1: staged Kokoro is required; five small
    stand-ins plus their pins, patched onto the rig module."""
    directory.mkdir(parents=True, exist_ok=True)
    pins = {}
    for name in VOICE_NAMES:
        data = (name * 40).encode()
        (directory / name).write_bytes(data)
        pins[name] = (len(data), hashlib.sha256(data).hexdigest())
    return pins


def load_script(name):
    spec = importlib.util.spec_from_file_location(name, RELEASE / (name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

class AppUpdateTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.app = Path(self.tmp.name)
        (self.app / "src-tauri").mkdir()
        (self.app / "release").mkdir()
        (self.app / "src-tauri" / "tauri.conf.json").write_text(
            json.dumps({"version": "0.1.0"}), encoding="utf-8")
        self.generator = load_script("make_update_manifest")
        self.generator.APP = self.app
        self.prepare = load_script("prepare_signed_updater")
        self.prepare.ROOT = self.app
        self.prepare.BASE = self.app / "src-tauri"
        self.prepare.MANIFEST = self.app / "release" / "model-manifest.json"

    def test_unsigned_or_wrong_hash_is_rejected(self):
        file = self.app / "signed-updater.nsis.zip"
        file.write_bytes(b"x" * 8192)
        sig = self.app / "signed-updater.nsis.zip.sig"
        sig.write_text("invalid", encoding="utf-8")
        url = "https://github.com/Kshot3000/Athena-Open-Source-/releases/download/v0.1.0/app.nsis.zip"
        args = (file, sig, url, "0.1.0", hashlib.sha256(file.read_bytes()).hexdigest())
        with self.assertRaisesRegex(ValueError, "signature"):
            self.generator.make_manifest(*args)
        with self.assertRaisesRegex(ValueError, "hash"):
            self.generator.make_manifest(file, sig, url, "0.1.0", "0"*64)
        with self.assertRaisesRegex(ValueError, "official"):
            self.generator.make_manifest(file, sig, "https://example.com/malware.nsis.zip", "0.1.0", args[4])
        with self.assertRaisesRegex(ValueError, "forbidden path"):
            self.generator.make_manifest(file, sig,
                "https://github.com/Kshot3000/Athena-Open-Source-/releases/download/v0.1.0/../../app.nsis.zip", "0.1.0", args[4])

    def test_manifest_requires_signed_version_match(self):
        installer = self.app / "app.nsis.zip"
        installer.write_bytes(b"verified_payload" * 500)
        signature = self.app / "app.nsis.zip.sig"
        signature.write_text(
            "untrusted comment: signature from tauri secret key\n"
            +base64.b64encode(b"x"*74).decode()+"\n"
            +"trusted comment: timestamp:1791649051 file:app version:0.1.0\n"
            +base64.b64encode(b"y"*64).decode()+"\n", encoding="utf-8")
        url = "https://github.com/Kshot3000/Athena-Open-Source-/releases/download/v0.1.0/app.nsis.zip"
        digest = hashlib.sha256(installer.read_bytes()).hexdigest()
        result = self.generator.make_manifest(installer,signature,url,"0.1.0",digest)
        self.assertEqual(result["platforms"]["windows-x86_64"]["url"],url)
        signed = result["platforms"]["windows-x86_64"]["signature"]
        self.assertNotIn("\n", signed)
        self.assertIn("trusted comment:", base64.b64decode(signed).decode())
        with self.assertRaisesRegex(ValueError, "version"):
            self.generator.make_manifest(installer,signature,url,"0.2.0",digest)
        signature.write_text(signature.read_text().replace("version:0.1.0", "version:9.9.9"))
        with self.assertRaisesRegex(ValueError, "bind"):
            self.generator.make_manifest(installer,signature,url,"0.1.0",digest)

    def test_updater_cannot_be_enabled_without_verified_model_and_key(self):
        self.prepare.MANIFEST.write_text(json.dumps({"platforms":{"windows":{
            "model_sha256":None, "runtime_sha256":None
        }}}),encoding="utf-8")
        key = self.app / "publickey.pem"
        key.write_text("not a real public key",encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Stage approved"):
            self.prepare.prepare(key)
        model=self.app/"src-tauri/resources/models/athena.gguf"
        runtime=self.app/"src-tauri/resources/runtime/llama-server.exe"
        model.parent.mkdir(parents=True)
        runtime.parent.mkdir(parents=True)
        model.write_bytes(b"Qwen-test-artifact"*200)
        runtime.write_bytes(b"runtime-test-binary"*200)
        self.prepare.MANIFEST.write_text(json.dumps({"platforms":{"windows":{
            "model_sha256":hashlib.sha256(model.read_bytes()).hexdigest(),
            "runtime_sha256":hashlib.sha256(runtime.read_bytes()).hexdigest()
        }}}),encoding="utf-8")
        self.prepare.VOICE_FILES=_fake_voice(
            self.app/"src-tauri/resources/voice/kokoro")
        config=self.app/"src-tauri/tauri.release.conf.json"
        config.write_text(json.dumps({"bundle":{"targets":["nsis"],
            "resources":VOICE_RESOURCES}}),encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "public key"):
            self.prepare.prepare(key)
        # Structural public-key fixture; not a real signing key.
        key.write_text("untrusted comment: minisign public key: test\n"+
          base64.b64encode(b"Ed"+b"z"*40).decode()+"\n",encoding="utf-8")
        result=self.prepare.prepare(key)
        self.assertTrue(result["configured"])
        rendered=json.loads(config.read_text(encoding="utf-8"))
        self.assertTrue(rendered["bundle"]["createUpdaterArtifacts"])
        self.assertTrue(rendered["plugins"]["updater"]["requireSignedVersion"])
        self.assertTrue(rendered["plugins"]["updater"]["endpoints"][0].startswith("https://"))
        self.assertNotIn("PRIVATE", json.dumps(rendered))

    def test_release_defaults_are_non_updateable(self):
        app = ROOT/"apps/athena-aegis"
        base=json.loads((app/"src-tauri/tauri.conf.json").read_text())
        self.assertNotIn("updater",base.get("plugins",{}))
        src=(app/"src-tauri/src/lib.rs").read_text()
        self.assertIn('feature = "signed-updates"',src)
        self.assertIn("app_update_capability",src)
        self.assertIn("install_app_update",src)
        self.assertTrue((app/"ui/update-center.js").is_file())
        self.assertTrue((app/"ui/update-bridge.js").is_file())

if __name__=="__main__":
    unittest.main()
