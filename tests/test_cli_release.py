"""CLI-RELEASE-1: the Windows release staging script must not
traceback on a structurally malformed model manifest.

apps/athena-aegis/release/prepare_windows.py is the release
operator's CLI (APP-1): stage_windows() indexed
manifest["platforms"]["windows"]["model_id"] with no shape
validation, so a manifest that is valid JSON but structurally
wrong - missing keys, a non-object document, a wrong-typed
"platforms" - raised uncaught KeyError / TypeError at exit 1,
while malformed JSON already refused cleanly at exit 2
(JSONDecodeError is a ValueError, inside main's except). A
hand-edited or partially written manifest is exactly the state a
release operator hits mid-packaging. stage_windows() now
normalises every manifest-shape error to ValueError, so main's
existing refusal (line + exit 2) covers them all. The valid
staging path is unchanged and pinned here end-to-end in a temp
copy of the app tree (the module derives its paths from its own
file location, so a copied tree is a faithful rig).
"""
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
SCRIPT = ROOT / "apps" / "athena-aegis" / "release" / "prepare_windows.py"
REAL_MANIFEST = (ROOT / "apps" / "athena-aegis" / "release"
                 / "model-manifest.json")



VOICE_NAMES = ("model.onnx", "voices.bin", "tokens.txt",
               "lexicon-gb-en.txt", "lexicon-us-en.txt")


def _fake_voice(directory: Path) -> dict:
    """KOKORO-BOTH-APPS-1: --voice is required; five small stand-ins
    plus their (size, sha256) pins, patched onto the rig module."""
    directory.mkdir(parents=True, exist_ok=True)
    pins = {}
    for name in VOICE_NAMES:
        data = (name * 40).encode()
        (directory / name).write_bytes(data)
        pins[name] = (len(data), hashlib.sha256(data).hexdigest())
    return pins


def _load_module(app_dir: Path):
    spec = importlib.util.spec_from_file_location(
        "prepare_windows_under_test",
        app_dir / "release" / "prepare_windows.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class ReleaseStagingCliTests(unittest.TestCase):
    def _rig(self, tmp: str, manifest_text: str) -> Path:
        """A temp copy of the app release tree with a given manifest."""
        app = Path(tmp) / "app"
        (app / "release").mkdir(parents=True)
        shutil.copyfile(SCRIPT, app / "release" / "prepare_windows.py")
        shutil.copyfile(SCRIPT.parent / "hearing_files.py", app / "release" / "hearing_files.py")
        (app / "src-tauri/voice").mkdir(parents=True)
        shutil.copyfile(SCRIPT.parent.parent / "src-tauri/voice/hearing.json",
                        app / "src-tauri/voice/hearing.json")
        shutil.copyfile(SCRIPT.parent / "meaning_files.py", app / "release" / "meaning_files.py")
        (app / "src-tauri/meaning").mkdir()
        shutil.copyfile(SCRIPT.parent.parent / "src-tauri/meaning/model.json",
                        app / "src-tauri/meaning/model.json")
        (app / "release" / "model-manifest.json").write_text(
            manifest_text, encoding="utf-8")
        return app

    def _artifacts(self, tmp: str):
        model = Path(tmp) / "model.gguf"
        runtime = Path(tmp) / "llama-server.exe"
        model.write_bytes(b"m" * 3000)
        runtime.write_bytes(b"r" * 3000)
        return (model, runtime,
                hashlib.sha256(b"m" * 3000).hexdigest(),
                hashlib.sha256(b"r" * 3000).hexdigest())

    def _argv(self, tmp: str):
        model, runtime, msha, rsha = self._artifacts(tmp)
        self.voice_pins = _fake_voice(Path(tmp) / "kokoro")
        return ["--model", str(model), "--runtime", str(runtime),
                "--approved-model-sha256", msha,
                "--approved-runtime-sha256", rsha,
                "--voice", str(Path(tmp) / "kokoro"),
                "--license-reviewed"]

    def _run_expect_refusal(self, tmp: str, manifest_text: str):
        app = self._rig(tmp, manifest_text)
        module = _load_module(app)
        argv = self._argv(tmp)
        module.VOICE_FILES = self.voice_pins
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            with self.assertRaises(SystemExit) as caught:
                module.main(argv)
        self.assertEqual(caught.exception.code, 2)
        self.assertIn("Refusing release staging:", err.getvalue())
        # A refused staging must not have copied anything.
        self.assertEqual({path for path in (app / "src-tauri").rglob("*") if path.is_file()},
                         {app / "src-tauri/voice/hearing.json", app / "src-tauri/meaning/model.json"})

    def test_missing_keys_manifest_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            self._run_expect_refusal(tmp, "{}")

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

    def test_windows_missing_model_id_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            self._run_expect_refusal(
                tmp, json.dumps({"platforms": {"windows": {}}}))

    def test_wrong_model_id_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            self._run_expect_refusal(
                tmp, json.dumps(
                    {"platforms": {"windows": {"model_id": "other"}}}))

    def test_malformed_json_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            self._run_expect_refusal(tmp, "{")

    def test_valid_manifest_stages_and_returns_zero(self):
        with tempfile.TemporaryDirectory() as tmp:
            app = self._rig(tmp, REAL_MANIFEST.read_text(encoding="utf-8"))
            module = _load_module(app)
            argv = self._argv(tmp)
            module.VOICE_FILES = self.voice_pins
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                rc = module.main(argv)
            self.assertEqual(rc, 0, out.getvalue())
            result = json.loads(out.getvalue())
            self.assertTrue(result["local_qwen_verified"])
            self.assertTrue(result["neural_voice_staged"])
            self.assertFalse(result["native_android_ready"])
            staged = json.loads(
                (app / "release" / "model-manifest.json").read_text(
                    encoding="utf-8"))
            windows = staged["platforms"]["windows"]
            _, _, msha, rsha = self._artifacts(tmp)
            self.assertEqual(windows["model_sha256"], msha)
            self.assertEqual(windows["runtime_sha256"], rsha)
            self.assertFalse(staged["release_ready"])
            self.assertTrue(
                (app / "src-tauri" / "resources" / "models"
                 / "athena.gguf").is_file())


if __name__ == "__main__":
    unittest.main()
