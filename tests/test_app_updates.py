"""Release pipeline guards for signed lifetime application updates.

Positive fixtures are STRUCTURAL samples, never cryptographic signing tests.
Production Tauri verifies Minisign signatures against the pinned public key.
"""
from __future__ import annotations
import base64
import hashlib
import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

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

class AndroidReleaseTests(unittest.TestCase):
    """ANDROID-RELEASE-1: only the built file, signed by the owner, gets into a release."""
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dir = Path(self.tmp.name)
        with patch.object(sys, "path", [str(RELEASE), *sys.path]):
            self.android = load_script("prepare_android")
        self.android.SIGNER = self.dir / "signer"
        self.version = json.loads((RELEASE.parent / "src-tauri/tauri.conf.json").read_text())["version"]
        major, minor, patch_ = map(int, self.version.split("."))
        self.badging = (f"package: name='com.kshot.athenaaegissystems' versionCode='{major*1000000+minor*1000+patch_}' "
                        f"versionName='{self.version}' platform='17'\n")
        self.unsigned = self.apk(f"Athena-{self.version}-android-unsigned.apk", {"classes.dex": b"code"})
        self.signed = self.apk(f"Athena-{self.version}-android.apk", {"classes.dex": b"code", "META-INF/ATHENA.RSA": b"sig"})
        self.feed = self.dir / "latest.json"
        self.feed.write_text('{"version": "0.1.0", "platforms": {"windows-x86_64": {}}}')

    def apk(self, name, files):
        with zipfile.ZipFile(self.dir / name, "w") as archive:
            for inside, data in files.items():
                archive.writestr(inside, data)
        return self.dir / name

    def release(self, key="a" * 64, badging=None, out="out"):
        def tool(command, **_):
            text = badging or self.badging if "aapt2" in command[0] else f"Signer #1 certificate SHA-256 digest: {key}\n"
            return subprocess.CompletedProcess(command, 0, text)
        with patch.object(self.android.subprocess, "run", tool):
            return self.android.release(self.signed, self.unsigned, self.feed, self.dir, "c" * 40, self.dir / out, "Quicker.")

    def test_the_release_names_its_file_and_keeps_the_windows_feed(self):
        self.assertEqual(self.release(), sorted([self.signed.name, self.signed.name + ".sha256", "android.json", "latest.json", "notes.md"]))
        feed = json.loads((self.dir / "out/android.json").read_text())
        # The phone accepts only this address (src-tauri/src/updates.rs).
        self.assertEqual(feed["url"], f"https://github.com/Kshot3000/Athena-Open-Source-/releases/download/v{self.version}/{self.signed.name}")
        self.assertEqual((self.dir / "out/latest.json").read_text(), self.feed.read_text())
        self.assertIn("a" * 64, (self.dir / "out/notes.md").read_text())

    def test_both_systems_share_one_page(self):
        joined = load_script("join_release")
        setup, page = f"Athena-{self.version}-windows-x64-setup.exe", f"/releases/download/v{self.version}/"
        pc = self.dir / "pc"
        pc.mkdir()
        (pc / setup).write_bytes(b"setup")
        (pc / f"{setup}.sha256").write_text(hashlib.sha256(b"setup").hexdigest() + "  x\n")
        (pc / "notes.md").write_text("Page\n\n## What you need\n")
        self.feed = pc / "latest.json"
        self.feed.write_text(json.dumps({"version": self.version, "platforms": {"windows-x86_64": {"url": "https://x" + page + setup}}}))
        self.release()
        made = joined.join(pc, self.dir / "out", self.dir / "both", "Quicker.")
        self.assertTrue({"latest.json", "android.json", setup, self.signed.name} <= set(made))
        text = (self.dir / "both/notes.md").read_text()
        self.assertIn("### What you need", text)
        self.assertIn("The Windows version is on this page too.", text)
        self.feed.write_text(self.feed.read_text().replace(f'"{self.version}"', '"9.9.9"'))
        with self.assertRaisesRegex(ValueError, "Windows is 9.9.9"):
            joined.join(pc, self.dir / "out", self.dir / "again", "Quicker.")

    def test_another_key_is_refused_once_one_was_used(self):
        self.release()
        self.release(out="again")
        with self.assertRaisesRegex(ValueError, "another key"):
            self.release(key="b" * 64)

    def test_changed_test_and_personal_packages_are_refused(self):
        with self.assertRaisesRegex(ValueError, "not the public app"):
            self.release(badging=self.badging.replace("systems'", "systems.qa'"))
        with self.assertRaisesRegex(ValueError, "debug"):
            self.release(badging=self.badging + "application-debuggable\n")
        self.apk(self.signed.name, {"classes.dex": b"other"})
        with self.assertRaisesRegex(ValueError, "same files"):
            self.release()
        for text in (rb"C:\Users\Someone\.cargo", b"/home/someone/x", b"some.one@gmail.com"):
            self.apk(self.signed.name, {"classes.dex": text}); self.apk(self.unsigned.name, {"classes.dex": text})
            with self.assertRaisesRegex(ValueError, "Personal"):
                self.release()

    def test_the_signing_steps_never_hold_a_password(self):
        steps = sorted((RELEASE / "android_signing").glob("*.cmd"))
        self.assertEqual(len(steps), 2)
        for step in steps:
            text = step.read_text(encoding="ascii")
            self.assertNotRegex(text, r"-storepass|-keypass|--ks-pass|set /p")

    def test_a_test_copy_has_an_app_id_of_its_own(self):
        with patch.object(sys, "path", [str(RELEASE), *sys.path]):
            build = load_script("build_android")
        test = build.set_test_copy("android {}\n", True)
        self.assertIn('applicationIdSuffix = ".qa"', test)
        self.assertEqual(build.set_test_copy(test, True), test)
        self.assertEqual(build.set_test_copy(test, False), "android {}\n")
        self.assertIn("com.kshot.athenaaegissystems.qa", (RELEASE.parent / "src-tauri/src/updates.rs").read_text(encoding="utf-8"))


if __name__=="__main__":
    unittest.main()
