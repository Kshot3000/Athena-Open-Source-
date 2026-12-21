"""PC-VOICE-1: Athena's Kokoro voice in the Windows build.

The neural-voice engine (src-tauri/src/speech_out.rs, bf_isabella)
already existed behind a cargo feature no build enabled, with no
Windows staging for its five files. These tests pin the wiring:
prepare_windows.py --voice stages only the five pinned files
(fail-closed on missing/size/SHA-256, refused before anything is
copied) into resources/voice/kokoro and the generated Tauri release
config; build_pc_installer.py admits voice/kokoro/ only as all five
pinned files at their pinned digests and turns the neural-voice
feature on exactly when they ship; package.json carries the voice
build script; and every copy of the pins agrees.

KOKORO-BOTH-APPS-1 (Kyle, 2026-12-12: Kokoro in both apps, never the
bland standard PC voice, "KOKORO must work") made it fail-closed:
--voice is required, an inventory without the voice is refused, the
neural-voice feature is unconditional, and the signed-updater and
rig-launcher copies of the pins agree too.
"""
import hashlib
import importlib.util
import json
import re
import shutil
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "apps/athena-aegis"
NAMES = ("model.onnx", "voices.bin", "tokens.txt",
         "lexicon-gb-en.txt", "lexicon-us-en.txt")


def _load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _fake_voice(directory: Path) -> dict:
    """Five small stand-in files plus their (size, sha256) pins."""
    directory.mkdir(parents=True, exist_ok=True)
    pins = {}
    for name in NAMES:
        data = (name * 40).encode()
        (directory / name).write_bytes(data)
        pins[name] = (len(data), hashlib.sha256(data).hexdigest())
    return pins


class VoicePinParityTests(unittest.TestCase):
    def test_every_copy_of_the_pins_agrees(self):
        def py_pins(path):
            return {n: (int(s), d) for n, s, d in re.findall(
                r'"(\w[\w.-]*\.(?:onnx|bin|txt))": \((\d+), "([0-9a-f]{64})"\)',
                path.read_text())}
        android = py_pins(APP / "release/build_android.py")
        self.assertEqual(set(android), set(NAMES))
        self.assertEqual(py_pins(APP / "release/prepare_windows.py"), android)
        self.assertEqual(py_pins(APP / "release/build_pc_installer.py"), android)
        self.assertEqual(py_pins(APP / "release/prepare_signed_updater.py"), android)
        launcher = (ROOT / "scripts/run_pc_app.ps1").read_text()
        ps_pins = {n: (int(s), d) for n, s, d in re.findall(
            r"Name = '([\w.-]+)';\s+Bytes = (\d+);\s+Sha = '([0-9a-f]{64})'",
            launcher)}
        self.assertEqual(ps_pins, android)
        # android_bundle.rs == build_android.py is already pinned by
        # test_cross_platform_app.py; speech_out.rs names the same set.
        speech = (APP / "src-tauri/src/speech_out.rs").read_text()
        self.assertIn('join("voice/kokoro")', speech)

    def test_every_app_build_script_enables_the_feature(self):
        scripts = json.loads((APP / "package.json").read_text())["scripts"]
        self.assertEqual(scripts["desktop:build:app"],
                         "tauri build --no-bundle --features neural-voice")
        self.assertEqual(scripts["desktop:build:app:voice"],
                         scripts["desktop:build:app"])
        self.assertEqual(scripts["dev"], "tauri dev --features neural-voice")
        self.assertIn("signed-updates,neural-voice",
                      scripts["desktop:build:signed"])
        for name, command in scripts.items():
            if command.startswith("tauri") and "init" not in command \
                    and command != "tauri":
                self.assertIn("neural-voice", command, name)
        cargo = (APP / "src-tauri/Cargo.toml").read_text()
        self.assertIn('neural-voice = ["dep:sherpa-onnx"]', cargo)


class PrepareWindowsVoiceTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.app = self.tmp / "app"
        (self.app / "release").mkdir(parents=True)
        shutil.copyfile(APP / "release/prepare_windows.py",
                        self.app / "release/prepare_windows.py")
        shutil.copyfile(APP / "release/model-manifest.json",
                        self.app / "release/model-manifest.json")
        self.prep = _load("prepare_windows_voice",
                          self.app / "release/prepare_windows.py")
        self.voice = self.tmp / "kokoro"
        self.prep.VOICE_FILES = _fake_voice(self.voice)
        self.model = self.tmp / "model.gguf"
        self.runtime = self.tmp / "llama-server.exe"
        self.model.write_bytes(b"m" * 3000)
        self.runtime.write_bytes(b"r" * 3000)
        self.shas = (hashlib.sha256(b"m" * 3000).hexdigest(),
                     hashlib.sha256(b"r" * 3000).hexdigest())

    def _stage(self, voice):
        return self.prep.stage_windows(self.model, self.runtime,
                                       *self.shas, True, voice=voice)

    def test_voice_stages_pinned_files_and_config(self):
        (self.voice / "README.md").write_text("upstream extra, never staged")
        result = self._stage(self.voice)
        self.assertTrue(result["neural_voice_staged"])
        self.assertEqual(result["neural_voice_bytes"],
                         sum(s for s, _ in self.prep.VOICE_FILES.values()))
        staged = self.app / "src-tauri/resources/voice/kokoro"
        self.assertEqual(sorted(p.name for p in staged.iterdir()),
                         sorted(NAMES))
        config = json.loads(
            (self.app / "src-tauri/tauri.release.conf.json").read_text())
        resources = config["bundle"]["resources"]
        for name in NAMES:
            self.assertEqual(resources[f"resources/voice/kokoro/{name}"],
                             f"voice/kokoro/{name}")

    def test_no_voice_is_refused_never_a_system_voice_build(self):
        with self.assertRaisesRegex(ValueError, "Kokoro voice is required"):
            self._stage(None)
        self.assertFalse((self.app / "src-tauri").exists())

    def test_bad_voice_refuses_before_copying_anything(self):
        cases = {}
        missing = self.tmp / "missing"
        _fake_voice(missing)
        (missing / "voices.bin").unlink()
        cases["missing"] = (missing, "missing: voices.bin")
        short = self.tmp / "short"
        _fake_voice(short)
        (short / "model.onnx").write_bytes(b"short")
        cases["size"] = (short, "size mismatch: model.onnx")
        swapped = self.tmp / "swapped"
        pins = _fake_voice(swapped)
        (swapped / "tokens.txt").write_bytes(b"x" * pins["tokens.txt"][0])
        cases["hash"] = (swapped, "identity mismatch: tokens.txt")
        for label, (directory, message) in cases.items():
            with self.subTest(label=label):
                with self.assertRaisesRegex(ValueError, message):
                    self._stage(directory)
                self.assertFalse((self.app / "src-tauri").exists())


class PcInstallerVoiceTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.app = self.tmp / "app"
        self.pc = _load("pc_installer_voice",
                        APP / "release/build_pc_installer.py")
        resources = self.app / "src-tauri/resources"
        model, runtime = resources / self.pc.MODEL, resources / self.pc.RUNTIME
        model.parent.mkdir(parents=True)
        runtime.parent.mkdir(parents=True)
        model.write_bytes(b"GGUF" + bytes(5000))
        runtime.write_bytes(b"MZ" + bytes(3000))
        (self.tmp / "notice.txt").write_bytes(b"Synthetic fixture notice")
        self.notice = {"source": "notice.txt",
                       "destination": "notices/license.txt",
                       "sha256": self.pc.digest(self.tmp / "notice.txt")}
        self.inventory = self.tmp / "inventory.json"
        template = json.loads((APP / "release/model-manifest.json").read_text())
        template["platforms"]["windows"].update({
            "license_review": "approved by release operator",
            "model_sha256": self.pc.digest(model),
            "runtime_sha256": self.pc.digest(runtime)})
        (self.app / "release").mkdir(parents=True)
        (self.app / "release/model-manifest.json").write_text(
            json.dumps(template))
        self.voice = self.tmp / "kokoro"
        self.pc.VOICE_FILES = _fake_voice(self.voice)
        self.entries = [{"source": f"kokoro/{n}",
                         "destination": f"voice/kokoro/{n}",
                         "sha256": self.pc.VOICE_FILES[n][1]} for n in NAMES]

    def _inputs(self, entries):
        self.inventory.write_text(json.dumps({"files": entries}))
        return self.pc.reviewed_inputs(self.app, self.inventory)

    def test_all_five_pinned_files_ship_and_turn_the_engine_on(self):
        inputs = self._inputs([self.notice, *self.entries])
        self.assertTrue({f"voice/kokoro/{n}" for n in NAMES} <= set(inputs))
        self.assertEqual(self.pc.build_features(inputs),
                         "windows-msix,neural-voice")
        # The feature is unconditional, and a voiceless inventory
        # never reaches a build at all.
        self.assertEqual(self.pc.build_features({}),
                         "windows-msix,neural-voice")
        with self.assertRaisesRegex(ValueError, "Kokoro is required"):
            self._inputs([self.notice])

    def test_partial_unpinned_or_swapped_voice_refuses(self):
        with self.assertRaisesRegex(ValueError, "all five"):
            self._inputs([self.notice, *self.entries[:4]])
        extra = {"source": "notice.txt", "destination": "voice/kokoro/evil.dll",
                 "sha256": self.notice["sha256"]}
        with self.assertRaisesRegex(ValueError, "Not a pinned voice file"):
            self._inputs([self.notice, *self.entries, extra])
        swapped = [dict(e) for e in self.entries]
        swapped[0]["sha256"] = hashlib.sha256(b"other voice").hexdigest()
        with self.assertRaisesRegex(ValueError, "pinned SHA-256"):
            self._inputs([self.notice, *swapped])
        escape = {"source": "notice.txt", "destination": "voice/model.onnx",
                  "sha256": self.notice["sha256"]}
        with self.assertRaisesRegex(ValueError, "runtime/, notices/ or"):
            self._inputs([self.notice, escape])


if __name__ == "__main__":
    unittest.main()
