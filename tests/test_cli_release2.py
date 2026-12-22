"""CLI-RELEASE-2: the signed-update release CLIs must not traceback
on malformed operator data.

CLI-RELEASE-1 normalised prepare_windows.py, but the two tools
that shipped with the signed-update pipeline were never swept:

- apps/athena-aegis/release/prepare_signed_updater.py: prepare()
  walked manifest["platforms"]["windows"] and the release config
  with .get chains, so a non-object manifest, a wrong-typed
  "platforms"/"windows", a non-object release config or a
  wrong-typed "bundle" raised uncaught AttributeError at exit 1 -
  main's refusal catches (ValueError, OSError, KeyError, TypeError)
  and AttributeError is none of those. Missing hashes, by contrast,
  already refused cleanly at exit 2.
- apps/athena-aegis/release/make_update_manifest.py: main() wrote
  its output file OUTSIDE its try, so an unwritable output path
  (e.g. its parent is a regular file) raised uncaught OSError at
  exit 1 after the manifest had been fully verified.

prepare() now normalises every manifest/config shape error to
ValueError, and make_update_manifest's main() writes its output
inside the refusal try. Valid paths are unchanged and pinned
end-to-end in temp copies of the app tree (each module derives its
paths from its own file location, so a copied tree is a faithful
rig, as in tests/test_cli_release.py).
"""
import base64
import contextlib
import hashlib
import importlib.util
import io
import json
import shutil
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "apps" / "athena-aegis" / "release"
UPDATER_SCRIPT = RELEASE / "prepare_signed_updater.py"
MANIFEST_SCRIPT = RELEASE / "make_update_manifest.py"
KEYS_SCRIPT = RELEASE / "update_keys.py"

# As `tauri signer generate` writes it: one line of base64 around a
# minisign public key (INSTALL-1; the updater cannot read the decoded form).
KEY_TEXT = base64.b64encode(
    ("untrusted comment: minisign public key: TEST\n"
     + base64.b64encode(b"Ed" + b"k" * 40).decode() + "\n").encode()).decode()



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


def _load_module(app_dir: Path, script_name: str, module_name: str):
    spec = importlib.util.spec_from_file_location(
        module_name, app_dir / "release" / script_name)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class SignedUpdaterCliTests(unittest.TestCase):
    def _rig(self, tmp: str, manifest_text: str,
             config_text: str | None = None,
             staged: bool = False) -> Path:
        app = Path(tmp) / "app"
        (app / "release").mkdir(parents=True)
        (app / "src-tauri").mkdir(parents=True)
        shutil.copyfile(UPDATER_SCRIPT,
                        app / "release" / "prepare_signed_updater.py")
        shutil.copyfile(KEYS_SCRIPT, app / "release" / "update_keys.py")
        (app / "release" / "model-manifest.json").write_text(
            manifest_text, encoding="utf-8")
        if config_text is not None:
            (app / "src-tauri" / "tauri.release.conf.json").write_text(
                config_text, encoding="utf-8")
        if staged:
            models = app / "src-tauri" / "resources" / "models"
            runtime = app / "src-tauri" / "resources" / "runtime"
            models.mkdir(parents=True)
            runtime.mkdir(parents=True)
            (models / "athena.gguf").write_bytes(b"m" * 100)
            (runtime / "llama-server.exe").write_bytes(b"r" * 100)
            self.voice_pins = _fake_voice(
                app / "src-tauri" / "resources" / "voice" / "kokoro")
        return app

    def _staged_manifest(self) -> str:
        return json.dumps({"platforms": {"windows": {
            "model_sha256": hashlib.sha256(b"m" * 100).hexdigest(),
            "runtime_sha256": hashlib.sha256(b"r" * 100).hexdigest(),
        }}})

    def _run(self, app: Path, tmp: str):
        module = _load_module(app, "prepare_signed_updater.py",
                              "prepare_signed_updater_under_test")
        if getattr(self, "voice_pins", None):
            module.VOICE_FILES = self.voice_pins
        key = Path(tmp) / "key.pem"
        key.write_text(KEY_TEXT, encoding="utf-8")
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), \
                contextlib.redirect_stderr(err):
            try:
                rc = module.main(["--public-key", str(key)])
            except SystemExit as caught:
                return caught.code, out.getvalue(), err.getvalue()
        return rc, out.getvalue(), err.getvalue()

    def _run_expect_refusal(self, tmp: str, manifest_text: str,
                            config_text: str | None = None,
                            staged: bool = False):
        app = self._rig(tmp, manifest_text, config_text, staged)
        code, _, err = self._run(app, tmp)
        self.assertEqual(code, 2)
        self.assertIn("Refusing signed updater configuration:", err)
        return app

    def test_non_object_manifest_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            self._run_expect_refusal(tmp, "[1, 2]")

    def test_wrong_typed_platforms_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            self._run_expect_refusal(tmp, json.dumps({"platforms": 5}))

    def test_windows_not_an_object_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            self._run_expect_refusal(
                tmp, json.dumps({"platforms": {"windows": "qwen"}}))

    def test_non_object_config_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            app = self._run_expect_refusal(
                tmp, self._staged_manifest(), "[1, 2]", staged=True)
            # A refused configuration must not have been rewritten.
            self.assertEqual(
                (app / "src-tauri" / "tauri.release.conf.json")
                .read_text(encoding="utf-8"), "[1, 2]")

    def test_wrong_typed_bundle_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            self._run_expect_refusal(
                tmp, self._staged_manifest(),
                json.dumps({"bundle": 5}), staged=True)

    def test_valid_inputs_configure_and_return_zero(self):
        with tempfile.TemporaryDirectory() as tmp:
            app = self._rig(
                tmp, self._staged_manifest(),
                json.dumps({"bundle": {"targets": ["nsis"],
                                       "resources": VOICE_RESOURCES}}),
                staged=True)
            code, out, _ = self._run(app, tmp)
            self.assertEqual(code, 0, out)
            result = json.loads(out)
            self.assertTrue(result["configured"])
            self.assertTrue(result["public_key_embedded"])
            self.assertFalse(result["private_key_embedded"])
            config = json.loads(
                (app / "src-tauri" / "tauri.release.conf.json")
                .read_text(encoding="utf-8"))
            self.assertTrue(config["bundle"]["createUpdaterArtifacts"])
            self.assertEqual(
                config["plugins"]["updater"]["pubkey"], KEY_TEXT.strip())


