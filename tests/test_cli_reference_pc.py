"""CLI-RELEASE-3: the reference-PC release CLI must not traceback
on operator errors.

apps/athena-aegis/release/prepare_reference_pc.py (PR #30, the
3090 reference-bundle staging tool documented in
release/CANDIDATE_MODELS.md) shipped with no main() and no refusal
surface: its __main__ block called prepare() directly, so every
operator error - no --license-reviewed, a missing archive, a
digest mismatch, a corrupt archive, a missing/empty notice, an
already-staged reference directory, a missing model refused by
stage_windows - raised an uncaught ValueError / OSError /
BadZipFile traceback at exit 1. Every sibling release CLI refuses
cleanly (prepare_windows "Refusing release staging:",
prepare_signed_updater, make_update_manifest and
build_pc_installer all print a line and exit 2).

The script now has a main(argv) in the sibling shape: prepare()
errors in the (ValueError, OSError, EOFError, RuntimeError,
BadZipFile) family print "Refusing reference bundle: ..." and
exit 2, with nothing staged. The valid staging path is unchanged
and pinned end-to-end in a temp copy of the app tree (each module
derives its paths from its own file location, so a copied tree is
a faithful rig, as in tests/test_cli_release.py). The pinned
MODEL_HASH / RUNTIME_HASH / CUDA_HASH constants are patched to
the tiny rig artifacts' digests - the production constants name
the real 3090 downloads and stay untouched.
"""
import contextlib
import hashlib
import importlib.util
import io
import json
import shutil
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "apps" / "athena-aegis" / "release"
SCRIPT = RELEASE / "prepare_reference_pc.py"
HELPER = RELEASE / "prepare_windows.py"
REAL_MANIFEST = RELEASE / "model-manifest.json"

MODEL_BYTES = b"m" * 3000
SERVER_BYTES = b"r" * 3000
GGML_BYTES = b"g" * 100
CUDART_BYTES = b"c" * 100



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
    release = app_dir / "release"
    # prepare_reference_pc does "from prepare_windows import ..." -
    # register the rig's own copy so APP/stage_windows are the rig's.
    for name, filename in (("prepare_windows", "prepare_windows.py"),
                           ("prepare_reference_pc_under_test",
                            "prepare_reference_pc.py")):
        spec = importlib.util.spec_from_file_location(
            name, release / filename)
        module = importlib.util.module_from_spec(spec)
        sys.modules[name] = module
        spec.loader.exec_module(module)
        if name == "prepare_reference_pc_under_test":
            return module
    raise AssertionError("unreachable")


def _zip_bytes(members: dict) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as package:
        for name, data in members.items():
            package.writestr(name, data)
    return buffer.getvalue()


