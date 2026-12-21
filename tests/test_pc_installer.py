"""Regression tests for the customer PC installer, independent of a signing key."""
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

APP = Path(__file__).resolve().parents[1] / "apps/athena-aegis"
spec = importlib.util.spec_from_file_location("pc_installer", APP / "release/build_pc_installer.py")
pc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pc)


class PcInstallerTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.app = Path(tmp.name)
        resources = self.app / "src-tauri/resources"
        self.model = resources / pc.MODEL
        runtime = resources / pc.RUNTIME
        self.model.parent.mkdir(parents=True)
        runtime.parent.mkdir(parents=True)
        self.model.write_bytes(b"GGUF" + bytes(5000))
        runtime.write_bytes(b"MZ" + bytes(3000))
        self.notice = self.app / "notice.txt"
        self.notice.write_bytes(b"Synthetic fixture redistribution notice")
        self.inventory = self.app / "inventory.json"
        self.entry = {"source": "notice.txt", "destination": "notices/license.txt",
                      "sha256": pc.digest(self.notice)}
        # KOKORO-BOTH-APPS-1: a valid inventory carries the five
        # pinned voice files (small stand-ins, pins patched here).
        voice = self.app / "kokoro"
        voice.mkdir()
        pins, self.voice_entries = {}, []
        for name in ("model.onnx", "voices.bin", "tokens.txt",
                     "lexicon-gb-en.txt", "lexicon-us-en.txt"):
            data = (name * 40).encode()
            (voice / name).write_bytes(data)
            pins[name] = (len(data), hashlib.sha256(data).hexdigest())
            self.voice_entries.append(
                {"source": f"kokoro/{name}",
                 "destination": f"voice/kokoro/{name}",
                 "sha256": pins[name][1]})
        self._real_pins = pc.VOICE_FILES
        pc.VOICE_FILES = pins
        self.addCleanup(setattr, pc, "VOICE_FILES", self._real_pins)
        self.write_inventory([self.entry, *self.voice_entries])
        template = json.loads((APP / "release/model-manifest.json").read_text())
        template["platforms"]["windows"].update({
            "license_review": "approved by release operator",
            "model_sha256": pc.digest(self.model), "runtime_sha256": pc.digest(runtime)})
        (self.app / "release").mkdir()
        (self.app / "release/model-manifest.json").write_text(json.dumps(template))

    def write_inventory(self, entries):
        self.inventory.write_text(json.dumps({"files": entries}))

    def test_default_pc_command_and_fixed_native_paths(self):
        scripts = json.loads((APP / "package.json").read_text())["scripts"]
        self.assertEqual(scripts["desktop:build"], "python release/build_pc_installer.py")
        self.assertIn("--no-bundle", scripts["desktop:build:app"])
        inputs = pc.reviewed_inputs(self.app, self.inventory)
        self.assertEqual(set(inputs), {"models/athena.gguf", "runtime/llama-server.exe", "notices/license.txt",
                                       *(e["destination"] for e in self.voice_entries)})
        self.assertEqual(pc.app_version(APP), json.loads((APP / "package.json").read_text())["version"])

    def test_changed_model_and_missing_notices_refuse(self):
        self.model.write_bytes(b"GGUFchanged")
        with self.assertRaisesRegex(ValueError, "mismatched"):
            pc.reviewed_inputs(self.app, self.inventory)
        self.write_inventory(list(self.voice_entries))
        with self.assertRaisesRegex(ValueError, "notices"):
            pc.reviewed_inputs(self.app, self.inventory)
        self.write_inventory([self.entry])
        with self.assertRaisesRegex(ValueError, "Kokoro is required"):
            pc.reviewed_inputs(self.app, self.inventory)

    def test_dependency_cannot_override_release_content_or_escape_the_package(self):
        for name in ("runtime/LLAMA-SERVER.EXE", "runtime/../evil.dll", "runtime/CON.dll",
                     "runtime/file.dll:stream", "AthenaAegis.exe", "notices/license.txt"):
            with self.subTest(name=name):
                self.write_inventory([self.entry, *self.voice_entries,
                                      {**self.entry, "destination": name}])
                with self.assertRaises(ValueError):
                    pc.reviewed_inputs(self.app, self.inventory)

    def test_verified_archive_contains_approved_bytes_not_only_filenames(self):
        output = self.app / "fixture.msix"
        inputs = pc.reviewed_inputs(self.app, self.inventory)
        with zipfile.ZipFile(output, "w") as package:
            for name, (path, _) in inputs.items():
                package.write(path, name)
        pc.verify_payload(output, inputs)
        wrong = dict(inputs)
        wrong[pc.MODEL] = (self.model, hashlib.sha256(b"other").hexdigest())
        with self.assertRaisesRegex(ValueError, "differs"):
            pc.verify_payload(output, wrong)
        wrong = {"runtime/missing.dll": inputs[pc.RUNTIME]}
        with self.assertRaisesRegex(ValueError, "Missing installer payload"):
            pc.verify_payload(output, wrong)