class UpdateManifestCliTests(unittest.TestCase):
    VERSION = "1.2.3"
    URL = ("https://github.com/Kshot3000/Athena-Open-Source-/releases/download/v1.2.3/"
           "inst.exe")

    def _rig(self, tmp: str, config_text: str) -> Path:
        app = Path(tmp) / "app"
        (app / "release").mkdir(parents=True)
        (app / "src-tauri").mkdir(parents=True)
        shutil.copyfile(MANIFEST_SCRIPT,
                        app / "release" / "make_update_manifest.py")
        shutil.copyfile(KEYS_SCRIPT, app / "release" / "update_keys.py")
        (app / "src-tauri" / "tauri.conf.json").write_text(
            config_text, encoding="utf-8")
        return app

    def _argv(self, tmp: str, output: Path):
        installer = Path(tmp) / "inst.exe"
        installer.write_bytes(b"i" * 5000)
        signature = Path(tmp) / "inst.sig"
        signature.write_text(
            "untrusted comment: x\n" + "A" * 88 + "\n"
            "trusted comment: version:1.2.3 timestamp:1\n"
            + "B" * 88 + "\n", encoding="utf-8")
        return ["--installer", str(installer),
                "--signature", str(signature),
                "--url", self.URL, "--version", self.VERSION,
                "--approved-sha256",
                hashlib.sha256(b"i" * 5000).hexdigest(),
                "--output", str(output)]

    def _run(self, app: Path, argv):
        module = _load_module(app, "make_update_manifest.py",
                              "make_update_manifest_under_test")
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), \
                contextlib.redirect_stderr(err):
            try:
                rc = module.main(argv)
            except SystemExit as caught:
                return caught.code, out.getvalue(), err.getvalue()
        return rc, out.getvalue(), err.getvalue()

    def test_unwritable_output_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            app = self._rig(tmp, json.dumps({"version": self.VERSION}))
            blocker = Path(tmp) / "blocker"
            blocker.write_text("a regular file", encoding="utf-8")
            code, _, err = self._run(
                app, self._argv(tmp, blocker / "latest.json"))
            self.assertEqual(code, 2)
            self.assertIn("Refusing unsigned/mismatched release:", err)

    def test_non_object_tauri_config_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            app = self._rig(tmp, "[1, 2]")
            code, _, err = self._run(
                app, self._argv(tmp, Path(tmp) / "latest.json"))
            self.assertEqual(code, 2)
            self.assertIn("Refusing unsigned/mismatched release:", err)

    def test_valid_inputs_write_manifest_and_return_zero(self):
        with tempfile.TemporaryDirectory() as tmp:
            app = self._rig(tmp, json.dumps({"version": self.VERSION}))
            output = Path(tmp) / "updates" / "latest.json"
            code, _, _ = self._run(app, self._argv(tmp, output))
            self.assertEqual(code, 0)
            data = json.loads(output.read_text(encoding="utf-8"))
            self.assertEqual(data["version"], self.VERSION)
            platform = data["platforms"]["windows-x86_64"]
            self.assertEqual(platform["url"], self.URL)
            self.assertIn("trusted comment:", base64.b64decode(platform["signature"]).decode())


if __name__ == "__main__":
    unittest.main()