class ReferencePcCliTests(unittest.TestCase):
    def _rig(self, tmp: str) -> Path:
        app = Path(tmp) / "app"
        (app / "release").mkdir(parents=True)
        shutil.copyfile(SCRIPT, app / "release" / "prepare_reference_pc.py")
        shutil.copyfile(HELPER, app / "release" / "prepare_windows.py")
        shutil.copyfile(HELPER.parent / "hearing_files.py", app / "release" / "hearing_files.py")
        (app / "src-tauri/voice").mkdir(parents=True)
        shutil.copyfile(HELPER.parent.parent / "src-tauri/voice/hearing.json",
                        app / "src-tauri/voice/hearing.json")
        shutil.copyfile(HELPER.parent / "meaning_files.py", app / "release" / "meaning_files.py")
        (app / "src-tauri/meaning").mkdir()
        shutil.copyfile(HELPER.parent.parent / "src-tauri/meaning/model.json",
                        app / "src-tauri/meaning/model.json")
        shutil.copyfile(REAL_MANIFEST, app / "release" / "model-manifest.json")
        return app

    def _artifacts(self, tmp: str):
        root = Path(tmp)
        model = root / "model.gguf"
        model.write_bytes(MODEL_BYTES)
        runtime = root / "runtime.zip"
        runtime.write_bytes(_zip_bytes({
            "llama-server.exe": SERVER_BYTES, "ggml.dll": GGML_BYTES}))
        cuda = root / "cuda.zip"
        cuda.write_bytes(_zip_bytes({"cudart64_12.dll": CUDART_BYTES}))
        notice = root / "notice.txt"
        notice.write_text("redistribution notice", encoding="utf-8")
        self.voice_pins = _fake_voice(root / "kokoro")
        return model, runtime, cuda, notice

    def _patched(self, module, runtime: Path, cuda: Path):
        module.stage_windows.__globals__["VOICE_FILES"] = self.voice_pins
        module.MODEL_HASH = hashlib.sha256(MODEL_BYTES).hexdigest()
        if runtime.exists():
            module.RUNTIME_HASH = hashlib.sha256(
                runtime.read_bytes()).hexdigest()
        if cuda.exists():
            module.CUDA_HASH = hashlib.sha256(cuda.read_bytes()).hexdigest()

    def _argv(self, model, runtime, cuda, notice, reviewed=True):
        argv = ["--model", str(model), "--runtime", str(runtime),
                "--cuda", str(cuda), "--notice", str(notice),
                "--voice", str(Path(model).parent / "kokoro")]
        if reviewed:
            argv.append("--license-reviewed")
        return argv

    def _run(self, module, argv):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), \
                contextlib.redirect_stderr(err):
            try:
                rc = module.main(argv)
            except SystemExit as caught:
                return caught.code, out.getvalue(), err.getvalue()
        return rc, out.getvalue(), err.getvalue()

    def _run_expect_refusal(self, tmp, argv, patch=True):
        app = self._rig(tmp)
        module = _load_module(app)
        if patch:
            # Patch from the argv paths themselves: re-creating the
            # artifacts here would undo a caller's corruption of them.
            runtime = Path(argv[argv.index("--runtime") + 1])
            cuda = Path(argv[argv.index("--cuda") + 1])
            self._patched(module, runtime, cuda)
        code, _, err = self._run(module, argv)
        self.assertEqual(code, 2)
        self.assertIn("Refusing reference bundle:", err)
        return app

    def test_no_license_review_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            model, runtime, cuda, notice = self._artifacts(tmp)
            app = self._run_expect_refusal(
                tmp, self._argv(model, runtime, cuda, notice,
                                reviewed=False))
            self.assertFalse(
                (app / "release" / "private" / "reference-pc").exists())

    def test_missing_archive_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            model, runtime, cuda, notice = self._artifacts(tmp)
            self._run_expect_refusal(
                tmp, self._argv(model, Path(tmp) / "missing.zip",
                                cuda, notice))

    def test_digest_mismatch_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            model, runtime, cuda, notice = self._artifacts(tmp)
            # No hash patching: the tiny rig archives cannot match
            # the pinned production digests.
            self._run_expect_refusal(
                tmp, self._argv(model, runtime, cuda, notice),
                patch=False)

    def test_corrupt_archive_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            model, runtime, cuda, notice = self._artifacts(tmp)
            runtime.write_bytes(b"this is not a zip archive")
            self._run_expect_refusal(
                tmp, self._argv(model, runtime, cuda, notice))

    def test_missing_notice_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            model, runtime, cuda, notice = self._artifacts(tmp)
            self._run_expect_refusal(
                tmp, self._argv(model, runtime, cuda,
                                Path(tmp) / "no-notice.txt"))

    def test_empty_notice_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            model, runtime, cuda, notice = self._artifacts(tmp)
            notice.write_bytes(b"")
            self._run_expect_refusal(
                tmp, self._argv(model, runtime, cuda, notice))

    def test_existing_reference_dir_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            model, runtime, cuda, notice = self._artifacts(tmp)
            app = self._rig(tmp)
            staged = app / "release" / "private" / "reference-pc"
            staged.mkdir(parents=True)
            module = _load_module(app)
            self._patched(module, runtime, cuda)
            code, _, err = self._run(
                module, self._argv(model, runtime, cuda, notice))
            self.assertEqual(code, 2)
            self.assertIn("Refusing reference bundle:", err)
            self.assertFalse((staged / "inventory.json").exists())

    def test_missing_model_is_a_clean_refusal(self):
        with tempfile.TemporaryDirectory() as tmp:
            model, runtime, cuda, notice = self._artifacts(tmp)
            self._run_expect_refusal(
                tmp, self._argv(Path(tmp) / "no-model.gguf",
                                runtime, cuda, notice))

    def test_valid_inputs_stage_and_return_zero(self):
        with tempfile.TemporaryDirectory() as tmp:
            model, runtime, cuda, notice = self._artifacts(tmp)
            app = self._rig(tmp)
            module = _load_module(app)
            self._patched(module, runtime, cuda)
            code, out, _ = self._run(
                module, self._argv(model, runtime, cuda, notice))
            self.assertEqual(code, 0, out)
            inventory_path = (app / "release" / "private" / "reference-pc"
                              / "inventory.json")
            self.assertTrue(inventory_path.exists())
            destinations = {entry["destination"] for entry in
                            json.loads(inventory_path.read_text(
                                encoding="utf-8"))["files"]}
            self.assertEqual(destinations, {
                "runtime/ggml.dll", "runtime/cudart64_12.dll",
                "notices/0-notice.txt",
                *(f"voice/kokoro/{n}" for n in VOICE_NAMES)})
            # The inventory voice entries are at the (patched) pins
            # and the files themselves ride in the bundle.
            entries = json.loads(inventory_path.read_text(
                encoding="utf-8"))["files"]
            for entry in entries:
                if entry["destination"].startswith("voice/kokoro/"):
                    name = entry["destination"].rsplit("/", 1)[-1]
                    self.assertEqual(entry["sha256"],
                                     self.voice_pins[name][1])
                    self.assertTrue((inventory_path.parent
                                     / entry["source"]).is_file())


if __name__ == "__main__":
    unittest.main()
